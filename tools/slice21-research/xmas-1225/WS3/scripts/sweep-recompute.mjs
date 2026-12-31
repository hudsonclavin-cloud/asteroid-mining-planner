// node sweep-recompute.mjs <base clone with mcp built> <plan.json> <out.json>
//
// Truth sweep, the SECOND route. For each (body, range) of the plan this recomputes, without the page and without
// the prototype, every number the page's labels state:
//   - the two Julian dates and the departure step, from the calendar (own arithmetic);
//   - the M=0 and M=1 grids, from the product's grid kernel as the MCP server wires it in Node
//     (mcp/dist of an unmodified base clone: its own body lookup, its own Earth series load);
//   - the family composite, the extremes, the filter counts, the caption kind, the near-zero count, the contour
//     squares and the encounter curve, each re-derived here from their written rules.
// What is shared with the page: the Lambert kernel, the catalog, the Earth series, the tier file. What is not: the
// range-to-grid wiring, the worker, the view and every label formatter. A wrong span, step or stale grid on the page
// cannot be reproduced here.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import os from 'node:os';
import { headOf } from './lib-run-info.mjs';

const [cloneArg, planFile, outArg] = process.argv.slice(2);
const outFile = path.resolve(outArg); // resolved before the chdir below
const clone = path.resolve(cloneArg);
const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
process.chdir(clone); // the MCP's loaders read repository files by relative path
const imp = (file) => import(pathToFileURL(path.join(clone, 'mcp/dist/mcp/src/tools', file)).href);
const shared = await imp('compute-shared.js');
const eligibility = await imp('eligibility-shared.js');

// ---------------------------------------------------------------- calendar and grid arithmetic (own)
const N_DEP = 200;
const N_TOF = 100;
const TOF_MIN = 182.5;
const TOF_MAX = 1826.25;
const TDB_MINUS_UTC_DAYS = 69.184 / 86400;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const utcMidnightJdTdb = (date) => Date.parse(`${date}T00:00:00Z`) / 86_400_000 + 2_440_587.5 + TDB_MINUS_UTC_DAYS;
/** Calendar date of a Julian date read on its own scale (no UTC conversion), as the page prints TDB dates. */
function calendar(jd) {
  const d = new Date(Math.floor(jd - 2_440_587.5) * 86_400_000);
  return { iso: d.toISOString().slice(0, 10), label: `${d.getUTCFullYear()} ${MONTHS[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, '0')}` };
}
const fixed = (value, digits) => value.toFixed(digits);
/** "2028-Sep-12 04:11" to "2028-09-12". */
function isoOfCloseApproach(cd) {
  const match = /^(\d{4})-([A-Za-z]{3})-(\d{2})/.exec(cd);
  return match ? `${match[1]}-${String(MONTHS.indexOf(match[2]) + 1).padStart(2, '0')}-${match[3]}` : cd;
}

// ---------------------------------------------------------------- rules re-derived here
const selectedC3 = (cell) => {
  if (cell === null || cell.status !== 'ok' || cell.selectedBranch === null) return null;
  const c3 = cell.branches[cell.selectedBranch]?.c3;
  return typeof c3 === 'number' && Number.isFinite(c3) ? c3 : null;
};
/** Both families: the lower C3 wins, a tie goes to M=0, one solved family is taken, neither solved keeps a stall. */
function composite(m0, m1) {
  return m0.map((a, index) => {
    const b = m1[index];
    const ca = selectedC3(a);
    const cb = selectedC3(b);
    if (ca !== null && cb !== null) return cb < ca ? b : a;
    if (ca !== null) return a;
    if (cb !== null) return b;
    const stall = (cell) => cell.status === 'stall' || cell.status === 'through-sun';
    return stall(a) ? a : stall(b) ? b : a;
  });
}
const cellAt = (cells, i, j) => cells[i * N_TOF + j];
const arrivesAfter = (cell, encounterJd) => cell.depJD + cell.tofDays >= encounterJd;

function extremesOf(cells) {
  let min = null;
  let max = null;
  for (const cell of cells) {
    const c3 = selectedC3(cell);
    if (c3 === null) continue;
    if (min === null || c3 < selectedC3(min)) min = cell;
    if (max === null || c3 > selectedC3(max)) max = cell;
  }
  return { min, max };
}
function describe(cell, encounterJd) {
  if (cell === null) return null;
  const branch = cell.branches[cell.selectedBranch];
  return {
    c3: fixed(branch.c3, 6),
    c3Raw: branch.c3,
    departure: calendar(cell.depJD).label,
    arrival: calendar(cell.depJD + cell.tofDays).label,
    tof: fixed(cell.tofDays, 3),
    M: cell.M,
    branch: branch.branch ?? null,
    dla: typeof branch.dlaDeg === 'number' && Number.isFinite(branch.dlaDeg) ? fixed(branch.dlaDeg, 1) : null,
    vInfDep: fixed(branch.vInfDep, 6),
    vInfArr: fixed(branch.vInfArr, 6),
    afterEncounter: encounterJd === null ? false : arrivesAfter(cell, encounterJd),
  };
}
/** Years between the orbit's epoch and a Julian date, to one decimal, as the pinned readout states them. */
const epochAgeYears = (epochTdbSeconds, jd) => fixed(Math.round((Math.abs(jd - (2_451_545.0 + epochTdbSeconds / 86_400)) / 365.25) * 10) / 10, 1);

// ---------------------------------------------------------------- per page
const out = { clone, commit: headOf(clone), host: os.hostname(), node: process.version, generatedAtUtc: new Date().toISOString(), generatedBy: 'sweep-recompute.mjs (the MCP package\'s compiled code in this clone: mcp/dist)', pages: [] };
const gridCache = new Map();
for (const body of plan.bodies) {
  const record = await shared.resolveBodyByDesignation(body);
  const tier = await eligibility.tierForDesignation(body);
  const encounter = tier && tier.tier === 'L1' && tier.encounter && Number.isFinite(tier.encounter.jd) ? tier.encounter : null;
  for (const range of plan.ranges) {
    const from = range.from ?? '2026-01-01';
    const to = range.to ?? '2040-01-01';
    const startJd = utcMidnightJdTdb(from);
    const endJd = utcMidnightJdTdb(to);
    const stepDays = (endJd - startJd) / (N_DEP - 1);
    const spanDays = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
    const tofStep = (TOF_MAX - TOF_MIN) / (N_TOF - 1);
    const page = {
      body,
      range: range.id,
      from,
      to,
      query: `?body=${encodeURIComponent(body)}${range.from ? `&from=${range.from}` : ''}${range.to ? `&to=${range.to}` : ''}`,
      found: record !== undefined,
      tier: tier?.tier ?? null,
      encounter: encounter === null ? null : { jd: encounter.jd, date: isoOfCloseApproach(encounter.cd), body: encounter.body },
      labels: {
        spanFrom: from,
        spanTo: to,
        tofRange: `${TOF_MIN}\u2013${TOF_MAX}`,
        gridDims: `${N_DEP}\u00D7${N_TOF}`,
        depStep: fixed(spanDays / (N_DEP - 1), 1),
        tofStep: fixed(tofStep, 1),
        lock9Step: fixed(spanDays / (N_DEP - 1), 3),
        lock9Half: fixed(spanDays / (N_DEP - 1) / 2, 3),
        axisStart: calendar(startJd).label,
        axisEnd: calendar(endJd).label,
        tofUp: fixed(TOF_MAX, 1),
        tofDown: fixed(TOF_MIN, 1),
      },
      grid: null,
    };
    out.pages.push(page);
    if (record === undefined) continue;
    const e = record.elements;
    const propagatable = Number.isFinite(e.aM) && e.aM > 0 && e.e < 1;
    page.propagatable = propagatable;
    if (!propagatable) continue;
    const params = { depStartJD: startJd, depEndJD: endJd, tofMinDays: TOF_MIN, tofMaxDays: TOF_MAX, nDep: N_DEP, nTof: N_TOF };
    const key = `${body}|${from}|${to}`;
    if (!gridCache.has(key)) {
      const started = Date.now();
      const m0 = await shared.computeGridForBody(record, params, 0);
      const m1 = await shared.computeGridForBody(record, params, 1);
      gridCache.set(key, { m0: m0.cells, m1: m1.cells, ms: Date.now() - started });
    }
    const { m0, m1, ms } = gridCache.get(key);
    const both = composite(m0, m1);
    const encounterJd = encounter === null ? null : encounter.jd;
    // The grid's own departure dates must be the range's: column 0 on `from`, the last column on `to`.
    const firstColumn = cellAt(both, 0, 0).depJD;
    const lastColumn = cellAt(both, N_DEP - 1, 0).depJD;
    const solved = both.filter((cell) => selectedC3(cell) !== null);
    const after = encounterJd === null ? [] : solved.filter((cell) => arrivesAfter(cell, encounterJd));
    const anyBefore = encounterJd === null ? true : both.some((cell) => !arrivesAfter(cell, encounterJd));
    // Caption: a curve when the arrival-equals-encounter line crosses two neighbouring columns inside the flight-time
    // axis; otherwise darkened cells if any cell arrives at or after the encounter; otherwise neither.
    let captionKind = null;
    let curve = null;
    if (encounterJd !== null) {
      const runs = [];
      let run = [];
      for (let i = 0; i < N_DEP; i += 1) {
        const tofIndex = (encounterJd - cellAt(both, i, 0).depJD - TOF_MIN) / tofStep;
        if (tofIndex < 0 || tofIndex > N_TOF - 1) { if (run.length >= 2) runs.push(run); run = []; continue; }
        run.push([i, tofIndex]);
      }
      if (run.length >= 2) runs.push(run);
      captionKind = runs.length > 0 ? 'curve' : both.some((cell) => arrivesAfter(cell, encounterJd)) ? 'darkened' : 'none';
      // Canvas is 1000 x 500 with 5 px cells; a grid point sits at its cell's centre, flight time upward.
      const toCanvas = ([i, j]) => [i * 5 + 2.5, (N_TOF - 1 - j) * 5 + 2.5];
      curve = runs.length === 0 ? null : { points: runs.flat().map(toCanvas), columns: runs.flat().length };
    }
    const supported = encounterJd === null ? both : both.filter((cell) => !arrivesAfter(cell, encounterJd));
    const supportedSolved = supported.filter((cell) => selectedC3(cell) !== null).length;
    const showAll = extremesOf(both);
    const hide = extremesOf(supported);
    // Contours: a square of four neighbouring cells carries a line of level L when all four are solved and the
    // level separates them (some at or above it, some below).
    const squares = [];
    for (const level of [10, 30, 100, 300]) {
      for (let i = 0; i < N_DEP - 1; i += 1) {
        for (let j = 0; j < N_TOF - 1; j += 1) {
          const v = [cellAt(both, i, j), cellAt(both, i + 1, j), cellAt(both, i + 1, j + 1), cellAt(both, i, j + 1)].map(selectedC3);
          if (v.some((x) => x === null)) continue;
          const above = v.filter((x) => x >= level).length;
          if (above > 0 && above < 4) squares.push(i * (N_TOF - 1) + j);
        }
      }
    }
    const pins = plan.pins.map(([i, j]) => {
      const cell = cellAt(both, i, j);
      const base = {
        i, j, status: cell.status, departure: calendar(cell.depJD).label, arrival: calendar(cell.depJD + cell.tofDays).label, tof: fixed(cell.tofDays, 3),
        epochAgeYears: epochAgeYears(e.epochTdbSeconds, cell.depJD + cell.tofDays),
      };
      return selectedC3(cell) === null ? { ...base, solved: false } : { ...base, solved: true, ...describe(cell, encounterJd) };
    });
    page.grid = {
      computeMs: ms,
      firstColumnDate: calendar(firstColumn).iso,
      lastColumnDate: calendar(lastColumn).iso,
      total: both.length,
      solved: solved.length,
      fromM1: solved.filter((cell) => cell.M === 1).length,
      solvedAfterEncounter: after.length,
      supportedSolved,
      anyCellBeforeEncounter: anyBefore,
      nearZero: solved.filter((cell) => selectedC3(cell) < 0.1).length,
      captionKind,
      curve,
      extremesShowAll: { min: describe(showAll.min, encounterJd), max: describe(showAll.max, encounterJd) },
      extremesFilterOn: { min: describe(hide.min, encounterJd), max: describe(hide.max, encounterJd) },
      contourSquares: [...new Set(squares)].sort((a, b) => a - b),
      pins,
    };
    console.log(`${body} ${range.id}: solved ${solved.length}, after encounter ${after.length}, caption ${captionKind}, min ${page.grid.extremesShowAll.min?.c3 ?? 'none'} (${ms} ms)`);
  }
}
fs.writeFileSync(outFile, JSON.stringify(out));
console.log(`wrote ${outFile}: ${out.pages.length} pages`);

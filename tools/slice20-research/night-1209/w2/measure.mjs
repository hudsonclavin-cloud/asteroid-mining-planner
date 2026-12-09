#!/usr/bin/env node
// S20-NIGHT-W2-2026-12-09-A, Worker 2: Front E pre-research recon, READ-ONLY measurement.
//
// LEADS-grade. Nothing here is imported by production code. It compiles the PRODUCTION modules into a scratch
// directory (never committed) with the repo's own tsc and calls them. It edits no tracked file except its own
// outputs under tools/slice20-research/night-1209/w2/.
//
// Question (dispatch item 3): for each body, how far does the computed paired return (DEC-20-2, the asteroid-
// departure |v-inf|) sit from the symmetric charge the sample-return stack makes today (departureDvFromVInf =
// outbound vInfArr), at the page's best cell, and what does that do to the default vehicle's delivered mass?
//
// "The page's best cell" is read three ways, all on production code paths (a measurement choice, stated in the report):
//   A  compare best window: computeCompareData's bestPractical.argmin (the cell compare's own paired return is
//      computed for). Return family M=0 only, because that is what compare ships. The production pairedReturn is used
//      as is; M=0+M=1 is added as a what-if.
//   B  porkchop global minimum: the page's default family "both" (M=0+M=1 composite on 200x100), the filter applied
//      as filterCellsForReadouts does, the lowest selected-branch C3 (findGlobalMinimumCell). Return families M=0+M=1.
//   C  porkchop best sample-return stack: the same filtered composite cells, the cell minimizing
//      buildDeltaVStack(c3, vInfArr, 'sample-return').totalKmps, i.e. the cell a user optimizing the total picks today.
//      (S20_01 R3's "best stack".) Return families M=0+M=1.
// For B and C the M=0-only return is also recorded, to size what admitting M=1 does.
//
// Usage: node measure.mjs [--stage controls|primary|extended|summary|all] [--filters on,off] [--max-seconds N]
// Scratch (not committed): W2_SCRATCH, default %TEMP%/w2-front-e.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  jdTdbToDate, makeIndexedEarthLookup, makeUtcMidnightToJdTdb, mulberry32, quantile, seededShuffle,
} from '../../longrun/lib/common.mjs';

console.debug = () => {}; // lambertMultiRev logs one line per M=1 no-solution cell

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..', '..');
const scratch = process.env.W2_SCRATCH ?? path.join(os.tmpdir(), 'w2-front-e');
const buildDir = path.join(scratch, 'build');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : fallback;
};
const STAGE = arg('stage', 'all');
const MAX_SECONDS = Number(arg('max-seconds', '0'));
const COPY_VERSION = 'S20-NIGHT-W2-2026-12-09-A';
const SEED = 20261209;

const ENTRIES = [
  'boundary/horizons.ts', 'boundary/slice9-nea-catalog.ts', 'boundary/tier-assignments.ts',
  'core/units.ts', 'core/interpolators/hermite.ts', 'core/propagators/keplerian.ts',
  'core/lambert/lambert-multi-rev.ts',
  'porkchop/grid-compute.ts', 'porkchop/compare-data.ts', 'porkchop/delta-v.ts', 'porkchop/launch-vehicles.ts',
  'porkchop/propagation-guard.ts', 'porkchop/segment-windows.ts', 'porkchop/support-boundary.ts',
  'porkchop/supported-filter.ts', 'porkchop/paired-return-view.ts', 'porkchop/return-selection.ts',
  'porkchop/composite-grid.ts', 'porkchop/entry-speed.ts', 'porkchop/grid-span.ts',
];

const sha256 = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// ---------------------------------------------------------------------------------------------------------------
// STATE.json, rewritten atomically at least every 60 s and at every stage boundary.
// ---------------------------------------------------------------------------------------------------------------
const statePath = path.join(here, 'STATE.json');
const state = fs.existsSync(statePath)
  ? JSON.parse(fs.readFileSync(statePath, 'utf8'))
  : { copyVersion: COPY_VERSION, startedUtc: new Date().toISOString(), stages: {} };
let lastFlush = 0;
function flush(force = false) {
  const now = Date.now();
  if (!force && now - lastFlush < 60_000) return;
  lastFlush = now;
  state.updatedUtc = new Date(now).toISOString();
  const side = `${statePath}.tmp`;
  fs.writeFileSync(side, `${JSON.stringify(state, null, 2)}\n`);
  fs.renameSync(side, statePath);
}
const t0 = Date.now();
const outOfTime = () => MAX_SECONDS > 0 && (Date.now() - t0) / 1000 > MAX_SECONDS;

// ---------------------------------------------------------------------------------------------------------------
// Build: production TypeScript to scratch, keyed to the bytes of every entry.
// ---------------------------------------------------------------------------------------------------------------
function build() {
  const stampPath = path.join(buildDir, 'build-stamp.json');
  const want = Object.fromEntries(ENTRIES.map((e) => [e, sha256(path.join(repoRoot, 'src', 'v2', e))]));
  if (fs.existsSync(stampPath)) {
    const s = JSON.parse(fs.readFileSync(stampPath, 'utf8'));
    if (s.tscStatus === 0 && JSON.stringify(s.sourceSha256) === JSON.stringify(want) && s.node === process.version) return s;
  }
  fs.rmSync(buildDir, { recursive: true, force: true });
  fs.mkdirSync(buildDir, { recursive: true });
  fs.writeFileSync(path.join(buildDir, 'package.json'), '{"type":"module"}\n');
  // AGENTS.md 2.2: process.execPath + the full tsc path, never the .bin shim.
  const tsc = spawnSync(process.execPath, [
    path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'), '--pretty', 'false', '--outDir', buildDir,
    '--rootDir', path.join(repoRoot, 'src', 'v2'), '--module', 'NodeNext', '--target', 'ES2020',
    '--moduleResolution', 'NodeNext', '--isolatedModules', 'true', '--skipLibCheck', 'true',
    ...ENTRIES.map((e) => path.join(repoRoot, 'src', 'v2', e)),
  ], { cwd: repoRoot, encoding: 'utf8' });
  const stamp = {
    node: process.version, tscStatus: tsc.status,
    tscOutput: `${tsc.stdout ?? ''}${tsc.stderr ?? ''}`.trim().split('\n').slice(0, 30),
    sourceSha256: want,
    gitHead: spawnSync('git', ['rev-parse', 'HEAD'], { cwd: repoRoot, encoding: 'utf8' }).stdout.trim(),
  };
  fs.writeFileSync(stampPath, `${JSON.stringify(stamp, null, 2)}\n`);
  return stamp;
}
const buildStamp = build();
if (buildStamp.tscStatus !== 0) {
  console.error('tsc reported errors; halting (a measurement must not need a production change)');
  console.error(buildStamp.tscOutput.join('\n'));
  process.exit(2);
}
state.build = { node: buildStamp.node, gitHead: buildStamp.gitHead, entries: ENTRIES.length };
const importV2 = (rel) => import(pathToFileURL(path.join(buildDir, rel)).href);

const { ingestSlice2Fixture } = await importV2('boundary/horizons.js');
const { ingestSlice9Fixture } = await importV2('boundary/slice9-nea-catalog.js');
const { computePorkchopGrid, computeReturnPorkchopGrid } = await importV2('porkchop/grid-compute.js');
const { computeCompareData } = await importV2('porkchop/compare-data.js');
const { departureDvFromVInf, buildDeltaVStack } = await importV2('porkchop/delta-v.js');
const lv = await importV2('porkchop/launch-vehicles.js');
const { assessPropagation } = await importV2('porkchop/propagation-guard.js');
const { supportBoundaryFor } = await importV2('porkchop/support-boundary.js');
const { selectPairedReturn, filterCellsForReadouts } = await importV2('porkchop/supported-filter.js');
const { derivePairedReturn } = await importV2('porkchop/paired-return-view.js');
const { pairedReturnGridParams, RETURN_STAY_MIN_DAYS, RETURN_STAY_MAX_DAYS } = await importV2('porkchop/return-selection.js');
const { compositeGrids, minSelectedC3 } = await importV2('porkchop/composite-grid.js');
const { propagateKeplerianStateVectors } = await importV2('core/propagators/keplerian.js');
const { interpolateBodyStateSeries, interpolateBodyState } = await importV2('core/interpolators/hermite.js');
const { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } = await importV2('core/units.js');
const { PORKCHOP_DEPARTURE_START_UTC, PORKCHOP_DEPARTURE_END_UTC } = await importV2('porkchop/grid-span.js');

const utcMidnightToJdTdb = makeUtcMidnightToJdTdb(J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY);

// ---------------------------------------------------------------------------------------------------------------
// Data, exactly as the pages load it.
// ---------------------------------------------------------------------------------------------------------------
const earthFixture = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/v2/data/horizons-inner-solar-system-2026-2040.json'), 'utf8'));
const earthSeries = ingestSlice2Fixture(earthFixture).earth.map((s) => s.state);
const earthIndexed = makeIndexedEarthLookup(earthSeries, interpolateBodyState);
const earthLastS = earthIndexed.lastTdbSeconds;
const earthFirstJd = J2000_TDB_JULIAN_DATE + earthIndexed.firstTdbSeconds / SECONDS_PER_DAY;
const earthLastJd = J2000_TDB_JULIAN_DATE + earthLastS / SECONDS_PER_DAY;
{ // gate: the indexed lookup (DEC-20-4, bit-identical, verified by LR2/XR3) must equal the production lookup here too
  const rand = mulberry32(SEED);
  const epochs = [earthIndexed.firstTdbSeconds, earthLastS];
  for (let k = 0; k < 2000; k += 1) epochs.push(earthIndexed.firstTdbSeconds + rand() * (earthLastS - earthIndexed.firstTdbSeconds));
  for (const t of epochs) {
    const a = interpolateBodyStateSeries('earth', earthSeries, t);
    const b = earthIndexed(t);
    for (const k of ['x', 'y', 'z']) {
      if (a.positionM[k] !== b.positionM[k] || a.velocityMps[k] !== b.velocityMps[k]) throw new Error(`indexed Earth lookup differs at ${t}`);
    }
  }
  state.indexedLookupGate = { epochs: epochs.length, maxAbsDiff: 0 };
}
const catalog = ingestSlice9Fixture(JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests/fixtures/v2/nea-catalog-slice9.json'), 'utf8')));
const bodies = Object.values(catalog.asteroids);
const tiers = new Map(Object.entries(JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs/tier-sizing-per-body.json'), 'utf8')).records));
const absoluteKm2S2 = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests/fixtures/v2/lambert-screen-cache.json'), 'utf8')).metadata.feasibleC3MaxKm2S2;
const byDes = new Map(bodies.map((b) => [b.designation, b]));
const byId = new Map(bodies.map((b) => [b.bodyId, b]));
const resolveBody = (id) => byDes.get(id) ?? byId.get(id);

// ---------------------------------------------------------------------------------------------------------------
// Page constants (read by eye from source; module-private there). Any drift would show in control P2.
// compare:  src/v2/app/compare/main.ts:154-166, 193-199
// porkchop: src/v2/app/porkchop/main.ts:215-222 (GRID_PARAMS), :363 (selectedMode default 'one-way'), :362 (vehicle [0])
// ---------------------------------------------------------------------------------------------------------------
const COMPARE = { nDep: 731, nTof: 100, tofMinDays: 182.5, tofMaxDays: 1826.25, deltaKm2S2: 5, bMinCells: 2, refRendezvousMps: 1000 };
const PAIRED = { nDep: 200, nTof: 100 };
const PORKCHOP_GRID = {
  depStartJD: utcMidnightToJdTdb(PORKCHOP_DEPARTURE_START_UTC), depEndJD: utcMidnightToJdTdb(PORKCHOP_DEPARTURE_END_UTC),
  tofMinDays: 182.5, tofMaxDays: 1826.25, nDep: 200, nTof: 100,
};
const VEHICLE = lv.LAUNCH_VEHICLES[0]; // both pages' default
const depsFor = (earthOffsetDays = 0) => ({
  getEarthStateAtTdbSeconds: (t) => earthIndexed(Math.min(earthLastS, Math.max(earthIndexed.firstTdbSeconds, t + earthOffsetDays * SECONDS_PER_DAY))),
  propagateTargetStateAtTdbSeconds: (elements, t) => propagateKeplerianStateVectors(elements, t),
  nowMs: () => performance.now(),
});
const DEPS = depsFor(0);
const compareParams = (filterOn) => ({
  depStartJdTdb: utcMidnightToJdTdb('2026-01-01'), depEndJdTdb: utcMidnightToJdTdb(PORKCHOP_DEPARTURE_END_UTC),
  nDep: COMPARE.nDep, nTof: COMPARE.nTof, tofMinDays: COMPARE.tofMinDays, tofMaxDays: COMPARE.tofMaxDays, M: 0,
  thresholdMode: 'relative', deltaKm2S2: COMPARE.deltaKm2S2, absoluteKm2S2, bMinCells: COMPARE.bMinCells,
  earthSpanJdTdb: { firstSample: earthFirstJd, lastSample: earthLastJd },
  vehicle: VEHICLE,
  dvBudget: {
    rendezvousMps: COMPARE.refRendezvousMps, stationkeepingMps: lv.SPACECRAFT_STATIONKEEPING_MPS,
    marginMps: lv.deterministicMarginMps(COMPARE.refRendezvousMps),
  },
  hideUnsupported: filterOn,
  pairedReturn: { nDep: PAIRED.nDep, nTof: PAIRED.nTof, earthMaxTdbSeconds: earthLastS },
});
const bodyInput = (body) => {
  const tier = tiers.get(body.designation);
  const boundary = supportBoundaryFor(tier);
  return { tier, boundary, input: { bodyId: body.bodyId, bodyElements: body.elements, ...(boundary === undefined ? {} : { supportBoundary: boundary }), bodyMetadata: { tier: tier.tier } } };
};

// ---------------------------------------------------------------------------------------------------------------
// Sample-return arithmetic, replicating the porkchop cost card (app/porkchop/main.ts:512-527) with the departure
// burn as the only thing that changes. departureKmps === null means "no return available".
// ---------------------------------------------------------------------------------------------------------------
function sampleReturnMass(c3, vInfArr, departureKmps) {
  if (departureKmps === null || !Number.isFinite(departureKmps)) return null;
  const rendezvousMps = vInfArr * 1000; // rendezvousDvFromVInf = vInfArr (delta-v.ts:29-31)
  const departureMps = departureKmps * 1000;
  const marginMps = lv.deterministicMarginPolicy(rendezvousMps, departureMps, 'sample-return').marginMps;
  const delivered = lv.deliveredMassKg(VEHICLE, c3, { rendezvousMps, stationkeepingMps: lv.SPACECRAFT_STATIONKEEPING_MPS, marginMps, departureMps }, 'sample-return');
  if (typeof delivered === 'number') return delivered;
  return { refused: delivered.kind };
}
function stackTotal(c3, vInfArr, departureKmps) {
  const base = buildDeltaVStack(c3, vInfArr, 'sample-return'); // symmetric
  if (departureKmps === null) return null;
  const subtotal = base.injectionKmps + base.rendezvousKmps + departureKmps + base.stationkeepingKmps;
  return subtotal * 1.1; // DV_MARGIN_FRACTION = 0.10 (delta-v.ts:7); checked against base at departureKmps = vInfArr below
}

// ---------------------------------------------------------------------------------------------------------------
// Return side: production kernel, production selection, both families and M=0 only.
// ---------------------------------------------------------------------------------------------------------------
function returnFor(input, outboundArrivalJd, filterOn, deps = DEPS, windowShiftDays = 0) {
  const arrivalTdbS = (outboundArrivalJd - J2000_TDB_JULIAN_DATE) * SECONDS_PER_DAY;
  const w = pairedReturnGridParams(arrivalTdbS + windowShiftDays * SECONDS_PER_DAY, { nDep: PAIRED.nDep, nTof: PAIRED.nTof });
  const gp = { depStartJD: w.depStartJD, depEndJD: w.depEndJD, tofMinDays: w.tofMinDays, tofMaxDays: w.tofMaxDays, nDep: w.nDep, nTof: w.nTof, ...(input.supportBoundary === undefined ? {} : { supportBoundary: input.supportBoundary }) };
  const m0 = computeReturnPorkchopGrid(input.bodyElements, gp, 0, deps, earthLastS, input.bodyMetadata);
  const m1 = computeReturnPorkchopGrid(input.bodyElements, gp, 1, deps, earthLastS, input.bodyMetadata);
  const pick = (grids) => {
    const sel = selectPairedReturn(grids, filterOn);
    const d = derivePairedReturn(sel, grids, {});
    const rec = { kind: sel.kind };
    for (const k of ['hiddenCount', 'earthSpanRefusedCount', 'throughSunCount', 'message']) if (sel[k] !== undefined) rec[k] = sel[k];
    if (sel.kind === 'selected') {
      const b = d.branch;
      rec.vInfDepKmps = b.vInfAsteroidDepartureKmps;
      rec.M = b.M;
      rec.branch = b.branch;
      rec.vInfEKmps = b.vInfEKmps;
      rec.arrivalC3 = b.arrivalC3;
      rec.departureAfterSupport = b.departureAfterSupport;
      rec.depJd = d.cell.depJD;
      rec.tofDays = d.cell.tofDays;
      rec.stayDays = (d.cell.asteroidDepartureTdbSeconds - arrivalTdbS) / SECONDS_PER_DAY;
      rec.entrySpeedKmps = d.entry?.screen?.naturalEntrySpeedKmps ?? null;
      rec.entryControlDvKmps = d.entry?.controlDvModelBKmps ?? null;
    }
    return rec;
  };
  return { both: pick([m0, m1]), m0: pick([m0]), computeMs: m0.compute_ms + m1.compute_ms, refusedEarthSpan: m0.earthSpanRefusedCount };
}

function describeOutbound(cell, c3, vInfArr, boundary) {
  const arrJd = cell.depJD + cell.tofDays;
  return {
    depJd: cell.depJD, depDate: jdTdbToDate(cell.depJD), tofDays: cell.tofDays, M: cell.M, c3, vInfArrKmps: vInfArr,
    arrivalJd: arrJd, arrivalDate: jdTdbToDate(arrJd), arrivesAtOrAfterEncounter: boundary === undefined ? null : arrJd >= boundary.encounterJd,
  };
}
function evaluate(outbound, ret) {
  // The symmetric charge, the computed charge, and what each does to the default vehicle (sample-return mode).
  const sym = outbound.vInfArrKmps;
  const symStack = stackTotal(outbound.c3, outbound.vInfArrKmps, sym);
  const symMass = sampleReturnMass(outbound.c3, outbound.vInfArrKmps, sym);
  const one = (r) => {
    if (r.kind !== 'selected') return { kind: r.kind, hiddenCount: r.hiddenCount ?? null, earthSpanRefusedCount: r.earthSpanRefusedCount ?? null, message: r.message ?? null };
    const comp = r.vInfDepKmps;
    const mass = sampleReturnMass(outbound.c3, outbound.vInfArrKmps, comp);
    const stack = stackTotal(outbound.c3, outbound.vInfArrKmps, comp);
    const out = { ...r, deltaKmps: comp - sym, stackTotalKmps: stack, stackChangeKmps: stack - symStack, massKg: typeof mass === 'number' ? mass : null, massRefusal: typeof mass === 'object' && mass !== null ? mass.refused : null };
    if (typeof mass === 'number' && typeof symMass === 'number') { out.massChangeKg = mass - symMass; out.massChangePct = (100 * (mass - symMass)) / symMass; }
    out.totalDurationDays = outbound.tofDays + r.stayDays + r.tofDays;
    return out;
  };
  return { outbound, symmetric: { departureKmps: sym, stackTotalKmps: symStack, massKg: typeof symMass === 'number' ? symMass : null, massRefusal: typeof symMass === 'object' && symMass !== null ? symMass.refused : null }, return: { both: one(ret.both), m0: one(ret.m0) } };
}

function measureBody(body, filterOn) {
  const { tier, boundary, input } = bodyInput(body);
  const row = { des: body.designation, bodyId: body.bodyId, tier: tier.tier, hasBoundary: boundary !== undefined, filterOn };
  const t1 = performance.now();
  const guard = assessPropagation(body.elements);
  if (guard.propagatable === false) { row.status = 'not-propagatable'; return row; }
  // ---- A: compare, production end to end
  const res = computeCompareData([input], compareParams(filterOn), DEPS)[0];
  row.compareStatus = res.ok ? 'ok' : res.reason;
  if (res.ok) {
    const best = res.segmentation.bestPractical;
    row.compareWindow = best === null ? { kind: 'no-practical-window', noSupportedWindow: res.support.noSupportedWindow, allUnsupportedNoWindow: res.support.allUnsupportedNoWindow } : { kind: 'window' };
    if (best !== null) {
      const cell = res.grid.cells.find((c) => c.depJD === best.argmin.depJd && c.tofDays === best.argmin.tofDays)
        ?? res.grid.cells.reduce((p, c) => (Math.abs(c.depJD - best.argmin.depJd) + Math.abs(c.tofDays - best.argmin.tofDays) < p.d ? { c, d: Math.abs(c.depJD - best.argmin.depJd) + Math.abs(c.tofDays - best.argmin.tofDays) } : p), { c: null, d: Infinity }).c;
      const branch = cell.branches[cell.selectedBranch];
      const ob = describeOutbound(cell, branch.c3, branch.vInfArr, boundary);
      ob.c3MatchesWindow = branch.c3 === best.c3 || Math.abs(branch.c3 - best.c3) < 1e-12;
      const ret = returnFor(input, ob.arrivalJd, filterOn);
      // control C4: the page's own paired return (production, M=0) must equal my M=0 call exactly
      const pr = res.pairedReturn;
      const mine = ret.m0;
      row.pageEqualsMine = pr.kind === 'computed' && pr.selection.kind === mine.kind
        && (mine.kind !== 'selected' || pr.branch.vInfAsteroidDepartureKmps === mine.vInfDepKmps);
      row.A = evaluate(ob, ret);
      row.A.compareMassNote = { compareDeliveredMassKg: typeof res.deliveredMass === 'number' ? res.deliveredMass : null, compareBudgetMps: res.echo.dvBudgetMps };
    }
  }
  // ---- B, C: porkchop
  if (res.ok || res.reason !== 'not-propagatable') {
    const g0 = computePorkchopGrid(body.elements, PORKCHOP_GRID, 0, DEPS);
    const g1 = computePorkchopGrid(body.elements, PORKCHOP_GRID, 1, DEPS);
    const comp = compositeGrids(g0.cells, g1.cells).cells;
    const readout = filterCellsForReadouts(comp, boundary, filterOn);
    row.porkchop = { okCells: readout.cells.filter((c) => c.status === 'ok' && c.selectedBranch !== null).length, hiddenSolvable: readout.hiddenSolvableCellCount };
    const min = minSelectedC3(readout.cells);
    if (min !== null) {
      let bestStack = null;
      for (const c of readout.cells) {
        if (c.status !== 'ok' || c.selectedBranch === null) continue;
        const b = c.branches[c.selectedBranch];
        const total = buildDeltaVStack(b.c3, b.vInfArr, 'sample-return').totalKmps;
        if (bestStack === null || total < bestStack.total) bestStack = { c, total };
      }
      const cache = new Map();
      const retCached = (cell) => {
        const key = cell.depJD + cell.tofDays;
        if (!cache.has(key)) cache.set(key, returnFor(input, key, filterOn));
        return cache.get(key);
      };
      const mb = min.cell.branches[min.cell.selectedBranch];
      const obB = describeOutbound(min.cell, mb.c3, mb.vInfArr, boundary);
      row.B = evaluate(obB, retCached(min.cell));
      const sb = bestStack.c.branches[bestStack.c.selectedBranch];
      const obC = describeOutbound(bestStack.c, sb.c3, sb.vInfArr, boundary);
      row.C = evaluate(obC, retCached(bestStack.c));
      row.C.outbound.stackTotalKmps = bestStack.total;
      row.BCsameCell = min.cell === bestStack.c;
    } else {
      row.porkchop.noSolvableCell = true;
    }
  }
  row.ms = Math.round(performance.now() - t1);
  return row;
}

// ---------------------------------------------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------------------------------------------
function controls() {
  const out = { startedUtc: new Date().toISOString(), tests: [] };
  const record = (name, passed, detail) => { out.tests.push({ name, passed, detail }); console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}`); };
  // Pass criteria, fixed before the run:
  //  P1 S20_01 R3 reproduction: for 433, 99942, 2000 SG344 the production compare-window grid's min-C3 cell and
  //     best-stack cell must give the symmetric 'assumed' value to 3 decimals and the TOF to 0.1 d, as in
  //     src/v2/data/symmetric-return-error.json. (Dates are compared as calendar dates of the JD, as that file does.)
  //  P2 XR3/LR2 cross-check: for 1999 AO10, 2022 SL6, 99942, 2000 SG344, 2020 FK3, 433, the compare best window
  //     (filter OFF, as LR2 ran), assumed and the production return kernel on LR2's own 723x100 grid at M=0 and M=1
  //     must match XR3's committed 6-decimal values within 5e-7 km/s.
  //  N1 the same P2 comparison with Earth read 10 days late must FAIL for at least 5 of 6 bodies.
  //  N2 the same P2 comparison with the stay window shifted +100 d must FAIL for at least 5 of 6 bodies.
  //  P3 the symmetric charge in the production stack equals vInfArr exactly in sample-return mode and 0 in one-way.
  const sym = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/v2/data/symmetric-return-error.json'), 'utf8'));
  const compareGrid = (body) => computePorkchopGrid(body.elements, { depStartJD: utcMidnightToJdTdb('2026-01-01'), depEndJD: utcMidnightToJdTdb(PORKCHOP_DEPARTURE_END_UTC), tofMinDays: COMPARE.tofMinDays, tofMaxDays: COMPARE.tofMaxDays, nDep: COMPARE.nDep, nTof: COMPARE.nTof }, 0, DEPS);
  const p1 = [];
  for (const des of ['433', '99942', '2000 SG344']) {
    const body = resolveBody(des);
    const cells = compareGrid(body).cells.filter((c) => c.status === 'ok' && c.selectedBranch !== null);
    let minC3 = null; let bestStack = null;
    for (const c of cells) {
      const b = c.branches[c.selectedBranch];
      if (minC3 === null || b.c3 < minC3.b.c3) minC3 = { c, b };
      const total = buildDeltaVStack(b.c3, b.vInfArr, 'sample-return').totalKmps;
      if (bestStack === null || total < bestStack.total) bestStack = { c, b, total };
    }
    for (const [label, pick] of [['min-C3', minC3], ['best stack', bestStack]]) {
      const row = sym.rows.find((r) => r.body === des && r.window === label);
      const [date, tof] = row.epochAndTof.split(', ');
      const ok = Number(row.assumed).toFixed(3) === pick.b.vInfArr.toFixed(3) || Math.abs(Number(row.assumed) - pick.b.vInfArr) < 5e-4;
      const okTof = Math.abs(Number(tof) - pick.c.tofDays) < 0.1;
      const okDate = date === jdTdbToDate(pick.c.depJD);
      p1.push({ des, label, file: { assumed: row.assumed, date, tof }, mine: { assumed: pick.b.vInfArr, date: jdTdbToDate(pick.c.depJD), tof: pick.c.tofDays }, ok, okTof, okDate });
    }
  }
  const p1Pass = p1.every((r) => r.ok && r.okTof && r.okDate);
  out.p1 = p1;
  record('P1 S20_01 R3 reproduction (6 windows: assumed, TOF, date)', p1Pass, `${p1.filter((r) => r.ok && r.okTof && r.okDate).length}/6 match`);

  // XR3 rows
  const xr3Dir = path.join(repoRoot, 'tools/slice20-research/longrun2/xr3-m1-returns');
  const xr3 = new Map();
  let cols = null;
  for (let i = 0; i < 4; i += 1) {
    const j = JSON.parse(fs.readFileSync(path.join(xr3Dir, `xr3-m1-${i}of4.json`), 'utf8'));
    cols = j.columns;
    for (const r of j.rows) xr3.set(String(r[0]), r);
  }
  const col = (r, name) => r[cols.indexOf(name)];
  const p2 = (deps, shift) => ['1999 AO10', '2022 SL6', '99942', '2000 SG344', '2020 FK3', '433'].map((des) => {
    const body = resolveBody(des);
    const { input } = bodyInput(body);
    const res = computeCompareData([input], { ...compareParams(false), pairedReturn: undefined }, DEPS)[0];
    const best = res.segmentation.bestPractical;
    const cell = res.grid.cells.find((c) => c.depJD === best.argmin.depJd && c.tofDays === best.argmin.tofDays);
    const b = cell.branches[cell.selectedBranch];
    const arrivalJd = cell.depJD + cell.tofDays;
    const gp = { depStartJD: arrivalJd + RETURN_STAY_MIN_DAYS + shift, depEndJD: arrivalJd + RETURN_STAY_MAX_DAYS + shift, tofMinDays: 182.5, tofMaxDays: 1826.25, nDep: 723, nTof: 100 };
    const m0 = computeReturnPorkchopGrid(body.elements, gp, 0, deps, earthLastS);
    const m1 = computeReturnPorkchopGrid(body.elements, gp, 1, deps, earthLastS);
    const minOver = (g) => g.cells.filter((c) => c.status === 'ok').flatMap((c) => c.branches).filter((x) => x.converged && x.refusalReason === undefined).reduce((m, x) => Math.min(m, x.vInfAsteroidDepartureKmps), Infinity);
    const r = xr3.get(des);
    const mine = { assumed: b.vInfArr, m0: minOver(m0), m1: minOver(m1) };
    const file = { assumed: col(r, 'assumedKmS'), m0: col(r, 'computedM0KmS'), m1: col(r, 'minM1KmS') };
    const ok = ['assumed', 'm0', 'm1'].every((k) => Math.abs(mine[k] - file[k]) < 5e-7);
    return { des, mine, file, ok };
  });
  const p2r = p2(DEPS, 0);
  out.p2 = p2r;
  record('P2 XR3/LR2 cross-check on the production return kernel (6 bodies x assumed, M=0, M=1, 5e-7)', p2r.every((r) => r.ok), `${p2r.filter((r) => r.ok).length}/6 match`);
  const n1 = p2(depsFor(10), 0);
  out.n1 = n1;
  record('N1 negative control: Earth read 10 d late must break >= 5 of 6', n1.filter((r) => !r.ok).length >= 5, `${n1.filter((r) => !r.ok).length}/6 differ`);
  const n2 = p2(DEPS, 100);
  out.n2 = n2;
  record('N2 negative control: stay window shifted +100 d must break >= 5 of 6', n2.filter((r) => !r.ok).length >= 5, `${n2.filter((r) => !r.ok).length}/6 differ`);
  // P3
  const probe = [[4.2, 1.7], [30, 6.9]].map(([c3, v]) => ({ s: buildDeltaVStack(c3, v, 'sample-return'), o: buildDeltaVStack(c3, v, 'one-way'), v }));
  const p3 = probe.every((p) => p.s.departureKmps === p.v && departureDvFromVInf(p.v) === p.v && p.o.departureKmps === 0)
    && probe.every((p) => Math.abs(stackTotal(4.2, p.v, p.v) - buildDeltaVStack(4.2, p.v, 'sample-return').totalKmps) < 1e-12);
  record('P3 symmetric charge is exactly vInfArr (sample-return), 0 (one-way); stackTotal replicates the margin', p3, '');
  out.passed = out.tests.every((t) => t.passed);
  out.finishedUtc = new Date().toISOString();
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Body sets
// ---------------------------------------------------------------------------------------------------------------
const DISPATCH_FIVE = ['99942', '2020 FK3', '1999 AO10', '433', '2022 SL6'];
const R3_BODIES = ['433', '99942', '2000 SG344']; // S20_01 R3 table (tools/slice20-research/recon/S20_01-REPORT.md:113-120); the founding doc does not name them
const shuffled = seededShuffle(bodies.map((b) => b.designation).sort(), SEED);
const isL1 = (des) => supportBoundaryFor(tiers.get(des)) !== undefined;
const named = [...new Set([...DISPATCH_FIVE, ...R3_BODIES])];
const seededL1 = shuffled.filter((d) => isL1(d) && !named.includes(d)).slice(0, 20);
const extended = shuffled.filter((d) => !named.includes(d) && !seededL1.includes(d)).slice(0, 200);
const PRIMARY = [...named, ...seededL1];

// ---------------------------------------------------------------------------------------------------------------
// Runner with NDJSON resume
// ---------------------------------------------------------------------------------------------------------------
fs.mkdirSync(scratch, { recursive: true });
function runSet(stageName, list, filters) {
  const nd = path.join(scratch, `${stageName}.ndjson`);
  const done = new Set();
  if (fs.existsSync(nd)) {
    const text = fs.readFileSync(nd, 'utf8');
    let valid = 0;
    for (const line of text.split('\n')) {
      if (line.length === 0) { valid += 1; continue; }
      try { const r = JSON.parse(line); done.add(`${r.des}|${r.filterOn}`); valid += Buffer.byteLength(line) + 1; } catch { break; }
    }
    if (valid < Buffer.byteLength(text)) fs.truncateSync(nd, valid);
  }
  const fd = fs.openSync(nd, 'a');
  let n = 0;
  for (const des of list) {
    for (const filterOn of filters) {
      if (done.has(`${des}|${filterOn}`)) continue;
      if (outOfTime()) { fs.closeSync(fd); state.stages[stageName] = { ...(state.stages[stageName] ?? {}), stopped: 'max-seconds' }; flush(true); return false; }
      const body = resolveBody(des);
      let row;
      try { row = body ? measureBody(body, filterOn) : { des, filterOn, status: 'absent-from-catalog' }; } catch (e) { row = { des, filterOn, status: 'error', error: String(e?.stack ?? e).slice(0, 400) }; }
      fs.writeSync(fd, `${JSON.stringify(row)}\n`);
      n += 1;
      state.stages[stageName] = { rows: done.size + n, of: list.length * filters.length, last: `${des}|${filterOn}` };
      flush();
    }
  }
  fs.closeSync(fd);
  state.stages[stageName] = { ...state.stages[stageName], complete: true };
  flush(true);
  return true;
}
const readRows = (stageName) => {
  const nd = path.join(scratch, `${stageName}.ndjson`);
  return fs.existsSync(nd) ? fs.readFileSync(nd, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
};

// ---------------------------------------------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------------------------------------------
const r4 = (x) => (x === null || x === undefined || !Number.isFinite(x) ? null : Math.round(x * 1e4) / 1e4);
function dist(values) {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (v.length === 0) return { n: 0 };
  return { n: v.length, min: r4(v[0]), p10: r4(quantile(v, 0.1)), p25: r4(quantile(v, 0.25)), median: r4(quantile(v, 0.5)), p75: r4(quantile(v, 0.75)), p90: r4(quantile(v, 0.9)), max: r4(v[v.length - 1]), mean: r4(v.reduce((s, x) => s + x, 0) / v.length) };
}
function summarize(rows, label) {
  const out = { label, bodies: new Set(rows.map((r) => r.des)).size, rows: rows.length, byCell: {} };
  for (const filterOn of [true, false]) {
    const rs = rows.filter((r) => r.filterOn === filterOn);
    if (rs.length === 0) continue;
    const f = {};
    f.compareStatus = Object.entries(rs.reduce((m, r) => { const k = r.compareStatus ?? r.status ?? 'none'; m[k] = (m[k] ?? 0) + 1; return m; }, {})).sort();
    f.pageEqualsMine = { true: rs.filter((r) => r.pageEqualsMine === true).length, false: rs.filter((r) => r.pageEqualsMine === false).length };
    for (const cellKey of ['A', 'B', 'C']) {
      const withCell = rs.filter((r) => r[cellKey]);
      const g = { bodiesWithOutboundCell: withCell.length, variants: {} };
      for (const variant of ['both', 'm0']) {
        if (cellKey === 'A' && variant === 'both') { /* what-if for compare */ }
        const rec = withCell.map((r) => r[cellKey].return[variant]);
        const kinds = rec.reduce((m, x) => { m[x.kind] = (m[x.kind] ?? 0) + 1; return m; }, {});
        const sel = rec.filter((x) => x.kind === 'selected');
        const delta = sel.map((x) => x.deltaKmps);
        const symVals = withCell.filter((r) => r[cellKey].return[variant].kind === 'selected').map((r) => r[cellKey].symmetric.departureKmps);
        g.variants[variant] = {
          kinds,
          selected: sel.length,
          deltaKmps: dist(delta),
          absDeltaKmps: dist(delta.map(Math.abs)),
          symmetricChargeKmps: dist(symVals),
          computedChargeKmps: dist(sel.map((x) => x.vInfDepKmps)),
          shareComputedAboveSymmetric: delta.length === 0 ? null : r4(delta.filter((d) => d > 0).length / delta.length),
          shareAbsDeltaAbove0p5: delta.length === 0 ? null : r4(delta.filter((d) => Math.abs(d) > 0.5).length / delta.length),
          stackChangeKmps: dist(sel.map((x) => x.stackChangeKmps)),
          massChangeKg: dist(sel.map((x) => x.massChangeKg)),
          massChangePct: dist(sel.map((x) => x.massChangePct)),
          massSymmetricKg: dist(withCell.filter((r) => r[cellKey].return[variant].kind === 'selected').map((r) => r[cellKey].symmetric.massKg)),
          massRefusalAfterSwitch: sel.filter((x) => x.massRefusal !== null).length,
          massRefusalBefore: withCell.filter((r) => r[cellKey].symmetric.massRefusal !== null).length,
          stayDays: dist(sel.map((x) => x.stayDays)),
          totalDurationDays: dist(sel.map((x) => x.totalDurationDays)),
          returnMShare: sel.length === 0 ? null : r4(sel.filter((x) => x.M === 1).length / sel.length),
          entryControlDvKmps: dist(sel.map((x) => x.entryControlDvKmps)),
          departureAfterSupportShare: sel.length === 0 ? null : r4(sel.filter((x) => x.departureAfterSupport === true).length / sel.length),
        };
      }
      f[cellKey] = g;
    }
    out.byCell[filterOn ? 'filterOn' : 'filterOff'] = f;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------------------------------------------
state.sets = { dispatchFive: DISPATCH_FIVE, r3Bodies: R3_BODIES, namedUnion: named, seededL1, extendedCount: extended.length, seed: SEED, primaryCount: PRIMARY.length };
flush(true);
const outputPath = path.join(here, 'measure-output.json');
const prior = fs.existsSync(outputPath) ? JSON.parse(fs.readFileSync(outputPath, 'utf8')) : {};
const result = { copyVersion: COPY_VERSION, ...prior, node: process.version, buildGitHead: buildStamp.gitHead, sets: state.sets };

if (STAGE === 'controls' || STAGE === 'all') {
  result.controls = controls();
  state.stages.controls = { complete: true, passed: result.controls.passed };
  flush(true);
  fs.writeFileSync(outputPath, `${JSON.stringify(result, null, 2)}\n`);
  if (!result.controls.passed) { console.error('CONTROLS DID NOT ALL PASS: halting before measurement'); process.exit(3); }
}
if (STAGE === 'primary' || STAGE === 'all') runSet('primary', PRIMARY, [true, false]);
if (STAGE === 'extended' || STAGE === 'all') runSet('extended', extended, [true]);
if (STAGE === 'summary' || STAGE === 'all') {
  const prim = readRows('primary');
  const ext = readRows('extended');
  result.primaryRows = prim;
  result.summary = {
    primary: summarize(prim, `primary: ${PRIMARY.length} bodies (dispatch five + R3 bodies + 20 seeded L1)`),
    primaryL1Only: summarize(prim.filter((r) => r.hasBoundary), 'primary, L1 bodies only'),
    extended: summarize(ext, `extended (beyond the dispatch): ${extended.length} seeded bodies, any tier`),
    extendedL1Only: summarize(ext.filter((r) => r.hasBoundary), 'extended, L1 bodies only'),
    extendedNonL1: summarize(ext.filter((r) => !r.hasBoundary), 'extended, non-L1 bodies only'),
  };
  result.errors = [...prim, ...ext].filter((r) => r.status === 'error').map((r) => ({ des: r.des, error: r.error }));
  fs.writeFileSync(outputPath, `${JSON.stringify(result, null, 2)}\n`);
  state.stages.summary = { complete: true };
  flush(true);
}
if (STAGE !== 'summary') fs.writeFileSync(outputPath, `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify({ stage: STAGE, elapsedS: Math.round((Date.now() - t0) / 1000) }));

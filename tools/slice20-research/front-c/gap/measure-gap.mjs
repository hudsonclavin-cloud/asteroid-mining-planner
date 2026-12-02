// S20 Front C, Step 7 (SLICE_20 SS9.11 item 3): how often do the three filter
// methods disagree on an L1 sample? LEADS-GRADE evidence, not a finding.
//
//   mask               : cells arriving at or after the encounter become holes BEFORE segmentation
//                        (segmentWithSupportFilter, the method that ships).
//   drop-best          : segment unfiltered, drop windows whose argmin is unsupported.
//   drop-touching      : segment unfiltered, drop any window with an unsupported member cell.
//
// Run from a CLEAN, COMMITTED tree:
//   node tools/slice20-research/front-c/gap/measure-gap.mjs [outDir] [stride]
// Compiles the kernel with tsc into a directory OUTSIDE the repo (default %TEMP%\aster-front-c-gap),
// reads the compare page's defaults from its source (nothing retyped), writes gap.tsv and REPORT.md
// next to this script. Time box: 60 min wall clock; over the box it restarts at every 40th record.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..', '..');
const outDir = process.argv[2] ?? path.join(os.tmpdir(), 'aster-front-c-gap');
const requestedStride = Number(process.argv[3] ?? 20);
const TIME_BOX_MS = 60 * 60 * 1000;

function git(...args) {
  return spawnSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).stdout.trim();
}
// Everything under src/ and the rest of the tree must be clean and committed; this directory's own
// script and outputs are the only thing allowed to be uncommitted while the evidence is produced.
const dirty = git('status', '--porcelain', '--untracked-files=all')
  .split('\n')
  .filter((line) => line !== '' && !line.slice(3).startsWith('tools/slice20-research/front-c/'))
  .join('\n');
if (dirty !== '') {
  console.error('refusing to run: the tree is not clean and committed:\n' + dirty);
  process.exit(2);
}
const commit = git('rev-parse', 'HEAD');

// ---- the compare page's defaults, READ from source ----
const compareSource = fs.readFileSync(path.join(repoRoot, 'src/v2/app/compare/main.ts'), 'utf8');
const gridSpanSource = fs.readFileSync(path.join(repoRoot, 'src/v2/porkchop/grid-span.ts'), 'utf8');
const grab = (source, re, label) => {
  const match = re.exec(source);
  if (match === null) throw new Error(`could not read ${label} from source`);
  return match[1];
};
const defaults = {
  departureStartUtc: grab(compareSource, /const DEPARTURE_WINDOW_START_UTC = '([^']+)'/, 'DEPARTURE_WINDOW_START_UTC'),
  departureEndUtc: grab(gridSpanSource, /export const PORKCHOP_DEPARTURE_END_UTC = '([^']+)'/, 'PORKCHOP_DEPARTURE_END_UTC'),
  nDep: Number(grab(compareSource, /const N_DEP = (\d+);/, 'N_DEP')),
  nTof: Number(grab(compareSource, /const N_TOF = (\d+);/, 'N_TOF')),
  tofMinDays: Number(grab(compareSource, /const TOF_MIN_DAYS = ([\d.]+);/, 'TOF_MIN_DAYS')),
  tofMaxDays: Number(grab(compareSource, /const TOF_MAX_DAYS = ([\d.]+);/, 'TOF_MAX_DAYS')),
  deltaKm2S2: Number(grab(compareSource, /const DELTA_KM2S2 = ([\d.]+);/, 'DELTA_KM2S2')),
  bMinCells: Number(grab(compareSource, /const B_MIN_CELLS = (\d+);/, 'B_MIN_CELLS')),
  thresholdMode: grab(compareSource, /useState<'relative' \| 'absolute'>\('(relative|absolute)'\)/, 'default thresholdMode'),
  absoluteKm2S2: JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests/fixtures/v2/lambert-screen-cache.json'), 'utf8')).metadata.feasibleC3MaxKm2S2,
};

// ---- compile outside the repo ----
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const src = (p) => path.join(repoRoot, 'src', 'v2', p);
const tsc = spawnSync(process.execPath, [
  path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'), '--pretty', 'false', '--outDir', outDir,
  '--rootDir', path.join(repoRoot, 'src', 'v2'), '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext',
  '--isolatedModules', 'true', '--skipLibCheck', 'true',
  src('porkchop/grid-compute.ts'), src('porkchop/supported-filter.ts'), src('porkchop/support-boundary.ts'),
  src('porkchop/propagation-guard.ts'), src('porkchop/earth-index.ts'), src('core/propagators/keplerian.ts'),
  src('boundary/horizons.ts'), src('boundary/slice9-nea-catalog.ts'), src('app/solar-system/slice9-runtime-asteroids.ts'),
], { cwd: repoRoot, encoding: 'utf8' });
if (tsc.status !== 0) throw new Error(`tsc failed: ${tsc.stdout}${tsc.stderr}`);
const load = (rel) => import(pathToFileURL(path.join(outDir, rel)).href);
const [grid, filter, boundaryMod, guard, earthIdx, kep, horizons, slice9, runtime] = await Promise.all([
  load('porkchop/grid-compute.js'), load('porkchop/supported-filter.js'), load('porkchop/support-boundary.js'),
  load('porkchop/propagation-guard.js'), load('porkchop/earth-index.js'), load('core/propagators/keplerian.js'),
  load('boundary/horizons.js'), load('boundary/slice9-nea-catalog.js'), load('app/solar-system/slice9-runtime-asteroids.js'),
]);

// utcMidnightToJdTdb as the compare and porkchop pages define it (their copies are module-private).
const J2000_JD = 2451545;
const utcMidnightToJdTdb = (utc) => J2000_JD + (Date.parse(`${utc}T00:00:00Z`) / 1000 - 946_728_000 + 69.184) / 86400;
const depStartJdTdb = utcMidnightToJdTdb(defaults.departureStartUtc);
const depEndJdTdb = utcMidnightToJdTdb(defaults.departureEndUtc);

const tiers = JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs/tier-sizing-per-body.json'), 'utf8')).records;
const catalog = slice9.ingestSlice9Fixture(JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests/fixtures/v2/nea-catalog-slice9.json'), 'utf8')));
const bodyByDesignation = new Map(Object.values(catalog.asteroids).map((b) => runtime.normalizeSlice9BodyForRuntime(b)).map((b) => [b.designation, b]));
const earthSeries = horizons.ingestSlice2Fixture(JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/v2/data/horizons-inner-solar-system-2026-2040.json'), 'utf8'))).earth.map((s) => s.state);
const deps = {
  getEarthStateAtTdbSeconds: (s) => earthIdx.interpolateIndexedBodyStateSeries('earth', earthSeries, s),
  propagateTargetStateAtTdbSeconds: (el, s) => kep.propagateKeplerianStateVectors(el, s),
};
const depCellDays = (depEndJdTdb - depStartJdTdb) / (defaults.nDep - 1);
const tofCellDays = (defaults.tofMaxDays - defaults.tofMinDays) / (defaults.nTof - 1);
const geometry = { nDep: defaults.nDep, nTof: defaults.nTof, depStartJd: depStartJdTdb, depCellDays, tofMinDays: defaults.tofMinDays, tofCellDays };
const segmentParams = {
  thresholdMode: defaults.thresholdMode, deltaKm2S2: defaults.deltaKm2S2, absoluteKm2S2: defaults.absoluteKm2S2,
  connectivity: 8, bMinCells: defaults.bMinCells,
};

const l1 = Object.entries(tiers).filter(([, r]) => r.tier === 'L1' && r.encounter !== undefined);
const originalConsoleLog = console.log;

function runSample(stride, deadlineMs) {
  const rows = [];
  const skipped = { missingFromCatalog: 0, notPropagatable: 0 };
  const startedAt = Date.now();
  const picks = l1.filter((_, index) => index % stride === 0);
  for (const [designation, record] of picks) {
    if (Date.now() - startedAt > deadlineMs) return { overrun: true, rows, skipped, picks: picks.length };
    const body = bodyByDesignation.get(designation);
    if (body === undefined) { skipped.missingFromCatalog += 1; continue; }
    if (guard.assessPropagation(body.elements).propagatable === false) { skipped.notPropagatable += 1; continue; }
    const boundary = boundaryMod.supportBoundaryFor(record);
    const t0 = performance.now();
    const outbound = grid.computePorkchopGrid(body.elements, {
      depStartJD: depStartJdTdb, depEndJD: depEndJdTdb, tofMinDays: defaults.tofMinDays, tofMaxDays: defaults.tofMaxDays,
      nDep: defaults.nDep, nTof: defaults.nTof,
    }, 0, deps);
    const masked = filter.segmentWithSupportFilter(outbound.cells, geometry, segmentParams, boundary, true);
    const dropBest = filter.bestWindowDropUnsupportedBest(outbound.cells, geometry, segmentParams, boundary);
    const dropTouching = filter.bestWindowDropTouching(outbound.cells, geometry, segmentParams, boundary);
    const computeMs = performance.now() - t0;
    const pick = (best) => (best === null ? null : { depJd: best.argmin.depJd, tofDays: best.argmin.tofDays, c3: best.c3 });
    rows.push({
      designation,
      encounterJd: boundary.encounterJd,
      encounter: boundary.encounterDateLabel,
      unfiltered: pick(masked.unfiltered.bestPractical),
      mask: pick(masked.filtered.bestPractical),
      dropBest: pick(dropBest),
      dropTouching: pick(dropTouching),
      noSupportedWindow: masked.noSupportedWindow,
      hiddenWindowCount: masked.hiddenWindowCount,
      computeMs,
    });
  }
  return { overrun: false, rows, skipped, picks: picks.length };
}

console.log = () => {}; // the kernel's per-cell console lines are not needed here
const wallStart = Date.now();
let stride = requestedStride;
let switchedNote = 'none';
let result = runSample(stride, TIME_BOX_MS);
if (result.overrun) {
  switchedNote = `the every-${stride}th run passed the 60-minute box after ${result.rows.length} of ${result.picks} bodies; restarted at every 40th record`;
  stride = 40;
  result = runSample(stride, Number.POSITIVE_INFINITY);
}
console.log = originalConsoleLog;
const wallSeconds = (Date.now() - wallStart) / 1000;
const { rows, skipped } = result;

// ---- comparisons ----
const same = (a, b) => (a === null && b === null) || (a !== null && b !== null && a.depJd === b.depJd && a.tofDays === b.tofDays && a.c3 === b.c3);
function compare(otherKey) {
  let differ = 0;
  let bothExist = 0;
  let windowVsRefusal = 0;
  const deltas = [];
  const differingDeltas = [];
  const disagreements = [];
  for (const row of rows) {
    const a = row.mask;
    const b = row[otherKey];
    if (same(a, b)) {
      if (a !== null) { bothExist += 1; deltas.push(0); }
      continue;
    }
    differ += 1;
    if (a !== null && b !== null) {
      bothExist += 1;
      const d = Math.abs(a.c3 - b.c3);
      deltas.push(d);
      differingDeltas.push(d);
      disagreements.push({ designation: row.designation, kind: 'both', delta: d, mask: a, other: b });
    } else {
      windowVsRefusal += 1;
      disagreements.push({ designation: row.designation, kind: a === null ? 'mask refuses, other has a window' : 'mask has a window, other refuses', delta: null, mask: a, other: b });
    }
  }
  const median = (xs) => { if (xs.length === 0) return null; const s = [...xs].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  return {
    differ, bothExist, windowVsRefusal,
    medianAll: median(deltas), maxAll: deltas.length ? Math.max(...deltas) : null,
    medianDiffering: median(differingDeltas), maxDiffering: differingDeltas.length ? Math.max(...differingDeltas) : null,
    disagreements,
  };
}
const vsBest = compare('dropBest');
const vsTouching = compare('dropTouching');

const fmtWin = (w) => (w === null ? 'null' : `${w.depJd},${w.tofDays},${w.c3}`);
const tsv = ['designation\tencounter\tencounterJd\thiddenWindowCount\tnoSupportedWindow\tunfiltered(depJd,tof,c3)\tmask\tdropBest\tdropTouching\tmask!=dropBest\tmask!=dropTouching\tcomputeMs'];
for (const r of rows) {
  tsv.push([r.designation, r.encounter, r.encounterJd, r.hiddenWindowCount, r.noSupportedWindow, fmtWin(r.unfiltered), fmtWin(r.mask), fmtWin(r.dropBest),
    fmtWin(r.dropTouching), !same(r.mask, r.dropBest), !same(r.mask, r.dropTouching), r.computeMs.toFixed(1)].join('\t'));
}
fs.writeFileSync(path.join(here, 'gap.tsv'), tsv.join('\n') + '\n');

const N = rows.length;
const top = (cmp) => cmp.disagreements
  .sort((x, y) => (y.delta ?? Infinity) - (x.delta ?? Infinity))
  .slice(0, 10)
  .map((d) => `| ${d.designation} | ${d.kind === 'both' ? 'both have a window' : d.kind} | ${d.delta === null ? 'n/a' : d.delta.toPrecision(6)} | ${fmtWin(d.mask)} | ${fmtWin(d.other)} |`)
  .join('\n');
const fmt = (v) => (v === null ? 'n/a' : v.toPrecision(6));
const noSupp = rows.filter((r) => r.noSupportedWindow).length;
const report = `# Front C filter-method gap on an L1 sample: leads-grade evidence, not a finding

Host: ${os.hostname()} | OS: ${os.type()} ${os.release()} ${os.arch()} | Node: ${process.version} | Commit: ${commit}
Wall time: ${wallSeconds.toFixed(1)} s (box 3600 s) | Stride: every ${stride}th L1 record with an encounter (file order, first record included) | Time-box switch: ${switchedNote}
Sample: ${N} bodies of ${l1.length} L1 records with an encounter | skipped: ${skipped.missingFromCatalog} not in the catalog, ${skipped.notPropagatable} not propagatable
Mean compute per body (grid + three methods): ${(rows.reduce((s, r) => s + r.computeMs, 0) / Math.max(1, N)).toFixed(0)} ms

Compare page defaults, read from source: ${JSON.stringify(defaults)}
M = 0, ${defaults.nDep} x ${defaults.nTof} grid, departures ${defaults.departureStartUtc} to ${defaults.departureEndUtc}.

Methods: mask = cells arriving at or after the encounter are holes before segmentation (ships); drop-best = segment unfiltered, drop windows whose argmin is unsupported; drop-touching = segment unfiltered, drop any window with an unsupported member cell.
"Differ" = best window (departure JD, TOF, C3) or refusal state differs, exact comparison.

| comparison | bodies that differ | of | one has a window, the other refuses | median abs dC3 (all pairs with a window in both) | max abs dC3 | median abs dC3 (differing pairs) | max (differing) |
|---|---|---|---|---|---|---|---|
| mask vs drop-best | ${vsBest.differ} | ${N} | ${vsBest.windowVsRefusal} | ${fmt(vsBest.medianAll)} | ${fmt(vsBest.maxAll)} | ${fmt(vsBest.medianDiffering)} | ${fmt(vsBest.maxDiffering)} |
| mask vs drop-touching | ${vsTouching.differ} | ${N} | ${vsTouching.windowVsRefusal} | ${fmt(vsTouching.medianAll)} | ${fmt(vsTouching.maxAll)} | ${fmt(vsTouching.medianDiffering)} | ${fmt(vsTouching.maxDiffering)} |

Bodies where the mask reports no supported window: ${noSupp} of ${N}.
Bodies where the filter hides at least one window: ${rows.filter((r) => r.hiddenWindowCount >= 1).length} of ${N}.

## Ten largest disagreements, mask vs drop-best (by abs dC3; refusal-vs-window rows rank first)

| body | kind | abs dC3 | mask (depJd,tof,c3) | drop-best |
|---|---|---|---|---|
${top(vsBest)}

## Ten largest disagreements, mask vs drop-touching

| body | kind | abs dC3 | mask (depJd,tof,c3) | drop-touching |
|---|---|---|---|---|
${top(vsTouching)}

Per-body rows: gap.tsv. Whether a method toggle is worth a Slice 21 candidate is decided at the Slice 21 charter with this report in hand (SLICE_20 SS9.11 item 3).
`;
fs.writeFileSync(path.join(here, 'REPORT.md'), report);
console.log(`gap: ${N} bodies, mask!=drop-best ${vsBest.differ}, mask!=drop-touching ${vsTouching.differ}, ${wallSeconds.toFixed(1)} s`);

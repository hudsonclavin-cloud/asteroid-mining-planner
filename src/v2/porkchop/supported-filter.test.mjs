import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// S20 Front C, Step 5: supported-windows filter core (DEC-20-6, "mask, then
// segment"), the two evidence-only methods, the readout filter, the paired
// return selection and the approved copy. Each test names the mutant it kills.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-supported-filter');
const neaFixturePath = path.join(repoRoot, 'tests', 'fixtures', 'v2', 'nea-catalog-slice9.json');
const horizonsFixturePath = path.join(repoRoot, 'src', 'v2', 'data', 'horizons-inner-solar-system-2026-2040.json');
const tierArtifactPath = path.join(repoRoot, 'docs', 'tier-sizing-per-body.json');

let modulesPromise = null;
function loadModules() {
  if (!modulesPromise) {
    fs.rmSync(tempOutDir, { recursive: true, force: true });
    fs.mkdirSync(tempOutDir, { recursive: true });
    const src = (p) => path.join(repoRoot, 'src', 'v2', p);
    const result = spawnSync(
      process.execPath,
      [
        path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
        '--pretty', 'false',
        '--outDir', tempOutDir,
        '--rootDir', path.join(repoRoot, 'src', 'v2'),
        '--module', 'NodeNext',
        '--target', 'ES2020',
        '--moduleResolution', 'NodeNext',
        '--isolatedModules', 'true',
        '--skipLibCheck', 'true',
        src('porkchop/supported-filter.ts'),
        src('porkchop/supported-filter-copy.ts'),
        src('porkchop/grid-compute.ts'),
        src('porkchop/support-boundary.ts'),
        src('porkchop/propagation-guard.ts'),
        src('porkchop/earth-index.ts'),
        src('core/propagators/keplerian.ts'),
        src('boundary/horizons.ts'),
        src('boundary/slice9-nea-catalog.ts'),
        src('app/solar-system/slice9-runtime-asteroids.ts'),
      ],
      { cwd: repoRoot, encoding: 'utf8' },
    );
    assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');
    const load = (rel) => import(pathToFileURL(path.join(tempOutDir, rel)).href);
    modulesPromise = Promise.all([
      load('porkchop/supported-filter.js'),
      load('porkchop/supported-filter-copy.js'),
      load('porkchop/segment-windows.js'),
      load('porkchop/segment-grid.js'),
      load('porkchop/grid-compute.js'),
      load('porkchop/support-boundary.js'),
      load('porkchop/propagation-guard.js'),
      load('porkchop/earth-index.js'),
      load('core/propagators/keplerian.js'),
      load('boundary/horizons.js'),
      load('boundary/slice9-nea-catalog.js'),
      load('app/solar-system/slice9-runtime-asteroids.js'),
    ]).then(([filter, copy, seg, grid, gridCompute, boundaryMod, guard, earthIdx, kep, horizons, slice9, runtime]) => ({
      ...filter, ...copy, ...seg, ...grid, ...gridCompute, ...boundaryMod, ...guard, ...earthIdx, ...kep, ...horizons, ...slice9, ...runtime,
    }));
  }
  return modulesPromise;
}

// Integer epochs so that arrival = depJD + tofDays is exact: arrival(depIdx, tofIdx) = 2461100 + depIdx + tofIdx.
const DEP_START = 2461000;
const TOF_MIN = 100;
const BASE_ARRIVAL = DEP_START + TOF_MIN;
const geometryFor = (nDep, nTof) => ({
  nDep, nTof, depStartJd: DEP_START, depCellDays: 1, tofMinDays: TOF_MIN, tofCellDays: 1,
});
const PARAMS = { thresholdMode: 'relative', deltaKm2S2: 5, absoluteKm2S2: 25, connectivity: 8, bMinCells: 2 };
const boundaryAt = (arrivalJd) => ({ encounterJd: arrivalJd, encounterDateLabel: '2028-09-12', encounterBody: '99942' });

/** Cells in grid-compute layout: index = depIdx * nTof + tofIdx. c3At(depIdx, tofIdx) may return null (a hole). */
function makeCells(nDep, nTof, c3At) {
  const cells = [];
  for (let depIdx = 0; depIdx < nDep; depIdx += 1) {
    for (let tofIdx = 0; tofIdx < nTof; tofIdx += 1) {
      const c3 = c3At(depIdx, tofIdx);
      cells.push(c3 === null
        ? { depJD: DEP_START + depIdx, tofDays: TOF_MIN + tofIdx, status: 'no_solution', M: 0, branches: [], selectedBranch: null }
        : {
            depJD: DEP_START + depIdx, tofDays: TOF_MIN + tofIdx, status: 'ok', M: 0,
            branches: [{ branch: 'single', converged: true, c3 }], selectedBranch: 0,
          });
    }
  }
  return cells;
}
const row = (values) => makeCells(values.length, 1, (depIdx) => values[depIdx]);

// Mutant killed: the mask comparing with `>` instead of `>=` (a cell arriving exactly on the encounter stays supported).
test('mask excludes a cell arriving exactly at the encounter (>=)', async () => {
  const m = await loadModules();
  const cells = row([1, 1, 1, 1]); // arrivals 2461100..2461103
  const out = m.segmentWithSupportFilter(cells, geometryFor(4, 1), PARAMS, boundaryAt(BASE_ARRIVAL + 2), true);
  assert.equal(out.filterApplied, true);
  assert.equal(out.filtered.practical.length, 1);
  assert.equal(out.filtered.practical[0].cellCount, 2, 'cells 2 and 3 (arrival 102 exactly at, and after) are holes');
  assert.equal(out.unfiltered.practical[0].cellCount, 4);
});

// Mutant killed: hiddenWindowCount measured on the filtered pass (it would be 0 here).
test('hidden window count comes from the UNFILTERED pass', async () => {
  const m = await loadModules();
  const cells = row([10, 9, 8, 7, 2, 1]);
  const out = m.segmentWithSupportFilter(cells, geometryFor(6, 1), PARAMS, boundaryAt(BASE_ARRIVAL + 4), true);
  assert.equal(out.unfiltered.bestPractical.c3, 1);
  assert.equal(out.hiddenWindowCount, 1, 'the unfiltered window {c3 2,1} has its argmin after the encounter');
  assert.equal(out.filtered.bestPractical.c3, 7, 'supported cells only: live min 7, threshold 12, window of four cells');
  assert.equal(out.filtered.practical[0].cellCount, 4);
  assert.equal(out.noSupportedWindow, false);
  assert.equal(out.supportedLiveMin, 7);
  assert.equal(out.unfilteredLiveMin, 1);
});

// Mutant killed: dropping a whole window that merely touches the boundary (that is method C, not the mask).
test('a window straddling the boundary keeps its supported part', async () => {
  const m = await loadModules();
  const cells = row([1, 1, 1, 1, 1, 1]);
  const out = m.segmentWithSupportFilter(cells, geometryFor(6, 1), PARAMS, boundaryAt(BASE_ARRIVAL + 3), true);
  assert.equal(out.hiddenWindowCount, 0, 'the argmin (earliest tie, cell 0) is supported');
  assert.equal(out.filtered.bestPractical.c3, 1);
  assert.equal(out.filtered.practical[0].cellCount, 3);
  assert.equal(out.noSupportedWindow, false);
});

// Mutant killed: threshold anchored on the unfiltered minimum (drop-best finds nothing; mask re-anchors and finds a window).
test('the relative threshold re-anchors on the supported minimum', async () => {
  const m = await loadModules();
  const cells = row([20, 20, 20, 1, 1, 1]); // global minimum 1 is unsupported; supported cells sit above 1 + 5
  const boundary = boundaryAt(BASE_ARRIVAL + 3);
  const masked = m.segmentWithSupportFilter(cells, geometryFor(6, 1), PARAMS, boundary, true);
  assert.equal(masked.filtered.threshold.valueKm2S2, 25, 'live minimum of the supported cells (20) + delta 5');
  assert.equal(masked.filtered.bestPractical.c3, 20);
  assert.equal(masked.filtered.practical[0].cellCount, 3);
  assert.equal(m.bestWindowDropUnsupportedBest(cells, geometryFor(6, 1), PARAMS, boundary), null,
    'drop-best keeps the old threshold (6), so only the unsupported window exists and it is dropped');
});

// Mutant killed: noSupportedWindow computed without the hidden-count condition, or with the filter off.
test('noSupportedWindow is true only with the filter on and at least one hidden window', async () => {
  const m = await loadModules();
  const allUnsupported = row([1, 1, 1, 1]);
  const boundary = boundaryAt(BASE_ARRIVAL); // every cell arrives at or after
  const on = m.segmentWithSupportFilter(allUnsupported, geometryFor(4, 1), PARAMS, boundary, true);
  assert.equal(on.filtered.bestPractical, null);
  assert.equal(on.hiddenWindowCount, 1);
  assert.equal(on.noSupportedWindow, true);
  assert.equal(on.supportedLiveMin, null);
  const off = m.segmentWithSupportFilter(allUnsupported, geometryFor(4, 1), PARAMS, boundary, false);
  assert.equal(off.noSupportedWindow, false, 'filter off is never a refusal');
  assert.equal(off.hiddenWindowCount, 1, 'the count is still reported for the C-3 line');
  assert.equal(off.filterApplied, false);
  // No window anywhere (all holes): hidden count 0, so never noSupportedWindow.
  const holes = m.segmentWithSupportFilter(row([null, null, null, null]), geometryFor(4, 1), PARAMS, boundary, true);
  assert.equal(holes.hiddenWindowCount, 0);
  assert.equal(holes.noSupportedWindow, false);
  // A single supported cell (breadth 1 < B_min) with nothing hidden: still not noSupportedWindow.
  const lone = m.segmentWithSupportFilter(row([1, null, null, null]), geometryFor(4, 1), PARAMS, boundaryAt(BASE_ARRIVAL + 10), true);
  assert.equal(lone.filtered.bestPractical, null);
  assert.equal(lone.noSupportedWindow, false);
});

// Mutant killed: any difference with no boundary, or with the filter off, from the base segmentation.
test('filter off, or no boundary (L2): identical to the base segmentation and nothing hidden', async () => {
  const m = await loadModules();
  const cells = row([20, 20, 20, 1, 1, 1]);
  const geometry = geometryFor(6, 1);
  const base = m.segmentWindows(m.toSegmentGrid(cells, geometry), PARAMS);
  for (const hide of [true, false]) {
    const l2 = m.segmentWithSupportFilter(cells, geometry, PARAMS, undefined, hide);
    assert.deepEqual(l2.filtered, base);
    assert.equal(l2.filtered, l2.unfiltered);
    assert.equal(l2.hiddenWindowCount, 0);
    assert.equal(l2.filterApplied, false);
    assert.equal(l2.noSupportedWindow, false);
    assert.equal(l2.supportedLiveMin, l2.unfilteredLiveMin);
  }
  const off = m.segmentWithSupportFilter(cells, geometry, PARAMS, boundaryAt(BASE_ARRIVAL + 3), false);
  assert.deepEqual(off.filtered, base);
  assert.equal(off.filtered, off.unfiltered);
  assert.equal(off.hiddenWindowCount, 1);
});

// Mutant killed: the mask reading geometry-derived epochs instead of the cell's own depJD and tofDays.
test('the mask uses each cell\'s own epochs, not the geometry', async () => {
  const m = await loadModules();
  const cells = row([1, 1, 1, 1]);
  const lying = { ...geometryFor(4, 1), depStartJd: DEP_START + 1000 }; // geometry says everything arrives far later
  const out = m.segmentWithSupportFilter(cells, lying, PARAMS, boundaryAt(BASE_ARRIVAL + 2), true);
  assert.equal(out.filtered.practical[0].cellCount, 2, 'the cells\' own epochs decide, so cells 2 and 3 are masked');
});

test('evidence method C (drop touching): own labelling agrees with segmentWindows when no window touches the boundary', async () => {
  const m = await loadModules();
  // Two separate windows (cells 0-1 and 4-5, hole at 2-3); boundary far beyond every arrival.
  const cells = row([1, 1, null, null, 2, 2]);
  const geometry = geometryFor(6, 1);
  const grid = m.toSegmentGrid(cells, geometry);
  const labelled = m.labelWindowsWithSupport(grid, PARAMS, new Uint8Array(6));
  const reference = m.segmentWindows(grid, PARAMS);
  assert.equal(labelled.length, reference.components.length);
  assert.equal(labelled.length, 2);
  assert.deepEqual(labelled.map((w) => [w.minC3, w.breadthCells, w.cellCount]), reference.components.map((w) => [w.minC3, w.breadthCells, w.cellCount]));
  const none = m.bestWindowDropTouching(cells, geometry, PARAMS, boundaryAt(BASE_ARRIVAL + 50));
  assert.equal(none.c3, 1);
  // Touching: the boundary cuts the better window (cells 0-1); the other (cells 4-5) is entirely after it.
  const touching = m.bestWindowDropTouching(cells, geometry, PARAMS, boundaryAt(BASE_ARRIVAL + 1));
  assert.equal(touching, null, 'both windows have a member arriving at or after the boundary');
  const partlyAfter = m.bestWindowDropTouching(cells, geometry, PARAMS, boundaryAt(BASE_ARRIVAL + 4));
  assert.equal(partlyAfter.c3, 1, 'window {0,1} is entirely before the boundary and survives; {4,5} is dropped');
});

test('evidence methods disagree with the mask where the dispatch says they should', async () => {
  const m = await loadModules();
  const cells = row([1, 1, 1, 1, 1, 1]);
  const geometry = geometryFor(6, 1);
  const boundary = boundaryAt(BASE_ARRIVAL + 3);
  const mask = m.segmentWithSupportFilter(cells, geometry, PARAMS, boundary, true).filtered.bestPractical;
  assert.equal(mask.c3, 1);
  assert.equal(m.bestWindowDropTouching(cells, geometry, PARAMS, boundary), null, 'touching window dropped');
  assert.equal(m.bestWindowDropUnsupportedBest(cells, geometry, PARAMS, boundary).c3, 1, 'argmin is supported, so it is kept');
});

// ---- readouts ----
const readoutCell = (arrival, status = 'ok') => ({ depJD: arrival - 150, tofDays: 150, status, selectedBranch: status === 'ok' ? 0 : null });

// Mutant killed: edge `>` instead of `>=`; the count taken after filtering; the filter-off count lost.
test('readout filter: >= edge, hidden count from solvable cells, count kept with the filter off', async () => {
  const m = await loadModules();
  const boundary = boundaryAt(1000);
  const cells = [readoutCell(999), readoutCell(1000), readoutCell(1500), readoutCell(1600, 'no_solution')];
  const on = m.filterCellsForReadouts(cells, boundary, true);
  assert.deepEqual(on.cells, [cells[0]], 'every cell arriving at or after the encounter leaves the ranked readouts');
  assert.equal(on.hiddenSolvableCellCount, 2, 'only solvable cells count');
  assert.equal(on.noPreDateCell, false);
  assert.equal(on.noPreDateSolution, false, 'cell 0 (arrival 999) is pre-date AND solved');
  const off = m.filterCellsForReadouts(cells, boundary, false);
  assert.equal(off.cells, cells);
  assert.equal(off.hiddenSolvableCellCount, 2);
  assert.equal(off.noPreDateCell, false);
  assert.equal(off.noPreDateSolution, false);
  // Literal C-6: every cell in the grid (both of them) arrives at/after the encounter.
  const none = m.filterCellsForReadouts([readoutCell(1000), readoutCell(1100)], boundary, true);
  assert.equal(none.noPreDateCell, true);
  assert.equal(none.noPreDateSolution, false, 'anyPreDateCell is false, so noPreDateSolution does not also fire');
  assert.equal(none.hiddenSolvableCellCount, 2);
  const l2 = m.filterCellsForReadouts(cells, undefined, true);
  assert.equal(l2.cells, cells);
  assert.equal(l2.hiddenSolvableCellCount, 0);
  assert.equal(l2.noPreDateCell, false);
  assert.equal(l2.noPreDateSolution, false);
  // G-2 fix regression (synthetic): the grid's only cell is post-date and
  // unsolvable. anyPreDateCell is computed over EVERY cell regardless of
  // solvability, so this is still, literally, "no cell arrives before the
  // date" — noPreDateCell must be true. The OLD `noSupportedCell` definition
  // (keyed on hiddenSolvableCellCount, a SOLVABLE-only count) returned false
  // here, because there was no solvable-and-hidden cell to count — even
  // though the grid plainly has zero pre-date cells.
  const noSolvable = m.filterCellsForReadouts([readoutCell(1100, 'no_solution')], boundary, true);
  assert.equal(noSolvable.noPreDateCell, true, 'G-2: literally no cell in this one-cell grid arrives before the date');
  assert.equal(noSolvable.noPreDateSolution, false);
  assert.equal(noSolvable.hiddenSolvableCellCount, 0);
});

// Mutant killed: G-2's actual bug — noPreDateSolution computed from a global
// solvable-count (which would stay 0 >= 1 false, or conflate with noPreDateCell)
// instead of restricting "no solution" to the PRE-DATE cells specifically.
test('G-2 fix: cells arrive before the date but none of them solved — noPreDateSolution fires, noPreDateCell does not', async () => {
  const m = await loadModules();
  const boundary = boundaryAt(1000);
  // cell 0: arrival 999, pre-date, UNSOLVABLE (Lambert non-convergence, 'no_solution').
  // cells 1,2: arrival 1000/1500, post-date, solvable (so hiddenSolvableCellCount > 0,
  // which is exactly what made the OLD `hidden >= 1 && supportedSolvable === 0` guard
  // ALSO fire here — but under the OLD single-notice wiring this would still render
  // C-6's "No cell in this grid arrives before {date}", which is FALSE: cell 0 does
  // arrive before the date; it simply never solved).
  const cells = [readoutCell(999, 'no_solution'), readoutCell(1000), readoutCell(1500)];
  const result = m.filterCellsForReadouts(cells, boundary, true);
  assert.equal(result.hiddenSolvableCellCount, 2, 'cells 1 and 2 are solvable and after the date');
  assert.equal(result.noPreDateCell, false, 'cell 0 does arrive before the date (G-2: must not claim otherwise)');
  assert.equal(result.noPreDateSolution, true, 'no pre-date cell solved');
});

// Mutant killed: re-derived from the real production pipeline (not copied from the
// audit) — S20_FRONT_C_FIX_ROUND2_2026-12-03 Step 2 STOP gate (c). Body 1620, M=1,
// the full porkchop-page grid (731-day departure span read from grid-span.ts, 20000
// cells read from app/porkchop/main.ts's own GRID_PARAMS, boundary read from the
// committed tier artifact): 4 cells arrive before the 2026-08-12 Earth encounter and
// ALL FOUR are Lambert non-convergent (0 solved); 15930 of the 19996 post-date cells
// ARE solvable. Verified independently of the audit's own number and of Nova's
// check-f2.mjs script (which checked solvableCount === 0 over the WHOLE grid — 15930,
// nonzero — and so would have called this "not a genuine case"; the real condition is
// about the 4 PRE-DATE cells specifically, not the grid's solvable count overall).
test('G-2 fix, re-derived on real data: body 1620, M=1 — 4 pre-date cells, 0 solved, 15930 solved post-date', async () => {
  const m = await loadModules();
  const tierArtifact = JSON.parse(fs.readFileSync(tierArtifactPath, 'utf8'));
  const record = tierArtifact.records['1620'];
  assert.equal(record.tier, 'L1');
  const boundary = m.supportBoundaryFor(record);
  assert.ok(boundary, '1620 has a support boundary in the tier artifact');

  const catalog = m.ingestSlice9Fixture(JSON.parse(fs.readFileSync(neaFixturePath, 'utf8')));
  const body1620 = Object.values(catalog.asteroids).map((b) => m.normalizeSlice9BodyForRuntime(b)).find((b) => b.designation === '1620');
  assert.ok(body1620, '1620 is in the catalog fixture');
  const earthSeries = m.ingestSlice2Fixture(JSON.parse(fs.readFileSync(horizonsFixturePath, 'utf8'))).earth.map((s) => s.state);
  const J2000 = 2451545;
  const jdTdb = (utc) => J2000 + (Date.parse(`${utc}T00:00:00Z`) / 1000 - 946_728_000 + 69.184) / 86400;

  // Grid params read from the porkchop page's own production source, not retyped.
  const porkchopMainSource = fs.readFileSync(path.join(repoRoot, 'src', 'v2', 'app', 'porkchop', 'main.ts'), 'utf8');
  const grab = (re, label) => {
    const match = re.exec(porkchopMainSource);
    assert.ok(match, `could not read ${label} from app/porkchop/main.ts`);
    return match[1];
  };
  const nDep = Number(grab(/nDep:\s*(\d+),/, 'nDep'));
  const nTof = Number(grab(/nTof:\s*(\d+),/, 'nTof'));
  const tofMinDays = Number(grab(/tofMinDays:\s*([\d.]+),/, 'tofMinDays'));
  const tofMaxDays = Number(grab(/tofMaxDays:\s*([\d.]+),/, 'tofMaxDays'));
  const gridSpanSource = fs.readFileSync(path.join(repoRoot, 'src', 'v2', 'porkchop', 'grid-span.ts'), 'utf8');
  const depStartUtc = /PORKCHOP_DEPARTURE_START_UTC = '([^']+)'/.exec(gridSpanSource)[1];
  const depEndUtc = /PORKCHOP_DEPARTURE_END_UTC = '([^']+)'/.exec(gridSpanSource)[1];
  const depStartJdTdb = jdTdb(depStartUtc);
  const depEndJdTdb = jdTdb(depEndUtc);
  const depCellDays = (depEndJdTdb - depStartJdTdb) / (nDep - 1);
  const tofCellDays = (tofMaxDays - tofMinDays) / (nTof - 1);
  const geometry = { nDep, nTof, depStartJd: depStartJdTdb, depCellDays, tofMinDays, tofCellDays };
  const gridParams = { depStartJD: depStartJdTdb, depEndJD: depEndJdTdb, tofMinDays, tofMaxDays, nDep, nTof };
  void geometry; // computePorkchopGrid takes gridParams directly; geometry kept for clarity/parity with other tests.

  const deps = {
    getEarthStateAtTdbSeconds: (s) => m.interpolateIndexedBodyStateSeries('earth', earthSeries, s),
    propagateTargetStateAtTdbSeconds: (el, s) => m.propagateKeplerianStateVectors(el, s),
  };
  const gridM1 = m.computePorkchopGrid(body1620.elements, gridParams, 1, deps);
  assert.equal(gridM1.cells.length, 20000);

  // Independent re-derivation of the pre-date/solved breakdown, from the cells
  // themselves — not from filterCellsForReadouts, so this is a cross-check, not
  // a tautology.
  let preDate = 0;
  let preDateSolved = 0;
  let postDateSolved = 0;
  for (const cell of gridM1.cells) {
    const isPreDate = !m.isArrivalAfterEncounter(cell, boundary);
    const solved = cell.status === 'ok' && cell.selectedBranch !== null;
    if (isPreDate) { preDate += 1; if (solved) preDateSolved += 1; }
    else if (solved) postDateSolved += 1;
  }
  assert.equal(preDate, 4, 'cross-check: 4 cells arrive before the 2026-08-12 encounter');
  assert.equal(preDateSolved, 0, 'cross-check: none of the 4 pre-date cells solved (Lambert non-convergence)');
  assert.equal(postDateSolved, 15930, 'cross-check: 15930 of the post-date cells solved');

  const result = m.filterCellsForReadouts(gridM1.cells, boundary, true);
  assert.equal(result.hiddenSolvableCellCount, 15930);
  assert.equal(result.noPreDateCell, false, 'G-2: 4 cells DO arrive before the date — the old code would have hidden this');
  assert.equal(result.noPreDateSolution, true, 'G-2: but none of them solved, so C-13 (not C-6) is the true sentence here');
});

// ---- paired return ----
let departureCounter = 0;
const branch = (over = {}) => ({
  converged: true, refusalReason: undefined, vInfAsteroidDepartureKmps: 5, M: 0,
  asteroidDepartureTdbSeconds: 1000, departureAfterSupport: false, ...over,
});
const rcell = (branches, over = {}) => ({ status: 'ok', tofDays: 400, branches, ...over });
const rgrid = (cells, earthSpanRefusedCount = 0) => ({ cells, earthSpanRefusedCount });

// Mutants killed: tie-break order changed (M, then earlier departure, then shorter TOF) or speed compared with <=.
test('paired return: minimum speed, ties to lower M, then earlier departure, then shorter TOF', async () => {
  const m = await loadModules();
  const pick = (cells) => m.selectPairedReturn([rgrid(cells)], false);
  assert.equal(pick([rcell([branch({ vInfAsteroidDepartureKmps: 4 }), branch({ vInfAsteroidDepartureKmps: 3 })])]).branchIndex, 1);
  assert.equal(pick([rcell([branch({ M: 1 })]), rcell([branch({ M: 0 })])]).cellIndex, 1, 'equal speed: lower M wins');
  assert.equal(pick([rcell([branch({ asteroidDepartureTdbSeconds: 2000 })]), rcell([branch({ asteroidDepartureTdbSeconds: 1000 })])]).cellIndex, 1, 'then earlier departure');
  assert.equal(pick([rcell([branch()], { tofDays: 500 }), rcell([branch()], { tofDays: 400 })]).cellIndex, 1, 'then shorter TOF');
  assert.equal(pick([rcell([branch()]), rcell([branch()])]).cellIndex, 0, 'a full tie keeps the first');
  const twoGrids = m.selectPairedReturn([rgrid([rcell([branch({ M: 1 })])]), rgrid([rcell([branch({ M: 0 })])])], false);
  assert.equal(twoGrids.gridIndex, 1);
  void departureCounter;
});

// Mutant killed: flagged or unconverged branches becoming selectable.
test('paired return: refused and unconverged branches are never selected; through-sun cells are counted', async () => {
  const m = await loadModules();
  const grid = rgrid([
    rcell([branch({ vInfAsteroidDepartureKmps: 1, refusalReason: 'through-sun' })], { status: 'through-sun' }),
    rcell([branch({ vInfAsteroidDepartureKmps: 2, converged: false })], { status: 'stall' }),
    rcell([branch({ vInfAsteroidDepartureKmps: 9 })]),
  ], 3);
  const out = m.selectPairedReturn([grid], true);
  assert.equal(out.kind, 'selected');
  assert.equal(out.cellIndex, 2);
  assert.equal(out.throughSunCount, 1);
  assert.equal(out.earthSpanRefusedCount, 3);
});

// Mutants killed: hidden count per branch instead of per cell; counting a cell with a supported alternative; filter not applied.
test('paired return: filter on hides departures after support, counting once per cell', async () => {
  const m = await loadModules();
  const after = (speed) => branch({ vInfAsteroidDepartureKmps: speed, departureAfterSupport: true });
  const grid = rgrid([
    rcell([after(1), after(1.5)]), // both selectable branches hidden: counts ONCE
    rcell([after(2), branch({ vInfAsteroidDepartureKmps: 8 })]), // a supported alternative remains: not counted
    rcell([after(3)]),
  ]);
  const on = m.selectPairedReturn([grid], true);
  assert.equal(on.kind, 'selected');
  assert.equal(on.cellIndex, 1);
  assert.equal(on.branchIndex, 1);
  assert.equal(on.hiddenCount, 2, 'cells 0 and 2');
  const off = m.selectPairedReturn([grid], false);
  assert.equal(off.cellIndex, 0, 'filter off: the cheapest branch wins even after support');
  assert.equal(off.hiddenCount, 2, 'the would-hide count is still reported');
  const allAfter = m.selectPairedReturn([rgrid([rcell([after(1)]), rcell([after(2)])], 4)], true);
  assert.deepEqual(allAfter, { kind: 'no-supported', hiddenCount: 2, earthSpanRefusedCount: 4 });
  const noBoundary = m.selectPairedReturn([rgrid([rcell([branch({ departureAfterSupport: null, vInfAsteroidDepartureKmps: 3 })])])], true);
  assert.equal(noBoundary.kind, 'selected');
  assert.equal(noBoundary.hiddenCount, 0);
});

test('paired return: all-earth-span, none-converged, and the earth-span sum over grids', async () => {
  const m = await loadModules();
  const span = () => rcell([], { status: 'earth-span' });
  assert.deepEqual(m.selectPairedReturn([rgrid([span(), span()], 2)], true), { kind: 'all-earth-span', earthSpanRefusedCount: 2 });
  assert.deepEqual(m.selectPairedReturn([rgrid([span(), rcell([branch({ converged: false })], { status: 'stall' })], 1)], true),
    { kind: 'none-converged', earthSpanRefusedCount: 1 });
  assert.deepEqual(m.selectPairedReturn([], true), { kind: 'none-converged', earthSpanRefusedCount: 0 });
  assert.equal(m.selectPairedReturn([rgrid([rcell([branch()])], 2), rgrid([span()], 5)], true).earthSpanRefusedCount, 7);
});

// Mutant killed (C-1 fix, S20_FRONT_C_FIX_ROUND2_2026-12-03 addendum, Hudson's
// ruling): a window hidden by breadth-collapse (its own argmin cell arrives BEFORE
// the boundary, but part of its component is masked away, shrinking the remnant
// below bMinCells) still reaches the C-1 (hiddenWindowsNotice) code path — not just
// C-2 — because a supported window (a separate, wholly-pre-boundary component)
// survives, so noSupportedWindow is false and app/compare/main.ts's hiddenNotice
// condition (filterApplied && !noSupportedWindow && hiddenWindows >= 1) is the one
// that fires. Asserts the rendered notice uses the new generic wording, not an
// "arrives after" claim.
test('C-1 breadth-collapse: hidden window with a SUPPORTED argmin, alongside a surviving window', async () => {
  const m = await loadModules();
  // depIdx 0-3: window A, c3 3 each, fully before the boundary, survives masking.
  // depIdx 4: separator (c3 far above any threshold).
  // depIdx 5-6: window B, argmin at depIdx 5 (c3 5, supported — arrival < boundary);
  // depIdx 6 (c3 6) arrives at/after the boundary and is masked, leaving a
  // breadth-1 remnant at depIdx 5 alone — below bMinCells (2) — so window B is
  // hidden even though its own argmin cell was never itself unsupported.
  // depIdx 7: separator.
  const cells = row([3, 3, 3, 3, 1000, 5, 6, 1000]);
  const boundary = boundaryAt(BASE_ARRIVAL + 6); // masks depIdx >= 6
  const out = m.segmentWithSupportFilter(cells, geometryFor(8, 1), PARAMS, boundary, true);
  assert.equal(out.unfiltered.practical.length, 2, 'window A (depIdx 0-3) and window B (depIdx 5-6)');
  assert.equal(out.filtered.bestPractical.c3, 3, 'window A survives masking intact');
  assert.equal(out.filtered.practical.length, 1, 'window B\'s remnant (depIdx 5 alone) is below bMinCells');
  assert.equal(out.hiddenWindowCount, 1, 'window B is hidden by breadth-collapse, not by its own argmin arriving after the boundary');
  assert.equal(out.noSupportedWindow, false, 'window A survives, so this is the C-1 path, not C-2');
  const notice = m.hiddenWindowsNotice(out.hiddenWindowCount, out.unfilteredPracticalWindowCount, '2028-09-12', 'Earth');
  const dash = String.fromCharCode(0x2014);
  assert.deepEqual(notice, { text: `1 of the 2 windows that qualify without the filter has its best transfer (departure date and flight time) in no window that qualifies once arrivals at or after the 2028-09-12 Earth encounter are excluded ${dash} `, control: 'turn off the filter' },
    'one clause for both reasons: no "arrives after" claim about a window whose argmin was never itself unsupported');
});

// ---- copy (C-1 .. C-7), singular and plural ----
test('approved copy: C-1..C-7 verbatim with the U+2014 dash, singular and plural', async () => {
  const m = await loadModules();
  const dash = String.fromCharCode(0x2014);
  // Round 5 wording (S20_FRONT_C_FIX_ROUND5_2026-12-04); C-1 and C-3 as reworded in
  // Round 6. A Venus boundary on some strings so a hard-coded body name cannot pass.
  const X = 'arrivals at or after the 2028-09-12 Earth encounter';
  const V = 'arrivals at or after the 2026-06-01 Venus encounter';
  assert.deepEqual(m.hiddenWindowsNotice(3, 5, '2028-09-12', 'Earth'), { text: `3 of the 5 windows that qualify without the filter have their best transfer (departure date and flight time) in no window that qualifies once ${X} are excluded ${dash} `, control: 'turn off the filter' });
  assert.deepEqual(m.hiddenWindowsNotice(1, 2, '2026-06-01', 'Venus'), { text: `1 of the 2 windows that qualify without the filter has its best transfer (departure date and flight time) in no window that qualifies once ${V} are excluded ${dash} `, control: 'turn off the filter' });
  assert.deepEqual(m.noSupportedWindowNotice(2, '2028-09-12', 'Earth'), { text: `No window qualifies once ${X} are excluded; 2 windows qualify without the filter ${dash} `, control: 'turn off the filter' });
  assert.deepEqual(m.noSupportedWindowNotice(1, '2026-06-01', 'Venus'), { text: `No window qualifies once ${V} are excluded; 1 window qualifies without the filter ${dash} `, control: 'turn off the filter' });
  assert.deepEqual(m.shownUnsupportedWindowsNotice(4, '2028-09-12', 'Earth'), { text: `With the filter on, 4 of these windows would have their best transfer (departure date and flight time) in no qualifying window, because ${X} are excluded ${dash} `, control: 'turn on the filter' });
  assert.deepEqual(m.shownUnsupportedWindowsNotice(1, '2026-06-01', 'Venus'), { text: `With the filter on, 1 of these windows would have its best transfer (departure date and flight time) in no qualifying window, because ${V} are excluded ${dash} `, control: 'turn on the filter' });
  assert.equal(m.lowestSupportedC3Line('12.34', '200 x 100', '2028-09-12', 'Earth'), 'lowest supported C3 12.34 (200 x 100); cells arriving at or after the 2028-09-12 Earth encounter are excluded');
  assert.deepEqual(m.hiddenCellsNotice(5, '2028-09-12', 'Earth'), { text: `5 solved cells hidden from these extremes: they arrive at or after the 2028-09-12 Earth encounter ${dash} `, control: 'show them' });
  assert.deepEqual(m.hiddenCellsNotice(1, '2026-06-01', 'Venus'), { text: `1 solved cell hidden from these extremes: it arrives at or after the 2026-06-01 Venus encounter ${dash} `, control: 'show it' });
  assert.deepEqual(m.noSupportedCellNotice(9, 6, '2028-09-12', 'Earth'), { text: `No cell in this grid arrives before the 2028-09-12 Earth encounter; the filter hides all 9 cells, 6 of them solved ${dash} `, control: 'turn off the filter' });
  assert.deepEqual(m.noSupportedCellNotice(1, 1, '2026-06-01', 'Venus'), { text: `No cell in this grid arrives before the 2026-06-01 Venus encounter; the filter hides all 1 cell, 1 of them solved ${dash} `, control: 'turn off the filter' });
  assert.deepEqual(m.shownUnsupportedCellsNotice(7, '2028-09-12', 'Earth'), { text: `Showing 7 solved cells that arrive at or after the 2028-09-12 Earth encounter ${dash} `, control: 'hide them' });
  assert.deepEqual(m.shownUnsupportedCellsNotice(1, '2026-06-01', 'Venus'), { text: `Showing 1 solved cell that arrives at or after the 2026-06-01 Venus encounter ${dash} `, control: 'hide it' });
  assert.equal(m.THROUGH_SUN_STATUS_TOKEN, 'through-sun');
  assert.equal(m.THROUGH_SUN_REFUSAL_COPY, 'Refused: every solution for this cell flies through the Sun (perihelion below one solar radius).');
  // C-13 (G-2 fix addendum): no count in the sentence (see the function's own doc comment).
  assert.deepEqual(m.noPreDateSolutionNotice('2028-09-12', 'Earth'), { text: `No cell arriving before the 2028-09-12 Earth encounter has a solution ${dash} `, control: 'turn off the filter' });
});

// S20-FRONT-C-TAIL-2026-12-06-A, Step 1: T (unfilteredPracticalWindowCount), the total C-1 names.
// Mutant killed: T taken from the FILTERED segmentation (here 1, not 2); T replaced by the
// hidden count n (here 1, not 2).
test('T is the UNFILTERED practical window count, not the filtered one and not n', async () => {
  const m = await loadModules();
  // The breadth-collapse grid of the C-1 test above: two unfiltered windows, one survives masking.
  const cells = row([3, 3, 3, 3, 1000, 5, 6, 1000]);
  const boundary = boundaryAt(BASE_ARRIVAL + 6);
  for (const hide of [true, false]) {
    const out = m.segmentWithSupportFilter(cells, geometryFor(8, 1), PARAMS, boundary, hide);
    assert.equal(out.unfilteredPracticalWindowCount, 2, `filter ${hide ? 'on' : 'off'}: both windows qualify without the filter`);
    assert.equal(out.unfilteredPracticalWindowCount, out.unfiltered.practical.length);
    assert.equal(out.hiddenWindowCount, 1);
  }
  const on = m.segmentWithSupportFilter(cells, geometryFor(8, 1), PARAMS, boundary, true);
  assert.equal(on.filtered.practical.length, 1, 'setup: the filtered pass has fewer windows than the unfiltered one');
  assert.ok(on.unfilteredPracticalWindowCount > on.hiddenWindowCount, 'setup: T > n, the first row of the C-1 table');
});

// Mutant killed: T computed from anything but the same unfiltered list the hidden count loops over
// (T < n would be possible), or reported as 0 with no boundary.
test('T >= n always; T = n in the C-2 state; T is reported with no boundary', async () => {
  const m = await loadModules();
  // C-2 state: two unfiltered windows, every cell arrives at or after the encounter.
  const two = row([3, 3, 3, 3, 1000, 5, 5, 1000]);
  const c2 = m.segmentWithSupportFilter(two, geometryFor(8, 1), PARAMS, boundaryAt(BASE_ARRIVAL), true);
  assert.equal(c2.noSupportedWindow, true, 'setup: the C-2 state');
  assert.equal(c2.hiddenWindowCount, 2);
  assert.equal(c2.unfilteredPracticalWindowCount, c2.hiddenWindowCount, 'C-2 says "N windows qualify without the filter": T equals N');
  // Whatever the grid, n never exceeds T.
  for (const [values, at] of [[[10, 9, 8, 7, 2, 1], 4], [[1, 1, 1, 1, 1, 1], 3], [[20, 20, 20, 1, 1, 1], 3], [[3, 3, 3, 3, 1000, 5, 6, 1000], 6]]) {
    const out = m.segmentWithSupportFilter(row(values), geometryFor(values.length, 1), PARAMS, boundaryAt(BASE_ARRIVAL + at), true);
    assert.ok(out.hiddenWindowCount <= out.unfilteredPracticalWindowCount, JSON.stringify(values));
  }
  // No boundary (L2): nothing is hidden, T still reports the windows that qualify.
  const l2 = m.segmentWithSupportFilter(row([20, 20, 20, 1, 1, 1]), geometryFor(6, 1), PARAMS, undefined, true);
  assert.equal(l2.hiddenWindowCount, 0);
  assert.equal(l2.unfilteredPracticalWindowCount, l2.unfiltered.practical.length);
});

// Mutant killed: the table collapsed to the old two-way singular/plural split, or the all-case
// keyed on n === 1 alone.
test('hiddenWindowsNotice: the four cases of the C-1 table, verbatim', async () => {
  const m = await loadModules();
  const dash = String.fromCharCode(0x2014);
  const X = 'arrivals at or after the 2028-09-12 Earth encounter';
  const tail = `best transfer (departure date and flight time) in no window that qualifies once ${X} are excluded ${dash} `;
  const text = (n, t) => m.hiddenWindowsNotice(n, t, '2028-09-12', 'Earth').text;
  assert.equal(text(11, 16), `11 of the 16 windows that qualify without the filter have their ${tail}`);
  assert.equal(text(1, 16), `1 of the 16 windows that qualify without the filter has its ${tail}`);
  assert.equal(text(5, 5), `All 5 windows that qualify without the filter have their ${tail}`);
  assert.equal(text(1, 1), `The 1 window that qualifies without the filter has its ${tail}`);
  assert.equal(m.hiddenWindowsNotice(2, 3, '2028-09-12', 'Earth').control, 'turn off the filter');
});

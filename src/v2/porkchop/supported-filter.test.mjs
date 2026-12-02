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

let modulesPromise = null;
function loadModules() {
  if (!modulesPromise) {
    fs.rmSync(tempOutDir, { recursive: true, force: true });
    fs.mkdirSync(tempOutDir, { recursive: true });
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
        path.join(repoRoot, 'src', 'v2', 'porkchop', 'supported-filter.ts'),
        path.join(repoRoot, 'src', 'v2', 'porkchop', 'supported-filter-copy.ts'),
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
    ]).then(([filter, copy, seg, grid]) => ({ ...filter, ...copy, ...seg, ...grid }));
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
  assert.equal(on.noSupportedCell, false);
  const off = m.filterCellsForReadouts(cells, boundary, false);
  assert.equal(off.cells, cells);
  assert.equal(off.hiddenSolvableCellCount, 2);
  assert.equal(off.noSupportedCell, false);
  const none = m.filterCellsForReadouts([readoutCell(1000), readoutCell(1100)], boundary, true);
  assert.equal(none.noSupportedCell, true);
  assert.equal(none.hiddenSolvableCellCount, 2);
  const l2 = m.filterCellsForReadouts(cells, undefined, true);
  assert.equal(l2.cells, cells);
  assert.equal(l2.hiddenSolvableCellCount, 0);
  assert.equal(l2.noSupportedCell, false);
  const noSolvable = m.filterCellsForReadouts([readoutCell(1100, 'no_solution')], boundary, true);
  assert.equal(noSolvable.noSupportedCell, false, 'nothing solvable was hidden, so this is not a no-supported state');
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

// ---- copy (C-1 .. C-7), singular and plural ----
test('approved copy: C-1..C-7 verbatim with the U+2014 dash, singular and plural', async () => {
  const m = await loadModules();
  const dash = String.fromCharCode(0x2014);
  assert.deepEqual(m.hiddenWindowsNotice(3), { text: `3 windows hidden: they arrive after the date Aster can vouch for this orbit ${dash} `, control: 'show them' });
  assert.deepEqual(m.hiddenWindowsNotice(1), { text: `1 window hidden: it arrives after the date Aster can vouch for this orbit ${dash} `, control: 'show it' });
  assert.deepEqual(m.noSupportedWindowNotice(2, '2028-09-12'), { text: `No window in this grid arrives before 2028-09-12; 2 unsupported windows are hidden ${dash} `, control: 'show them' });
  assert.deepEqual(m.noSupportedWindowNotice(1, '2028-09-12'), { text: `No window in this grid arrives before 2028-09-12; 1 unsupported window is hidden ${dash} `, control: 'show it' });
  assert.deepEqual(m.shownUnsupportedWindowsNotice(4), { text: `Showing 4 windows that arrive after the date Aster can vouch for this orbit ${dash} `, control: 'hide them' });
  assert.deepEqual(m.shownUnsupportedWindowsNotice(1), { text: `Showing 1 window that arrives after the date Aster can vouch for this orbit ${dash} `, control: 'hide it' });
  assert.equal(m.lowestSupportedC3Line('12.34', '200 x 100', '2028-09-12'), 'lowest supported C3 12.34 (200 x 100); cells arriving on or after 2028-09-12 are excluded');
  assert.deepEqual(m.hiddenCellsNotice(5), { text: `5 cells hidden from these extremes: they arrive after the date Aster can vouch for this orbit ${dash} `, control: 'show them' });
  assert.deepEqual(m.hiddenCellsNotice(1), { text: `1 cell hidden from these extremes: it arrives after the date Aster can vouch for this orbit ${dash} `, control: 'show it' });
  assert.deepEqual(m.noSupportedCellNotice(6, '2028-09-12'), { text: `No cell in this grid arrives before 2028-09-12; 6 unsupported cells are hidden ${dash} `, control: 'show them' });
  assert.deepEqual(m.noSupportedCellNotice(1, '2028-09-12'), { text: `No cell in this grid arrives before 2028-09-12; 1 unsupported cell is hidden ${dash} `, control: 'show it' });
  assert.deepEqual(m.shownUnsupportedCellsNotice(7), { text: `Showing 7 cells that arrive after the date Aster can vouch for this orbit ${dash} `, control: 'hide them' });
  assert.deepEqual(m.shownUnsupportedCellsNotice(1), { text: `Showing 1 cell that arrives after the date Aster can vouch for this orbit ${dash} `, control: 'hide it' });
  assert.equal(m.THROUGH_SUN_STATUS_TOKEN, 'through-sun');
  assert.equal(m.THROUGH_SUN_REFUSAL_COPY, 'Refused: every solution for this cell flies through the Sun (perihelion below one solar radius).');
});

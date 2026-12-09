import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// S20 Front D step 1: the one shared derivation of the DEC-20-1 paired-return record.
// Synthetic cells with the real selectPairedReturn: the point is the conversion, not the kernel.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-paired-return-view');

let modulesPromise = null;

function compile() {
  fs.rmSync(tempOutDir, { recursive: true, force: true });
  fs.mkdirSync(tempOutDir, { recursive: true });
  const result = spawnSync(process.execPath, [
    path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
    '--pretty', 'false', '--outDir', tempOutDir, '--rootDir', path.join(repoRoot, 'src', 'v2'),
    '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext',
    '--isolatedModules', 'true', '--skipLibCheck', 'true',
    path.join(repoRoot, 'src', 'v2', 'porkchop', 'paired-return-view.ts'),
    path.join(repoRoot, 'src', 'v2', 'porkchop', 'supported-filter.ts'),
  ], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');
}

function loadModules() {
  modulesPromise ??= (async () => {
    compile();
    const [view, filter, entry] = await Promise.all([
      import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'paired-return-view.js')).href),
      import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'supported-filter.js')).href),
      import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'entry-speed.js')).href),
    ]);
    return { ...view, ...filter, ...entry };
  })();
  return modulesPromise;
}

function branch(overrides = {}) {
  return {
    branch: 'single',
    converged: true,
    asteroidDepartureTdbSeconds: 1000,
    earthArrivalTdbSeconds: 5000,
    vInfE: [3, 0, 4],
    vInfEKmps: 5,
    arrivalC3: 25,
    vInfAsteroidDeparture: [1, 0, 0],
    vInfAsteroidDepartureKmps: 1,
    v1: [1, 2, 3],
    v2: [4, 5, 6],
    M: 0,
    muKm3S2: 1.32712440018e11,
    arrivalDeclinationDeg: 53.13,
    elementProvenance: null,
    tier: 'L1',
    notSupplied: ['elementProvenance'],
    departureAfterSupport: false,
    notEvaluated: { bPlane: null, entryFlightPathAngle: null, entryLocation: null, atmosphereRelativeEntrySpeed: null, earthMoonCapture: null, catchFeasibility: null },
    ...overrides,
  };
}

function cell(overrides = {}) {
  return {
    depJD: 2460000.5,
    tofDays: 300,
    status: 'ok',
    M: 0,
    asteroidDepartureTdbSeconds: 1000,
    earthArrivalTdbSeconds: 5000,
    branches: [branch()],
    selectedBranch: 0,
    ...overrides,
  };
}

const grid = (cells, earthSpanRefusedCount = 0) => ({ cells, earthSpanRefusedCount });
const META = { label: 'grid-meta' };

test('selected: cell, branch, entry screen and model-B control dv come from the selected cell', async () => {
  const m = await loadModules();
  const grids = [grid([cell()])];
  const selection = m.selectPairedReturn(grids, false);
  assert.equal(selection.kind, 'selected');
  const derived = m.derivePairedReturn(selection, grids, META);
  assert.deepEqual(derived.cell, {
    depJD: 2460000.5, tofDays: 300, asteroidDepartureTdbSeconds: 1000, earthArrivalTdbSeconds: 5000,
  });
  assert.equal(derived.branch, grids[0].cells[0].branches[0]);
  assert.deepEqual(derived.entry.screen, m.screenEntrySpeed(5));
  assert.equal(derived.entry.controlDvModelBKmps, m.entryControlDvModelBKmps(5));
  assert.equal(derived.grid, META);
});

test('the selection and its counts pass through unchanged, throughSunCount included', async () => {
  const m = await loadModules();
  const grids = [grid([
    cell({ status: 'through-sun', branches: [], selectedBranch: null }),
    cell({ status: 'through-sun', branches: [], selectedBranch: null }),
    cell({ status: 'through-sun', branches: [], selectedBranch: null }),
    cell(),
  ], 2)];
  const selection = m.selectPairedReturn(grids, false);
  assert.equal(selection.kind, 'selected');
  assert.equal(selection.throughSunCount, 3);
  assert.equal(selection.earthSpanRefusedCount, 2);
  const derived = m.derivePairedReturn(selection, grids, META);
  assert.deepEqual(derived.selection, selection);
  assert.equal(derived.selection.throughSunCount, 3);
  assert.equal(derived.selection.earthSpanRefusedCount, 2);
  assert.equal(derived.selection.hiddenCount, 0);
});

test('with two grids the selection names the grid it came from', async () => {
  const m = await loadModules();
  const m0 = grid([cell({ M: 0, branches: [branch({ vInfAsteroidDepartureKmps: 4, vInfEKmps: 7 })] })]);
  const m1 = grid([cell({ M: 1, depJD: 2460100.5, tofDays: 400, branches: [branch({ M: 1, vInfAsteroidDepartureKmps: 2, vInfEKmps: 6 })] })]);
  const selection = m.selectPairedReturn([m0, m1], false);
  assert.equal(selection.gridIndex, 1);
  const derived = m.derivePairedReturn(selection, [m0, m1], META);
  assert.equal(derived.cell.depJD, 2460100.5);
  assert.equal(derived.branch.M, 1);
  assert.equal(derived.entry.screen.vInfEarthKmps, 6);
});

test('every non-selected kind yields null cell, branch and entry and keeps the selection', async () => {
  const m = await loadModules();
  const empty = [grid([cell({ status: 'earth-span', branches: [], selectedBranch: null })], 1)];
  const allEarth = m.selectPairedReturn(empty, false);
  assert.equal(allEarth.kind, 'all-earth-span');
  for (const selection of [
    allEarth,
    m.selectPairedReturn([grid([])], false),
    { kind: 'not-propagatable', message: 'x' },
    { kind: 'no-supported', hiddenCount: 4, earthSpanRefusedCount: 0 },
  ]) {
    const derived = m.derivePairedReturn(selection, empty, META);
    assert.equal(derived.selection, selection);
    assert.equal(derived.cell, null);
    assert.equal(derived.branch, null);
    assert.equal(derived.entry, null);
    assert.equal(derived.grid, META);
  }
});

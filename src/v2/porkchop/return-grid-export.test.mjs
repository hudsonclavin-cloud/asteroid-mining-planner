import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// S20 Front D step 4: the compact columnar JSON export of the paired return grid.
// The grid is the real return kernel on a small window (99942, near the end of Earth's
// span so earth-span cells exist, M = 0 and M = 1 so no-solution cells exist).

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-return-grid-export');
const earthFixturePath = path.join(repoRoot, 'src', 'v2', 'data', 'horizons-inner-solar-system-2026-2040.json');
const catalogFixturePath = path.join(repoRoot, 'tests', 'fixtures', 'v2', 'nea-catalog-slice9.json');
const tierPath = path.join(repoRoot, 'docs', 'tier-sizing-per-body.json');

let modulesPromise = null;
function load() {
  modulesPromise ??= (async () => {
    fs.rmSync(tempOutDir, { recursive: true, force: true });
    fs.mkdirSync(tempOutDir, { recursive: true });
    const src = (...p) => path.join(repoRoot, 'src', 'v2', ...p);
    const result = spawnSync(process.execPath, [
      path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
      '--pretty', 'false', '--outDir', tempOutDir, '--rootDir', src(),
      '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext',
      '--isolatedModules', 'true', '--skipLibCheck', 'true',
      src('porkchop', 'return-grid-export.ts'), src('porkchop', 'grid-compute.ts'), src('porkchop', 'supported-filter.ts'),
      src('porkchop', 'support-boundary.ts'), src('porkchop', 'return-selection.ts'),
      src('core', 'propagators', 'keplerian.ts'), src('core', 'interpolators', 'hermite.ts'),
      src('boundary', 'horizons.ts'), src('boundary', 'slice9-nea-catalog.ts'),
    ], { cwd: repoRoot, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');
    const imp = (rel) => import(pathToFileURL(path.join(tempOutDir, rel)).href);
    const [exp, grid, filter, support, kep, herm, horizons, catalog, returnSel] = await Promise.all([
      imp('porkchop/return-grid-export.js'), imp('porkchop/grid-compute.js'), imp('porkchop/supported-filter.js'),
      imp('porkchop/support-boundary.js'), imp('core/propagators/keplerian.js'), imp('core/interpolators/hermite.js'),
      imp('boundary/horizons.js'), imp('boundary/slice9-nea-catalog.js'), imp('porkchop/return-selection.js'),
    ]);
    const earth = horizons.ingestSlice2Fixture(JSON.parse(fs.readFileSync(earthFixturePath, 'utf8'))).earth.map((s) => s.state);
    const bodies = new Map(Object.values(catalog.ingestSlice9Fixture(JSON.parse(fs.readFileSync(catalogFixturePath, 'utf8'))).asteroids).map((b) => [b.designation, b]));
    const tiers = JSON.parse(fs.readFileSync(tierPath, 'utf8')).records;
    return { exp, grid, filter, support, kep, herm, earth, bodies, tiers, returnSel };
  })();
  return modulesPromise;
}

function quiet(fn) {
  const saved = { log: console.log, warn: console.warn, info: console.info, error: console.error };
  console.log = console.warn = console.info = console.error = () => {};
  try { return fn(); } finally { Object.assign(console, saved); }
}

async function smallGrid({ nDep = 8, nTof = 6, arrivalUtcMs = Date.UTC(2038, 5, 1, 0, 0, 0) } = {}) {
  const m = await load();
  const body = m.bodies.get('99942');
  const tier = m.tiers['99942'];
  const supportBoundary = m.support.supportBoundaryFor(tier);
  const arrivalJd = 2451545 + (arrivalUtcMs - Date.UTC(2000, 0, 1, 12, 0, 0)) / 86400000;
  const w = m.returnSel.pairedReturnGridParams((arrivalJd - 2451545) * 86400, { nDep, nTof });
  const params = { ...w, supportBoundary };
  const deps = {
    getEarthStateAtTdbSeconds: (t) => m.herm.interpolateBodyStateSeries('earth', m.earth, t),
    propagateTargetStateAtTdbSeconds: (el, t) => m.kep.propagateKeplerianStateVectors(el, t),
    nowMs: () => 0,
  };
  const earthMax = m.earth[m.earth.length - 1].tdbSeconds;
  const run = (M) => quiet(() => m.grid.computeReturnPorkchopGrid(body.elements, params, M, deps, earthMax, { tier: tier.tier }));
  const results = [run(0), run(1)];
  const selection = m.filter.selectPairedReturn(results, false);
  const input = {
    body: { bodyId: body.bodyId, label: '99942 Apophis', elementProvenance: null, tier: tier.tier },
    supportBoundary,
    pinnedOutbound: { depJD: arrivalJd - 400, tofDays: 400, M: 0, branch: 'single' },
    grid: { nDep, nTof, depStartJD: w.depStartJD, depEndJD: w.depEndJD, tofMinDays: w.tofMinDays, tofMaxDays: w.tofMaxDays, stayMinDays: 8, stayMaxDays: 730.5, earthMaxTdbSeconds: earthMax },
    families: results.map((r, i) => ({ M: i, cells: r.cells, earthSpanRefusedCount: r.earthSpanRefusedCount })),
    selection,
    hideUnsupported: false,
    generatedAtUtc: '2026-12-06T12:00:00.000Z',
  };
  return { m, results, input, selection };
}

const VECTORS = [['vInfE', 'vInfE'], ['vInfAsteroidDeparture', 'vInfAsteroidDeparture'], ['v1', 'v1'], ['v2', 'v2']];
const SCALARS = ['vInfEKmps', 'arrivalC3', 'vInfAsteroidDepartureKmps', 'arrivalDeclinationDeg', 'departureAfterSupport'];

test('round trip: every value in the export equals the kernel\u2019s, bit for bit', async () => {
  const { m, results, input } = await smallGrid();
  const exported = m.exp.buildReturnGridExport(input);
  assert.equal(exported.familyGrids.length, 2);
  let withBranch = 0;
  let withoutBranch = 0;
  for (const [f, result] of results.entries()) {
    const columns = exported.familyGrids[f].columns;
    for (const [i, cell] of result.cells.entries()) {
      assert.ok(Object.is(columns.depJD[i], cell.depJD));
      assert.ok(Object.is(columns.tofDays[i], cell.tofDays));
      assert.equal(columns.status[i], cell.status);
      assert.ok(Object.is(columns.M[i], cell.M));
      assert.ok(Object.is(columns.asteroidDepartureTdbSeconds[i], cell.asteroidDepartureTdbSeconds));
      assert.ok(Object.is(columns.earthArrivalTdbSeconds[i], cell.earthArrivalTdbSeconds));
      const branch = cell.selectedBranch === null ? null : cell.branches[cell.selectedBranch];
      if (branch === null) {
        withoutBranch += 1;
        assert.equal(columns.branch[i], null);
        for (const name of SCALARS) assert.equal(columns[name][i], null, `${name} null with no branch`);
        for (const [column] of VECTORS) for (const axis of ['x', 'y', 'z']) assert.equal(columns[column][axis][i], null);
        continue;
      }
      withBranch += 1;
      assert.equal(columns.branch[i], branch.branch);
      for (const name of SCALARS) assert.ok(Object.is(columns[name][i], branch[name]), `${name} cell ${i}`);
      for (const [column, field] of VECTORS) {
        ['x', 'y', 'z'].forEach((axis, k) => assert.ok(Object.is(columns[column][axis][i], branch[field][k]), `${column}.${axis} cell ${i}`));
      }
    }
  }
  assert.ok(withBranch > 0 && withoutBranch > 0, `the grid exercises both cases (${withBranch} with, ${withoutBranch} without a branch)`);
});

test('null handling: earth-span and no-solution cells keep their cell fields and a refusal reason where there is one', async () => {
  const { m, results, input } = await smallGrid();
  const exported = m.exp.buildReturnGridExport(input);
  const statuses = new Set();
  for (const [f, result] of results.entries()) {
    const columns = exported.familyGrids[f].columns;
    for (const [i, cell] of result.cells.entries()) {
      statuses.add(cell.status);
      if (cell.status === 'earth-span') {
        assert.equal(columns.refusalReason[i], 'earth-span');
        assert.equal(columns.vInfEKmps[i], null);
      }
      if (cell.status === 'ok') assert.equal(columns.refusalReason[i], null);
    }
  }
  assert.ok(statuses.has('earth-span'), 'window reaches past the Earth span');
  assert.ok(statuses.has('ok'));
});

test('column lengths equal the cell count, for every column and vector axis, both families', async () => {
  const { m, results, input } = await smallGrid();
  const exported = m.exp.buildReturnGridExport(input);
  for (const [f, result] of results.entries()) {
    const family = exported.familyGrids[f];
    assert.equal(family.cellCount, result.cells.length);
    assert.equal(family.cellCount, 8 * 6);
    for (const [name, column] of Object.entries(family.columns)) {
      if (Array.isArray(column)) assert.equal(column.length, family.cellCount, name);
      else for (const [axis, values] of Object.entries(column)) assert.equal(values.length, family.cellCount, `${name}.${axis}`);
    }
    assert.equal(family.earthSpanRefusedCount, result.earthSpanRefusedCount);
  }
});

test('metadata: provenance, tier, support boundary, window, families, units, frame, epoch scale, mu, selection, not-evaluated', async () => {
  const { m, results, input, selection } = await smallGrid();
  const exported = m.exp.buildReturnGridExport({ ...input, hideUnsupported: true });
  assert.equal(exported.format, 'aster-return-grid-columnar-v1');
  assert.equal(exported.generatedAtUtc, '2026-12-06T12:00:00.000Z');
  assert.equal(exported.buildId, null);
  assert.deepEqual(exported.body, input.body);
  assert.deepEqual(exported.supportBoundary, input.supportBoundary);
  assert.deepEqual(exported.pinnedOutbound, input.pinnedOutbound);
  assert.equal(exported.grid.nDep, 8);
  assert.deepEqual(exported.stayWindow, { minDays: 8, maxDays: 730.5, maxDaysNote: 'a screening choice, not a sourced value (DEC-20-2, OQ-20-2)' });
  assert.deepEqual(exported.families, [0, 1]);
  // Ruled by coordinator 2026-12-07 under SS9.17 item 6: the kernel units plus the export's field units;
  // no field unit may share a key with (and so override) a kernel unit.
  assert.deepEqual(exported.units, { ...m.grid.RETURN_GRID_METADATA.units, ...m.exp.RETURN_GRID_EXPORT_FIELD_UNITS });
  for (const key of Object.keys(m.exp.RETURN_GRID_EXPORT_FIELD_UNITS)) assert.ok(!(key in m.grid.RETURN_GRID_METADATA.units), key);
  assert.equal(exported.frame, m.grid.RETURN_GRID_METADATA.vectorFrame);
  assert.equal(exported.epochScale, 'TDB seconds since J2000');
  const anyBranch = results.flatMap((r) => r.cells.flatMap((c) => c.branches))[0];
  assert.equal(exported.muKm3S2, anyBranch.muKm3S2);
  assert.deepEqual(exported.selection, { ...selection, hideUnsupported: true });
  assert.deepEqual([...exported.notEvaluated].sort(), Object.keys(anyBranch.notEvaluated).sort());
  assert.match(exported.arrivalDeclinationConvention, /\+Z north/);
});

/** Every key path in the export whose name marks a Julian date (...JD, ...Jd) or a duration (...Days). */
function datedFieldPaths(value, prefix = '', found = new Set()) {
  if (Array.isArray(value)) {
    for (const item of value) if (item !== null && typeof item === 'object') datedFieldPaths(item, `${prefix}[]`, found);
    return found;
  }
  if (value === null || typeof value !== 'object') return found;
  for (const [key, child] of Object.entries(value)) {
    // The units block names fields; it is not one.
    if (prefix === '' && key === 'units') continue;
    const childPath = prefix === '' ? key : `${prefix}.${key}`;
    if (/(JD|Jd|Days)$/.test(key)) found.add(childPath);
    datedFieldPaths(child, childPath, found);
  }
  return found;
}

test('SS9.17 item 6: the units block names every Julian-date field (days, Julian date, TDB) and every duration field (days)', async () => {
  const { m, input } = await smallGrid();
  const exported = JSON.parse(JSON.stringify(m.exp.buildReturnGridExport(input)));
  assert.ok(exported.supportBoundary !== null, 'the fixture must carry a support boundary so its epoch is walked');
  const paths = datedFieldPaths(exported);
  // The walk reaches nested columns, not only top-level fields.
  assert.ok(paths.has('familyGrids[].columns.depJD') && paths.has('familyGrids[].columns.tofDays'), [...paths].join(', '));
  for (const fieldPath of paths) {
    const expected = /Days$/.test(fieldPath) ? 'days' : 'days, Julian date, TDB';
    assert.equal(exported.units[fieldPath], expected, `${fieldPath} has no unit, or the wrong one, in the export's units block`);
  }
  // And nothing stale: every field unit names a field the export has.
  for (const fieldPath of Object.keys(m.exp.RETURN_GRID_EXPORT_FIELD_UNITS)) assert.ok(paths.has(fieldPath), `stale unit entry ${fieldPath}`);
  assert.equal(exported.units['grid.stayMaxDays'], 'days');
  assert.equal(exported.units['pinnedOutbound.depJD'], 'days, Julian date, TDB');
});

test('a window with no selection exports the refusal kind, and an empty grid exports empty columns and a null mu', async () => {
  const { m, input } = await smallGrid();
  const none = m.exp.buildReturnGridExport({
    ...input,
    families: [{ M: 0, cells: [], earthSpanRefusedCount: 0 }, { M: 1, cells: [], earthSpanRefusedCount: 0 }],
    selection: { kind: 'none-converged', earthSpanRefusedCount: 0 },
    supportBoundary: undefined,
  });
  assert.equal(none.muKm3S2, null);
  assert.equal(none.supportBoundary, null);
  assert.equal(none.selection.kind, 'none-converged');
  assert.deepEqual(none.familyGrids[0].columns.depJD, []);
});

test('the export survives JSON: parse(stringify(x)) returns the same numbers', async () => {
  const { m, input } = await smallGrid();
  const exported = m.exp.buildReturnGridExport(input);
  const parsed = JSON.parse(JSON.stringify(exported));
  for (const [f, family] of exported.familyGrids.entries()) {
    for (const [name, column] of Object.entries(family.columns)) {
      const back = parsed.familyGrids[f].columns[name];
      if (Array.isArray(column)) assert.deepEqual(back, column, name);
      else for (const axis of ['x', 'y', 'z']) assert.deepEqual(back[axis], column[axis], `${name}.${axis}`);
    }
  }
});

// ---------------------------------------------------------------- SS9.19 item 2: the panel's distinct counts

/** An independent count over the families: distinct (depJD, tofDays) points, refused branches. */
function independentCounts(results) {
  const earthSpan = new Set();
  const hidden = new Set();
  let throughSun = 0;
  for (const result of results) {
    for (const cell of result.cells) {
      const key = `${cell.depJD}|${cell.tofDays}`;
      if (cell.status === 'earth-span') earthSpan.add(key);
      const selectable = cell.branches.filter((b) => b.converged && b.refusalReason === undefined);
      if (selectable.length > 0 && selectable.every((b) => b.departureAfterSupport === true)) hidden.add(key);
      throughSun += cell.branches.filter((b) => b.converged && b.refusalReason === 'through-sun').length;
    }
  }
  return { earthSpanCells: earthSpan.size, hiddenCells: hidden.size, refusedThroughSunTransfers: throughSun };
}

const COUNTS_NOTE =
  "selection's earthSpanRefusedCount, hiddenCount and throughSunCount sum over both families and count a cell once per family; cellCounts counts each grid cell once, as the panel does.";

test('SS9.19 item 2: cellCounts are the panel’s distinct counts (countReturnCells), labelled by countsNote; selection is unchanged', async () => {
  const { m, results, input, selection } = await smallGrid();
  const counts = await import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'return-cell-counts.js')).href);
  const exported = m.exp.buildReturnGridExport(input);
  // The panel's own helper, on the panel's inputs (both families, the support boundary).
  assert.deepEqual(exported.cellCounts, counts.countReturnCells(input.families, input.supportBoundary));
  assert.deepEqual(exported.cellCounts, independentCounts(results));
  assert.equal(exported.countsNote, COUNTS_NOTE);
  assert.equal(m.exp.RETURN_GRID_EXPORT_COUNTS_NOTE, COUNTS_NOTE);
  // The fixture separates the two: the selection's counts sum over both families.
  assert.ok(exported.cellCounts.earthSpanCells > 0);
  assert.notEqual(exported.cellCounts.earthSpanCells, selection.earthSpanRefusedCount);
  assert.notEqual(exported.cellCounts.hiddenCells, selection.hiddenCount);
  // selection exactly as before SS9.19 (recorded at a498f1f from this fixture).
  assert.deepEqual(exported.selection, {
    kind: 'selected', gridIndex: 1, cellIndex: 13, branchIndex: 1,
    hiddenCount: 20, earthSpanRefusedCount: 68, throughSunCount: 0, hideUnsupported: false,
  });
  // The export's key list: the keys before SS9.19, with cellCounts and countsNote after selection.
  assert.deepEqual(Object.keys(exported), [
    'format', 'generatedAtUtc', 'buildId', 'body', 'supportBoundary', 'pinnedOutbound', 'grid', 'stayWindow',
    'families', 'units', 'frame', 'epochScale', 'muKm3S2', 'arrivalDeclinationConvention', 'selection',
    'cellCounts', 'countsNote', 'notEvaluated', 'columnNotes', 'familyGrids',
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(exported)).cellCounts, exported.cellCounts);
});

// S20-TESTS-ONLY-2026-12-09-A: night-1209 W3 survivors 9 (the branch-level refusal fallback, the two
// disclosure strings). A synthetic family, because the real kernel grid above has no through-sun branch.

function syntheticExportInput() {
  const branch = (o = {}) => ({
    branch: 'single', converged: true, asteroidDepartureTdbSeconds: 1, earthArrivalTdbSeconds: 2,
    vInfE: [1, 0, 0], vInfEKmps: 1, arrivalC3: 1, vInfAsteroidDeparture: [1, 0, 0], vInfAsteroidDepartureKmps: 1,
    v1: [0, 0, 0], v2: [0, 0, 0], M: 0, muKm3S2: 132712440041.27942, arrivalDeclinationDeg: 0,
    elementProvenance: null, tier: null, notSupplied: [], departureAfterSupport: false, notEvaluated: {}, ...o,
  });
  const cell = (index, o = {}) => ({
    depJD: 2461041.5 + index, tofDays: 300, status: 'ok', M: 0,
    asteroidDepartureTdbSeconds: 1, earthArrivalTdbSeconds: 2, selectedBranch: null, branches: [], ...o,
  });
  return {
    body: { bodyId: 'asteroid-x', label: 'X', elementProvenance: null, tier: null },
    supportBoundary: undefined,
    pinnedOutbound: { depJD: 2461000.5, tofDays: 300, M: 0, branch: 'single' },
    grid: { nDep: 4, nTof: 1, depStartJD: 2461041.5, depEndJD: 2461044.5, tofMinDays: 300, tofMaxDays: 300, stayMinDays: 8, stayMaxDays: 730.5, earthMaxTdbSeconds: 1e12 },
    families: [{
      M: 0,
      earthSpanRefusedCount: 1,
      cells: [
        // 0: no cell-level reason, one refused branch.
        cell(0, { branches: [branch({ refusalReason: 'through-sun' })] }),
        // 1: a cell-level reason wins over a refused branch.
        cell(1, { status: 'earth-span', refusalReason: 'earth-span', branches: [branch({ refusalReason: 'through-sun' })] }),
        // 2: an unrefused branch first, then a refused one: the refused one's reason.
        cell(2, { branches: [branch(), branch({ branch: 'left', refusalReason: 'through-sun' })] }),
        // 3: nothing refused: null.
        cell(3, { branches: [branch()] }),
      ],
    }],
    selection: { kind: 'none-converged', earthSpanRefusedCount: 1 },
    hideUnsupported: false,
    generatedAtUtc: '2026-12-09T12:00:00.000Z',
  };
}

test('refusalReason falls back to the first refused branch when the cell has none, and a cell-level reason wins', async () => {
  const m = await load();
  const exported = m.exp.buildReturnGridExport(syntheticExportInput());
  assert.deepEqual(exported.familyGrids[0].columns.refusalReason, ['through-sun', 'earth-span', 'through-sun', null]);
});

test('the export states its cell order and its one-selected-branch-per-cell rule, word for word', async () => {
  const m = await load();
  const exported = m.exp.buildReturnGridExport(syntheticExportInput());
  assert.equal(exported.grid.cellOrder, 'departure-major, TOF-minor (the kernel order); every column has one entry per cell in this order');
  assert.equal(
    exported.columnNotes,
    'One selected branch per cell (the kernel’s own per-cell selection, not the paired-return selection). Branch fields are null where a cell has no selected branch; depJD, tofDays, status, M and the two epochs are cell fields and never null. refusalReason is the cell’s (earth-span) or its first refused branch’s (through-sun). Values are full-precision doubles, unrounded.',
  );
});

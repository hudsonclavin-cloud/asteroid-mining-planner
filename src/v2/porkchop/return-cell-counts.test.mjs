import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// S20 Front D fix (SLICE_20 SS9.17 items 1 and 2): the Return leg panel's counts.
// countReturnCells counts each (departure date, flight time) point of the return grid once,
// whatever the family; D-21 counts refused branches. Given one grid it must equal
// selectPairedReturn's earthSpanRefusedCount and hiddenCount (real kernel, M = 0).

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-return-cell-counts');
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
      src('porkchop', 'return-cell-counts.ts'), src('porkchop', 'grid-compute.ts'), src('porkchop', 'supported-filter.ts'),
      src('porkchop', 'support-boundary.ts'), src('porkchop', 'return-selection.ts'),
      src('core', 'propagators', 'keplerian.ts'), src('core', 'interpolators', 'hermite.ts'),
      src('boundary', 'horizons.ts'), src('boundary', 'slice9-nea-catalog.ts'),
    ], { cwd: repoRoot, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');
    const imp = (rel) => import(pathToFileURL(path.join(tempOutDir, rel)).href);
    const [counts, grid, filter, support, kep, herm, horizons, catalog, returnSel] = await Promise.all([
      imp('porkchop/return-cell-counts.js'), imp('porkchop/grid-compute.js'), imp('porkchop/supported-filter.js'),
      imp('porkchop/support-boundary.js'), imp('core/propagators/keplerian.js'), imp('core/interpolators/hermite.js'),
      imp('boundary/horizons.js'), imp('boundary/slice9-nea-catalog.js'), imp('porkchop/return-selection.js'),
    ]);
    const earth = horizons.ingestSlice2Fixture(JSON.parse(fs.readFileSync(earthFixturePath, 'utf8'))).earth.map((s) => s.state);
    const bodies = new Map(Object.values(catalog.ingestSlice9Fixture(JSON.parse(fs.readFileSync(catalogFixturePath, 'utf8'))).asteroids).map((b) => [b.designation, b]));
    const tiers = JSON.parse(fs.readFileSync(tierPath, 'utf8')).records;
    return { counts, grid, filter, support, kep, herm, earth, bodies, tiers, returnSel };
  })();
  return modulesPromise;
}

function quiet(fn) {
  const saved = { log: console.log, warn: console.warn, info: console.info, error: console.error, debug: console.debug };
  console.log = console.warn = console.info = console.error = console.debug = () => {};
  try { return fn(); } finally { Object.assign(console, saved); }
}

/** mulberry32: a fixed seed gives the same arrivals on every run. */
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The real return kernel for one body, one outbound arrival, one family. */
function returnGrid(m, designation, arrivalJd, M, { nDep = 24, nTof = 12 } = {}) {
  const body = m.bodies.get(designation);
  assert.ok(body, designation);
  const tier = m.tiers[designation];
  const supportBoundary = m.support.supportBoundaryFor(tier);
  const w = m.returnSel.pairedReturnGridParams((arrivalJd - 2451545) * 86400, { nDep, nTof });
  const deps = {
    getEarthStateAtTdbSeconds: (t) => m.herm.interpolateBodyStateSeries('earth', m.earth, t),
    propagateTargetStateAtTdbSeconds: (el, t) => m.kep.propagateKeplerianStateVectors(el, t),
    nowMs: () => 0,
  };
  const earthMax = m.earth[m.earth.length - 1].tdbSeconds;
  const result = quiet(() => m.grid.computeReturnPorkchopGrid(body.elements, { ...w, supportBoundary }, M, deps, earthMax, { tier: tier?.tier }));
  return { result, supportBoundary, nDep, nTof };
}

const J2026 = 2_461_041.5; // 2026-01-01
const J2040 = 2_466_154.5; // 2040-01-01

test('one grid: countReturnCells equals selectPairedReturn\'s earthSpanRefusedCount and hiddenCount (seeded bodies and arrivals, real kernel, M = 0)', async () => {
  const m = await load();
  const random = seededRandom(20261207);
  const designations = ['99942', '1999 AO10', '2022 SL6', '2014 FK38', '2020 FK3'];
  let sawEarthSpan = 0;
  let sawHidden = 0;
  for (const designation of designations) {
    for (let k = 0; k < 4; k += 1) {
      const arrivalJd = J2026 + Math.floor(random() * (J2040 - J2026));
      const { result, supportBoundary } = returnGrid(m, designation, arrivalJd, 0);
      const counts = m.counts.countReturnCells([result], supportBoundary);
      for (const hide of [true, false]) {
        const selection = m.filter.selectPairedReturn([result], hide);
        const where = `${designation} arrival JD ${arrivalJd} hide=${hide}`;
        assert.equal(counts.earthSpanCells, selection.earthSpanRefusedCount, where);
        assert.equal(counts.hiddenCells, 'hiddenCount' in selection ? selection.hiddenCount : 0, where);
      }
      sawEarthSpan += counts.earthSpanCells;
      sawHidden += counts.hiddenCells;
    }
  }
  // The check means something only if both counts were non-zero somewhere.
  assert.ok(sawEarthSpan > 0, 'expected an earth-span cell in the seeded sample');
  assert.ok(sawHidden > 0, 'expected a hidden cell in the seeded sample');
});

test('both families: a point refused or hidden in M = 0 and M = 1 is one cell; no count exceeds nDep x nTof (real kernel)', async () => {
  const m = await load();
  const cases = [
    ['99942', 2_461_900.5], // returns straddle the 2028-09-12 encounter: hidden cells in both families
    ['99942', 2_465_900.5], // returns past 2040-12-31: earth-span cells in both families
    ['2022 SL6', 2_463_700.5],
  ];
  for (const [designation, arrivalJd] of cases) {
    const m0 = returnGrid(m, designation, arrivalJd, 0);
    const m1 = returnGrid(m, designation, arrivalJd, 1);
    const both = m.counts.countReturnCells([m0.result, m1.result], m0.supportBoundary);
    const single = m.counts.countReturnCells([m0.result], m0.supportBoundary);
    const where = `${designation} arrival JD ${arrivalJd}`;
    // Earth-span depends on the point's epochs only, so both families agree and the union is one family's count.
    assert.equal(both.earthSpanCells, single.earthSpanCells, where);
    assert.equal(both.earthSpanCells, m0.result.earthSpanRefusedCount, where);
    assert.equal(m0.result.earthSpanRefusedCount, m1.result.earthSpanRefusedCount, where);
    // Hidden: an independent count over the union of the two families' points.
    const hiddenPoints = new Set();
    for (const grid of [m0.result, m1.result]) {
      for (const cell of grid.cells) {
        const selectable = cell.branches.filter((b) => b.converged && b.refusalReason === undefined);
        if (selectable.length > 0 && selectable.every((b) => b.departureAfterSupport === true)) hiddenPoints.add(`${cell.depJD}|${cell.tofDays}`);
      }
    }
    assert.equal(both.hiddenCells, hiddenPoints.size, where);
    const throughSun = [m0.result, m1.result].flatMap((g) => g.cells.flatMap((c) => c.branches))
      .filter((b) => b.converged && b.refusalReason === 'through-sun').length;
    assert.equal(both.refusedThroughSunTransfers, throughSun, where);
    for (const value of [both.earthSpanCells, both.hiddenCells]) assert.ok(value <= m0.nDep * m0.nTof, `${where}: ${value}`);
  }
  const [, earlyArrival] = cases[0];
  const early = m.counts.countReturnCells([returnGrid(m, '99942', earlyArrival, 0).result, returnGrid(m, '99942', earlyArrival, 1).result], m.support.supportBoundaryFor(m.tiers['99942']));
  assert.ok(early.hiddenCells > 0, 'the 99942 straddling case must hide cells for this test to mean anything');
});

test('synthetic: distinct points, per-branch D-21, no boundary means nothing hidden, the filter setting is not an input', async () => {
  const m = await load();
  const branch = (o = {}) => ({ converged: true, departureAfterSupport: false, ...o });
  const cell = (depJD, tofDays, status, branches) => ({ depJD, tofDays, status, branches });
  const boundary = { encounterJd: 0, encounterDateLabel: 'x', encounterBody: 'Earth' };
  const m0 = { cells: [
    cell(1, 10, 'earth-span', []),
    cell(2, 10, 'ok', [branch({ departureAfterSupport: true })]),
    cell(3, 10, 'ok', [branch(), branch({ refusalReason: 'through-sun' })]),
    cell(4, 10, 'through-sun', [branch({ refusalReason: 'through-sun' })]),
  ] };
  const m1 = { cells: [
    cell(1, 10, 'earth-span', []),
    cell(2, 10, 'ok', [branch({ departureAfterSupport: true }), branch({ departureAfterSupport: true })]),
    cell(5, 10, 'earth-span', []),
    cell(6, 10, 'stall', [branch({ converged: false, refusalReason: 'through-sun' })]),
  ] };
  assert.deepEqual(m.counts.countReturnCells([m0, m1], boundary), { earthSpanCells: 2, hiddenCells: 1, refusedThroughSunTransfers: 2 });
  assert.deepEqual(m.counts.countReturnCells([m0, m1], undefined), { earthSpanCells: 2, hiddenCells: 0, refusedThroughSunTransfers: 2 });
  assert.equal(m.counts.countReturnCells.length, 2, 'grids and boundary only: no filter argument');
});

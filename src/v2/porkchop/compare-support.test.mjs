import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// S20 Front C, Step 6 (DEC-20-6, SLICE_20 SS9.11 items 3 and 4): compare filters
// by support ("mask, then segment") and computes the paired return. Orchestration
// tests use a stub solver so every cell's value is exactly controlled; one test
// runs the real kernel on Apophis (99942), whose L1 encounter is READ from the
// committed tier artifact, never typed.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-compare-support');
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
        src('porkchop/compare-data.ts'),
        src('porkchop/support-boundary.ts'),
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
      load('porkchop/compare-data.js'), load('porkchop/support-boundary.js'), load('porkchop/earth-index.js'),
      load('core/propagators/keplerian.js'), load('boundary/horizons.js'), load('boundary/slice9-nea-catalog.js'),
      load('app/solar-system/slice9-runtime-asteroids.js'), load('porkchop/launch-vehicles.js'),
    ]).then(([compare, boundary, earthIdx, kep, horizons, slice9, runtime, launch]) => ({
      ...compare, ...boundary, ...earthIdx, ...kep, ...horizons, ...slice9, ...runtime, ...launch,
    }));
  }
  return modulesPromise;
}

// ---------------------------------------------------------------- stubbed orchestration
const START_JD = 2461041.500800741;
const EARTH_SPAN = { firstSample: 2461041.5, lastSample: 2466519.5 };
const N_DEP = 6;
const N_TOF = 3;
const ELEMENTS = {
  aM: 1.1 * 149_597_870_700, e: 0.1, iRad: 0.03, omRad: 0.17, wRad: 0.35, maRad: 0.52,
  epochTdbSeconds: (START_JD - 2_451_545) * 86_400,
};
const VEHICLE = {
  name: 'Test LV', config: 'expendable', site: 'test', fairingM: 5,
  curve: [{ c3: 0, payloadKg: 10000 }, { c3: 60, payloadKg: 1000 }], source: 'test fixture', asOf: '2026-01-01',
};
const DV_BUDGET = { rendezvousMps: 1000, stationkeepingMps: 150, marginMps: 100 };
const params = (over = {}) => ({
  depStartJdTdb: START_JD, depEndJdTdb: START_JD + 50, nDep: N_DEP, nTof: N_TOF,
  tofMinDays: 182.5, tofMaxDays: 184.5, M: 0, thresholdMode: 'relative', deltaKm2S2: 5, absoluteKm2S2: 25,
  bMinCells: 2, earthSpanJdTdb: EARTH_SPAN, vehicle: VEHICLE, dvBudget: DV_BUDGET, ...over,
});

/**
 * Stub solver. The first N_DEP * N_TOF calls are the outbound grid (dep outer, tof inner);
 * outbound cell C3 = outboundC3(depIdx, tofIdx). Every later call is the 200 x 100 return grid:
 * asteroid-departure speed = returnSpeed(depIdx, tofIdx). Records the revolution count M of every call.
 */
function makeDeps(outboundC3, returnSpeed = () => 5) {
  let call = 0;
  const calls = { M: new Set(), returnCalls: 0 };
  const deps = {
    getEarthStateAtTdbSeconds: () => ({ positionM: { x: 1.495978707e11, y: 0, z: 0 }, velocityMps: { x: 0, y: 0, z: 0 } }),
    propagateTargetStateAtTdbSeconds: () => ({ positionM: { x: 2e11, y: 0, z: 0 }, velocityMps: { x: 0, y: 0, z: 0 } }),
    solveLambert: (_r1, _r2, _tof, _mu, M) => {
      calls.M.add(M);
      const index = call;
      call += 1;
      const outboundCount = N_DEP * N_TOF;
      let value;
      if (index < outboundCount) {
        const c3 = outboundC3(Math.floor(index / N_TOF), index % N_TOF);
        if (c3 === null) return null;
        value = Math.sqrt(c3);
      } else {
        calls.returnCalls += 1;
        const i = index - outboundCount;
        value = returnSpeed(Math.floor(i / 100), i % 100);
      }
      return { branches: [{ branch: 'single', converged: true, x: 0, v1: [value, 0, 0], v2: [0, 0, 0] }] };
    },
    nowMs: () => 0,
  };
  return { deps, calls };
}

/** The encounter placed exactly on the arrival of the cell (depIdx, tofIdx), read from an unfiltered pass. */
async function boundaryOnCell(m, depIdx, tofIdx) {
  const { deps } = makeDeps(() => 1);
  const [probe] = m.computeCompareData([{ bodyId: 'probe', bodyElements: ELEMENTS }], params(), deps);
  const cell = probe.grid.cells[depIdx * N_TOF + tofIdx];
  return { encounterJd: cell.depJD + cell.tofDays, encounterDateLabel: '2028-09-12', encounterBody: 'Earth' };
}
// Departures 4 and 5 (the cheapest, C3 1) arrive at or after the encounter; departures 0-3 (C3 25) are supported.
const lateCheap = (depIdx) => (depIdx >= 4 ? 1 : 25);

// Mutants killed: filter ignored (best stays the unsupported C3 1); mask applied only on the display side (liveMin / delivered mass unchanged).
test('L1 body, filter on vs explicit off: mask then segment drives the window, liveMin and delivered mass', async () => {
  const m = await loadModules();
  const supportBoundary = await boundaryOnCell(m, 4, 0);
  const body = { bodyId: 'l1', bodyElements: ELEMENTS, supportBoundary };
  const [off] = m.computeCompareData([body], params({ hideUnsupported: false }), makeDeps(lateCheap).deps);
  const [on] = m.computeCompareData([body], params({ hideUnsupported: true }), makeDeps(lateCheap).deps);
  assert.equal(off.ok && on.ok, true);

  assert.equal(off.segmentation.bestPractical.c3, 1);
  assert.equal(off.echo.liveMin, 1);
  assert.equal(off.support.filterApplied, false);
  assert.equal(off.support.hiddenWindowCount, 1, 'the count is reported with the filter off (C-3)');

  assert.equal(on.support.filterApplied, true);
  assert.equal(on.support.hiddenWindowCount, 1);
  assert.equal(on.support.noSupportedWindow, false);
  assert.equal(on.segmentation.bestPractical.c3, 25, 'supported cells only');
  assert.equal(on.segmentation.threshold.valueKm2S2, 30, 're-anchored: supported minimum 25 + delta 5');
  assert.equal(on.segmentation.practical[0].breadthCells, 4, 'departures 0-3');
  assert.equal(on.echo.liveMin, 25);
  assert.equal(on.support.unfilteredLiveMin, 1);
  assert.equal(on.support.supportedLiveMin, 25);
  assert.deepEqual(on.payloadAtC3, m.payloadAtC3(VEHICLE, 25));
  assert.deepEqual(on.deliveredMass, m.deliveredMassKg(VEHICLE, 25, DV_BUDGET, 'one-way'));
  assert.notDeepEqual(on.deliveredMass, off.deliveredMass);
  assert.equal(on.grid.cells.length, N_DEP * N_TOF, 'the raw grid keeps every cell');
});

// Mutant killed: the filter changing anything for a body with no boundary (L2 and below).
test('a body with no support boundary is identical in both filter states', async () => {
  const m = await loadModules();
  const body = { bodyId: 'l2', bodyElements: ELEMENTS };
  const [off] = m.computeCompareData([body], params({ hideUnsupported: false }), makeDeps(lateCheap).deps);
  const [on] = m.computeCompareData([body], params({ hideUnsupported: true }), makeDeps(lateCheap).deps);
  const [absent] = m.computeCompareData([body], params(), makeDeps(lateCheap).deps);
  assert.deepEqual(on, off);
  assert.deepEqual(absent, off, 'hideUnsupported absent behaves as off');
  assert.equal(on.support.hiddenWindowCount, 0);
  assert.equal(on.support.filterApplied, false);
  assert.equal(on.support.noSupportedWindow, false);
  assert.equal(on.segmentation.bestPractical.c3, 1);
});

// Mutant killed: 'no-convergence' judged on the masked grid, which would refuse a body that merely has no SUPPORTED window.
test("'no-convergence' stays tied to the unfiltered minimum; all-unsupported is noSupportedWindow", async () => {
  const m = await loadModules();
  const supportBoundary = await boundaryOnCell(m, 4, 0);
  const body = { bodyId: 'l1', bodyElements: ELEMENTS, supportBoundary };
  for (const hide of [true, false]) {
    const [none] = m.computeCompareData([body], params({ hideUnsupported: hide }), makeDeps(() => null).deps);
    assert.equal(none.ok, false);
    assert.equal(none.reason, 'no-convergence');
  }
  const onlyUnsupported = (depIdx) => (depIdx >= 4 ? 1 : null);
  const [on] = m.computeCompareData([body], params({ hideUnsupported: true }), makeDeps(onlyUnsupported).deps);
  assert.equal(on.ok, true, 'converged cells exist, so this is not no-convergence');
  assert.equal(on.support.noSupportedWindow, true);
  assert.equal(on.support.hiddenWindowCount, 1);
  assert.equal(on.segmentation.bestPractical, null);
  assert.equal(on.deliveredMass, null);
  assert.equal(on.payloadAtC3, null);
  assert.equal(on.echo.liveMin, null);
  assert.equal(on.support.unfilteredLiveMin, 1);
  const [off] = m.computeCompareData([body], params({ hideUnsupported: false }), makeDeps(onlyUnsupported).deps);
  assert.equal(off.support.noSupportedWindow, false);
  assert.equal(off.segmentation.bestPractical.c3, 1);
});

// Mutants killed: paired return computed with M = 1 too; wrong stay window; filter not applied to the return selection.
test('paired return: M = 0 only, stay window [t_a + 8 d, t_a + 730.5 d], filter applied at asteroid departure', async () => {
  const m = await loadModules();
  const supportBoundary = await boundaryOnCell(m, 4, 0);
  const body = { bodyId: 'l1', bodyElements: ELEMENTS, supportBoundary };
  // Return speed falls with later departure, so the cheapest departure is the LAST one (after the encounter).
  const returnSpeed = (depIdx) => 10 - depIdx * 0.01;
  const pairedReturn = { nDep: 200, nTof: 100 };

  const run = (hide) => {
    const { deps, calls } = makeDeps(lateCheap, returnSpeed);
    const [result] = m.computeCompareData([body], params({ hideUnsupported: hide, pairedReturn }), deps);
    return { result, calls };
  };
  const { result: filterOff, calls: callsOff } = run(false);
  const { result: filterOn, calls: callsOn } = run(true);

  for (const calls of [callsOff, callsOn]) {
    assert.deepEqual([...calls.M], [0], 'compare computes M = 0 only');
    assert.equal(calls.returnCalls, 200 * 100);
  }
  const grid = filterOn.pairedReturn.grid;
  assert.equal(grid.M, 0);
  assert.equal(grid.m1NotComputed, true);
  assert.equal(grid.nDep, 200);
  assert.equal(grid.nTof, 100);
  const best = filterOn.segmentation.bestPractical;
  const arrivalJd = best.argmin.depJd + best.argmin.tofDays;
  assert.ok(Math.abs(grid.depStartJD - (arrivalJd + 8)) < 1e-6, 'window starts 8 d after the outbound arrival');
  assert.ok(Math.abs(grid.depEndJD - (arrivalJd + 730.5)) < 1e-6, 'window ends 730.5 d after the outbound arrival');
  assert.equal(grid.tofMinDays, 182.5);
  assert.equal(grid.tofMaxDays, 1826.25);
  assert.equal(grid.stayMinDays, 8);
  assert.equal(grid.stayMaxDays, 730.5);

  assert.equal(filterOff.pairedReturn.kind, 'computed');
  assert.equal(filterOff.pairedReturn.selection.kind, 'selected');
  assert.equal(filterOff.pairedReturn.branch.departureAfterSupport, true, 'filter off: the cheapest departure wins even after support');
  assert.equal(filterOff.pairedReturn.cell.depJD > supportBoundary.encounterJd, true);

  assert.equal(filterOn.pairedReturn.selection.kind, 'selected');
  assert.equal(filterOn.pairedReturn.branch.departureAfterSupport, false, 'filter on: a supported departure is selected');
  assert.ok(filterOn.pairedReturn.cell.depJD < supportBoundary.encounterJd);
  const step = (grid.depEndJD - grid.depStartJD) / 199;
  let afterSupportDepartures = 0;
  for (let i = 0; i < 200; i += 1) if (grid.depStartJD + i * step >= supportBoundary.encounterJd) afterSupportDepartures += 1;
  assert.equal(filterOn.pairedReturn.selection.hiddenCount, afterSupportDepartures * 100, 'one per hidden cell');
  assert.equal(filterOn.pairedReturn.entry.screen.vInfEarthKmps, filterOn.pairedReturn.branch.vInfEKmps);
  assert.equal(typeof filterOn.pairedReturn.entry.controlDvModelBKmps, 'number');
  assert.equal('cells' in filterOn.pairedReturn, false, 'the 20,000 return cells are not stored');
  assert.equal('cells' in filterOn.pairedReturn.grid, false);
});

test('paired return: absent unless requested; no-outbound-window when the filter leaves no best window', async () => {
  const m = await loadModules();
  const supportBoundary = await boundaryOnCell(m, 4, 0);
  const body = { bodyId: 'l1', bodyElements: ELEMENTS, supportBoundary };
  const [plain] = m.computeCompareData([body], params({ hideUnsupported: true }), makeDeps(lateCheap).deps);
  assert.equal('pairedReturn' in plain, false);
  const onlyUnsupported = (depIdx) => (depIdx >= 4 ? 1 : null);
  const { deps, calls } = makeDeps(onlyUnsupported);
  const [none] = m.computeCompareData([body], params({ hideUnsupported: true, pairedReturn: { nDep: 200, nTof: 100 } }), deps);
  assert.deepEqual(none.pairedReturn, { kind: 'no-outbound-window' });
  assert.equal(calls.returnCalls, 0, 'no return grid is computed without an outbound window');
});

// ---------------------------------------------------------------- real kernel, Apophis
test('Apophis (99942, L1): default-on vs explicit off with the real kernel', async () => {
  const m = await loadModules();
  const artifact = JSON.parse(fs.readFileSync(tierArtifactPath, 'utf8'));
  const record = artifact.records['99942'];
  assert.equal(record.tier, 'L1');
  const boundary = m.supportBoundaryFor(record);
  assert.ok(boundary, 'Apophis has a support boundary in the tier artifact');
  assert.equal(boundary.encounterJd, record.encounter.jd, 'read from the artifact, not typed');

  const catalog = m.ingestSlice9Fixture(JSON.parse(fs.readFileSync(neaFixturePath, 'utf8')));
  const apophis = Object.values(catalog.asteroids).map((b) => m.normalizeSlice9BodyForRuntime(b)).find((b) => b.designation === '99942');
  const earthSeries = m.ingestSlice2Fixture(JSON.parse(fs.readFileSync(horizonsFixturePath, 'utf8'))).earth.map((s) => s.state);
  const J2000 = 2451545;
  const jdTdb = (utc) => J2000 + (Date.parse(`${utc}T00:00:00Z`) / 1000 - 946_728_000 + 69.184) / 86400;
  const realParams = {
    depStartJdTdb: jdTdb('2026-01-01'), depEndJdTdb: jdTdb('2040-01-01'), nDep: 731, nTof: 100,
    tofMinDays: 182.5, tofMaxDays: 1826.25, M: 0, thresholdMode: 'relative', deltaKm2S2: 5, absoluteKm2S2: 25, bMinCells: 2,
    earthSpanJdTdb: { firstSample: earthSeries[0].tdbSeconds / 86400 + J2000, lastSample: earthSeries[earthSeries.length - 1].tdbSeconds / 86400 + J2000 },
    vehicle: VEHICLE, dvBudget: DV_BUDGET,
  };
  const deps = {
    getEarthStateAtTdbSeconds: (s) => m.interpolateIndexedBodyStateSeries('earth', earthSeries, s),
    propagateTargetStateAtTdbSeconds: (el, s) => m.propagateKeplerianStateVectors(el, s),
  };
  const body = { bodyId: 'apophis', bodyElements: apophis.elements, supportBoundary: boundary };
  const [off] = m.computeCompareData([body], { ...realParams, hideUnsupported: false }, deps);
  const [on] = m.computeCompareData([body], { ...realParams, hideUnsupported: true }, deps);
  assert.equal(off.ok && on.ok, true);

  // Every window the filter keeps has its argmin cell arriving before the encounter.
  for (const window of on.segmentation.practical) {
    assert.ok(window.argmin.depJd + window.argmin.tofDays < boundary.encounterJd, 'kept window argmin is supported');
  }
  const expectedHidden = off.segmentation.practical.filter((w) => w.argmin.depJd + w.argmin.tofDays >= boundary.encounterJd).length;
  assert.equal(on.support.hiddenWindowCount, expectedHidden);
  assert.equal(off.support.hiddenWindowCount, expectedHidden);
  assert.ok(on.support.supportedLiveMin >= on.support.unfilteredLiveMin);
  assert.equal(on.support.unfilteredLiveMin, off.echo.liveMin);
  if (on.segmentation.bestPractical !== null) {
    assert.ok(on.segmentation.bestPractical.c3 >= off.segmentation.bestPractical.c3);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// S20 Front D step 2: the porkchop page's paired return for the pinned cell.
// The controller runs against a fake client. Where real numbers matter (99942) the
// fake client runs the real return kernel in-process, exactly as the worker does, and
// the result is compared field by field with a direct kernel call.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-paired-return-controller');
const earthFixturePath = path.join(repoRoot, 'src', 'v2', 'data', 'horizons-inner-solar-system-2026-2040.json');
const catalogFixturePath = path.join(repoRoot, 'tests', 'fixtures', 'v2', 'nea-catalog-slice9.json');
const tierPath = path.join(repoRoot, 'docs', 'tier-sizing-per-body.json');

let modulesPromise = null;

function compile() {
  fs.rmSync(tempOutDir, { recursive: true, force: true });
  fs.mkdirSync(tempOutDir, { recursive: true });
  const src = (...p) => path.join(repoRoot, 'src', 'v2', ...p);
  const result = spawnSync(process.execPath, [
    path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
    '--pretty', 'false', '--outDir', tempOutDir, '--rootDir', src(),
    '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext',
    '--isolatedModules', 'true', '--skipLibCheck', 'true',
    src('porkchop', 'paired-return-controller.ts'),
    src('porkchop', 'grid-compute.ts'),
    src('porkchop', 'support-boundary.ts'),
    src('core', 'propagators', 'keplerian.ts'),
    src('core', 'interpolators', 'hermite.ts'),
    src('boundary', 'horizons.ts'),
    src('boundary', 'slice9-nea-catalog.ts'),
  ], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');
}

function load() {
  modulesPromise ??= (async () => {
    compile();
    const imp = (rel) => import(pathToFileURL(path.join(tempOutDir, rel)).href);
    const [controller, grid, filter, support, kep, herm, horizons, catalog, returnSel] = await Promise.all([
      imp('porkchop/paired-return-controller.js'),
      imp('porkchop/grid-compute.js'),
      imp('porkchop/supported-filter.js'),
      imp('porkchop/support-boundary.js'),
      imp('core/propagators/keplerian.js'),
      imp('core/interpolators/hermite.js'),
      imp('boundary/horizons.js'),
      imp('boundary/slice9-nea-catalog.js'),
      imp('porkchop/return-selection.js'),
    ]);
    const earth = horizons.ingestSlice2Fixture(JSON.parse(fs.readFileSync(earthFixturePath, 'utf8'))).earth.map((s) => s.state);
    const bodies = new Map(Object.values(catalog.ingestSlice9Fixture(JSON.parse(fs.readFileSync(catalogFixturePath, 'utf8'))).asteroids).map((b) => [b.designation, b]));
    const tiers = JSON.parse(fs.readFileSync(tierPath, 'utf8')).records;
    return { controller, grid, filter, support, kep, herm, earth, bodies, tiers, returnSel };
  })();
  return modulesPromise;
}

// The kernel logs one console line per M=1 no-solution cell (SS9.7 item 7). Silence it here only.
function quiet(fn) {
  const saved = { log: console.log, warn: console.warn, info: console.info, error: console.error };
  console.log = console.warn = console.info = console.error = () => {};
  try { return fn(); } finally { Object.assign(console, saved); }
}

function kernelDeps(m) {
  return {
    getEarthStateAtTdbSeconds: (t) => m.herm.interpolateBodyStateSeries('earth', m.earth, t),
    propagateTargetStateAtTdbSeconds: (el, t) => m.kep.propagateKeplerianStateVectors(el, t),
    nowMs: () => 0,
  };
}

/** A client that runs the real kernel in-process and, like the real one, refuses a second concurrent compute. */
function kernelClient(m) {
  let inFlight = false;
  const calls = [];
  return {
    calls,
    async computeReturnGrid(args) {
      calls.push(args);
      if (inFlight) throw new Error('Porkchop client already has a compute in flight');
      inFlight = true;
      try {
        await Promise.resolve();
        const earthMax = m.earth[m.earth.length - 1].tdbSeconds;
        const result = quiet(() => m.grid.computeReturnPorkchopGrid(args.bodyElements, args.gridParams, args.M, kernelDeps(m), earthMax, args.bodyMetadata));
        return { type: 'grid-result', direction: 'return', bodyId: args.bodyId, M: args.M, cells: result.cells, earthSpanRefusedCount: result.earthSpanRefusedCount, metadata: result.metadata, compute_ms: result.compute_ms };
      } finally {
        inFlight = false;
      }
    },
  };
}

const okPin = (depJD, tofDays, M = 0) => ({ status: 'ok', depJD, tofDays, M, selectedBranchIndex: 0, selectedBranchLabel: 'single' });
const flush = async () => { for (let i = 0; i < 20; i += 1) await Promise.resolve(); };
const settle = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(predicate, label) {
  for (let i = 0; i < 400; i += 1) {
    if (predicate()) return;
    await settle(5);
  }
  assert.fail(`timed out waiting for ${label}`);
}

async function apophis() {
  const m = await load();
  const body = m.bodies.get('99942');
  const tier = m.tiers['99942'];
  const supportBoundary = m.support.supportBoundaryFor(tier);
  assert.ok(supportBoundary, '99942 is L1 with an encounter');
  return { m, body, tier, supportBoundary, earthMax: m.earth[m.earth.length - 1].tdbSeconds };
}

function direct({ m, body, tier, supportBoundary, earthMax }, pin) {
  const arrivalTdbSeconds = (pin.depJD + pin.tofDays - 2451545) * 86400;
  const w = m.returnSel.pairedReturnGridParams(arrivalTdbSeconds, { nDep: 200, nTof: 100 });
  const params = { depStartJD: w.depStartJD, depEndJD: w.depEndJD, tofMinDays: w.tofMinDays, tofMaxDays: w.tofMaxDays, nDep: w.nDep, nTof: w.nTof, supportBoundary };
  const run = (M) => quiet(() => m.grid.computeReturnPorkchopGrid(body.elements, params, M, kernelDeps(m), earthMax, { tier: tier.tier }));
  return { m0: run(0), m1: run(1) };
}

test('99942: the page state equals a direct kernel call, field by field, both families', async () => {
  const ctx = await apophis();
  const { m, body, tier, supportBoundary, earthMax } = ctx;
  const pin = okPin(2461193.5, 400);
  const states = [];
  const controller = m.controller.createPairedReturnController({
    client: kernelClient(m), bodyId: body.bodyId, bodyElements: body.elements, supportBoundary,
    bodyMetadata: { tier: tier.tier }, earthMaxTdbSeconds: earthMax, onState: (s) => states.push(s),
  });
  controller.pin(pin);
  await waitFor(() => states.some((s) => s.kind === 'computed'), 'computed state');
  const state = states.find((s) => s.kind === 'computed');
  assert.equal(states[0].kind, 'computing');
  const d = direct(ctx, pin);

  for (const [family, got, want] of [[0, state.grids.m0, d.m0], [1, state.grids.m1, d.m1]]) {
    assert.equal(got.M, family);
    assert.equal(got.cells.length, 20000);
    assert.deepStrictEqual(got.cells, want.cells, `M=${family} cells`);
    assert.equal(got.earthSpanRefusedCount, want.earthSpanRefusedCount);
    assert.deepStrictEqual(got.metadata, want.metadata);
  }
  assert.equal(state.arrivalJD, pin.depJD + pin.tofDays);
  assert.equal(state.gridMeta.nDep, 200);
  assert.equal(state.gridMeta.nTof, 100);
  assert.equal(state.gridMeta.stayMinDays, 8);
  assert.equal(state.gridMeta.stayMaxDays, 730.5);
  assert.equal(state.gridMeta.earthMaxTdbSeconds, earthMax);

  for (const filterOn of [false, true]) {
    const resolved = m.controller.resolvePairedReturn(state, filterOn);
    const wantSelection = m.filter.selectPairedReturn([d.m0, d.m1], filterOn);
    assert.deepStrictEqual(resolved.selection, wantSelection);
    assert.equal(resolved.selection.kind, 'selected');
    assert.equal(resolved.selection.gridIndex, 1, 'this pinned cell selects its return from the M=1 family');
    const wantCell = [d.m0, d.m1][wantSelection.gridIndex].cells[wantSelection.cellIndex];
    const wantBranch = wantCell.branches[wantSelection.branchIndex];
    assert.deepStrictEqual(resolved.branch, wantBranch);
    assert.deepStrictEqual(resolved.cell, {
      depJD: wantCell.depJD, tofDays: wantCell.tofDays,
      asteroidDepartureTdbSeconds: wantCell.asteroidDepartureTdbSeconds, earthArrivalTdbSeconds: wantCell.earthArrivalTdbSeconds,
    });
  }
});

test('the client is asked for M=0 then M=1 with the support boundary, the 200 x 100 stay window and the tier', async () => {
  const { m, body, tier, supportBoundary, earthMax } = await apophis();
  const client = kernelClient(m);
  const states = [];
  const controller = m.controller.createPairedReturnController({
    client, bodyId: body.bodyId, bodyElements: body.elements, supportBoundary,
    bodyMetadata: { tier: tier.tier }, earthMaxTdbSeconds: earthMax, onState: (s) => states.push(s),
  });
  const pin = okPin(2461193.5, 400);
  controller.pin(pin);
  await waitFor(() => states.some((s) => s.kind === 'computed'), 'computed state');
  assert.deepEqual(client.calls.map((c) => [c.direction, c.M]), [['return', 0], ['return', 1]]);
  const g = client.calls[0].gridParams;
  const arrival = pin.depJD + pin.tofDays;
  assert.equal(g.nDep, 200);
  assert.equal(g.nTof, 100);
  assert.ok(Math.abs(g.depStartJD - (arrival + 8)) < 1e-6);
  assert.ok(Math.abs(g.depEndJD - (arrival + 730.5)) < 1e-6);
  assert.equal(g.tofMinDays, 182.5);
  assert.equal(g.tofMaxDays, 1826.25);
  assert.deepEqual(g.supportBoundary, supportBoundary);
  assert.deepEqual(client.calls[0].bodyMetadata, { tier: 'L1' });
});

test('filter toggle re-runs only the selection: no further client call, and the filter changes the answer', async () => {
  const ctx = await apophis();
  const { m, body, tier, supportBoundary, earthMax } = ctx;
  const client = kernelClient(m);
  const states = [];
  const controller = m.controller.createPairedReturnController({
    client, bodyId: body.bodyId, bodyElements: body.elements, supportBoundary,
    bodyMetadata: { tier: tier.tier }, earthMaxTdbSeconds: earthMax, onState: (s) => states.push(s),
  });
  // arrival 2029-01 is after the 2028-09-12 encounter: every return departs after support
  controller.pin(okPin(2462000.5, 450));
  await waitFor(() => states.some((s) => s.kind === 'computed'), 'computed state');
  const state = states.find((s) => s.kind === 'computed');
  assert.equal(client.calls.length, 2);
  const off = m.controller.resolvePairedReturn(state, false);
  const on = m.controller.resolvePairedReturn(state, true);
  assert.equal(client.calls.length, 2, 'no kernel call for a toggle');
  assert.equal(off.selection.kind, 'selected');
  assert.equal(on.selection.kind, 'no-supported');
  assert.equal(on.cell, null);
  assert.equal(on.selection.hiddenCount, off.selection.hiddenCount, 'the count the filter would hide is reported either way');
  const d = direct(ctx, okPin(2462000.5, 450));
  assert.deepStrictEqual(on.selection, m.filter.selectPairedReturn([d.m0, d.m1], true));
  assert.deepStrictEqual(off.selection, m.filter.selectPairedReturn([d.m0, d.m1], false));
});

// A client the test resolves by hand, with the real client's one-in-flight rule.
function manualClient() {
  const pending = [];
  let inFlight = false;
  const calls = [];
  return {
    calls, pending,
    computeReturnGrid(args) {
      calls.push(args);
      if (inFlight) return Promise.reject(new Error('Porkchop client already has a compute in flight'));
      inFlight = true;
      return new Promise((resolve) => {
        pending.push((cells = []) => {
          inFlight = false;
          resolve({ type: 'grid-result', direction: 'return', bodyId: args.bodyId, M: args.M, cells, earthSpanRefusedCount: 0, metadata: {}, compute_ms: 1 });
        });
      });
    },
  };
}

function syntheticElements() {
  return { aM: 1.1 * 149_597_870_700, e: 0.1, iRad: 0.03, omRad: 0.1, wRad: 0.3, maRad: 0.5, epochTdbSeconds: 0 };
}

test('stale result: pinning A then B never leaves A in state; A resolving after B was pinned is dropped', async () => {
  const m = await load();
  const client = manualClient();
  const states = [];
  const controller = m.controller.createPairedReturnController({
    client, bodyId: 'asteroid-x', bodyElements: syntheticElements(), earthMaxTdbSeconds: 1e12, onState: (s) => states.push(s),
  });
  const A = okPin(2461000.5, 300);
  const B = okPin(2461500.5, 350);
  controller.pin(A);
  await flush();
  assert.equal(client.calls.length, 1, 'A is computing (M=0)');
  controller.pin(B); // B arrives while A is in flight
  await flush();
  assert.equal(client.calls.length, 1, 'B waits its turn: the client allows one compute at a time');
  client.pending.shift()(); // A's M=0 resolves after B was pinned
  await flush();
  client.pending.shift()(); // A's M=1 resolves
  await flush();
  assert.ok(!states.some((s) => s.kind === 'computed' && s.pin.depJD === A.depJD), "A's result was emitted after B was pinned");
  assert.equal(client.calls.length, 3, 'B now runs (M=0 then M=1)');
  assert.equal(client.calls[2].gridParams.depStartJD > A.depJD + A.tofDays + 8 + 400, true);
  client.pending.shift()();
  await flush();
  client.pending.shift()();
  await flush();
  const last = states[states.length - 1];
  assert.equal(last.kind, 'computed');
  assert.equal(last.pin.depJD, B.depJD);
  assert.ok(!states.some((s) => s.kind === 'error'), 'the serialised second request never trips the in-flight guard');
});

test('pins superseded before their turn never reach the client', async () => {
  const m = await load();
  const client = manualClient();
  const states = [];
  const controller = m.controller.createPairedReturnController({
    client, bodyId: 'asteroid-x', bodyElements: syntheticElements(), earthMaxTdbSeconds: 1e12, onState: (s) => states.push(s),
  });
  controller.pin(okPin(2461000.5, 300)); // A
  await flush();
  controller.pin(okPin(2461100.5, 300)); // B, superseded by C
  controller.pin(okPin(2461200.5, 300)); // C
  client.pending.shift()(); // A, M=0
  await flush();
  client.pending.shift()(); // A, M=1
  await flush();
  assert.equal(client.calls.length, 3, 'A (2 calls), then C; B was skipped');
  const startJds = client.calls.map((c) => c.gridParams.depStartJD);
  assert.ok(Math.abs(startJds[2] - (2461200.5 + 300 + 8)) < 1e-6, 'the third call is C, not B');
  client.pending.shift()(); // C, M=0
  await flush();
  assert.equal(client.calls.length, 4);
  assert.ok(Math.abs(client.calls[3].gridParams.depStartJD - startJds[2]) < 1e-6);
});

test('empty, no-outbound, duplicate pin, and dispose', async () => {
  const m = await load();
  const client = manualClient();
  const states = [];
  const controller = m.controller.createPairedReturnController({
    client, bodyId: 'asteroid-x', bodyElements: syntheticElements(), earthMaxTdbSeconds: 1e12, onState: (s) => states.push(s),
  });
  controller.pin(null);
  assert.equal(states.length, 0, 'unpinned before any pin is the initial empty state, not an event');
  controller.pin({ status: 'no_solution', depJD: 1, tofDays: 2, M: 0, selectedBranchIndex: null, selectedBranchLabel: null });
  assert.equal(states[0].kind, 'no-outbound');
  controller.pin({ status: 'ok', depJD: 1, tofDays: 2, M: 0, selectedBranchIndex: null, selectedBranchLabel: null });
  assert.equal(states[states.length - 1].kind, 'no-outbound', 'ok status with no selected branch is still no converged outbound');
  assert.equal(client.calls.length, 0, 'no kernel call without a converged outbound branch');
  controller.pin(null);
  assert.equal(states[states.length - 1].kind, 'empty');
  const A = okPin(2461000.5, 300);
  controller.pin(A);
  await flush();
  const count = states.length;
  controller.pin({ ...A }); // same cell, rebuilt readout (a launch-site change)
  assert.equal(states.length, count, 'the same cell is not recomputed');
  assert.equal(client.calls.length, 1);
  controller.dispose();
  client.pending.shift()();
  await flush();
  client.pending.shift()?.();
  await flush();
  assert.equal(states.length, count, 'nothing is emitted after dispose');
});

test('a propagation refusal is a value: not-propagatable, never a thrown error', async () => {
  const m = await load();
  const refused = (M) => ({ type: 'grid-result', direction: 'return', bodyId: 'x', M, cells: [], earthSpanRefusedCount: 0, metadata: {}, compute_ms: 0, propagationRefusal: { reason: 'hyperbolic', message: 'cannot propagate' } });
  const states = [];
  const controller = m.controller.createPairedReturnController({
    client: { computeReturnGrid: async (a) => refused(a.M) },
    bodyId: 'x', bodyElements: syntheticElements(), earthMaxTdbSeconds: 1e12, onState: (s) => states.push(s),
  });
  controller.pin(okPin(2461000.5, 300));
  await waitFor(() => states.some((s) => s.kind === 'computed'), 'computed');
  const resolved = m.controller.resolvePairedReturn(states.find((s) => s.kind === 'computed'), true);
  assert.deepEqual(resolved.selection, { kind: 'not-propagatable', message: 'cannot propagate' });
  assert.equal(resolved.branch, null);
});

test('a failing compute becomes an error state and the same cell can be pinned again', async () => {
  const m = await load();
  let fail = true;
  const states = [];
  const controller = m.controller.createPairedReturnController({
    client: { computeReturnGrid: async (a) => { if (fail) throw new Error('boom'); return { type: 'grid-result', direction: 'return', bodyId: 'x', M: a.M, cells: [], earthSpanRefusedCount: 0, metadata: {}, compute_ms: 0 }; } },
    bodyId: 'x', bodyElements: syntheticElements(), earthMaxTdbSeconds: 1e12, onState: (s) => states.push(s),
  });
  const A = okPin(2461000.5, 300);
  controller.pin(A);
  await waitFor(() => states.some((s) => s.kind === 'error'), 'error');
  assert.equal(states.find((s) => s.kind === 'error').message, 'boom');
  fail = false;
  controller.pin({ ...A });
  await waitFor(() => states.some((s) => s.kind === 'computed'), 'computed after retry');
});

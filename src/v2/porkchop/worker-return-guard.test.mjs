import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// NOTE-d (S20 Front C, SLICE_20 SS9.11 item 9c): the return path of the
// porkchop worker must refuse a non-elliptical body as a VALUE. Before this
// guard, computeReturnPorkchopGrid propagated 2015 D1 (e = 1.0035) and the
// propagator threw a RangeError out of the worker.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-worker-return-guard');
const neaFixturePath = path.join(repoRoot, 'tests', 'fixtures', 'v2', 'nea-catalog-slice9.json');

let modulesPromise = null;

function compileModules() {
  fs.rmSync(tempOutDir, { recursive: true, force: true });
  fs.mkdirSync(tempOutDir, { recursive: true });
  const tscBin = path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc');
  const result = spawnSync(
    process.execPath,
    [
      tscBin,
      '--pretty', 'false',
      '--outDir', tempOutDir,
      '--rootDir', path.join(repoRoot, 'src', 'v2'),
      '--module', 'NodeNext',
      '--target', 'ES2020',
      '--moduleResolution', 'NodeNext',
      '--isolatedModules', 'true',
      path.join(repoRoot, 'src', 'v2', 'porkchop', 'porkchop.worker.ts'),
      path.join(repoRoot, 'src', 'v2', 'porkchop', 'propagation-guard.ts'),
      path.join(repoRoot, 'src', 'v2', 'boundary', 'slice9-nea-catalog.ts'),
      path.join(repoRoot, 'src', 'v2', 'app', 'solar-system', 'slice9-runtime-asteroids.ts'),
    ],
    { cwd: repoRoot, encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');
}

async function loadModules() {
  if (!modulesPromise) {
    compileModules();
    modulesPromise = (async () => {
      const importJs = (rel) => import(pathToFileURL(path.join(tempOutDir, rel)).href);
      const [worker, guard, slice9, runtime] = await Promise.all([
        importJs('porkchop/porkchop.worker.js'),
        importJs('porkchop/propagation-guard.js'),
        importJs('boundary/slice9-nea-catalog.js'),
        importJs('app/solar-system/slice9-runtime-asteroids.js'),
      ]);
      const catalog = slice9.ingestSlice9Fixture(JSON.parse(fs.readFileSync(neaFixturePath, 'utf8')));
      const bodies = Object.values(catalog.asteroids).map((b) => runtime.normalizeSlice9BodyForRuntime(b));
      return { ...worker, ...guard, byDesignation: new Map(bodies.map((b) => [b.designation, b])) };
    })();
  }
  return modulesPromise;
}

function makeScope() {
  const handlers = new Map();
  const posted = [];
  return {
    handlers,
    posted,
    scope: {
      addEventListener(type, handler) { handlers.set(type, handler); },
      postMessage(message) { posted.push(message); },
    },
  };
}

const earthStateSeries = [{
  frame: 'FRAME_HELIO_J2000_ICRF',
  tdbSeconds: 0,
  positionM: { x: 1, y: 2, z: 3 },
  velocityMps: { x: 4, y: 5, z: 6 },
}];

const gridParams = {
  depStartJD: 2451545, depEndJD: 2451545, tofMinDays: 200, tofMaxDays: 200, nDep: 1, nTof: 1,
};

// Mutant killed: the assessPropagation call removed from the return path. The
// real kernel then reaches propagateKeplerianStateVectors and throws on e > 1,
// so this test fails by an exception instead of a value.
test('worker return path refuses 2015 D1 (e = 1.0035) as a value, never a throw', async () => {
  const modules = await loadModules();
  const body = modules.byDesignation.get('2015 D1');
  assert.ok(body, '2015 D1 must exist in the fixture catalog');
  assert.ok(body.elements.e > 1, 'fixture precondition: 2015 D1 is hyperbolic');

  const { handlers, posted, scope } = makeScope();
  modules.installPorkchopWorker(scope); // real kernel, no injected computeReturnGrid
  const onMessage = handlers.get('message');
  onMessage({ data: { type: 'init', earthStateSeries } });
  posted.shift();

  assert.doesNotThrow(() => {
    onMessage({
      data: {
        type: 'compute-grid', direction: 'return', bodyId: body.bodyId,
        bodyElements: body.elements, gridParams, M: 0,
      },
    });
  });

  assert.equal(posted.length, 1, 'exactly one result message');
  const message = posted[0];
  assert.equal(message.type, 'grid-result');
  assert.equal(message.direction, 'return');
  assert.deepEqual(message.cells, []);
  assert.equal(message.earthSpanRefusedCount, 0);
  // A hyperbolic orbit has aM < 0, which the guard (like the propagator) trips
  // on before the eccentricity check; the sentence still names the eccentricity.
  assert.equal(message.propagationRefusal.reason, 'non-positive-semi-major-axis');
  assert.equal(message.propagationRefusal.message, modules.propagationRefusalMessage(body.elements.e));
  assert.match(message.propagationRefusal.message, /eccentricity is 1\.0035/);
});

test('worker return path leaves a propagatable body unrefused (no propagationRefusal field)', async () => {
  const modules = await loadModules();
  const body = modules.byDesignation.get('99942');
  assert.ok(body);
  const { handlers, posted, scope } = makeScope();
  modules.installPorkchopWorker(scope, {
    computeReturnGrid: () => ({
      cells: [], earthSpanRefusedCount: 0, metadata: { units: {}, vectorFrame: 'x' }, compute_ms: 0,
    }),
  });
  const onMessage = handlers.get('message');
  onMessage({ data: { type: 'init', earthStateSeries } });
  posted.shift();
  onMessage({
    data: {
      type: 'compute-grid', direction: 'return', bodyId: body.bodyId,
      bodyElements: body.elements, gridParams, M: 0,
    },
  });
  assert.equal(posted.length, 1);
  assert.equal('propagationRefusal' in posted[0], false);
});

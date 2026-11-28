// LR3 mutation survivors #12, #13, #14, #15, #16 (tools/slice20-research/longrun/lr3-mutation/SURVIVORS.md).
// Each test drives one guard in src/v2/core with the input that guard refuses (or short-circuits) and
// asserts the observable result, so deleting the guard changes what the caller sees.
// Tests only; no source change.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-lr3-survivors-core-guards');

fs.rmSync(tempOutDir, { recursive: true, force: true });
fs.mkdirSync(tempOutDir, { recursive: true });

const tscResult = runTsc(
  [
    '--pretty', 'false',
    '--outDir', tempOutDir,
    '--rootDir', path.join(repoRoot, 'src', 'v2'),
    '--module', 'NodeNext',
    '--target', 'ES2020',
    '--moduleResolution', 'NodeNext',
    '--isolatedModules', 'true',
    path.join(repoRoot, 'src', 'v2', 'core', 'index.ts'),
    path.join(repoRoot, 'src', 'v2', 'core', 'lambert', 'izzo.ts'),
    path.join(repoRoot, 'src', 'v2', 'core', 'lambert', 'hyp2f1b.ts'),
  ],
  { cwd: repoRoot, encoding: 'utf8' },
);
assert.equal(tscResult.status, 0, tscResult.stderr || tscResult.stdout || 'tsc failed');

const load = (...segments) => import(pathToFileURL(path.join(tempOutDir, ...segments)).href);
const { createAsteroidCatalogIndex } = await load('core', 'constants', 'asteroids.js');
const { FRAME_HELIO_J2000_ECLIPTIC, FRAME_HELIO_J2000_ICRF, FRAME_GCRS_EARTH } = await load('core', 'frames', 'ids.js');
const { transformCanonicalState } = await load('core', 'frames', 'transform.js');
const { interpolateBodyStateSeries } = await load('core', 'interpolators', 'hermite.js');
const { AssertError } = await load('core', 'invariants', 'runtime.js');
const { createCanonicalState } = await load('core', 'index.js');
const { lambert } = await load('core', 'lambert', 'izzo.js');
const { hyp2f1b } = await load('core', 'lambert', 'hyp2f1b.js');

test('LR3 #12 asteroids.ts:158 createAsteroidCatalogIndex refuses a duplicate SPK id', () => {
  const record = (designation, spkId) => ({
    bodyId: `asteroid-${designation}`,
    bodyClass: 'asteroid',
    designation,
    spkId,
    name: null,
    class: 'APO',
    isCuratedNea: false,
    neo: true,
    pha: false,
    H: 20,
    G: null,
    estimatedRadiusM: 100,
    elementsFrame: FRAME_HELIO_J2000_ECLIPTIC,
  });
  assert.equal(
    createAsteroidCatalogIndex([record('2000 AA', 20000001), record('2000 BB', 20000002)]).bySpkId.size,
    2,
    'control: distinct SPK ids are indexed',
  );
  // Different body ids and designations, same SPK id: only the SPK-id refusal can catch this.
  assert.throws(
    () => createAsteroidCatalogIndex([record('2000 AA', 20000001), record('2000 BB', 20000001)]),
    { message: 'Duplicate asteroid SPK id "20000001"' },
  );
});

test('LR3 #13 transform.ts:206 transformCanonicalState returns the state unchanged for a frame-to-itself transform', () => {
  for (const frame of [FRAME_HELIO_J2000_ICRF, FRAME_HELIO_J2000_ECLIPTIC, FRAME_GCRS_EARTH]) {
    const state = createCanonicalState({
      positionM: { x: 1.4959787e11, y: -2.5e10, z: 3.0e9 },
      velocityMps: { x: 4.0e3, y: 2.9e4, z: -1.2e1 },
      frame,
      tdbSeconds: 8.64e8,
    });
    // No heliocentric state provider is configured here, so a transform that is not the identity
    // cannot succeed; the only correct answer for from === to is the same state in the same frame.
    const result = transformCanonicalState(state, frame, frame, state.tdbSeconds);
    assert.deepEqual(result, state, `${frame} -> ${frame} must leave the state as it was`);
    assert.equal(result.frame, frame);
  }
});

test('LR3 #14 hermite.ts:87 interpolateBodyStateSeries refuses an empty sample series with the body\'s interpolation invariant', () => {
  const expectedInvariantByBody = { earth: 'INV-008', phobos: 'INV-011', jupiter: 'INV-009', saturn: 'INV-010' };
  for (const [bodyId, invariantId] of Object.entries(expectedInvariantByBody)) {
    assert.throws(
      () => interpolateBodyStateSeries(bodyId, [], 1_000_000),
      (error) => {
        assert.ok(error instanceof AssertError, `${bodyId}: expected an AssertError, got ${error?.name}: ${error?.message}`);
        assert.equal(error.invariantId, invariantId, `${bodyId}: the refusal must carry that body's invariant id`);
        assert.equal(error.message, `${invariantId}: Cannot interpolate empty sample series for body '${bodyId}'`);
        return true;
      },
    );
  }
});

// Vallado's worked Lambert example (the transfer used by the repo's end-to-end Lambert test):
// r1 and r2 in km, tof in seconds, k = Earth GM in km^3/s^2.
const LAMBERT_K = 398600.4418;
const LAMBERT_R1 = [15945.34, 0, 0];
const LAMBERT_R2 = [12214.83399, 10249.46731, 0];
const LAMBERT_TOF = 76 * 60;

test('LR3 #16 izzo.ts:126 lambert reports no_convergence instead of a solution when the iteration budget runs out', () => {
  const converged = lambert(LAMBERT_K, LAMBERT_R1, LAMBERT_R2, LAMBERT_TOF);
  assert.equal(converged.ok, true, 'control: the default iteration budget converges on this transfer');
  const starved = lambert(LAMBERT_K, LAMBERT_R1, LAMBERT_R2, LAMBERT_TOF, { max_iter: 1 });
  assert.deepEqual(starved, { ok: false, reason: 'no_convergence' });
});

test('LR3 #15 hyp2f1b.ts:31 hyp2f1b stops summing once a term is below 1e-15 of the sum', () => {
  // Characterization pin, not an accuracy test. The series is plain IEEE +, * and / (no libm call), so its
  // double result is the same on every engine. Summing on to MAX_ITER instead of stopping at the 1e-15 rule
  // moves the last digits (x = 0.5: 2.3561944901923444 stopped, 2.356194490192346 not stopped), so these
  // literals - recorded from the code as it stood at d0f1fc8 - fail if the stop rule is removed.
  // Regenerating them is a deliberate decision about hyp2f1b's stopping behaviour.
  const stoppedValues = [
    [0.25, 1.41839915231229],
    [0.3, 1.544424307841177],
    [0.5, 2.3561944901923444],
  ];
  for (const [x, expected] of stoppedValues) {
    assert.equal(hyp2f1b(x), expected, `hyp2f1b(${x}) must be the sum stopped by the 1e-15 rule`);
  }
  // Control: the pinned values are also accurate (x = 0.5 has the closed form 3*pi/4).
  assert.ok(Math.abs(hyp2f1b(0.5) - (3 * Math.PI) / 4) < 1e-14, 'control: hyp2f1b(0.5) is 3*pi/4 to 1e-14');
});

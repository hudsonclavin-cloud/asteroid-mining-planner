// LR3 mutation survivors #1-#5 (tools/slice20-research/longrun/lr3-mutation/SURVIVORS.md).
// Each test drives one validation guard in src/v2/core/constants/asteroids.ts with the defect it
// refuses and asserts the refusal itself (the thrown message), next to a valid-input control, so
// deleting the guard changes the observed result. Tests only; no source change.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-lr3-survivors-asteroid-guards');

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
  ],
  { cwd: repoRoot, encoding: 'utf8' },
);
assert.equal(tscResult.status, 0, tscResult.stderr || tscResult.stdout || 'tsc failed');

const {
  toAsteroidBodyId,
  deriveAsteroidDiameterKmFromAbsoluteMagnitude,
  eccentricityBandForBody,
  hasOrbitLineForBody,
  createAsteroidCatalogIndex,
} = await import(pathToFileURL(path.join(tempOutDir, 'core', 'constants', 'asteroids.js')).href);
const { FRAME_HELIO_J2000_ECLIPTIC } = await import(
  pathToFileURL(path.join(tempOutDir, 'core', 'frames', 'ids.js')).href
);

function asteroidRecord(overrides = {}) {
  return {
    bodyId: 'asteroid-2000 AA',
    bodyClass: 'asteroid',
    designation: '2000 AA',
    spkId: 20000001,
    name: null,
    class: 'APO',
    isCuratedNea: false,
    neo: true,
    pha: false,
    H: 20,
    G: null,
    estimatedRadiusM: 100,
    elementsFrame: FRAME_HELIO_J2000_ECLIPTIC,
    ...overrides,
  };
}

test('LR3 #1 asteroids.ts:66 toAsteroidBodyId refuses an empty or non-string designation', () => {
  assert.equal(toAsteroidBodyId('433'), 'asteroid-433', 'control: a real designation maps to its body id');
  assert.throws(() => toAsteroidBodyId(''), { message: 'Asteroid designation must be a non-empty string' });
  assert.throws(() => toAsteroidBodyId(433), { message: 'Asteroid designation must be a non-empty string' });
  assert.throws(() => toAsteroidBodyId(undefined), { message: 'Asteroid designation must be a non-empty string' });
});

test('LR3 #2 asteroids.ts:77 deriveAsteroidDiameterKmFromAbsoluteMagnitude refuses a non-finite H', () => {
  const control = deriveAsteroidDiameterKmFromAbsoluteMagnitude(20);
  assert.ok(Number.isFinite(control) && control > 0, 'control: finite H gives a finite positive diameter');
  for (const badH of [NaN, Infinity, -Infinity]) {
    assert.throws(
      () => deriveAsteroidDiameterKmFromAbsoluteMagnitude(badH),
      { message: 'Asteroid absolute magnitude H must be finite' },
      `H = ${badH} must be refused, not turned into a diameter`,
    );
  }
});

test('LR3 #3 asteroids.ts:91 eccentricityBandForBody refuses a negative or non-finite eccentricity', () => {
  assert.equal(eccentricityBandForBody(0.05), 'A', 'control: a valid eccentricity is banded');
  for (const badE of [-0.01, -1, NaN, Infinity]) {
    assert.throws(
      () => eccentricityBandForBody(badE),
      { message: 'Asteroid eccentricity must be a finite non-negative number' },
      `e = ${badE} must be refused, not banded`,
    );
  }
});

test('LR3 #4 asteroids.ts:107 hasOrbitLineForBody refuses a non-finite H', () => {
  assert.equal(hasOrbitLineForBody(10), true, 'control: a bright body has an orbit line');
  for (const badH of [NaN, Infinity, -Infinity]) {
    assert.throws(
      () => hasOrbitLineForBody(badH),
      { message: 'Asteroid absolute magnitude H must be finite' },
      `H = ${badH} must be refused, not answered with a boolean`,
    );
  }
});

test('LR3 #5 asteroids.ts:122 createAsteroidCatalogIndex refuses a record whose body id is not an asteroid id', () => {
  const index = createAsteroidCatalogIndex([asteroidRecord()]);
  assert.equal(index.byBodyId.size, 1, 'control: a well-formed record is indexed');
  // "bogus" also mismatches its designation, so the refusal must be the body-id one, not a later guard's.
  assert.throws(
    () => createAsteroidCatalogIndex([asteroidRecord({ bodyId: 'bogus' })]),
    { message: 'Invalid asteroid body id "bogus"' },
  );
  // A bare prefix with no designation after it is not an asteroid id either.
  assert.throws(
    () => createAsteroidCatalogIndex([asteroidRecord({ bodyId: 'asteroid-' })]),
    { message: 'Invalid asteroid body id "asteroid-"' },
  );
});

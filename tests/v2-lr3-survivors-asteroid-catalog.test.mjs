// LR3 mutation survivors #6-#10 (tools/slice20-research/longrun/lr3-mutation/SURVIVORS.md).
// Each test hands createAsteroidCatalogIndex (src/v2/core/constants/asteroids.ts) a catalog with exactly
// one defect and asserts the refusal itself (the thrown message), beside a valid control, so deleting
// that guard changes the observed result. Tests only; no source change.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-lr3-survivors-asteroid-catalog');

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

const { createAsteroidCatalogIndex } = await import(
  pathToFileURL(path.join(tempOutDir, 'core', 'constants', 'asteroids.js')).href
);
const { FRAME_HELIO_J2000_ECLIPTIC, FRAME_HELIO_J2000_ICRF } = await import(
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

function withEccentricity(e, overrides = {}) {
  return asteroidRecord({
    elements: { aM: 1.5e11, e, iRad: 0.1, omRad: 0.2, wRad: 0.3, maRad: 0.4, epochTdbSeconds: 0 },
    ...overrides,
  });
}

test('LR3 #6 asteroids.ts:125 createAsteroidCatalogIndex refuses a body id that does not match its designation', () => {
  assert.equal(createAsteroidCatalogIndex([asteroidRecord()]).byBodyId.size, 1, 'control: matching id is indexed');
  assert.throws(
    () => createAsteroidCatalogIndex([asteroidRecord({ bodyId: 'asteroid-2000 BB' })]),
    { message: 'Asteroid body id "asteroid-2000 BB" does not match designation "2000 AA"' },
  );
});

test('LR3 #7 asteroids.ts:130 createAsteroidCatalogIndex refuses elements that are not in the heliocentric ecliptic frame', () => {
  assert.equal(createAsteroidCatalogIndex([asteroidRecord()]).byBodyId.size, 1, 'control: ecliptic frame is indexed');
  assert.throws(
    () => createAsteroidCatalogIndex([asteroidRecord({ elementsFrame: FRAME_HELIO_J2000_ICRF })]),
    {
      message:
        `Asteroid "asteroid-2000 AA" must use ${FRAME_HELIO_J2000_ECLIPTIC}; received ${FRAME_HELIO_J2000_ICRF}`,
    },
  );
});

test('LR3 #8 asteroids.ts:139 createAsteroidCatalogIndex refuses an eccentricity band that disagrees with the elements', () => {
  // e = 0.05 is band A; a record that declares band A is accepted, one that declares D is refused.
  assert.equal(
    createAsteroidCatalogIndex([withEccentricity(0.05, { eccentricityBand: 'A' })]).byBodyId.size,
    1,
    'control: the band that matches the elements is indexed',
  );
  assert.throws(
    () => createAsteroidCatalogIndex([withEccentricity(0.05, { eccentricityBand: 'D' })]),
    { message: 'Asteroid "asteroid-2000 AA" eccentricityBand mismatch: expected A, received D' },
  );
});

test('LR3 #9 asteroids.ts:146 createAsteroidCatalogIndex refuses an orbit-line flag that disagrees with H', () => {
  // H = 20 is faint (no orbit line); H = 5 is bright (orbit line).
  assert.equal(
    createAsteroidCatalogIndex([asteroidRecord({ H: 20, hasOrbitLine: false })]).byBodyId.size,
    1,
    'control: the flag that matches H is indexed',
  );
  assert.throws(
    () => createAsteroidCatalogIndex([asteroidRecord({ H: 20, hasOrbitLine: true })]),
    { message: 'Asteroid "asteroid-2000 AA" hasOrbitLine mismatch: expected false, received true' },
  );
  assert.throws(
    () => createAsteroidCatalogIndex([asteroidRecord({ H: 5, hasOrbitLine: false })]),
    { message: 'Asteroid "asteroid-2000 AA" hasOrbitLine mismatch: expected true, received false' },
  );
});

test('LR3 #10 asteroids.ts:152 createAsteroidCatalogIndex refuses a duplicate body id', () => {
  const second = asteroidRecord({ spkId: 20000002 });
  assert.equal(
    createAsteroidCatalogIndex([asteroidRecord(), asteroidRecord({ bodyId: 'asteroid-2000 BB', designation: '2000 BB', spkId: 20000002 })])
      .byBodyId.size,
    2,
    'control: two distinct records are indexed',
  );
  // Same body id and designation, different SPK id: the body-id refusal must be the one reported.
  assert.throws(
    () => createAsteroidCatalogIndex([asteroidRecord(), second]),
    { message: 'Duplicate asteroid body id "asteroid-2000 AA"' },
  );
});

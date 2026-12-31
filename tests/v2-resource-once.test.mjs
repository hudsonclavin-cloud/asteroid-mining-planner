// One fetch per resource per page load (Slice 21 LOCK-7).
// The 3D page reads the NEA catalog from two places (the scene and the mission overlay) and the tier table from
// two places (the scene and the catalog list panel). These tests call the real loaders the way one page load
// does and count the fetches the loaders make.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-resource-once');

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const tsc = runTsc(
  [
    '--pretty', 'false',
    '--outDir', outDir,
    '--rootDir', path.join(repoRoot, 'src', 'v2'),
    '--module', 'NodeNext',
    '--target', 'ES2020',
    '--moduleResolution', 'NodeNext',
    '--isolatedModules', 'true',
    '--skipLibCheck', 'true',
    path.join(repoRoot, 'src', 'v2', 'boundary', 'slice9-nea-catalog.ts'),
    path.join(repoRoot, 'src', 'v2', 'boundary', 'tier-assignments.ts'),
  ],
  { cwd: repoRoot, encoding: 'utf8' },
);
assert.equal(tsc.status, 0, tsc.stdout || tsc.stderr);

const load = (relative) => import(pathToFileURL(path.join(outDir, relative)).href);
const catalogJson = fs.readFileSync(path.join(repoRoot, 'tests', 'fixtures', 'v2', 'nea-catalog-slice9.json'), 'utf8');
const tierJson = JSON.stringify({
  records: Object.fromEntries(Array.from({ length: 41_906 }, (_, i) => [`body-${i}`, { tier: 'L0' }])),
});

/** Installs a counting fetch for the duration of fn. respond(url, callNumber) returns the body text, or a status. */
async function withFetch(respond, fn) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    const answer = respond(url, calls.filter((u) => u === url).length);
    if (typeof answer === 'number') {
      return { ok: false, status: answer, statusText: 'refused by the test', async json() { throw new Error('no body'); } };
    }
    return { ok: true, status: 200, statusText: 'OK', async json() { return JSON.parse(answer); } };
  };
  try {
    return await fn(calls);
  } finally {
    globalThis.fetch = original;
  }
}

test('the NEA catalog is fetched once when two parts of a page load it', async () => {
  const { loadSlice9NeaCatalogFixture } = await load('boundary/slice9-nea-catalog.js');
  await withFetch(() => catalogJson, async (calls) => {
    // The scene and the mission overlay start their loads in the same tick; a third reader arrives later.
    const [scene, overlay] = await Promise.all([loadSlice9NeaCatalogFixture(), loadSlice9NeaCatalogFixture()]);
    const later = await loadSlice9NeaCatalogFixture();
    assert.equal(calls.length, 1, `the catalog was fetched ${calls.length} times: ${calls.join(', ')}`);
    assert.equal(Object.keys(scene.asteroids).length, 41_906);
    assert.equal(overlay, scene, 'both readers receive the same parsed catalog');
    assert.equal(later, scene);
  });
});

test('the tier table is fetched once when two parts of a page load it', async () => {
  const { loadTierAssignments } = await load('boundary/tier-assignments.js');
  await withFetch(() => tierJson, async (calls) => {
    const [scene, panel] = await Promise.all([loadTierAssignments(), loadTierAssignments()]);
    const later = await loadTierAssignments();
    assert.equal(calls.length, 1, `the tier table was fetched ${calls.length} times`);
    assert.equal(scene.size, 41_906);
    assert.equal(panel, scene);
    assert.equal(later, scene);
  });
});

test('a failed load is not remembered: the next call fetches again and succeeds', async () => {
  const { loadTierAssignments } = await load('boundary/tier-assignments.js');
  await withFetch((url, callNumber) => (callNumber === 1 ? 503 : tierJson), async (calls) => {
    await assert.rejects(loadTierAssignments(), /503/);
    const tiers = await loadTierAssignments();
    assert.equal(tiers.size, 41_906);
    assert.equal(calls.length, 2, 'one failed fetch, then one successful fetch');
    await loadTierAssignments();
    assert.equal(calls.length, 2, 'the successful load is then shared');
  });
});

test('two different resources are two fetches, and a new fetch implementation starts clean', async () => {
  const { loadTierAssignments } = await load('boundary/tier-assignments.js');
  const { loadSlice9NeaCatalogFixture } = await load('boundary/slice9-nea-catalog.js');
  await withFetch((url) => (url.includes('tier-sizing-per-body') ? tierJson : catalogJson), async (calls) => {
    await Promise.all([loadTierAssignments(), loadSlice9NeaCatalogFixture(), loadTierAssignments()]);
    assert.equal(calls.length, 2);
    assert.equal(calls.filter((url) => url.includes('tier-sizing-per-body')).length, 1);
    assert.equal(calls.filter((url) => url.includes('nea-catalog-slice9')).length, 1);
  });
  // A second "page" (another fetch implementation) does not inherit the first one's responses.
  await withFetch(() => tierJson, async (calls) => {
    await loadTierAssignments();
    assert.equal(calls.length, 1);
  });
});

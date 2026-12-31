// Since one fetch serves every reader (resource-once), the 3D page's readers share one catalog object and one tier
// table. This test freezes both, then runs the readers of the 3D page over them: the scene (normalise, index, worker
// bodies, asteroid renderer), and the catalog list panel (every sort, a filter, a search). A write by any of them
// into a shared object throws.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-resource-shared-frozen');
const source = (...parts) => path.join(repoRoot, 'src', 'v2', ...parts);

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const tsc = runTsc(
  [
    '--pretty', 'false',
    '--outDir', outDir,
    '--rootDir', source(),
    '--module', 'NodeNext',
    '--target', 'ES2020',
    '--moduleResolution', 'NodeNext',
    '--isolatedModules', 'true',
    '--skipLibCheck', 'true',
    source('app', 'catalog-list', 'panel.ts'),
    source('app', 'solar-system', 'slice9-runtime-asteroids.ts'),
    source('render', 'asteroid-renderer.ts'),
  ],
  { cwd: repoRoot, encoding: 'utf8' },
);
assert.equal(tsc.status, 0, tsc.stdout || tsc.stderr);
const load = (relative) => import(pathToFileURL(path.join(outDir, relative)).href);
const readJson = (...parts) => fs.readFileSync(path.join(repoRoot, ...parts), 'utf8');

function deepFreeze(value) {
  if (value === null || typeof value !== 'object' || Object.isFrozen(value)) return value;
  if (value instanceof Map) {
    for (const entry of value.values()) deepFreeze(entry);
    for (const name of ['set', 'delete', 'clear']) {
      value[name] = () => { throw new TypeError(`a reader called ${name}() on a shared map`); };
    }
  } else {
    for (const entry of Object.values(value)) deepFreeze(entry);
  }
  return Object.freeze(value);
}

/** Every vnode of a tree, so the test can see that the panel really rendered rows. */
function countRows(node, found = []) {
  if (Array.isArray(node)) {
    for (const child of node) countRows(child, found);
  } else if (node && typeof node === 'object') {
    if (node.props?.['data-body-id'] !== undefined || node.props?.row !== undefined || node.key?.startsWith?.('asteroid-')) found.push(node);
    countRows(node.props?.children, found);
  }
  return found;
}

test('the 3D page\'s readers do not write into the shared catalog or tier table', async () => {
  const bodies = {
    'nea-catalog-slice9': readJson('tests', 'fixtures', 'v2', 'nea-catalog-slice9.json'),
    'tier-sizing-per-body': readJson('docs', 'tier-sizing-per-body.json'),
    'lambert-screen-cache': readJson('docs', 'lambert-screen-cache.json'),
  };
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    const key = Object.keys(bodies).find((name) => url.includes(name));
    assert.ok(key, `unexpected fetch ${url}`);
    return { ok: true, status: 200, statusText: 'OK', async json() { return JSON.parse(bodies[key]); } };
  };
  try {
    const { loadTierAssignments } = await load('boundary/tier-assignments.js');
    const { loadSlice9NeaCatalogFixture } = await load('boundary/slice9-nea-catalog.js');
    const catalog = deepFreeze(await loadSlice9NeaCatalogFixture());
    const tiers = deepFreeze(await loadTierAssignments());
    // Control: the freeze bites.
    const first = Object.values(catalog.asteroids)[0];
    assert.throws(() => { first.H = 0; }, TypeError);
    assert.throws(() => { first.elements.aM = 0; }, TypeError);
    assert.throws(() => tiers.set('x', null), /shared map/);

    // The scene, as runtime.ts uses them.
    const runtime = await load('app/solar-system/slice9-runtime-asteroids.js');
    const { createAsteroidCatalogIndex } = await load('core/constants/asteroids.js');
    const { AsteroidRenderer } = await load('render/asteroid-renderer.js');
    const asteroidBodies = Object.values(catalog.asteroids).map(runtime.normalizeSlice9BodyForRuntime);
    createAsteroidCatalogIndex(asteroidBodies);
    runtime.buildSlice9RuntimePropagationBodies(asteroidBodies);
    new AsteroidRenderer(asteroidBodies, { // the page's own partition settings (runtime.ts)
      cellRenderer: {
        partitionStrategy: 'slice9-hybrid',
        slice9HybridConfig: { coarseCellSizeAu: 1, fineCellSizeAu: 0.25, densityTrigger: 200 },
      },
    });
    for (const body of asteroidBodies.slice(0, 2000)) assert.ok(tiers.get(body.designation));

    // The catalog list panel, which holds the same two objects.
    const store = await load('app/ui-store/index.js');
    const panel = await load('app/catalog-list/panel.js');
    await new Promise((resolve) => setImmediate(resolve)); // the panel's own module-level loads
    await new Promise((resolve) => setImmediate(resolve));
    store.setCatalog(catalog);
    for (const sortKey of ['designation-asc', 'designation-desc', 'class-asc', 'absolute-magnitude-asc', 'absolute-magnitude-desc']) {
      store.setSort(sortKey);
      assert.ok(countRows(panel.renderPanel()).length > 0, `${sortKey}: the panel rendered no row`);
    }
    store.setFilterClass(first.orbitClass);
    store.setSearch('a');
    panel.renderPanel();

    assert.equal(calls.filter((url) => url.includes('tier-sizing-per-body')).length, 1, 'the panel shares the scene\'s tier table');
    assert.equal(calls.filter((url) => url.includes('nea-catalog-slice9')).length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

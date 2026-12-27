import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

// S21 UI-R1 frame time: a propagation reply moves the bodies without rebuilding the asteroid cells. The cells are
// rebuilt only when more than 2% of the bodies have left the cell they were put in, and at most once a second.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-render-asteroid-cell-updates');
const AU_M = 149_597_870_700;
const VIEWPORT = { width: 900, height: 900 };
let AsteroidCellRenderer; let propagateKeplerianState; let ingestSlice8Fixture; let THREE;

test.before(async () => {
  fs.rmSync(outDir, { recursive: true, force: true });
  const src = (...p) => path.join(repoRoot, 'src', 'v2', ...p);
  const r = runTsc(['--pretty', 'false', '--outDir', outDir, '--rootDir', src(), '--module', 'NodeNext', '--target', 'ES2020',
    '--moduleResolution', 'NodeNext', '--isolatedModules', 'true', src('render', 'asteroid-cell-renderer.ts'),
    src('boundary', 'horizons.ts'), src('core', 'propagators', 'keplerian.ts')], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  const load = (...p) => import(pathToFileURL(path.join(outDir, ...p)).href);
  ({ AsteroidCellRenderer } = await load('render', 'asteroid-cell-renderer.js'));
  ({ propagateKeplerianState } = await load('core', 'propagators', 'keplerian.js'));
  ({ ingestSlice8Fixture } = await load('boundary', 'horizons.js'));
  // The compiled module resolves 'three' to this same instance. With a second copy, the renderer's instanceof checks on
  // the camera fail and culling silently switches off, so every test here also asserts that something was culled.
  THREE = await import('three');
});

const au = (x, y, z) => new THREE.Vector3(x * AU_M, y * AU_M, z * AU_M);
const body = (index, positionM, elements) => ({ bodyId: `asteroid-${index}`, estimatedRadiusM: 1_000_000 + index, anchorState: { positionM }, elements });

/** 200 bodies, each at the centre of its own 1 AU cell: x and y from -4.5 to 4.5 AU, z at -0.5 and 0.5 AU. */
function gridOf200() {
  const positions = Array.from({ length: 200 }, (_, i) => au((i % 10) - 4.5, (Math.floor(i / 10) % 10) - 4.5, i < 100 ? -0.5 : 0.5));
  const clock = { ms: 0 };
  const renderer = new AsteroidCellRenderer(positions.map((p, i) => body(i, p.clone())), { partitionStrategy: 'slice9-hybrid', nowMs: () => clock.ms });
  return { positions, clock, renderer };
}

/** A camera 0.1 AU above targetM (canonical metres) looking down -z, in the scene of an anchor at the target. */
function lookDownAt(renderer, targetM) {
  const camera = new THREE.PerspectiveCamera(45, 1, 1, 1e15);
  camera.position.set(0, 0, 0.1 * AU_M);
  camera.updateMatrixWorld(true);
  renderer.setAnchorPositionM(targetM);
  return camera;
}
const rayDown = (renderer, targetM) => {
  renderer.setAnchorPositionM(targetM);
  return new THREE.Ray(new THREE.Vector3(0, 0, 0.1 * AU_M), new THREE.Vector3(0, 0, -1));
};

/** Drawn position by body index. Every test body has its own radius, so the instance scale names the body. */
function drawnBodies(renderer) {
  const drawn = new Map(); const m = new THREE.Matrix4(); const p = new THREE.Vector3(); const q = new THREE.Quaternion(); const s = new THREE.Vector3();
  for (const mesh of renderer.getRootGroup().children) {
    if (!mesh.visible) continue;
    for (let i = 0; i < mesh.count; i += 1) {
      mesh.getMatrixAt(i, m); m.decompose(p, q, s);
      const index = Math.round(s.x) - 1_000_000;
      assert.ok(!drawn.has(index), `body ${index} is drawn twice`);
      drawn.set(index, p.toArray());
    }
  }
  return drawn;
}
const assertSomethingCulled = (renderer, total) => assert.ok(renderer.getCellStats().visibleBodies < total, 'nothing was culled: is there a second copy of three?');
const meshesOf = (renderer) => renderer.getRootGroup().children.slice();
const sameMeshes = (a, b) => a.length === b.length && a.every((mesh, i) => mesh === b[i]);
const moveOutOfCell = (positions, count) => { for (let i = 0; i < count; i += 1) positions[i].x += 1.1 * AU_M; };

test('(i) 50 replies in which no body leaves its cell create no mesh and keep the same mesh objects', () => {
  const { positions, clock, renderer } = gridOf200();
  const camera = lookDownAt(renderer, positions[0]);
  const before = meshesOf(renderer);
  assert.equal(before.length, 200);
  let added = 0; const root = renderer.getRootGroup(); const add = root.add; root.add = function (...a) { added += a.length; return add.apply(this, a); };
  for (let reply = 1; reply <= 50; reply += 1) {
    clock.ms += 5000;
    for (const p of positions) p.y += 0.005 * AU_M;
    renderer.update(positions, camera, VIEWPORT, reply);
  }
  assert.equal(added, 0, `${added} meshes were created by 50 replies`);
  assert.ok(sameMeshes(before, meshesOf(renderer)));
  assertSomethingCulled(renderer, 200);
});

test('(ii) a body that left its cell is drawn and picked at its new position, and not at its old one', () => {
  const { positions, renderer } = gridOf200();
  const oldPlace = positions[0].clone();
  // The camera sees the new place and none of the old cell, whose near face is 0.6 AU to the side.
  positions[0].copy(au(-3.4, -4.5, -0.5));
  let camera = lookDownAt(renderer, positions[0]);
  renderer.update(positions, camera, VIEWPORT, 1);
  assertSomethingCulled(renderer, 200);
  assert.deepEqual(drawnBodies(renderer).get(0), [0, 0, 0], 'the moved body is in view and not drawn at its new place');
  assert.equal(renderer.raycastIntersectCells(rayDown(renderer, positions[0]))?.bodyIndex, 0, 'the moved body is not picked');

  const far = au(30, 30, 30);
  positions[0].copy(far);
  camera = lookDownAt(renderer, oldPlace);
  renderer.update(positions, camera, VIEWPORT, 2);
  assert.equal(renderer.raycastIntersectCells(rayDown(renderer, oldPlace)), null, 'a body is picked where it no longer is');
  camera = lookDownAt(renderer, far);
  renderer.update(positions, camera, VIEWPORT, 2);
  assert.equal(renderer.raycastIntersectCells(rayDown(renderer, far))?.bodyIndex, 0);
  assertSomethingCulled(renderer, 200);
});

test('(iii) a rebuild disposes every mesh it drops', () => {
  const { positions, clock, renderer } = gridOf200();
  const camera = lookDownAt(renderer, positions[0]);
  const before = meshesOf(renderer);
  const disposed = new Set();
  for (const mesh of before) mesh.addEventListener('dispose', () => disposed.add(mesh));
  clock.ms = 1000;
  moveOutOfCell(positions, 5);
  renderer.update(positions, camera, VIEWPORT, 1);
  const after = new Set(meshesOf(renderer));
  const dropped = before.filter((mesh) => !after.has(mesh));
  assert.ok(dropped.length > 0, 'nothing was rebuilt');
  assert.equal(dropped.filter((mesh) => !disposed.has(mesh)).length, 0, 'dropped meshes were not disposed');
  assertSomethingCulled(renderer, 200);
});

test('(iv) the cells are rebuilt once more than 2% of the bodies have strayed, and at most once a second', () => {
  const { positions, clock, renderer } = gridOf200();
  const camera = lookDownAt(renderer, positions[0]);
  let meshes = meshesOf(renderer);
  const rebuilt = (revision) => { renderer.update(positions, camera, VIEWPORT, revision); const now = meshesOf(renderer); const r = !sameMeshes(meshes, now); meshes = now; return r; };

  clock.ms = 60_000;
  moveOutOfCell(positions, 4);
  assert.equal(rebuilt(1), false, '4 of 200 bodies is 2%, not more');
  moveOutOfCell(positions, 4);
  assert.equal(rebuilt(2), false, 'the same 4 bodies strayed further and were counted again');
  moveOutOfCell(positions, 5);
  assert.equal(rebuilt(3), true, '5 of 200 bodies is more than 2%, a minute after the last rebuild');
  assert.equal(rebuilt(4), false, 'the stray count starts again after a rebuild');

  moveOutOfCell(positions, 10);
  clock.ms = 60_999;
  assert.equal(rebuilt(5), false, 'rebuilt before one second had passed');
  clock.ms = 61_000;
  assert.equal(rebuilt(5), true, 'not rebuilt after one second, although no further reply arrived');
  clock.ms = 120_000;
  assert.equal(rebuilt(5), false);
  assertSomethingCulled(renderer, 200);
});

test('(v) after a jump of one year the drawn positions equal those of a freshly built renderer, body by body', () => {
  const fixture = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests', 'fixtures', 'v2', 'asteroid-catalog-slice8.json'), 'utf8'));
  const catalog = Object.values(ingestSlice8Fixture(fixture).asteroids).filter((a) => a.elements.e < 1);
  const at = (tdbSeconds) => catalog.map((a) => { const p = propagateKeplerianState(a.elements, tdbSeconds, { radiusM: a.estimatedRadiusM }).positionM; return new THREE.Vector3(p.x, p.y, p.z); });
  const t0 = catalog[0].elements.epochTdbSeconds;
  const start = at(t0); const later = at(t0 + 365.25 * 86400);
  const build = (positions) => new AsteroidCellRenderer(positions.map((p, i) => body(i, p.clone())), { partitionStrategy: 'slice9-hybrid', nowMs: () => 0 });
  const moved = build(start); const fresh = build(later);
  const anchor = au(2.5, 0, 0);
  const camera = new THREE.PerspectiveCamera(45, 1, 1, 1e15);
  camera.position.set(0, 0, AU_M); camera.updateMatrixWorld(true);
  for (const r of [moved, fresh]) r.setAnchorPositionM(anchor);
  moved.update(start, camera, VIEWPORT, 1);
  const meshes = meshesOf(moved);
  moved.update(later, camera, VIEWPORT, 2);
  fresh.update(later, camera, VIEWPORT, 1);
  const a = drawnBodies(moved); const b = drawnBodies(fresh);
  for (const r of [moved, fresh]) assertSomethingCulled(r, catalog.length);

  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let inView = 0; let common = 0;
  later.forEach((p, i) => {
    if (frustum.containsPoint(p.clone().sub(anchor))) { inView += 1; assert.ok(a.has(i) && b.has(i), `body ${i} is in view and not drawn`); }
    if (a.has(i) && b.has(i)) { common += 1; assert.deepEqual(a.get(i), b.get(i), `body ${i} is drawn in two different places`); }
  });
  assert.ok(inView > 50 && common >= inView, `only ${inView} bodies in view`);
  assert.ok(sameMeshes(meshes, meshesOf(moved)), 'control: the clock stands still, so the jump was drawn without a rebuild');
});

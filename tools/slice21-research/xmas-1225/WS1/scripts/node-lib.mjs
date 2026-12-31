// Shared by the WS1 Node scripts (no browser). Compiles a clone's own render and catalog modules with the clone's
// own TypeScript (the same way tests/v2-render-asteroid-cell-renderer.test.mjs does) into <clone>/.tmp-tests/, which
// the repository ignores, and loads the real 41,906-body catalog fixture through the product's ingest code.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const AU_M = 149_597_870_700;
export const J2000_OBLIQUITY_RAD = (23.439291111 * Math.PI) / 180; // only used to aim the harness camera

export async function loadClone(clonePath, tag = 'xmas-ws1') {
  const clone = path.resolve(clonePath);
  const out = path.join(clone, '.tmp-tests', tag);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const src = (p) => path.join(clone, 'src', 'v2', p);
  const tsc = spawnSync(process.execPath, [
    path.join(clone, 'node_modules', 'typescript', 'bin', 'tsc'),
    '--pretty', 'false', '--outDir', out, '--rootDir', path.join(clone, 'src', 'v2'),
    '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
    src('render/asteroid-renderer.ts'), src('render/asteroid-cell-renderer.ts'), src('render/slice9-spatial-partition.ts'),
    src('boundary/slice9-nea-catalog.ts'), src('app/solar-system/slice9-runtime-asteroids.ts'),
    src('core/index.ts'), src('core/propagators/keplerian.ts'),
  ], { cwd: clone, encoding: 'utf8' });
  if (tsc.status !== 0) throw new Error(`tsc failed in ${clone}\n${tsc.stdout}${tsc.stderr}`);
  const imp = (p) => import(pathToFileURL(path.join(out, p)).href);
  const [renderer, cell, partition, catalog, runtimeAsteroids, keplerian] = await Promise.all([
    imp('render/asteroid-renderer.js'), imp('render/asteroid-cell-renderer.js'), imp('render/slice9-spatial-partition.js'),
    imp('boundary/slice9-nea-catalog.js'), imp('app/solar-system/slice9-runtime-asteroids.js'), imp('core/propagators/keplerian.js'),
  ]);
  // three must be the very module instance the clone's compiled code imports (the renderer uses instanceof on
  // camera matrices). The compiled ESM resolves 'three' to the package's CommonJS build, so require it from the clone.
  const THREE = createRequire(path.join(clone, 'package.json'))('three');
  const fixture = JSON.parse(fs.readFileSync(path.join(clone, 'tests', 'fixtures', 'v2', 'nea-catalog-slice9.json'), 'utf8'));
  const canonical = catalog.ingestSlice9Fixture(fixture);
  const bodies = Object.values(canonical.asteroids).map(runtimeAsteroids.normalizeSlice9BodyForRuntime);
  const workerBodies = runtimeAsteroids.buildSlice9RuntimePropagationBodies(bodies);

  /** The worker's pass, restated from asteroid-propagation-worker.ts: one Float64Array of positions in metres. */
  function propagate(tdbSeconds) {
    const positionsM = new Float64Array(workerBodies.length * 3);
    for (let i = 0; i < workerBodies.length; i += 1) {
      const body = workerBodies[i];
      if (runtimeAsteroids.isSlice9RuntimeEllipticBody(body)) {
        const p = keplerian.propagateKeplerianStateVectors(body.elements, tdbSeconds, { radiusM: body.renderRadiusM });
        positionsM[i * 3] = p.positionM.x; positionsM[i * 3 + 1] = p.positionM.y; positionsM[i * 3 + 2] = p.positionM.z;
      } else {
        positionsM[i * 3] = body.anchorPositionM[0]; positionsM[i * 3 + 1] = body.anchorPositionM[1]; positionsM[i * 3 + 2] = body.anchorPositionM[2];
      }
    }
    return positionsM;
  }
  /** runtime.ts writeAsteroidCanonicalPositionsFromBuffer, restated (it is not exported). */
  function writeVectors(positionsM, target) {
    const n = positionsM.length / 3;
    while (target.length < n) target.push(new THREE.Vector3());
    target.length = n;
    for (let i = 0; i < n; i += 1) target[i].set(positionsM[i * 3], positionsM[i * 3 + 1], positionsM[i * 3 + 2]);
    return target;
  }
  /** The page's default view: 45 degree camera, top-down along the ecliptic normal, 8 AU from the Sun. */
  function defaultCamera(radiusM = 8 * AU_M, aspect = 1440 / 900, direction = null) {
    const d = direction ?? { x: 0, y: -Math.sin(J2000_OBLIQUITY_RAD), z: Math.cos(J2000_OBLIQUITY_RAD) };
    const camera = new THREE.PerspectiveCamera(45, aspect, Math.max(1, radiusM * 1e-4), Math.max(radiusM * 10, 5e8));
    camera.position.set(d.x * radiusM, d.y * radiusM, d.z * radiusM);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    return camera;
  }
  return { clone, THREE, bodies, workerBodies, propagate, writeVectors, defaultCamera, renderer, cell, partition, keplerian, runtimeAsteroids };
}

export function quantiles(values) {
  const v = values.filter((x) => Number.isFinite(x)).slice().sort((a, b) => a - b);
  if (v.length === 0) return { count: 0, p50: null, p95: null, max: null, mean: null };
  const q = (p) => v[Math.min(v.length - 1, Math.max(0, Math.ceil(p * v.length) - 1))];
  return { count: v.length, p50: q(0.5), p95: q(0.95), max: v[v.length - 1], mean: v.reduce((s, x) => s + x, 0) / v.length };
}

/** Leaf-cell key of every body under the product's hybrid partition (1 AU / 0.25 AU / trigger 200 by default). */
export function leafKeys(lib, positionsM, config = { coarseCellSizeAu: 1, fineCellSizeAu: 0.25, densityTrigger: 200 }) {
  const n = positionsM.length / 3;
  const km = new Array(n);
  for (let i = 0; i < n; i += 1) km[i] = { x: positionsM[i * 3] / 1000, y: positionsM[i * 3 + 1] / 1000, z: positionsM[i * 3 + 2] / 1000 };
  const hybrid = lib.partition.partitionSlice9HybridPositions(km, config);
  const keys = new Array(n);
  for (const leaf of hybrid.leafCells) for (const b of leaf.bodyIndices) keys[b] = leaf.key;
  return { keys, leafCount: hybrid.leafCells.length };
}

// 2026-12-25T00:00:00 TDB as seconds past J2000 TDB (JD 2461399.5): the date this run was made.
export const T0_TDB_SECONDS = (2461399.5 - 2451545.0) * 86400;

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';
// S21 UI-R2: the selected asteroid is drawn at a minimum on-screen size, and the focus readout says when it is.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-render-selected-asteroid-mark');
const VIEWPORT = { width: 1440, height: 900 };
const RADIUS_M = 161.22447352763214; // Bennu's catalog radius
let THREE;
let render;
let core;
let readoutSuffix;

test.before(async () => {
  fs.rmSync(outDir, { recursive: true, force: true });
  const result = runTsc(['--pretty', 'false', '--outDir', outDir, '--rootDir', path.join(repoRoot, 'src', 'v2'),
    '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
    path.join(repoRoot, 'src', 'v2', 'app', 'solar-system', 'runtime.ts')], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const load = (...parts) => import(pathToFileURL(path.join(outDir, ...parts)).href);
  THREE = await import('three');
  render = await load('render', 'asteroid-renderer.js');
  core = await load('core', 'index.js');
  ({ selectedMarkReadoutSuffix: readoutSuffix } = await load('app', 'solar-system', 'runtime.js'));
});

function draw(cameraDistanceM, { selected = true } = {}) {
  const aM = 1.6e11;
  const asteroid = {
    bodyId: 'asteroid-101955', bodyClass: 'asteroid', designation: '101955', spkId: 101955, name: null, class: 'APO',
    isCuratedNea: true, neo: true, pha: true, H: 20.2, G: 0.15, estimatedRadiusM: RADIUS_M,
    elementsFrame: core.FRAME_HELIO_J2000_ECLIPTIC, eccentricityBand: 'A', hasOrbitLine: true,
    anchorState: core.createCanonicalState({ frame: core.FRAME_HELIO_J2000_ICRF, tdbSeconds: 0, radiusM: RADIUS_M,
      positionM: { x: aM, y: 0, z: 0 }, velocityMps: { x: 0, y: 0, z: 0 } }),
    elements: { aM, e: 0, iRad: 0, omRad: 0, wRad: 0, maRad: 0, epochTdbSeconds: 0 },
  };
  const renderer = new render.AsteroidRenderer([asteroid]);
  const camera = new THREE.PerspectiveCamera(45, VIEWPORT.width / VIEWPORT.height, 1, 1e13);
  camera.position.set(0, 0, cameraDistanceM);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  renderer.setFocusedAsteroid(selected ? asteroid.bodyId : null);
  renderer.update({ anchorPositionM: { x: aM, y: 0, z: 0 }, camera, tdbSeconds: 0, viewport: VIEWPORT });
  // Diameter of the drawn mesh in CSS px, by projecting two opposite points of it through the real camera.
  const mesh = renderer.focusedMesh;
  const edge = (sign) => mesh.position.clone().add(new THREE.Vector3(0, sign * mesh.scale.y, 0)).project(camera).y;
  const drawnPx = mesh.visible ? ((edge(1) - edge(-1)) / 2) * VIEWPORT.height : null;
  return { renderer, asteroid, drawnPx, text: `Focus X${readoutSuffix(renderer.getSelectedMarkFloor())}` };
}

test('UI-R2 mark: below the floor the selected asteroid is drawn at the floor and the readout says not to scale', () => {
  const minPx = render.SELECTED_ASTEROID_MIN_DIAMETER_PX;
  for (const cameraDistanceM of [1.495978707e8, 1.495978707e9, 1.495978707e10, 1.2e12]) {
    const { renderer, asteroid, drawnPx, text } = draw(cameraDistanceM);
    const truePx = ((2 * RADIUS_M) / cameraDistanceM) * (VIEWPORT.height / 2 / Math.tan(Math.PI / 8));
    assert.ok(truePx < 1, 'control: the true size is far below the floor here');
    assert.ok(minPx >= 1 && drawnPx !== null && Math.abs(drawnPx - minPx) < 1e-6, `drawn ${drawnPx} px at ${cameraDistanceM} m`);
    assert.equal(renderer.getFocusedMeshBodyId(), asteroid.bodyId, 'the mark is pickable as the selected body');
    const match = /^Focus X \u00b7 shown (\S+) px, not to scale \(true size ([0-9.]+) px\)$/.exec(text);
    assert.ok(match, `readout: ${text}`);
    assert.equal(Number(match[1]), minPx);
    assert.ok(Math.abs(Number(match[2]) / truePx - 1) < 0.05, `readout true size ${match[2]}, computed ${truePx}`);
  }
});

test('UI-R2 mark: above the floor the true size is drawn and the readout has no not-to-scale text', () => {
  const { drawnPx, text } = draw(5_161); // default focus distance: tens of px
  const truePx = ((2 * RADIUS_M) / 5_161) * (VIEWPORT.height / 2 / Math.tan(Math.PI / 8));
  assert.ok(truePx > 40);
  assert.ok(Math.abs(drawnPx / truePx - 1) < 1e-9, `drawn ${drawnPx} px, true ${truePx} px`);
  assert.equal(text, 'Focus X');
});

test('UI-R2 mark: no floor and no text when nothing is selected', () => {
  const { renderer, drawnPx, text } = draw(1.495978707e9, { selected: false });
  assert.equal(renderer.getSelectedMarkFloor(), null);
  assert.equal(drawnPx, null);
  assert.equal(text, 'Focus X');
});

test('UI-R2 mark: a true size just under the floor never reads as the floor itself', () => {
  assert.match(readoutSuffix({ minDiameterPx: 10, trueDiameterPx: 9.996 }), /true size 9\.996 px/);
  assert.match(readoutSuffix({ minDiameterPx: 10, trueDiameterPx: 4.8e-7 }), /true size 0\.00000048 px/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

// S21 UI-R2: at the 10 px floor the selected asteroid's mark is unlit, so it is as bright from the night side as from
// the day side. At its true size it is lit by the Sun as before.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-render-selected-mark-unlit');
const RADIUS_M = 161.22447352763214; // Bennu's catalog radius
let THREE; let render; let core;

test.before(async () => {
  fs.rmSync(outDir, { recursive: true, force: true });
  const src = path.join(repoRoot, 'src', 'v2');
  const r = runTsc(['--pretty', 'false', '--outDir', outDir, '--rootDir', src, '--module', 'NodeNext', '--target', 'ES2020',
    '--moduleResolution', 'NodeNext', '--isolatedModules', 'true', path.join(src, 'render', 'asteroid-renderer.ts'),
    path.join(src, 'core', 'index.ts')], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  const load = (...p) => import(pathToFileURL(path.join(outDir, ...p)).href);
  THREE = await import('three');
  render = await load('render', 'asteroid-renderer.js');
  core = await load('core', 'index.js');
});

function selectedAsteroid() {
  const aM = 1.6e11;
  const renderer = new render.AsteroidRenderer([{
    bodyId: 'asteroid-101955', bodyClass: 'asteroid', designation: '101955', spkId: 101955, name: null, class: 'APO',
    isCuratedNea: true, neo: true, pha: true, H: 20.2, G: 0.15, estimatedRadiusM: RADIUS_M,
    elementsFrame: core.FRAME_HELIO_J2000_ECLIPTIC, eccentricityBand: 'A', hasOrbitLine: true,
    anchorState: core.createCanonicalState({ frame: core.FRAME_HELIO_J2000_ICRF, tdbSeconds: 0, radiusM: RADIUS_M,
      positionM: { x: aM, y: 0, z: 0 }, velocityMps: { x: 0, y: 0, z: 0 } }),
    elements: { aM, e: 0, iRad: 0, omRad: 0, wRad: 0, maRad: 0, epochTdbSeconds: 0 },
  }]);
  renderer.setFocusedAsteroid('asteroid-101955');
  const drawAt = (distanceM) => {
    const camera = new THREE.PerspectiveCamera(45, 1.6, 1, 1e13);
    camera.position.set(0, 0, distanceM); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    renderer.update({ anchorPositionM: { x: aM, y: 0, z: 0 }, camera, tdbSeconds: 0, viewport: { width: 1440, height: 900 } });
    assert.equal(renderer.focusedMesh.visible, true);
    return { material: renderer.focusedMesh.material, atFloor: renderer.getSelectedMarkFloor() !== null };
  };
  return { renderer, drawAt };
}

test('the mark is unlit at the floor and lit at its true size, in one colour, in both directions of the zoom', () => {
  const { drawAt } = selectedAsteroid();
  const near = 5_161; const far = 1.495978707e10; // the default focus distance (tens of px), and 0.1 AU
  const colours = new Set();
  for (const distanceM of [near, far, near, far]) {
    const { material, atFloor } = drawAt(distanceM);
    assert.equal(atFloor, distanceM === far);
    assert.equal(material.isMeshBasicMaterial === true, atFloor, atFloor ? 'the floor mark is lit by the Sun' : 'the true-size body is unlit');
    assert.equal(material.isMeshLambertMaterial === true, !atFloor);
    colours.add(material.color.getHex());
  }
  assert.equal(colours.size, 1, 'the mark changes colour at the floor');
});

test('dispose releases both materials of the mark', () => {
  const { renderer, drawAt } = selectedAsteroid();
  const disposed = [];
  for (const [name, distanceM] of [['lit', 5_161], ['unlit', 1.495978707e10]]) drawAt(distanceM).material.addEventListener('dispose', () => disposed.push(name));
  renderer.dispose();
  assert.deepEqual(disposed.sort(), ['lit', 'unlit']);
});

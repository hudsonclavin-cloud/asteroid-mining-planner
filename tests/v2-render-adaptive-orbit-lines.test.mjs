import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';
// S21 UI-R2 / LR-R4: the drawn asteroid orbit line stays within 1 px of the true ellipse, and is rebuilt on every
// camera change and every positions update.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-render-adaptive-orbit-lines');
const AU_M = 149_597_870_700;
const VIEWPORT = { width: 1440, height: 900 };
const FOV_DEG = 45;
let THREE;
let render;
let core;
let kepler;
// The catalog page's own cell partition; the default grid ends at a few AU and refuses Halley at aphelion.
const CELLS = { cellRenderer: { partitionStrategy: 'slice9-hybrid', slice9HybridConfig: { coarseCellSizeAu: 1, fineCellSizeAu: 0.25, densityTrigger: 200 } } };

test.before(async () => {
  fs.rmSync(outDir, { recursive: true, force: true });
  const source = (...parts) => path.join(repoRoot, 'src', 'v2', ...parts);
  const result = runTsc(['--pretty', 'false', '--outDir', outDir, '--rootDir', source(), '--module', 'NodeNext',
    '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
    source('render', 'asteroid-renderer.ts'), source('core', 'index.ts')], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const load = (...parts) => import(pathToFileURL(path.join(outDir, ...parts)).href);
  THREE = await import('three');
  render = await load('render', 'asteroid-renderer.js');
  core = await load('core', 'index.js');
  kepler = await load('core', 'propagators', 'keplerian.js');
});

// Catalog elements (tools/slice21-research/ui-recon-1218/part-a-bodies.json). Three have e above 0.961, where the
// fixed 8,192-step rule was measured to fail at an apsis.
const BODIES = {
  '101955': { radiusM: 161.22447352763214, elements: { aM: 168444415863.63043, e: 0.20369784790713552, iRad: 0.10529366531720277, omRad: 0.03433468367554138, wRad: 1.1591643158154996, maRad: 0.7029021135002829, epochTdbSeconds: 830865600 } },
  '1P': { radiusM: 250, elements: { aM: 2682085627823.3477, e: 0.9679359956953211, iRad: 2.8307587648210633, omRad: 1.0314712132091741, wRad: 1.9589825361944564, maRad: 4.788875192352163, epochTdbSeconds: -1008244800 } },
  '2024 G8': { radiusM: 154.60764586930912, elements: { aM: 21099808460509.867, e: 0.9916894938591901, iRad: 1.7008370499263057, omRad: 0.19654333231494014, wRad: 4.348473936726025, maRad: 0.0070285663348252925, epochTdbSeconds: 830865600 } },
  '2017 UR52': { radiusM: 102.19531048251015, elements: { aM: 52853554092459.28, e: 0.9964262210658009, iRad: 1.8888450108614434, omRad: 3.837197802672809, wRad: 2.643003375702026, maRad: 0.008112353141878081, epochTdbSeconds: 830865600 } },
};

function makeAsteroid(designation, elements, radiusM, hasOrbitLine) {
  return {
    bodyId: `asteroid-${designation}`, bodyClass: 'asteroid', designation, spkId: 1, name: null, class: 'APO',
    isCuratedNea: false, neo: true, pha: false, H: 20, G: 0.15, estimatedRadiusM: radiusM,
    elementsFrame: core.FRAME_HELIO_J2000_ECLIPTIC, eccentricityBand: 'A', hasOrbitLine, elements,
    anchorState: core.createCanonicalState({ frame: core.FRAME_HELIO_J2000_ICRF, tdbSeconds: 0, radiusM,
      positionM: { x: AU_M, y: 0, z: 0 }, velocityMps: { x: 0, y: 0, z: 0 } }),
  };
}

// The scene as the runtime builds it: the anchor at the origin, the camera on a sphere around it.
function makeScene(designation, { meanAnomalyRad = null, elements = BODIES[designation].elements } = {}) {
  const placed = meanAnomalyRad === null ? elements : { ...elements, maRad: meanAnomalyRad };
  const asteroid = makeAsteroid(designation, placed, BODIES[designation].radiusM, true);
  const renderer = new render.AsteroidRenderer([asteroid], CELLS);
  renderer.setFocusedAsteroid(asteroid.bodyId);
  const camera = new THREE.PerspectiveCamera(FOV_DEG, VIEWPORT.width / VIEWPORT.height, 1, 1e13);
  const state = {
    tdbSeconds: placed.epochTdbSeconds, radiusM: 5_161, polar: Math.PI / 3, azimuth: 0.4, pan: new THREE.Vector3(),
    viewport: { ...VIEWPORT }, anchorShift: new THREE.Vector3(), heldAnchorM: null,
  };
  const draw = () => {
    const bodyM = kepler.propagateKeplerianStateVectors(placed, state.tdbSeconds).positionM;
    const anchorM = state.heldAnchorM
      ?? { x: bodyM.x + state.anchorShift.x, y: bodyM.y + state.anchorShift.y, z: bodyM.z + state.anchorShift.z };
    camera.near = Math.max(1, state.radiusM * 1e-4);
    camera.far = Math.max((state.radiusM + state.pan.length()) * 10, 5e8);
    camera.aspect = state.viewport.width / state.viewport.height;
    camera.updateProjectionMatrix();
    camera.position.setFromSphericalCoords(state.radiusM, state.polar, state.azimuth).add(state.pan);
    camera.lookAt(state.pan);
    camera.updateMatrixWorld();
    renderer.update({ anchorPositionM: anchorM, camera, tdbSeconds: state.tdbSeconds, viewport: state.viewport, canonicalPositionsM: [new THREE.Vector3(bodyM.x, bodyM.y, bodyM.z)] });
    return { bodyM, anchorM };
  };
  return { asteroid, renderer, camera, state, draw, elements: placed };
}

function strip(object) {
  const array = object.geometry.getAttribute('position').array;
  const { count } = object.geometry.drawRange;
  return Array.from({ length: count }, (_, k) => new THREE.Vector3(array[k * 3], array[k * 3 + 1], array[k * 3 + 2]).add(object.position));
}

// Farthest visible point of the true ellipse from the drawn line, in CSS px. The truth is computed here from the
// elements, as offsets from the body, so it shares no code with the sampler and loses no digits at close zoom.
function worstOffsetPx(scene, frame, points) {
  const { elements: el, camera, state } = scene;
  const { bodyM, anchorM } = frame;
  const eps = core.J2000_ECLIPTIC_OBLIQUITY_RAD;
  const rotate = (x, y) => new THREE.Vector3(x, y, 0)
    .applyAxisAngle(new THREE.Vector3(0, 0, 1), el.wRad)
    .applyAxisAngle(new THREE.Vector3(1, 0, 0), el.iRad)
    .applyAxisAngle(new THREE.Vector3(0, 0, 1), el.omRad)
    .applyAxisAngle(new THREE.Vector3(1, 0, 0), eps);
  const P = rotate(1, 0);
  const Q = rotate(0, 1);
  const b = el.aM * Math.sqrt(1 - el.e ** 2);
  const body = new THREE.Vector3(bodyM.x, bodyM.y, bodyM.z);
  const E0 = Math.atan2(body.dot(Q) / b, body.dot(P) / el.aM + el.e);
  const bodyRel = body.clone().sub(new THREE.Vector3(anchorM.x, anchorM.y, anchorM.z));
  const truth = (t) => {
    const c1 = -2 * Math.sin(t / 2) ** 2; // cos t - 1
    return bodyRel.clone()
      .addScaledVector(P, el.aM * (Math.cos(E0) * c1 - Math.sin(E0) * Math.sin(t)))
      .addScaledVector(Q, b * (Math.sin(E0) * c1 + Math.cos(E0) * Math.sin(t)));
  };
  const { width: W, height: H } = state.viewport;
  const f = H / 2 / Math.tan((FOV_DEG * Math.PI) / 360);
  const toView = (v) => v.clone().applyMatrix4(camera.matrixWorldInverse);
  const toScreen = (v) => [W / 2 + (f * v.x) / -v.z, H / 2 - (f * v.y) / -v.z];
  const segments = [];
  const view = points.map(toView);
  for (let k = 0; k + 1 < view.length; k += 1) {
    let [p, q] = [view[k], view[k + 1]];
    if (p.z > -camera.near && q.z > -camera.near) continue;
    const cut = (from, to) => from.clone().lerp(to, (-camera.near - from.z) / (to.z - from.z));
    if (p.z > -camera.near) p = cut(p, q);
    else if (q.z > -camera.near) q = cut(q, p);
    segments.push([toScreen(p), toScreen(q)]);
  }
  let worst = 0;
  let seen = 0;
  // Offsets from the body spaced evenly in log, both ways round: every zoom gets dense coverage of what is in view.
  for (let j = 0; j <= 3000; j += 1) {
    for (const sign of [-1, 1]) {
      const v = toView(truth(sign * Math.PI * 10 ** (-13 * (1 - j / 3000))));
      if (v.z > -camera.near) continue;
      const [x, y] = toScreen(v);
      if (x < 0 || x > W || y < 0 || y > H) continue;
      seen += 1;
      let best = Infinity;
      for (const [[ax, ay], [bx, by]] of segments) {
        const dx = bx - ax; const dy = by - ay; const len2 = dx * dx + dy * dy;
        const s = len2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2)) : 0;
        best = Math.min(best, Math.hypot(ax + s * dx - x, ay + s * dy - y));
      }
      worst = Math.max(worst, best);
    }
  }
  assert.ok(seen > 100, `only ${seen} true points in view`);
  return worst;
}

const ZOOMS_M = [5_161, 1.495978707e8, 1.495978707e9, 1.495978707e10, 8 * AU_M];

test('UI-R2 line: within 1 px of the true ellipse at both apsides and mid-orbit, e up to 0.996, at every zoom', () => {
  for (const designation of Object.keys(BODIES)) {
    for (const meanAnomalyRad of [0, Math.PI, 1.3]) {
      const scene = makeScene(designation, { meanAnomalyRad });
      for (const radiusM of ZOOMS_M) {
        for (const polar of [0.2, Math.PI / 3, 1.5]) {
          Object.assign(scene.state, { radiusM, polar });
          const frame = scene.draw();
          const worst = worstOffsetPx(scene, frame, strip(scene.renderer.focusedOrbitLine));
          assert.ok(worst <= 1, `${designation} M=${meanAnomalyRad} camera ${radiusM} m polar ${polar}: ${worst} px`);
        }
      }
    }
  }
});

test('UI-R2 line: known-bad control, the fixed 128-step polygon fails the same measurement', () => {
  const scene = makeScene('1P', { meanAnomalyRad: 1.3 });
  scene.state.radiusM = 1.495978707e10;
  const frame = scene.draw();
  const polygon = kepler.sampleOrbitEllipse(scene.elements, 128)
    .map((p) => new THREE.Vector3(p.x - frame.anchorM.x, p.y - frame.anchorM.y, p.z - frame.anchorM.z));
  assert.ok(worstOffsetPx(scene, frame, polygon) > 10);
});

test('UI-R2 line: both the selected line and the batch have a vertex at the body, stored relative to the anchor', () => {
  const scene = makeScene('1P');
  scene.draw();
  const { focusedOrbitLine, orbitBatch } = scene.renderer;
  // The anchor is the body here, so an anchor-relative vertex at the body is exactly the origin.
  assert.equal(strip(focusedOrbitLine)[0].length(), 0);
  assert.equal(strip(focusedOrbitLine).at(-1).length(), 0);
  scene.renderer.setFocusedAsteroid(null);
  scene.draw();
  assert.ok(orbitBatch.lineSegments.visible);
  const pairs = strip(orbitBatch.lineSegments);
  assert.equal(pairs[0].length(), 0);
  assert.equal(pairs.at(-1).length(), 0);
  for (let k = 1; k + 1 < pairs.length; k += 2) {
    assert.ok(pairs[k].equals(pairs[k + 1]), 'the batch pairs form one unbroken line');
  }
});

test('UI-R2 line: every camera change and every positions update rebuilds both lines; an unchanged frame does not', () => {
  const triggers = {
    'zoom': (s) => { s.radiusM *= 1.25; },
    'pan': (s) => { s.pan.x += 0.1 * s.radiusM; },
    'orbit drag (azimuth)': (s) => { s.azimuth += 0.05; },
    'orbit drag (polar)': (s) => { s.polar += 0.05; },
    'focus transition (moving anchor)': (s) => { s.anchorShift.y += 1e6; },
    'resize (height)': (s) => { s.viewport.height = 700; },
    'resize (width only)': (s) => { s.viewport.width = 900; },
    // The camera and the anchor hold still, so only the new position can cause the rebuild.
    'positions update': (s, frame) => { s.heldAnchorM = frame.anchorM; s.tdbSeconds += 1800; },
  };
  for (const [name, change] of Object.entries(triggers)) {
    const scene = makeScene('101955');
    scene.state.radiusM = 1.495978707e9; // far enough out that the batch is not faded away
    const frame = scene.draw();
    const before = scene.renderer.getOrbitLineBuildCounts();
    assert.deepEqual(before, { batch: 1, focused: 1 });
    scene.draw();
    assert.deepEqual(scene.renderer.getOrbitLineBuildCounts(), before, `${name}: control, an unchanged frame rebuilds nothing`);
    change(scene.state, frame);
    const after = scene.draw();
    assert.deepEqual(scene.renderer.getOrbitLineBuildCounts(), { batch: 2, focused: 2 }, `${name} must rebuild`);
    assert.ok(worstOffsetPx(scene, after, strip(scene.renderer.focusedOrbitLine)) <= 1, `${name}: the rebuilt line is off`);
  }
});

test('UI-R2 line: selecting another asteroid draws that asteroid\'s line', () => {
  const bennu = makeAsteroid('101955', BODIES['101955'].elements, 161, true);
  const halley = makeAsteroid('1P', BODIES['1P'].elements, 250, false);
  const renderer = new render.AsteroidRenderer([bennu, halley], CELLS);
  const camera = new THREE.PerspectiveCamera(FOV_DEG, 1.6, 1e5, 1e13);
  camera.position.set(0, 0, 1e9);
  for (const asteroid of [bennu, halley, bennu]) {
    renderer.setFocusedAsteroid(asteroid.bodyId);
    const { positionM } = kepler.propagateKeplerianStateVectors(asteroid.elements, 830865600);
    renderer.update({ anchorPositionM: positionM, camera, tdbSeconds: 830865600, viewport: VIEWPORT });
    assert.equal(renderer.getFocusedOrbitBodyId(), asteroid.bodyId);
    assert.equal(renderer.getOrbitLineBuildCounts().focused, 1);
    assert.equal(strip(renderer.focusedOrbitLine)[0].length(), 0);
  }
});

test('UI-R2 line: a hyperbolic body can be selected; it has no closed orbit line', () => {
  const bennu = makeAsteroid('101955', BODIES['101955'].elements, 161, true);
  const comet = makeAsteroid('2015 D1', { ...BODIES['1P'].elements, aM: -1.4e12, e: 1.0035 }, 250, false);
  const renderer = new render.AsteroidRenderer([bennu, comet], CELLS);
  const camera = new THREE.PerspectiveCamera(FOV_DEG, 1.6, 1, 1e13);
  camera.position.set(0, 0, 1e7);
  renderer.setFocusedAsteroid(comet.bodyId);
  renderer.update({ anchorPositionM: { x: AU_M, y: 0, z: 0 }, camera, tdbSeconds: 0, viewport: VIEWPORT,
    canonicalPositionsM: [new THREE.Vector3(1.6e11, 0, 0), new THREE.Vector3(AU_M, 0, 0)] });
  assert.equal(renderer.focusedOrbitLine, null);
  assert.equal(renderer.getOrbitLineBuildCounts().focused, null);
});

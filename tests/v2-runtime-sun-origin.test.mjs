// The Sun's place on the 3D page (Slice 21). The scene is heliocentric: planet positions are relative to the Sun's
// centre, so the Sun is at the origin. So on the page the drawn Sun and the drawn Earth are exactly Earth's
// heliocentric distance apart. The test mounts the real page module with a stand-in renderer that keeps the scene,
// and reads the two meshes' positions back.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ephemerisChunkResponse } from './helpers/ephemeris-chunk-fetch.mjs';
import { runTsc } from './helpers/run-tsc.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-runtime-sun-origin');

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const tsc = runTsc([
  '--pretty', 'false', '--outDir', outDir, '--rootDir', path.join(repoRoot, 'src', 'v2'),
  '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
  '--skipLibCheck', 'true', path.join(repoRoot, 'src', 'v2', 'app', 'solar-system', 'runtime.ts'),
], { cwd: repoRoot, encoding: 'utf8' });
assert.equal(tsc.status, 0, tsc.stdout || tsc.stderr);

// The page module alone gets 'three' with the WebGL renderer replaced; every other module keeps the real one, and
// the shim re-exports it, so there is one copy of THREE.
fs.writeFileSync(path.join(outDir, 'three-stand-in.js'), `
export * from 'three';
export class WebGLRenderer {
  constructor() {
    const target = { domElement: document.createElement('canvas') };
    const renderer = new Proxy(target, {
      get(object, name) {
        if (name in object) return object[name];
        if (name === 'render') return (scene, camera) => {
          if (scene.children.length > 10) { globalThis.__asterScene = scene; globalThis.__asterCamera = camera; }
        };
        if (name === 'getSize') return (size) => size.set(1440, 900);
        if (name === 'getPixelRatio') return () => 1;
        if (name === 'getContext') return () => ({ getParameter: () => [1, 511], ALIASED_POINT_SIZE_RANGE: 0 });
        return () => {};
      },
    });
    return renderer;
  }
}
`);
const runtimeFile = path.join(outDir, 'app', 'solar-system', 'runtime.js');
const compiled = fs.readFileSync(runtimeFile, 'utf8');
assert.match(compiled, /from 'three';/);
fs.writeFileSync(runtimeFile, compiled.replace("from 'three';", "from '../../three-stand-in.js';"));

class FakeNode {
  constructor(nodeType) { this.nodeType = nodeType; this.childNodes = []; this.parentNode = null; }
  get firstChild() { return this.childNodes[0] ?? null; }
  get nextSibling() { return this.parentNode?.childNodes[this.parentNode.childNodes.indexOf(this) + 1] ?? null; }
  appendChild(child) { return this.insertBefore(child, null); }
  insertBefore(child, before) {
    child.parentNode?.removeChild(child);
    const index = before ? this.childNodes.indexOf(before) : this.childNodes.length;
    this.childNodes.splice(index, 0, child);
    child.parentNode = this;
    return child;
  }
  removeChild(child) {
    const index = this.childNodes.indexOf(child);
    if (index >= 0) this.childNodes.splice(index, 1);
    child.parentNode = null;
    return child;
  }
  replaceChildren(...children) {
    for (const child of [...this.childNodes]) this.removeChild(child);
    for (const child of children) this.appendChild(child);
  }
  remove() { this.parentNode?.removeChild(this); }
  get textContent() { return this.childNodes.map((child) => child.textContent).join(''); }
  set textContent(value) { this.replaceChildren(new FakeText(value)); }
}
class FakeText extends FakeNode {
  constructor(data) { super(3); this.data = String(data); }
  get textContent() { return this.data; }
  set textContent(value) { this.data = String(value); }
  set nodeValue(value) { this.data = String(value); }
}
const context2d = new Proxy({}, {
  get: (object, name) => (name in object ? object[name] : () => ({ addColorStop() {} })),
  set: (object, name, value) => { object[name] = value; return true; },
});
class FakeElement extends FakeNode {
  constructor(name) {
    super(1);
    this.localName = name;
    this.nodeName = name.toUpperCase();
    this.tagName = this.nodeName;
    this.attributes = new Map();
    this.style = { cssText: '', setProperty() {} };
  }
  get firstElementChild() { return this.childNodes.find((child) => child.nodeType === 1) ?? null; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
  addEventListener(type, handler) { (this.listeners ??= new Map()).set(type, handler); }
  removeEventListener() {}
  setPointerCapture() {}
  hasPointerCapture() { return false; }
  releasePointerCapture() {}
  getContext() { return context2d; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 1440, height: 900 }; }
  get clientWidth() { return 1440; }
  get clientHeight() { return 900; }
}

const files = [
  'src/v2/data/horizons-jupiter-system-rolling.json',
  'src/v2/data/horizons-saturn-system-rolling.json',
  'src/v2/data/horizons-mars-system-rolling.json',
  'tests/fixtures/v2/nea-catalog-slice9.json',
  'tests/fixtures/v2/star-catalog-tycho2-mag75.bin',
  'docs/tier-sizing-per-body.json',
  'docs/lambert-screen-cache.json',
];
const bytesOf = new Map(files.map((file) => [path.basename(file), fs.readFileSync(path.join(repoRoot, file))]));
async function fakeFetch(input) {
  const chunk = ephemerisChunkResponse(input);
  if (chunk) return chunk;
  const name = String(input).split('/').pop();
  const bytes = bytesOf.get(name);
  if (!bytes) throw new Error(`unexpected fetch ${input}`);
  return {
    ok: true,
    status: 200,
    statusText: 'OK',
    json: async () => JSON.parse(bytes.toString('utf8')),
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  };
}

const listeners = new Map();
const mount = new FakeElement('div');
let frame = null;
const realDateNow = Date.now;
const realConsoleError = console.error;
const document = {
  nodeType: 9,
  title: '',
  createElement: (name) => new FakeElement(name),
  createElementNS: (_namespace, name) => new FakeElement(name),
  createTextNode: (data) => new FakeText(data),
  addEventListener() {},
  removeEventListener() {},
};
document.body = new FakeElement('body');
Object.assign(globalThis, {
  document,
  Node: FakeNode,
  Element: FakeElement,
  HTMLElement: FakeElement,
  HTMLCanvasElement: FakeElement,
  fetch: fakeFetch,
  Worker: class { postMessage() {} terminate() {} },
});
globalThis.window = {
  document,
  devicePixelRatio: 1,
  innerWidth: 1440,
  innerHeight: 900,
  location: { search: '', pathname: '/v2/solar-system/', origin: 'http://localhost', href: 'http://localhost/v2/solar-system/' },
  fetch: fakeFetch,
  addEventListener: (type, handler) => listeners.set(type, [...(listeners.get(type) ?? []), handler]),
  removeEventListener() {},
  requestAnimationFrame: (callback) => { frame = callback; return 1; },
  cancelAnimationFrame() {},
};

const load = (relative) => import(pathToFileURL(path.join(outDir, relative)).href);
const press = (key) => {
  for (const handler of listeners.get('keydown') ?? []) handler({ key, target: null, preventDefault() {} });
};
/** Draws a frame far enough ahead that a focus transition and a camera move are over. */
const draw = () => frame(performance.now() + 100_000);

let dispose = null;
after(() => {
  dispose?.();
  Date.now = realDateNow;
  console.error = realConsoleError;
});

test('the drawn Sun and the drawn Earth are Earth\'s heliocentric distance apart, Sun or Earth focused', async () => {
  const runtime = await load('app/solar-system/runtime.js');
  const { loadSolarSystemStatesBrowser } = await load('app/solar-system/loader.js');
  const { interpolateBodyStateSeries } = await load('core/interpolators/hermite.js');
  const { BODY_CONSTANTS } = await load('core/constants/bodies.js');
  const { utcStringToTdbSeconds } = await load('core/units/utc-to-tdb.js');

  const states = await loadSolarSystemStatesBrowser();
  const series = Object.values(states).map((samples) => samples.map((sample) => sample.state));
  const timeMin = Math.max(...series.map((samples) => samples[0].tdbSeconds));
  const timeMax = Math.min(...series.map((samples) => samples[samples.length - 1].tdbSeconds));
  const earthSeries = states.earth.map((sample) => sample.state);
  const unixToTdb = utcStringToTdbSeconds('1970-01-01T00:00:00Z');

  // The page's readers share one catalog and one tier table (resource-once). Frozen here, before the page reads
  // them, so that any write the page makes into them throws.
  const { loadSlice9NeaCatalogFixture } = await load('boundary/slice9-nea-catalog.js');
  const { loadTierAssignments } = await load('boundary/tier-assignments.js');
  const deepFreeze = (value) => {
    if (value === null || typeof value !== 'object' || Object.isFrozen(value)) return value;
    (value instanceof Map ? [...value.values()] : Object.values(value)).forEach(deepFreeze);
    return Object.freeze(value);
  };
  const catalog = deepFreeze(await loadSlice9NeaCatalogFixture());
  deepFreeze(await loadTierAssignments());
  assert.equal(await loadSlice9NeaCatalogFixture(), catalog, 'the page is handed this same catalog');

  await assert.doesNotReject(async () => {
    dispose = await runtime.mountSolarSystem(mount);
  }, 'the page wrote into the shared catalog or tier table');
  // The overlay and the loaders log what this stand-in browser cannot do (textures); none of it is under test.
  console.error = () => {};

  const meshOfRadius = (radiusM) => {
    const found = [];
    globalThis.__asterScene.traverse((object) => {
      if (object.isMesh && object.geometry.parameters?.radius === radiusM) found.push(object);
    });
    assert.equal(found.length, 1, `meshes of radius ${radiusM}`);
    return found[0];
  };

  /** Sets the page's time: the two ends by its keys, a time in between by the wall clock it tracks. */
  const setTime = [
    ['coverage start', timeMin, () => press('Home')],
    ['coverage end', timeMax, () => press('End')],
    ...[0.2, 0.5, 0.8].map((fraction) => {
      const millis = Math.round((timeMin + fraction * (timeMax - timeMin) - unixToTdb) * 1000);
      return [`${fraction} of coverage`, millis / 1000 + unixToTdb, () => { Date.now = () => millis; press('N'); }];
    }),
  ];

  for (const [focusKey, focusName] of [['1', 'Sun'], ['4', 'Earth']]) {
    press(focusKey);
    for (const [label, tdbSeconds, apply] of setTime) {
      apply();
      draw();
      const sun = meshOfRadius(BODY_CONSTANTS.sun.radiusM);
      const earth = meshOfRadius(BODY_CONSTANTS.earth.radiusM);
      const focused = focusName === 'Sun' ? sun : earth;
      const earthState = interpolateBodyStateSeries('earth', earthSeries, tdbSeconds).positionM;
      const expected = Math.hypot(earthState.x, earthState.y, earthState.z);
      const drawn = sun.position.distanceTo(earth.position);
      assert.ok(
        Math.abs(drawn - expected) < 1,
        `${focusName} focused, ${label}: drawn ${(drawn / 1000).toFixed(0)} km, Earth is ${(expected / 1000).toFixed(0)} km from the Sun`,
      );
      // The focused body is the one at the scene's origin, so the focus key did what the test says it did.
      assert.ok(focused.position.length() < 1, `${focusName} focused, ${label}: the focused body is not at the origin`);
    }
  }
});

// These two use the page the first test mounted.
const findByTestId = (node, testId) => {
  if (node.attributes?.get('data-testid') === testId) return node;
  for (const child of node.childNodes) {
    const found = findByTestId(child, testId);
    if (found) return found;
  }
  return null;
};
const drawnBody = async (bodyId) => {
  const { BODY_CONSTANTS } = await load('core/constants/bodies.js');
  let mesh = null;
  globalThis.__asterScene.traverse((object) => {
    if (object.isMesh && object.geometry.parameters?.radius === BODY_CONSTANTS[bodyId].radiusM) mesh = object;
  });
  return mesh;
};

test('the light-time line for the Sun is Earth\'s distance from the drawn Sun', async () => {
  const { loadSolarSystemStatesBrowser } = await load('app/solar-system/loader.js');
  const { interpolateBodyStateSeries } = await load('core/interpolators/hermite.js');
  const { buildLightTimeReadout } = await load('app/solar-system/light-time.js');
  const { utcStringToTdbSeconds } = await load('core/units/utc-to-tdb.js');
  const earth = (await loadSolarSystemStatesBrowser()).earth.map((sample) => sample.state);
  const unixToTdb = utcStringToTdbSeconds('1970-01-01T00:00:00Z');
  // A date at which the line would read differently with the Sun where JPL's series puts it, against the barycentre,
  // up to 747,000 km from where it is drawn: at most dates two figures hide that.
  const { browserEphemerisLoader } = await load('app/ephemeris/browser-ephemeris.js');
  const jd = (state) => 2451545 + state.tdbSeconds / 86_400;
  const sun = await browserEphemerisLoader().loadBodyRecords('sun', jd(earth[0]), jd(earth[earth.length - 1]));
  const line = (p, s) => buildLightTimeReadout(
    Math.hypot(p.x - s[1] * 1000, p.y - s[2] * 1000, p.z - s[3] * 1000), null, 'ok').text;
  const at = earth.findIndex((state) => line(state.positionM, [0, 0, 0, 0]) !== line(state.positionM, sun.find((r) => r[0] >= jd(state))));
  assert.ok(at >= 0, 'no date in the page\'s window tells the two Suns apart');
  const millis = Math.round((earth[at].tdbSeconds - unixToTdb) * 1000);
  Date.now = () => millis;
  press('1');
  press('N');
  draw();
  const position = interpolateBodyStateSeries('earth', earth, millis / 1000 + unixToTdb).positionM;
  const expected = buildLightTimeReadout(Math.hypot(position.x, position.y, position.z), null, 'ok').text;
  assert.equal(findByTestId(mount, 'light-time-readout-line').textContent, expected);
});

test('the wheel stops the camera 5,000,000 km from the drawn Sun', async () => {
  press('4');
  draw();
  draw();
  const camera = globalThis.__asterCamera;
  const sun = await drawnBody('sun');
  const canvas = findByTestId(mount, 'light-time-readout-line') && mount.childNodes.find((node) => node.localName === 'canvas');
  const fire = (type, event) => canvas.listeners.get(type)({ preventDefault() {}, pointerId: 1, button: 0, ...event });
  // Drag until the camera sits on the Sun's side of Earth. The page turns 0.005 rad for each pixel.
  const towards = (v) => ({ polar: Math.acos(v.y / v.length()), azimuth: Math.atan2(v.z, v.x) });
  const now = towards(camera.position);
  const wanted = towards(sun.position);
  const dx = -(wanted.azimuth - now.azimuth) / 0.005;
  const dy = (wanted.polar - now.polar) / 0.005;
  fire('pointerdown', { clientX: 0, clientY: 0 });
  fire('pointermove', { clientX: dx, clientY: dy });
  fire('pointercancel', { clientX: dx, clientY: dy });
  assert.ok(camera.position.angleTo(sun.position) < 1e-6, `the camera points ${camera.position.angleTo(sun.position)} rad off the Sun`);
  fire('wheel', { deltaY: 100_000 });
  const distance = camera.position.distanceTo(sun.position);
  assert.ok(Math.abs(distance - 5e9) < 1e6, `the camera stopped ${(distance / 1000).toFixed(0)} km from the Sun`);
});

test('the 3D page draws from the files whose errors the About page states', async () => {
  // The About page lists the measured error of each body in data/ephemeris-chunks. Coarser files have larger errors
  // (Mercury at one day a step: 20 km, not 0.08), so the page's own series must have those files' step for each body.
  const { loadSolarSystemStatesBrowser } = await load('app/solar-system/loader.js');
  const chunkDir = path.join(repoRoot, 'src', 'v2', 'data', 'ephemeris-chunks');
  const manifest = JSON.parse(fs.readFileSync(path.join(chunkDir, 'manifest.json'), 'utf8'));
  const errors = JSON.parse(fs.readFileSync(path.join(chunkDir, 'errors.json'), 'utf8'));
  const states = await loadSolarSystemStatesBrowser();
  const drawn = Object.keys(errors.bodies).filter((bodyId) => states[bodyId]);
  assert.deepEqual(drawn.sort(), ['earth', 'jupiter', 'mars', 'mercury', 'moon', 'saturn', 'venus']);
  for (const bodyId of drawn) {
    const times = states[bodyId].map((sample) => sample.state.tdbSeconds);
    const steps = new Set(times.slice(1).map((time, i) => (time - times[i]) / 86_400));
    assert.deepEqual([...steps], [manifest.bodies[bodyId].stepDays], `${bodyId}: days between stored positions`);
  }
});

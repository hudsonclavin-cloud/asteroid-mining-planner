// S20 Front D, dispatch 2, step 2: the Return leg panel on the porkchop page.
//
// Page-mount harness on the tests/v2-dla-render.test.mjs pattern (fake DOM, mocked fetch,
// location, storage, window), with one addition: the fake worker answers OUTBOUND computes
// from a synthetic grid and RETURN computes either from the real kernel (installPorkchopWorker,
// so the numbers are the kernel's own) or from a synthetic return grid built per test, so every
// state and refusal kind is reachable.
//
// Canvas clicks (760 x 420 canvas, 200 x 100 outbound grid):
//   PIN_EARLY (1, 419): departure 2026-01-01, TOF 182.5 d, arrival 2026-07-02. For 99942
//     (Earth encounter 2028-09-12) the real return departs before the encounter: selected.
//   PIN_LATE  (1, 1): departure 2026-01-01, TOF 1826.25 d, arrival 2031-01-01. Every real return
//     departs after the encounter: hidden.
//   PIN_2040  (759, 1): departure 2040-01-01, TOF 1826.25 d: every real return arrives after the
//     Earth series ends (all-earth-span).
//   PIN_NONE  (759, 419): a synthetic outbound cell with no converged branch (no-outbound).

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { h, render } from 'preact';
import { runTsc } from './helpers/run-tsc.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-return-leg-panel');
const srcRoot = path.join(repoRoot, 'src', 'v2');

const PIN_EARLY = { clientX: 1, clientY: 419 };
const PIN_LATE = { clientX: 1, clientY: 1 };
const PIN_2040 = { clientX: 759, clientY: 1 };
const PIN_NONE = { clientX: 759, clientY: 419 };

// ---------------------------------------------------------------- fake DOM (v2-dla-render pattern)

class FakeNode {
  constructor(ownerDocument, nodeType) {
    this.ownerDocument = ownerDocument;
    this.nodeType = nodeType;
    this.parentNode = null;
    this.childNodes = [];
  }
  appendChild(child) { return this.insertBefore(child, null); }
  insertBefore(child, before) {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    if (before === null || before === undefined) {
      this.childNodes.push(child);
      return child;
    }
    const index = this.childNodes.indexOf(before);
    this.childNodes.splice(index < 0 ? this.childNodes.length : index, 0, child);
    return child;
  }
  removeChild(child) {
    const index = this.childNodes.indexOf(child);
    if (index >= 0) {
      this.childNodes.splice(index, 1);
      child.parentNode = null;
    }
    return child;
  }
  replaceChildren(...children) {
    for (const child of [...this.childNodes]) this.removeChild(child);
    for (const child of children) this.appendChild(child);
  }
  remove() { this.parentNode?.removeChild(this); }
  get firstChild() { return this.childNodes[0] ?? null; }
  get nextSibling() {
    if (!this.parentNode) return null;
    const index = this.parentNode.childNodes.indexOf(this);
    return index >= 0 ? this.parentNode.childNodes[index + 1] ?? null : null;
  }
  get textContent() { return this.childNodes.map((child) => child.textContent).join(''); }
  set textContent(value) { this.replaceChildren(this.ownerDocument.createTextNode(String(value))); }
}

class FakeTextNode extends FakeNode {
  constructor(ownerDocument, text) {
    super(ownerDocument, 3);
    this.data = text;
  }
  get nodeValue() { return this.data; }
  set nodeValue(value) { this.data = String(value); }
  get textContent() { return this.data; }
  set textContent(value) { this.data = String(value); }
}

function canvasContext() {
  const noop = () => {};
  return {
    imageSmoothingEnabled: false, fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt',
    createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4), width, height }),
    putImageData: noop, clearRect: noop, drawImage: noop, fillRect: noop, save: noop, restore: noop,
    beginPath: noop, moveTo: noop, lineTo: noop, arc: noop, rect: noop, fill: noop, stroke: noop, setLineDash: noop,
  };
}

const downloads = [];

class FakeElement extends FakeNode {
  constructor(ownerDocument, localName) {
    super(ownerDocument, 1);
    this.localName = localName;
    this.nodeName = localName.toUpperCase();
    this.attributes = new Map();
    this.style = { cssText: '', setProperty() {} };
    this.className = '';
    this.ownerSVGElement = undefined;
    this.listeners = new Map();
    this.width = 1000;
    this.height = 500;
    this.value = '';
    this.checked = false;
    this.disabled = false;
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === 'class') this.className = String(value);
    if (name === 'value') this.value = String(value);
  }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
  addEventListener(type, handler) { this.listeners.set(type, handler); }
  removeEventListener(type, handler) {
    if (this.listeners.get(type) === handler) this.listeners.delete(type);
  }
  dispatchEvent(event) {
    const nextEvent = event ?? {};
    nextEvent.target = this;
    nextEvent.currentTarget = this;
    nextEvent.preventDefault ??= () => {};
    const directKey = Object.keys(this.l ?? {}).find((key) => key.toLowerCase().startsWith(nextEvent.type.toLowerCase()));
    const directHandler = directKey === undefined ? undefined : this.l[directKey];
    if (typeof directHandler === 'function') {
      directHandler(nextEvent);
      return true;
    }
    const handler = this.listeners.get(nextEvent.type)
      ?? this.listeners.get([...this.listeners.keys()].find((key) => key.toLowerCase() === nextEvent.type.toLowerCase()));
    handler?.call(this, nextEvent);
    return true;
  }
  /** The download anchor: record what would be saved. */
  click() {
    if (this.localName === 'a') downloads.push({ filename: this.download, href: this.href, attached: this.parentNode !== null });
  }
  getContext(kind) { return kind === '2d' ? canvasContext() : null; }
  get clientWidth() { return 760; }
  get clientHeight() { return 420; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 760, bottom: 420, width: 760, height: 420 }; }
  focus() {}
  scrollIntoView() {}
}

class FakeDocument {
  constructor() {
    this.nodeType = 9;
    this.body = new FakeElement(this, 'body');
    this.app = new FakeElement(this, 'div');
    this.body.appendChild(this.app);
  }
  getElementById(id) { return id === 'app' ? this.app : null; }
  createElement(localName) { return new FakeElement(this, localName); }
  createElementNS(_namespace, localName) { return new FakeElement(this, localName); }
  createTextNode(text) { return new FakeTextNode(this, String(text)); }
}

class FakeWindow {
  constructor(document) {
    this.document = document;
    this.listeners = new Map();
    this.innerWidth = 1200;
    this.innerHeight = 900;
  }
  addEventListener(type, handler) { this.listeners.set(type, handler); }
  removeEventListener(type, handler) {
    if (this.listeners.get(type) === handler) this.listeners.delete(type);
  }
}

function findElements(node, localName) {
  const found = [];
  if (node.localName === localName) found.push(node);
  for (const child of node.childNodes ?? []) found.push(...findElements(child, localName));
  return found;
}

function findByClass(node, className) {
  if (node.className === className) return node;
  for (const child of node.childNodes ?? []) {
    const hit = findByClass(child, className);
    if (hit) return hit;
  }
  return null;
}

async function flushEffects(rounds = 60) {
  for (let index = 0; index < rounds; index += 1) {
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
}

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

function jsonResponse(value) {
  return { ok: true, status: 200, statusText: 'OK', json: async () => value };
}

// ---------------------------------------------------------------- fake worker

/** The synthetic outbound grid; the (last departure, first TOF) cell has no converged branch. */
function outboundCells(gridParams, M) {
  const cells = [];
  for (let depIndex = 0; depIndex < gridParams.nDep; depIndex += 1) {
    const depJD = gridParams.depStartJD + ((gridParams.depEndJD - gridParams.depStartJD) * depIndex) / (gridParams.nDep - 1);
    for (let tofIndex = 0; tofIndex < gridParams.nTof; tofIndex += 1) {
      const tofDays = gridParams.tofMinDays + ((gridParams.tofMaxDays - gridParams.tofMinDays) * tofIndex) / (gridParams.nTof - 1);
      const unconverged = depIndex === gridParams.nDep - 1 && tofIndex === 0;
      cells.push({
        depJD,
        tofDays,
        status: unconverged ? 'no_solution' : 'ok',
        M,
        branches: unconverged
          ? []
          : [{ branch: 'single', converged: true, c3: 5, vInfDep: 2.2, vInfArr: 2, dlaDeg: 10, x: 0 }],
        selectedBranch: unconverged ? null : 0,
      });
    }
  }
  return cells;
}

const harness = {
  /** (message, worker) => void: answers a return compute. Default: the real kernel. */
  returnHandler: null,
  /** Every return result the page received, in order. */
  returnResults: [],
  realScopeListener: null,
  realScopeEmit: null,
};

class FakeWorker {
  constructor() {
    this.listeners = new Map();
    this.outboundCache = new Map();
  }
  addEventListener(type, handler) { this.listeners.set(type, handler); }
  emit(message) {
    if (message.type === 'grid-result' && message.direction === 'return') harness.returnResults.push(message);
    this.listeners.get('message')?.({ data: message });
  }
  postMessage(message) {
    if (message.type === 'init') {
      harness.realScopeEmit = (reply) => this.emit(reply);
      // The real worker sees init too, so its return kernel has the Earth series.
      harness.realScopeListener({ data: message });
      return;
    }
    if (message.type !== 'compute-grid') return;
    if (message.direction === 'outbound') {
      const key = `${message.M}:${message.gridParams.nDep}:${message.gridParams.nTof}`;
      const cells = this.outboundCache.get(key) ?? outboundCells(message.gridParams, message.M);
      this.outboundCache.set(key, cells);
      queueMicrotask(() => this.emit({ type: 'grid-result', direction: 'outbound', bodyId: message.bodyId, M: message.M, cells, compute_ms: 1 }));
      return;
    }
    const handler = harness.returnHandler ?? realReturn;
    queueMicrotask(() => handler(message, this));
  }
  terminate() {}
}

/** Forward a return compute to the real kernel. */
function realReturn(message, worker) {
  harness.realScopeEmit = (reply) => worker.emit(reply);
  harness.realScopeListener({ data: message });
}

/** A synthetic return grid result: cellsFor(gridParams, M) builds the cells. */
function syntheticReturn(cellsFor, earthSpanFor = () => 0) {
  return (message, worker) => {
    const cells = cellsFor(message.gridParams, message.M);
    worker.emit({
      type: 'grid-result',
      direction: 'return',
      bodyId: message.bodyId,
      M: message.M,
      cells,
      earthSpanRefusedCount: earthSpanFor(cells),
      metadata: { units: {}, vectorFrame: 'FRAME_HELIO_J2000_ICRF' },
      compute_ms: 1,
    });
  };
}

const J2000 = 2_451_545.0;
const DAY = 86_400;
const MU_SUN = 132_712_440_041.279_42;

/** A return branch with every DEC-20-1 field; `o` overrides. */
function returnBranch(depJD, tofDays, M, o = {}) {
  const departure = (depJD - J2000) * DAY;
  return {
    branch: M === 0 ? 'single' : 'left',
    converged: true,
    asteroidDepartureTdbSeconds: departure,
    earthArrivalTdbSeconds: departure + tofDays * DAY,
    vInfE: [3, 0, 0],
    vInfEKmps: 3,
    arrivalC3: 9,
    vInfAsteroidDeparture: [0.6, 0.8, 0],
    vInfAsteroidDepartureKmps: 1,
    v1: [10.123456789, -20.5, 30.25],
    v2: [-1.5, 2.25, -3.125],
    M,
    muKm3S2: MU_SUN,
    arrivalDeclinationDeg: -12.34,
    elementProvenance: null,
    tier: 'L1',
    notSupplied: ['elementProvenance'],
    departureAfterSupport: false,
    notEvaluated: {
      bPlane: null, entryFlightPathAngle: null, entryLocation: null,
      atmosphereRelativeEntrySpeed: null, earthMoonCapture: null, catchFeasibility: null,
    },
    ...o,
  };
}

/** A return cell. kind: 'ok' (o = branch overrides), 'earth-span', 'through-sun', 'stall'. */
function returnCell(gridParams, index, M, kind = 'ok', o = {}) {
  const depJD = gridParams.depStartJD + index;
  const tofDays = gridParams.tofMinDays + index;
  const departure = (depJD - J2000) * DAY;
  const base = { depJD, tofDays, M, asteroidDepartureTdbSeconds: departure, earthArrivalTdbSeconds: departure + tofDays * DAY };
  if (kind === 'earth-span') return { ...base, status: 'earth-span', refusalReason: 'earth-span', branches: [], selectedBranch: null };
  if (kind === 'through-sun') {
    return { ...base, status: 'through-sun', branches: [returnBranch(depJD, tofDays, M, { refusalReason: 'through-sun', ...o })], selectedBranch: null };
  }
  if (kind === 'stall') return { ...base, status: 'stall', branches: [returnBranch(depJD, tofDays, M, { converged: false, ...o })], selectedBranch: null };
  return { ...base, status: 'ok', branches: [returnBranch(depJD, tofDays, M, o)], selectedBranch: 0 };
}

// ---------------------------------------------------------------- page mount

let modules;
let mainUrl;
let document;
let location;
let mountCount = 0;
let previous;
let fixtures;
let historyUrls;

async function load(relativePath) {
  return import(pathToFileURL(path.join(tempOutDir, relativePath)).href);
}

async function mount(search, returnHandler = null) {
  render(null, document.app);
  await flushEffects(5);
  harness.returnHandler = returnHandler;
  harness.returnResults = [];
  location.search = search;
  mountCount += 1;
  await import(`${mainUrl}?mount=${mountCount}`);
  await flushEffects();
}

async function pin(target) {
  const canvas = findElements(document.app, 'canvas')[0];
  assert.ok(canvas, 'expected the rendered porkchop heatmap canvas');
  canvas.dispatchEvent({ type: 'click', ...target });
  await flushEffects();
}

function panel() {
  const node = findByClass(document.app, 'porkchop-return-leg');
  assert.ok(node, 'expected the Return leg panel');
  return node;
}

function panelText() {
  return panel().textContent;
}

function panelButton(label) {
  const button = findElements(panel(), 'button').find((element) => element.textContent === label);
  assert.ok(button, `expected the panel control "${label}"; panel: ${panelText()}`);
  return button;
}

/** The pinned arrival (JD TDB) of a pin target, from the page's own outbound grid. */
function pinnedArrival(target) {
  const grid = modules.main.GRID_PARAMS;
  const depJD = target.clientX < 380 ? grid.depStartJD : grid.depEndJD;
  const tofDays = target.clientY > 210 ? grid.tofMinDays : grid.tofMaxDays;
  return { depJD, tofDays, arrivalJD: depJD + tofDays };
}

/** The return gridMeta the controller builds for a pin (D1). */
function expectedGridMeta(target) {
  const { arrivalJD } = pinnedArrival(target);
  const window = modules.returnSelection.pairedReturnGridParams((arrivalJD - J2000) * DAY, { nDep: 200, nTof: 100 });
  return {
    ...window,
    stayMinDays: modules.returnSelection.RETURN_STAY_MIN_DAYS,
    stayMaxDays: modules.returnSelection.RETURN_STAY_MAX_DAYS,
  };
}

/** The kernel's selection and derived record from the two return results the page received. */
function kernelDerivation(hideUnsupported) {
  assert.equal(harness.returnResults.length, 2, 'expected the M=0 and M=1 return results');
  const [m0, m1] = harness.returnResults;
  const selection = modules.filter.selectPairedReturn([m0, m1], hideUnsupported);
  return { m0, m1, selection, ...modules.view.derivePairedReturn(selection, [m0, m1], null) };
}

before(async () => {
  const result = runTsc(
    [
      '--pretty', 'false',
      '--outDir', tempOutDir,
      '--rootDir', srcRoot,
      '--module', 'NodeNext',
      '--target', 'ES2020',
      '--moduleResolution', 'NodeNext',
      '--isolatedModules', 'true',
      path.join(srcRoot, 'app', 'porkchop', 'main.ts'),
      path.join(srcRoot, 'porkchop', 'porkchop.worker.ts'),
    ],
    { cwd: repoRoot, encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');

  fixtures = {
    earth: JSON.parse(fs.readFileSync(path.join(srcRoot, 'data', 'horizons-inner-solar-system-2026-2040.json'), 'utf8')),
    catalog: JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests', 'fixtures', 'v2', 'nea-catalog-slice9.json'), 'utf8')),
    tiers: JSON.parse(fs.readFileSync(path.join(repoRoot, 'tools', 'slice18-research', 'tier-sizing-per-body.json'), 'utf8')),
    provenance: JSON.parse(fs.readFileSync(path.join(srcRoot, 'data', 'validation-provenance.json'), 'utf8')),
  };

  previous = {};
  for (const key of ['document', 'window', 'Node', 'Element', 'HTMLElement', 'HTMLCanvasElement', 'HTMLSelectElement', 'Worker',
    'fetch', 'location', 'history', 'sessionStorage', 'localStorage', 'requestAnimationFrame', 'cancelAnimationFrame']) {
    previous[key] = globalThis[key];
  }
  previous.createObjectURL = URL.createObjectURL;
  previous.revokeObjectURL = URL.revokeObjectURL;

  document = new FakeDocument();
  location = { search: '', pathname: '/v2/porkchop/', hash: '', assign() {} };
  historyUrls = [];
  globalThis.document = document;
  globalThis.window = new FakeWindow(document);
  globalThis.Node = FakeNode;
  globalThis.Element = FakeElement;
  globalThis.HTMLElement = FakeElement;
  globalThis.HTMLCanvasElement = FakeElement;
  globalThis.HTMLSelectElement = FakeElement;
  globalThis.Worker = FakeWorker;
  globalThis.location = location;
  globalThis.history = {
    state: null,
    replaceState(_state, _title, url) {
      historyUrls.push(url);
      location.search = new URL(url, 'http://127.0.0.1').search;
    },
  };
  globalThis.sessionStorage = storage();
  globalThis.localStorage = storage({ 'aster.fk3TourSeen': '1' });
  globalThis.requestAnimationFrame = (callback) => setTimeout(() => callback(Date.now()), 0);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes('horizons-inner-solar-system-2026-2040')) return jsonResponse(fixtures.earth);
    if (url.includes('nea-catalog-slice9')) return jsonResponse(fixtures.catalog);
    if (url.includes('tier-sizing-per-body')) return jsonResponse(fixtures.tiers);
    if (url.includes('validation-provenance')) return jsonResponse(fixtures.provenance);
    // S20 Front D2 step 5: the page no longer fetches symmetric-return-error.json; a fetch of it falls through to the throw below.
    throw new Error(`Unexpected test fetch: ${url}`);
  };
  URL.createObjectURL = (blob) => {
    downloads.push({ blob });
    return 'blob:aster-test';
  };
  URL.revokeObjectURL = (url) => {
    downloads.push({ revoked: url });
  };

  modules = {
    worker: await load('porkchop/porkchop.worker.js'),
    filter: await load('porkchop/supported-filter.js'),
    view: await load('porkchop/paired-return-view.js'),
    controller: await load('porkchop/paired-return-controller.js'),
    returnSelection: await load('porkchop/return-selection.js'),
    entry: await load('porkchop/entry-speed.js'),
    exporter: await load('porkchop/return-grid-export.js'),
    formatJd: await load('porkchop/format-jd.js'),
    c3Grid: await load('boundary/c3-grid.js'),
    copy: await load('porkchop/return-leg-copy.js'),
    panel: await load('app/porkchop/return-leg-panel.js'),
    epochAge: await load('porkchop/epoch-age.js'),
    supportBoundary: await load('porkchop/support-boundary.js'),
    buildId: await load('porkchop/build-id.js'),
  };
  // The real worker, installed on a fake scope the FakeWorker forwards to.
  modules.worker.installPorkchopWorker({
    addEventListener(_type, listener) { harness.realScopeListener = listener; },
    postMessage(message) { harness.realScopeEmit?.(message); },
  });
  mainUrl = pathToFileURL(path.join(tempOutDir, 'app', 'porkchop', 'main.js')).href;
  modules.main = await import(`${mainUrl}?mount=0`);
  await flushEffects();
});

after(async () => {
  render(null, document.app);
  await flushEffects(5);
  for (const [key, value] of Object.entries(previous)) {
    if (key === 'createObjectURL' || key === 'revokeObjectURL') continue;
    globalThis[key] = value;
  }
  URL.createObjectURL = previous.createObjectURL;
  URL.revokeObjectURL = previous.revokeObjectURL;
});

// ---------------------------------------------------------------- states

test('empty: no pin shows D-2 under the D-1 title', async () => {
  await mount('?body=99942');
  const text = panelText();
  assert.ok(text.startsWith(modules.copy.RETURN_LEG_TITLE), text);
  assert.equal(text, `${modules.copy.RETURN_LEG_TITLE}${modules.copy.RETURN_LEG_EMPTY}`);
});

test('no-outbound: a pinned cell without a converged outbound branch shows D-3', async () => {
  await mount('?body=99942');
  await pin(PIN_NONE);
  assert.equal(panelText(), `${modules.copy.RETURN_LEG_TITLE}${modules.copy.RETURN_LEG_NO_OUTBOUND}`);
});

test('computing: D-34 while the return is in flight; a second pin is never shown the first pin\'s return', async () => {
  const held = [];
  await mount('?body=99942&unsupported=show', (message, worker) => held.push({ message, worker }));
  await pin(PIN_EARLY);
  assert.equal(panelText(), `${modules.copy.RETURN_LEG_TITLE}${modules.copy.RETURN_LEG_COMPUTING}`);
  // Pin another cell while the first is still computing.
  await pin(PIN_LATE);
  assert.equal(panelText(), `${modules.copy.RETURN_LEG_TITLE}${modules.copy.RETURN_LEG_COMPUTING}`);
  // Release the first pin's computes through the real kernel: its result is superseded and dropped.
  harness.returnHandler = null;
  for (const { message, worker } of held.splice(0)) realReturn(message, worker);
  await flushEffects();
  for (const { message, worker } of held.splice(0)) realReturn(message, worker);
  await flushEffects(120);
  const text = panelText();
  assert.doesNotMatch(text, /Computing the paired return/, text);
  // Four results reached the page: the first pin's two (superseded, dropped) and the second pin's two.
  assert.equal(harness.returnResults.length, 4);
  const derive = ([m0, m1]) => {
    const selection = modules.filter.selectPairedReturn([m0, m1], false);
    return modules.view.derivePairedReturn(selection, [m0, m1], null);
  };
  const first = derive(harness.returnResults.slice(0, 2));
  const second = derive(harness.returnResults.slice(2, 4));
  const dateLine = (derivation) => {
    const fmt = modules.formatJd.formatJdTdb;
    return `Departs the asteroid ${fmt(J2000 + derivation.cell.asteroidDepartureTdbSeconds / DAY)} \u00B7 arrives at Earth ${fmt(J2000 + derivation.cell.earthArrivalTdbSeconds / DAY)}`;
  };
  assert.notEqual(dateLine(first), dateLine(second), 'the two pins must have different returns for this check to mean anything');
  assert.ok(text.includes(dateLine(second)), `expected the second pin's return:\n${text}`);
  assert.ok(!text.includes(dateLine(first)), `the first pin's (stale) return is on screen:\n${text}`);
});

test('error: D-35 with the message; pinning the cell again computes the return', async () => {
  await mount('?body=99942', (_message, worker) => worker.emit({ type: 'error', reason: 'kernel exploded' }));
  await pin(PIN_EARLY);
  assert.equal(
    panelText(),
    `${modules.copy.RETURN_LEG_TITLE}${modules.copy.returnLegErrorText('kernel exploded')}`,
  );
  assert.ok(panelText().includes('The paired return could not be computed: kernel exploded \u2014 pin the cell again to retry.'));
  harness.returnHandler = null;
  await pin(PIN_EARLY);
  await flushEffects(60);
  assert.match(panelText(), /Asteroid-departure v\u221E \d+\.\d{3} km\/s/);
});

test('refusal no-supported (filter on, Earth boundary): D-22 with its control and the D-19 count', async () => {
  await mount('?body=99942');
  await pin(PIN_LATE);
  const { selection } = kernelDerivation(true);
  assert.equal(selection.kind, 'no-supported');
  const text = panelText();
  const notice = modules.copy.noSupportedReturnNotice('2028-09-12', 'Earth');
  assert.ok(text.includes(notice.text + notice.control), text);
  const hidden = modules.copy.hiddenReturnCellsNotice(ownCounts().hidden, '2028-09-12', 'Earth');
  assert.ok(ownCounts().hidden >= 2);
  assert.ok(text.includes(`${ownCounts().hidden} return cells hidden: they depart the asteroid at or after the 2028-09-12 Earth encounter \u2014 show them`), text);
  assert.ok(text.includes(hidden.text + hidden.control), text);
  assert.doesNotMatch(text, /Asteroid-departure v\u221E/);
});

test('refusal no-supported with a non-Earth boundary (1999 AO10, Venus): D-22 and D-19 name Venus', async () => {
  await mount('?body=1999%20AO10');
  await pin(PIN_LATE);
  const { selection } = kernelDerivation(true);
  assert.equal(selection.kind, 'no-supported');
  const text = panelText();
  assert.ok(
    text.includes('No return departs the asteroid before the 2029-02-14 Venus encounter within the search window \u2014 turn off the filter'),
    text,
  );
  assert.ok(
    text.includes(`${ownCounts().hidden} return cells hidden: they depart the asteroid at or after the 2029-02-14 Venus encounter \u2014 show them`),
    text,
  );
  assert.doesNotMatch(text, /Earth encounter/);
});

test('refusal all-earth-span: D-23 and the D-18 count', async () => {
  await mount('?body=99942&unsupported=show');
  await pin(PIN_2040);
  const { selection } = kernelDerivation(false);
  assert.equal(selection.kind, 'all-earth-span');
  const text = panelText();
  assert.ok(text.includes("Every return in the search window arrives at Earth after 2040-12-31 00:00 TDB, beyond Aster's Earth positions."), text);
  assert.ok(ownCounts().earthSpan >= 2);
  assert.ok(
    text.includes(`${ownCounts().earthSpan} return cells refused: they arrive at Earth after 2040-12-31 00:00 TDB, beyond Aster's Earth positions.`),
    text,
  );
});

test('refusal none-converged: D-24', async () => {
  await mount('?body=99942', syntheticReturn((gp, M) => [0, 1, 2].map((i) => returnCell(gp, i, M, 'stall'))));
  await pin(PIN_EARLY);
  assert.equal(kernelDerivation(true).selection.kind, 'none-converged');
  assert.equal(panelText(), `${modules.copy.RETURN_LEG_TITLE}${modules.copy.RETURN_NONE_CONVERGED}`);
});

test('refusal not-propagatable: D-25 with the guard\'s message', async () => {
  const message = 'Orbit is not elliptical (e = 1.0035), so it cannot be propagated.';
  await mount('?body=99942', (request, worker) => worker.emit({
    type: 'grid-result', direction: 'return', bodyId: request.bodyId, M: request.M, cells: [],
    earthSpanRefusedCount: 0, metadata: {}, compute_ms: 0,
    propagationRefusal: { reason: 'not-elliptical', message },
  }));
  await pin(PIN_EARLY);
  assert.equal(panelText(), `${modules.copy.RETURN_LEG_TITLE}${modules.copy.returnNotPropagatableText(message)}`);
});

// ---------------------------------------------------------------- selected

/** Every line of the selected state, from the kernel's selected branch, rounded per SS9.14 item 5 / SS9.15 item 2.7. */
function expectedSelectedLines(derivation, target, anchor) {
  const { cell, branch, entry } = derivation;
  const meta = expectedGridMeta(target);
  const fmt = modules.formatJd.formatJdTdb;
  const dep = fmt(J2000 + cell.asteroidDepartureTdbSeconds / DAY);
  const arr = fmt(J2000 + cell.earthArrivalTdbSeconds / DAY);
  const { arrivalJD } = pinnedArrival(target);
  const c = modules.copy;
  const age = modules.epochAge.returnEpochAge(anchor.elementsEpochTdbSeconds, cell.asteroidDepartureTdbSeconds);
  const lines = [
    c.returnSearchWindowText('8', '730.5'),
    c.returnDatesText(dep, arr, cell.tofDays.toFixed(3), (cell.depJD - arrivalJD).toFixed(3)),
    c.asteroidDepartureVInfText(branch.vInfAsteroidDepartureKmps.toFixed(3)),
    c.earthArrivalText(branch.vInfEKmps.toFixed(3), branch.arrivalC3.toFixed(6), modules.c3Grid.formatJdC3GridLabel(meta)),
    c.arrivalDeclinationText(branch.arrivalDeclinationDeg.toFixed(1)),
    entry.screen.exceedsLimit
      ? c.entrySpeedAboveText(entry.screen.naturalEntrySpeedKmps.toFixed(3))
      : c.entrySpeedWithinText(entry.screen.naturalEntrySpeedKmps.toFixed(3)),
    c.revolutionsText(String(branch.M), branch.branch),
    c.orbitElementsText(c.anchorSourceReanchoredText(fmt(anchor.reanchorEpochTdbJd)), anchor.tier),
    c.epochAgeText(age.yearsText, age.epochLabel),
    c.RETURN_LEG_NOT_EVALUATED,
  ];
  if (entry.screen.exceedsLimit) lines.splice(6, 0, c.entryControlDvText(entry.controlDvModelBKmps.toFixed(3)));
  return lines;
}

const APOPHIS = () => {
  const record = fixtures.catalog.asteroids['asteroid-99942'];
  return {
    elementsEpochTdbSeconds: (record.elements.epochTdbJd - J2000) * DAY,
    reanchorEpochTdbJd: record.reanchorEpochTdbJd,
    tier: 'L1',
  };
};

test('field mapping: every number the panel renders is the kernel\'s selected branch, rounded per the precision rules (99942, real kernel)', async () => {
  await mount('?body=99942');
  await pin(PIN_EARLY);
  const derivation = kernelDerivation(true);
  assert.equal(derivation.selection.kind, 'selected');
  const text = panelText();
  for (const line of expectedSelectedLines(derivation, PIN_EARLY, APOPHIS())) {
    assert.ok(text.includes(line), `missing line:\n  ${line}\npanel:\n  ${text}`);
  }
  // D-6 is the asteroid-departure v-infinity, never the Earth-arrival one.
  assert.notEqual(derivation.branch.vInfAsteroidDepartureKmps.toFixed(3), derivation.branch.vInfEKmps.toFixed(3));
  // The grid label is the RETURN grid's (3.6 d departure steps), not the outbound grid's.
  assert.ok(!text.includes(modules.c3Grid.formatJdC3GridLabel(modules.main.GRID_PARAMS)), text);
  // Each v-infinity line carries VInfValue's full string (epoch and grid) as its title.
  const titleOf = (element) => element.title ?? element.getAttribute('title');
  const titled = findElements(panel(), 'div').filter((div) => typeof titleOf(div) === 'string' && titleOf(div).includes('requested grid'));
  assert.ok(titled.length >= 3, 'expected VInfValue titles on the v-infinity lines');
  assert.ok(
    titled.some((div) => titleOf(div) === `${derivation.branch.vInfAsteroidDepartureKmps.toFixed(3)} km/s (${modules.formatJd.formatJdTdb(J2000 + derivation.cell.asteroidDepartureTdbSeconds / DAY)}; requested grid)`),
    titled.map(titleOf).join(' | '),
  );
  // Each count shows exactly when it is non-zero (here: no hidden or earth-span cell; the kernel
  // refuses some transfers through the Sun, so D-21 shows with the number of refused branches,
  // SS9.17 item 1).
  const { hiddenCount, earthSpanRefusedCount } = derivation.selection;
  assert.equal(hiddenCount, 0);
  assert.equal(earthSpanRefusedCount, 0);
  assert.doesNotMatch(text, /return cells? (refused|hidden)|Showing \d+ return cell/, text);
  const refusedTransfers = [derivation.m0, derivation.m1]
    .flatMap((grid) => grid.cells.flatMap((cell) => cell.branches))
    .filter((branch) => branch.converged && branch.refusalReason === 'through-sun').length;
  assert.ok(refusedTransfers >= 2, `expected through-sun transfers for this pin, got ${refusedTransfers}`);
  assert.ok(text.includes(modules.copy.throughSunRefusedText(refusedTransfers)), text);
});

test('details block: collapsed by default, holds all four vectors (6 decimals, km/s, ICRF equatorial) and mu', async () => {
  await mount('?body=99942', syntheticReturn((gp, M) => [returnCell(gp, 0, M)]));
  await pin(PIN_EARLY);
  const details = findElements(panel(), 'details');
  assert.equal(details.length, 1);
  assert.notEqual(details[0].open, true, 'collapsed by default');
  const summary = findElements(details[0], 'summary')[0];
  assert.equal(summary.textContent, modules.copy.RETURN_LEG_VECTORS_SUMMARY);
  const text = details[0].textContent;
  const labels = modules.copy.RETURN_LEG_VECTOR_LABELS;
  assert.ok(text.includes(`${labels.vInfE}[3.000000, 0.000000, 0.000000] km/s, ICRF equatorial`), text);
  assert.ok(text.includes(`${labels.vInfAsteroidDeparture}[0.600000, 0.800000, 0.000000] km/s, ICRF equatorial`), text);
  assert.ok(text.includes(`${labels.v1}[10.123457, -20.500000, 30.250000] km/s, ICRF equatorial`), text);
  assert.ok(text.includes(`${labels.v2}[-1.500000, 2.250000, -3.125000] km/s, ICRF equatorial`), text);
  assert.ok(text.includes(`${labels.mu}${MU_SUN} km\u00B3/s\u00B2`), text);
});

// SS9.27 item 2.1: a `max-content` label column sizes itself to the longest label and can push the
// values out of the sidebar. The fake DOM has no layout, so this pins the structure.
test('details block: the vectors grid does not size its label column with max-content', async () => {
  await mount('?body=99942', syntheticReturn((gp, M) => [returnCell(gp, 0, M)]));
  await pin(PIN_EARLY);
  const grids = findElements(findElements(panel(), 'details')[0], 'div').filter((node) => node.style.cssText.includes('display:grid'));
  assert.equal(grids.length, 1);
  assert.ok(grids[0].textContent.includes(modules.copy.RETURN_LEG_VECTOR_LABELS.vInfE), 'setup: the vectors are rendered');
  assert.match(grids[0].style.cssText, /grid-template-columns:/);
  assert.ok(!grids[0].style.cssText.includes('max-content'), grids[0].style.cssText);
});

test('selected below the limit: D-9, never D-11; at the limit D-11 follows the screen', async () => {
  await mount('?body=99942', syntheticReturn((gp, M) => [returnCell(gp, 0, M, 'ok', { vInfE: [3, 0, 0], vInfEKmps: 3, arrivalC3: 9 })]));
  await pin(PIN_EARLY);
  let text = panelText();
  const below = modules.entry.screenEntrySpeed(3);
  assert.equal(below.exceedsLimit, false);
  assert.ok(text.includes(modules.copy.entrySpeedWithinText(below.naturalEntrySpeedKmps.toFixed(3))), text);
  assert.doesNotMatch(text, /Entry-control \u0394v/, text);
  assert.doesNotMatch(text, /above the NHATS/, text);
  // Every count is zero here (one ok cell per family): none of D-18 to D-21 shows.
  assert.doesNotMatch(text, /return cells? (refused|hidden)|return transfers? refused|Showing \d+ return cell/, text);

  const limit = modules.entry.NHATS_ENTRY_VINF_LIMIT_KMPS;
  await mount('?body=99942', syntheticReturn((gp, M) => [returnCell(gp, 0, M, 'ok', { vInfE: [limit, 0, 0], vInfEKmps: limit, arrivalC3: limit * limit })]));
  await pin(PIN_EARLY);
  text = panelText();
  const atLimit = modules.entry.screenEntrySpeed(limit);
  assert.equal(/Entry-control \u0394v/.test(text), atLimit.exceedsLimit, text);
  assert.equal(/above the NHATS/.test(text), atLimit.exceedsLimit, text);
  assert.equal(/within the NHATS/.test(text), !atLimit.exceedsLimit, text);
});

test('selected above the limit: D-10 and D-11 with the entry-speed module\'s numbers', async () => {
  await mount('?body=99942', syntheticReturn((gp, M) => [returnCell(gp, 0, M, 'ok', { vInfE: [3, 0, 4], vInfEKmps: 5, arrivalC3: 25 })]));
  await pin(PIN_EARLY);
  const text = panelText();
  const screen = modules.entry.screenEntrySpeed(5);
  assert.equal(screen.exceedsLimit, true);
  assert.ok(text.includes(modules.copy.entrySpeedAboveText(screen.naturalEntrySpeedKmps.toFixed(3))), text);
  assert.ok(text.includes(modules.copy.entryControlDvText(modules.entry.entryControlDvModelBKmps(5).toFixed(3))), text);
  assert.doesNotMatch(text, /within the NHATS/, text);
});

test('a non-finite v-infinity in the selected state shows VInfValue\'s refusal, never NaN or a blank', async () => {
  await mount('?body=99942', syntheticReturn((gp, M) => [returnCell(gp, 0, M, 'ok', { vInfEKmps: Number.NaN })]));
  await pin(PIN_EARLY);
  const text = panelText();
  assert.ok(text.includes(`Earth-arrival v\u221E not computed (${modules.c3Grid.formatJdC3GridLabel(expectedGridMeta(PIN_EARLY))})`), text);
  assert.doesNotMatch(text, /NaN|Infinity/, text);
  assert.doesNotMatch(text, /Earth-arrival v\u221E \d/, text);
});

// ---------------------------------------------------------------- SS9.17 copy, verbatim

const RETURN_GRID_LABEL_EARLY = '200\u00D7100 grid \u00B7 3.6 d \u00D7 16.6 d steps';

test('SS9.17 item 3 and 5.2, verbatim: D-7 carries the return grid label; the D-16 row labels', async () => {
  await mount('?body=99942', syntheticReturn((gp, M) => [returnCell(gp, 0, M)]));
  await pin(PIN_EARLY);
  assert.equal(modules.c3Grid.formatJdC3GridLabel(expectedGridMeta(PIN_EARLY)), RETURN_GRID_LABEL_EARLY);
  const text = panelText();
  assert.ok(text.includes(`Earth-arrival v\u221E 3.000 km/s \u00B7 arrival C3 9.000000 km\u00B2/s\u00B2 (${RETURN_GRID_LABEL_EARLY})`), text);
  assert.equal(modules.copy.earthArrivalText('3.000', '9.000000', RETURN_GRID_LABEL_EARLY),
    `Earth-arrival v\u221E 3.000 km/s \u00B7 arrival C3 9.000000 km\u00B2/s\u00B2 (${RETURN_GRID_LABEL_EARLY})`);
  const details = findElements(panel(), 'details')[0].textContent;
  assert.ok(details.includes('Earth-arrival v\u221E[3.000000, 0.000000, 0.000000] km/s, ICRF equatorial'), details);
  assert.ok(details.includes('Asteroid-departure v\u221E[0.600000, 0.800000, 0.000000] km/s, ICRF equatorial'), details);
  assert.ok(details.includes('Lambert endpoint velocity at asteroid departure[10.123457, -20.500000, 30.250000] km/s, ICRF equatorial'), details);
  assert.ok(details.includes('Lambert endpoint velocity at Earth arrival[-1.500000, 2.250000, -3.125000] km/s, ICRF equatorial'), details);
  assert.ok(details.includes('\u03BC (Sun)132712440041.27942 km\u00B3/s\u00B2'), details);
  assert.doesNotMatch(details, /v\u221E,E/, details);
});

test('SS9.17 item 5.3, verbatim: a non-finite value reads "{quantity} not computed ({return grid label})" as line and title, never "requested grid"', async () => {
  await mount('?body=99942', syntheticReturn((gp, M) => [returnCell(gp, 0, M, 'ok', { vInfEKmps: Number.NaN, vInfAsteroidDepartureKmps: Number.NaN })]));
  await pin(PIN_EARLY);
  const expected = [
    `Asteroid-departure v\u221E not computed (${RETURN_GRID_LABEL_EARLY})`,
    `Earth-arrival v\u221E not computed (${RETURN_GRID_LABEL_EARLY})`,
    `Natural entry speed not computed (${RETURN_GRID_LABEL_EARLY})`,
  ];
  assert.equal(modules.copy.vInfNotComputedText('Earth-arrival v\u221E', RETURN_GRID_LABEL_EARLY), expected[1]);
  const divs = findElements(panel(), 'div');
  for (const line of expected) {
    const div = divs.find((element) => element.textContent === line);
    assert.ok(div, `missing line ${line}\n${panelText()}`);
    assert.equal(div.title ?? div.getAttribute('title'), line);
  }
  assert.doesNotMatch(panelText(), /requested grid/);
});

// S20-TESTS-ONLY-2026-12-09-A, night-1209 W3 survivor 14: an entry speed above the limit whose entry-control
// delta-v cannot be computed names the quantity in its refusal. An infinite Earth-arrival v-infinity is above
// the limit (the screen) and has no finite control delta-v.
test('above the entry limit with no computable control delta-v: the entry-control line is the named refusal, as line and title', async () => {
  await mount('?body=99942', syntheticReturn((gp, M) => [returnCell(gp, 0, M, 'ok', { vInfE: [Number.POSITIVE_INFINITY, 0, 0], vInfEKmps: Number.POSITIVE_INFINITY })]));
  await pin(PIN_EARLY);
  const line = `Entry-control \u0394v not computed (${RETURN_GRID_LABEL_EARLY})`;
  assert.equal(modules.copy.vInfNotComputedText('Entry-control \u0394v', RETURN_GRID_LABEL_EARLY), line);
  const div = findElements(panel(), 'div').find((element) => element.textContent === line);
  assert.ok(div, `missing line ${line}\n${panelText()}`);
  assert.equal(div.title ?? div.getAttribute('title'), line);
  assert.doesNotMatch(panelText(), /Infinity|NaN/);
});

// ---------------------------------------------------------------- counts

test('counts, singular forms: one earth-span cell (D-18), one hidden cell (D-19, then D-20), one through-sun transfer (D-21)', async () => {
  // M = 0 only carries the counted cells, so each count is exactly 1.
  const cells = (gp, M) => (M === 0
    ? [
        returnCell(gp, 0, 0, 'ok', { vInfAsteroidDepartureKmps: 2 }),
        returnCell(gp, 1, 0, 'ok', { vInfAsteroidDepartureKmps: 1, departureAfterSupport: true }),
        returnCell(gp, 2, 0, 'earth-span'),
        returnCell(gp, 3, 0, 'through-sun'),
      ]
    : [returnCell(gp, 0, 1, 'ok', { vInfAsteroidDepartureKmps: 3 })]);
  const earthSpan = (list) => list.filter((cell) => cell.status === 'earth-span').length;
  await mount('?body=99942', syntheticReturn(cells, earthSpan));
  await pin(PIN_EARLY);
  let text = panelText();
  assert.ok(text.includes("1 return cell refused: it arrives at Earth after 2040-12-31 00:00 TDB, beyond Aster's Earth positions."), text);
  assert.ok(text.includes('1 return cell hidden: it departs the asteroid at or after the 2028-09-12 Earth encounter \u2014 show it'), text);
  assert.ok(text.includes('1 return transfer refused: its arc passes within one solar radius of the Sun.'), text);

  // Show it: the panel's control flips the page's one filter state (URL and the outbound readouts).
  const before = historyUrls.length;
  panelButton('show it').dispatchEvent({ type: 'click' });
  await flushEffects();
  assert.equal(historyUrls.length, before + 1, 'the control must rewrite the URL like Front C\'s controls');
  assert.match(historyUrls.at(-1), /unsupported=show/);
  text = panelText();
  assert.ok(text.includes('Showing 1 return cell that departs the asteroid at or after the 2028-09-12 Earth encounter \u2014 hide it'), text);
});

test('one filter state: the panel\'s D-20 control and Front C\'s grid-extremes control move the same setting', async () => {
  await mount('?body=99942&unsupported=show');
  await pin(PIN_LATE);
  const { selection } = kernelDerivation(false);
  assert.equal(selection.kind, 'selected');
  assert.ok(ownCounts().hidden >= 2);
  const shown = `Showing ${ownCounts().hidden} return cells that depart the asteroid at or after the 2028-09-12 Earth encounter \u2014 hide them`;
  assert.ok(panelText().includes(shown), panelText());
  // Front C's own notice on the outbound grid says the filter is off (C-7).
  assert.match(document.app.textContent, /Showing \d+ solved cells that arrive at or after the 2028-09-12 Earth encounter/);
  panelButton('hide them').dispatchEvent({ type: 'click' });
  await flushEffects();
  assert.doesNotMatch(historyUrls.at(-1), /unsupported=show/);
  // Both surfaces now read the filter as on: the panel refuses (D-22) and Front C offers to turn it off.
  const text = panelText();
  assert.ok(text.includes(`${ownCounts().hidden} return cells hidden: they depart the asteroid at or after the 2028-09-12 Earth encounter \u2014 show them`), text);
  assert.ok(text.includes('No return departs the asteroid before the 2028-09-12 Earth encounter within the search window'), text);
  assert.doesNotMatch(document.app.textContent, /Showing \d+ solved cells that arrive/);
  assert.match(document.app.textContent, /\d+ solved cells hidden from these extremes: they arrive at or after the 2028-09-12 Earth encounter/);
});

test('counts, plural forms of D-21, and the panel\'s through-sun count equals the selection\'s', async () => {
  const cells = (gp, M) => [
    returnCell(gp, 0, M, 'ok', { vInfAsteroidDepartureKmps: 2 + M }),
    returnCell(gp, 1, M, 'through-sun'),
    returnCell(gp, 2, M, 'through-sun'),
  ];
  await mount('?body=99942', syntheticReturn(cells));
  await pin(PIN_EARLY);
  const { selection } = kernelDerivation(true);
  assert.equal(selection.kind, 'selected');
  assert.equal(selection.throughSunCount, 4);
  const text = panelText();
  assert.ok(text.includes(`${selection.throughSunCount} return transfers refused: their arc passes within one solar radius of the Sun.`), text);
  // The panel's own count (used in every computed state) is the refused branches (SS9.17 item 1):
  // here each through-sun cell holds one branch, so it also equals the selection's cell count.
  const state = {
    kind: 'computed', pin: {}, arrivalJD: 0, gridMeta: {},
    grids: { m0: harness.returnResults[0], m1: harness.returnResults[1] },
  };
  assert.equal(modules.panel.throughSunTransferCount(state), 4);
  assert.equal(modules.panel.throughSunTransferCount(state), selection.throughSunCount);
});

test('D-21 counts refused transfers, not cells (SS9.17 item 1): one cell with a through-sun branch and a selectable branch shows 1', async () => {
  // The cell is 'ok' (its other branch is selectable), so a count of through-sun CELLS finds nothing.
  const cells = (gp, M) => {
    if (M === 1) return [returnCell(gp, 0, 1, 'ok', { vInfAsteroidDepartureKmps: 3 })];
    const base = returnCell(gp, 0, 0, 'ok');
    const refused = returnBranch(base.depJD, base.tofDays, 0, { branch: 'right', refusalReason: 'through-sun' });
    return [{ ...base, branches: [base.branches[0], refused] }];
  };
  await mount('?body=99942', syntheticReturn(cells));
  await pin(PIN_EARLY);
  const text = panelText();
  assert.equal(harness.returnResults[0].cells[0].status, 'ok');
  assert.ok(text.includes('1 return transfer refused: its arc passes within one solar radius of the Sun.'), text);
});

test('distinct cells (SS9.17 item 2): an earth-span cell and a hidden cell in both families each count once (D-18, D-19, D-20)', async () => {
  const cells = (gp, M) => [
    returnCell(gp, 0, M, 'ok', { vInfAsteroidDepartureKmps: 2 + M }),
    returnCell(gp, 1, M, 'ok', { vInfAsteroidDepartureKmps: 1, departureAfterSupport: true }),
    returnCell(gp, 2, M, 'earth-span'),
  ];
  const earthSpan = (list) => list.filter((cell) => cell.status === 'earth-span').length;
  await mount('?body=99942', syntheticReturn(cells, earthSpan));
  await pin(PIN_EARLY);
  let text = panelText();
  assert.ok(text.includes("1 return cell refused: it arrives at Earth after 2040-12-31 00:00 TDB, beyond Aster's Earth positions."), text);
  assert.ok(text.includes('1 return cell hidden: it departs the asteroid at or after the 2028-09-12 Earth encounter — show it'), text);
  panelButton('show it').dispatchEvent({ type: 'click' });
  await flushEffects();
  text = panelText();
  assert.ok(text.includes('Showing 1 return cell that departs the asteroid at or after the 2028-09-12 Earth encounter — hide it'), text);
});

/** Every count line the panel shows, as numbers. */
function renderedCounts(text) {
  const found = {};
  const patterns = {
    earthSpan: /(\d+) return cells? refused: (?:it arrives|they arrive)/,
    hidden: /(\d+) return cells? hidden:/,
    shown: /Showing (\d+) return cells? that/,
    throughSun: /(\d+) return transfers? refused:/,
  };
  for (const [key, pattern] of Object.entries(patterns)) {
    const match = text.match(pattern);
    if (match) found[key] = Number(match[1]);
  }
  return found;
}

/** An independent count over the two families the page received: distinct points, refused branches. */
function ownCounts() {
  const [m0, m1] = harness.returnResults;
  const earthSpan = new Set();
  const hidden = new Set();
  let throughSun = 0;
  for (const grid of [m0, m1]) {
    for (const cell of grid.cells) {
      const key = `${cell.depJD}|${cell.tofDays}`;
      if (cell.status === 'earth-span') earthSpan.add(key);
      const selectable = cell.branches.filter((b) => b.converged && b.refusalReason === undefined);
      if (selectable.length > 0 && selectable.every((b) => b.departureAfterSupport === true)) hidden.add(key);
      throughSun += cell.branches.filter((b) => b.converged && b.refusalReason === 'through-sun').length;
    }
  }
  return { earthSpan: earthSpan.size, hidden: hidden.size, throughSun };
}

test('real kernel, 99942 and 2022 SL6 pinned: no rendered count exceeds nDep x nTof; each equals an independent count; D-19 and D-20 agree', async () => {
  const limit = 200 * 100;
  let sawHidden = false;
  let sawEarthSpan = false;
  for (const body of ['99942', '2022%20SL6']) {
    for (const target of [PIN_EARLY, PIN_LATE, PIN_2040]) {
      const perFilter = [];
      for (const search of [`?body=${body}`, `?body=${body}&unsupported=show`]) {
        await mount(search);
        await pin(target);
        const text = panelText();
        const rendered = renderedCounts(text);
        const own = ownCounts();
        const where = `${search} pin ${JSON.stringify(target)}`;
        for (const [key, value] of Object.entries(rendered)) assert.ok(value <= limit, `${where}: ${key} ${value} > ${limit}`);
        assert.equal(rendered.earthSpan ?? 0, own.earthSpan, `${where}\n${text}`);
        assert.equal(rendered.throughSun ?? 0, own.throughSun, `${where}\n${text}`);
        assert.equal(rendered.hidden ?? rendered.shown ?? 0, own.hidden, `${where}\n${text}`);
        perFilter.push(rendered.hidden ?? rendered.shown ?? 0);
        sawHidden ||= own.hidden > 0;
        sawEarthSpan ||= own.earthSpan > 0;
      }
      assert.equal(perFilter[0], perFilter[1], `${body}: D-19 (filter on) and D-20 (filter off) must show the same n`);
    }
  }
  assert.ok(sawHidden && sawEarthSpan, 'the sample must reach both D-18 and D-19/D-20 for this test to mean anything');
});

// ---------------------------------------------------------------- step 3: D-14 on the outbound pinned readout

test('pinned readout: D-14 states the outbound epoch age, at the pinned arrival, before any return', async () => {
  const held = [];
  await mount('?body=99942', (message, worker) => held.push({ message, worker }));
  // No pin: no epoch-age line anywhere.
  assert.doesNotMatch(document.app.textContent, /Asteroid position propagated/);
  await pin(PIN_EARLY);
  const { arrivalJD } = pinnedArrival(PIN_EARLY);
  const age = modules.epochAge.outboundEpochAge(APOPHIS().elementsEpochTdbSeconds, arrivalJD);
  const line = modules.copy.epochAgeText(age.yearsText, age.epochLabel);
  const pageText = document.app.textContent;
  // The return is still computing, so the only D-14 on the page is the outbound one.
  assert.ok(panelText().includes(modules.copy.RETURN_LEG_COMPUTING));
  assert.equal(pageText.split('Asteroid position propagated').length - 1, 1, pageText);
  assert.ok(pageText.includes(line), `missing ${line}`);
  // It sits in the pinned readout, right after the arrival date.
  assert.ok(pageText.includes(`Arrival${modules.formatJd.formatJdTdb(arrivalJD)}${line}`), pageText);
  // Pin a later cell: the age follows the new arrival.
  await pin(PIN_LATE);
  const late = modules.epochAge.outboundEpochAge(APOPHIS().elementsEpochTdbSeconds, pinnedArrival(PIN_LATE).arrivalJD);
  assert.notEqual(late.yearsText, age.yearsText);
  assert.ok(document.app.textContent.includes(modules.copy.epochAgeText(late.yearsText, late.epochLabel)));
});

// ---------------------------------------------------------------- export

test('export: clicking D-17 downloads the JSON D1\'s builder makes for the same state, named by body and arrival, keeping nothing', async () => {
  await mount('?body=99942');
  await pin(PIN_EARLY);
  const { m0, m1, selection } = kernelDerivation(true);
  downloads.length = 0;
  // SS9.27 item 3, T3: the control says what the file is and who it is for.
  const control = panelButton(modules.copy.RETURN_LEG_DOWNLOAD);
  assert.equal(control.textContent, 'Download this return grid (machine-readable JSON with every cell of both families; a large file meant for scripts, not for reading)');
  assert.ok(!document.app.textContent.includes('Download this return grid (JSON)'));
  control.dispatchEvent({ type: 'click' });
  await flushEffects(5);
  const blobEntry = downloads.find((entry) => entry.blob);
  const anchor = downloads.find((entry) => entry.filename);
  assert.ok(blobEntry && anchor, JSON.stringify(downloads));
  assert.equal(anchor.href, 'blob:aster-test');
  assert.ok(downloads.some((entry) => entry.revoked === 'blob:aster-test'), 'the object URL is revoked');
  assert.equal(findElements(document.body, 'a').filter((a) => a.download).length, 0, 'the anchor is removed');
  const { arrivalJD, depJD, tofDays } = pinnedArrival(PIN_EARLY);
  assert.equal(anchor.filename, `aster-return-asteroid-99942-${modules.formatJd.formatJdTdbIsoDate(arrivalJD)}.json`);
  assert.equal(anchor.filename, 'aster-return-asteroid-99942-2026-07-02.json');
  const exported = JSON.parse(await blobEntry.blob.text());
  assert.equal(exported.pinnedOutbound.depJD, depJD);
  assert.equal(exported.pinnedOutbound.tofDays, tofDays);
  const meta = expectedGridMeta(PIN_EARLY);
  const tier = fixtures.tiers.records['99942'];
  const expected = modules.exporter.buildReturnGridExport({
    body: {
      bodyId: 'asteroid-99942',
      label: exported.body.label,
      elementProvenance: modules.copy.anchorSourceReanchoredText(modules.formatJd.formatJdTdb(APOPHIS().reanchorEpochTdbJd)),
      tier: 'L1',
    },
    supportBoundary: modules.supportBoundary.supportBoundaryFor(tier),
    pinnedOutbound: exported.pinnedOutbound,
    grid: {
      nDep: 200, nTof: 100,
      depStartJD: meta.depStartJD, depEndJD: meta.depEndJD,
      tofMinDays: meta.tofMinDays, tofMaxDays: meta.tofMaxDays,
      stayMinDays: meta.stayMinDays, stayMaxDays: meta.stayMaxDays,
      earthMaxTdbSeconds: exported.grid.earthMaxTdbSeconds,
    },
    families: [
      { M: 0, cells: m0.cells, earthSpanRefusedCount: m0.earthSpanRefusedCount },
      { M: 1, cells: m1.cells, earthSpanRefusedCount: m1.earthSpanRefusedCount },
    ],
    selection,
    hideUnsupported: true,
    generatedAtUtc: exported.generatedAtUtc,
    // SS9.27 item 2.2: the panel stamps the build's source commit; a test build has the fixed value.
    buildId: modules.buildId.TEST_BUILD_ID,
  });
  assert.notEqual(exported.buildId, null);
  assert.equal(exported.buildId, modules.buildId.BUILD_ID);
  assert.equal(modules.buildId.BUILD_ID, 'test-build');
  assert.deepEqual(exported, JSON.parse(JSON.stringify(expected)));
  // The page's own label for the body (displayBodyLabel), as the sidebar heading shows it.
  assert.equal(exported.body.label, '99942 Apophis (2004 MN4) (99942)');
  assert.ok(document.app.textContent.includes(exported.body.label));
});

// ---------------------------------------------------------------- D-13 (direct render)

test('D-13: each anchor source renders its own label; D-13b names the record\'s re-anchor epoch', async () => {
  const gp = modules.returnSelection.pairedReturnGridParams(0, { nDep: 200, nTof: 100 });
  const grid = (M) => ({ cells: [returnCell(gp, 0, M)], earthSpanRefusedCount: 0 });
  const state = {
    kind: 'computed',
    pin: { status: 'ok', depJD: J2000, tofDays: 100, M: 0, selectedBranchIndex: 0, selectedBranchLabel: 'single' },
    arrivalJD: J2000 - 8,
    grids: { m0: grid(0), m1: grid(1) },
    gridMeta: { ...gp, families: [0, 1], stayMinDays: 8, stayMaxDays: 730.5, earthMaxTdbSeconds: 0, computeMs: 0 },
  };
  const derivation = modules.controller.resolvePairedReturn(state, false);
  const host = document.createElement('div');
  const draw = (anchorSource, reanchorEpochTdbJd) => {
    render(h(modules.panel.ReturnLegPanel, {
      state, derivation, hideUnsupported: false, onHideUnsupportedChange() {},
      supportBoundary: undefined, bodyId: 'asteroid-x', bodyLabel: 'x',
      // An element epoch different from the re-anchor epoch, so reading the wrong one shows.
      elementsEpochTdbSeconds: (2_460_000.5 - J2000) * DAY,
      anchorSource, reanchorEpochTdbJd, tier: 'L2',
    }), host);
    return host.textContent;
  };
  assert.ok(draw('sbdb', null).includes('Orbit elements: JPL SBDB osculating elements \u00B7 tier L2'));
  assert.ok(draw('stale-unanchored', null).includes('Orbit elements: JPL SBDB elements, not re-anchored \u00B7 tier L2'));
  const reanchored = draw('horizons-reanchor', 2_461_161.5);
  assert.ok(
    reanchored.includes("Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) \u00B7 tier L2"),
    reanchored,
  );
  const elementEpochLabel = modules.formatJd.formatJdTdb(2_460_000.5);
  assert.notEqual(elementEpochLabel, '2026 May 01');
  assert.ok(!reanchored.includes(`state vector at ${elementEpochLabel}`), 'the element epoch must not stand in for the re-anchor epoch');
  assert.doesNotMatch(reanchored, /SBDB osculating/);
  // D-13d is withdrawn (SS9.16 item 4): no state renders "not supplied".
  assert.doesNotMatch(reanchored, /not supplied/);
  render(null, host);
});

// ---------------------------------------------------------------- SS9.19 item 1: {earthEnd} (direct render)

/** The Return leg panel for a computed state, rendered on its own; returns its text. */
function drawComputed(grids, gridParams, earthMaxTdbSeconds) {
  const state = {
    kind: 'computed',
    pin: { status: 'ok', depJD: J2000, tofDays: 100, M: 0, selectedBranchIndex: 0, selectedBranchLabel: 'single' },
    arrivalJD: J2000 - 8,
    grids,
    gridMeta: { ...gridParams, families: [0, 1], stayMinDays: 8, stayMaxDays: 730.5, earthMaxTdbSeconds, computeMs: 0 },
  };
  const derivation = modules.controller.resolvePairedReturn(state, false);
  const host = document.createElement('div');
  render(h(modules.panel.ReturnLegPanel, {
    state, derivation, hideUnsupported: false, onHideUnsupportedChange() {},
    supportBoundary: undefined, bodyId: 'asteroid-x', bodyLabel: 'x',
    elementsEpochTdbSeconds: 0, anchorSource: 'sbdb', reanchorEpochTdbJd: null, tier: 'L2',
  }), host);
  const text = host.textContent;
  render(null, host);
  return { text, derivation };
}

async function realEarthMaxTdbSeconds() {
  const horizons = await load('boundary/horizons.js');
  return horizons.ingestSlice2Fixture(fixtures.earth).earth.at(-1).state.tdbSeconds;
}

test('SS9.19 item 1: D-18 and D-23 state the cutoff read from the data (real series 2040-12-31 00:00 TDB; a synthetic series elsewhere)', async () => {
  const realMax = await realEarthMaxTdbSeconds();
  assert.equal(modules.formatJd.formatTdbSecondsIsoMinute(realMax), '2040-12-31 00:00 TDB');
  const days = (Date.UTC(2035, 5, 15) - Date.UTC(2000, 0, 1)) / 86_400_000;
  const syntheticMax = (days - 0.5) * DAY + 6 * 3_600 + 30 * 60;
  assert.equal(modules.formatJd.formatTdbSecondsIsoMinute(syntheticMax), '2035-06-15 06:30 TDB');
  const gp = modules.returnSelection.pairedReturnGridParams(0, { nDep: 200, nTof: 100 });
  const allEarthSpan = (M) => ({ cells: [returnCell(gp, 0, M, 'earth-span'), returnCell(gp, 1, M, 'earth-span')], earthSpanRefusedCount: 2 });
  const oneEarthSpan = (M) => ({ cells: [returnCell(gp, 0, M), returnCell(gp, 1, M, 'earth-span')], earthSpanRefusedCount: 1 });
  for (const [max, end] of [[realMax, '2040-12-31 00:00 TDB'], [syntheticMax, '2035-06-15 06:30 TDB']]) {
    const plural = drawComputed({ m0: allEarthSpan(0), m1: allEarthSpan(1) }, gp, max);
    assert.equal(plural.derivation.selection.kind, 'all-earth-span');
    assert.ok(plural.text.includes(`Every return in the search window arrives at Earth after ${end}, beyond Aster's Earth positions.`), plural.text);
    assert.ok(plural.text.includes(`2 return cells refused: they arrive at Earth after ${end}, beyond Aster's Earth positions.`), plural.text);
    const singular = drawComputed({ m0: oneEarthSpan(0), m1: oneEarthSpan(1) }, gp, max);
    assert.ok(singular.text.includes(`1 return cell refused: it arrives at Earth after ${end}, beyond Aster's Earth positions.`), singular.text);
    if (max === syntheticMax) {
      assert.doesNotMatch(plural.text, /2040-12-31/);
      assert.doesNotMatch(singular.text, /2040-12-31/);
    }
  }
});

test('SS9.19 item 1: a return cell arriving 2040-12-31 12:00 TDB is refused by the kernel and counted in D-18', async () => {
  const realMax = await realEarthMaxTdbSeconds();
  const [grid, herm, kep, horizons, catalog] = await Promise.all([
    load('porkchop/grid-compute.js'), load('core/interpolators/hermite.js'), load('core/propagators/keplerian.js'),
    load('boundary/horizons.js'), load('boundary/slice9-nea-catalog.js'),
  ]);
  const earth = horizons.ingestSlice2Fixture(fixtures.earth).earth.map((sample) => sample.state);
  const body = Object.values(catalog.ingestSlice9Fixture(fixtures.catalog).asteroids).find((b) => b.designation === '99942');
  const deps = {
    getEarthStateAtTdbSeconds: (t) => herm.interpolateBodyStateSeries('earth', earth, t),
    propagateTargetStateAtTdbSeconds: (elements, t) => kep.propagateKeplerianStateVectors(elements, t),
    nowMs: () => 0,
  };
  // One departure, 200 d before the last Earth sample; flights of 199.5, 200 and 200.5 d arrive
  // 2040-12-30 12:00, 2040-12-31 00:00 (the last sample itself) and 2040-12-31 12:00 TDB.
  const lastSampleJd = J2000 + realMax / DAY;
  const gp = { depStartJD: lastSampleJd - 200, depEndJD: lastSampleJd - 200, nDep: 1, tofMinDays: 199.5, tofMaxDays: 200.5, nTof: 3 };
  const saved = console.log;
  console.log = () => {};
  let results;
  try {
    results = [0, 1].map((M) => grid.computeReturnPorkchopGrid(body.elements, gp, M, deps, realMax, { tier: 'L1' }));
  } finally {
    console.log = saved;
  }
  for (const result of results) {
    const arrivals = result.cells.map((cell) => modules.formatJd.formatTdbSecondsIsoMinute((cell.depJD - J2000 + cell.tofDays) * DAY));
    assert.deepEqual(arrivals, ['2040-12-30 12:00 TDB', '2040-12-31 00:00 TDB', '2040-12-31 12:00 TDB']);
    assert.deepEqual(result.cells.map((cell) => cell.status === 'earth-span'), [false, false, true]);
    assert.equal(result.earthSpanRefusedCount, 1);
  }
  const { text } = drawComputed({ m0: results[0], m1: results[1] }, gp, realMax);
  assert.ok(text.includes("1 return cell refused: it arrives at Earth after 2040-12-31 00:00 TDB, beyond Aster's Earth positions."), text);
});

// ---------------------------------------------------------------- SS9.19 item 2: the export's distinct counts

test('SS9.19 item 2: the downloaded export\'s cellCounts equal the counts the panel renders for the same state', async () => {
  await mount('?body=99942&unsupported=show');
  await pin(PIN_LATE);
  const { selection } = kernelDerivation(false);
  assert.equal(selection.kind, 'selected');
  const rendered = renderedCounts(panelText());
  const own = ownCounts();
  assert.ok(own.hidden >= 2, 'the state must show a hidden count for this test to mean anything');
  downloads.length = 0;
  panelButton(modules.copy.RETURN_LEG_DOWNLOAD).dispatchEvent({ type: 'click' });
  await flushEffects(5);
  const blobEntry = downloads.find((entry) => entry.blob);
  assert.ok(blobEntry, JSON.stringify(downloads));
  const exported = JSON.parse(await blobEntry.blob.text());
  assert.deepEqual(exported.cellCounts, { earthSpanCells: own.earthSpan, hiddenCells: own.hidden, refusedThroughSunTransfers: own.throughSun });
  assert.equal(exported.cellCounts.earthSpanCells, rendered.earthSpan ?? 0);
  assert.equal(exported.cellCounts.hiddenCells, rendered.shown ?? rendered.hidden ?? 0);
  assert.equal(exported.cellCounts.refusedThroughSunTransfers, rendered.throughSun ?? 0);
  assert.equal(
    exported.countsNote,
    "selection's earthSpanRefusedCount, hiddenCount and throughSunCount sum over both families and count a cell once per family; cellCounts counts each grid cell once, as the panel does.",
  );
  // selection keeps the summed counts.
  assert.deepEqual(exported.selection, JSON.parse(JSON.stringify({ ...selection, hideUnsupported: false })));
});

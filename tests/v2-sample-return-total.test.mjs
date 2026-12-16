// S20 Front E2: the planner's sample-return total (SLICE_20_FOUNDING.md \u00a79.21 E-R1 to E-R8,
// E-1 to E-12), through the mounted page.
//
// The harness (fake DOM, fake worker, real return kernel or synthetic return grids) is the one
// of tests/v2-return-leg-panel.test.mjs, which describes the pin targets. Every expected figure
// is worked by hand (byHand), not taken from the code under test.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { h, render } from 'preact';
import { runTsc } from './helpers/run-tsc.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-sample-return-total');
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
function outboundCells(gridParams, M, dlaDeg) {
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
          : [{ branch: 'single', converged: true, c3: 5, vInfDep: 2.2, vInfArr: 2, dlaDeg, x: 0 }],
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
  /** DLA of every synthetic outbound cell: 10 is GREEN at Cape Canaveral, 40 AMBER, 75 RED. */
  outboundDlaDeg: 10,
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
      const key = `${message.M}:${message.gridParams.nDep}:${message.gridParams.nTof}:${harness.outboundDlaDeg}`;
      const cells = this.outboundCache.get(key) ?? outboundCells(message.gridParams, message.M, harness.outboundDlaDeg);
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

async function mount(search, returnHandler = null, outboundDlaDeg = 10) {
  render(null, document.app);
  await flushEffects(5);
  harness.outboundDlaDeg = outboundDlaDeg;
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
    sample: await load('porkchop/sample-return.js'),
    sampleCopy: await load('porkchop/sample-return-copy.js'),
    vehicles: await load('porkchop/launch-vehicles.js'),
    eligibilityCopy: await load('porkchop/eligibility-copy.js'),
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

// ---------------------------------------------------------------- page helpers

const DASH = '\u2014';
/** Any burn, total or mass figure. A refused total must not contain one (E-R1). */
const FIGURE = /\d\s?(?:km\/s|m\/s|kg)/;
// The outbound numbers the synthetic outbound grid gives every pinned cell.
const C3 = 5;
const V_INF_ARR = 2;
const EARTH_MU = 398_600.435_507_022_66;
const PARKING_RADIUS_KM = 6_578.137;

function all(node, found = []) {
  found.push(node);
  for (const child of node.childNodes ?? []) all(child, found);
  return found;
}

const attr = (node, name) => (node.nodeType === 1 ? node.getAttribute(name) : null);
const byAttr = (node, name, value) => all(node).filter((entry) => attr(entry, name) === value);

function headingParent(startsWith) {
  const heading = all(document.app).find((node) => node.nodeType === 1 && node.childNodes.length === 1
    && node.childNodes[0].nodeType === 3 && node.textContent.startsWith(startsWith));
  assert.ok(heading, `expected the "${startsWith}" heading`);
  return heading.parentNode;
}

const card = () => headingParent('Modeled delivered mass');
// SS9.27 item 3, T10: the card's bold mass row in sample return; one-way keeps "Delivered mass".
const SR_MASS_ROW = 'Mass at Earth entry';
const stack = () => headingParent('\u0394V stack \u2014 ');

/** The text of the cell after the label cell, or undefined when there is no such row. */
function row(container, label) {
  const cell = all(container).find((node) => node.localName === 'span' && node.textContent === label);
  return cell === undefined ? undefined : cell.nextSibling.textContent;
}

const labels = () => ({
  departure: modules.sampleCopy.E1_DEPARTURE_LABEL,
  entry: modules.sampleCopy.E3_ENTRY_CONTROL_LABEL,
});

async function selectMode(mode) {
  const label = findElements(document.app, 'label').find((entry) => entry.textContent.startsWith('Mission mode'));
  const select = findElements(label, 'select')[0];
  select.value = mode;
  select.dispatchEvent({ type: 'input' });
  await flushEffects();
}

async function click(button) {
  assert.ok(button, 'expected the control');
  button.dispatchEvent({ type: 'click' });
  await flushEffects();
}

const estimateControls = () => byAttr(document.app, 'data-eligibility', 'estimate-control');

/** Mount, pin, and switch the planner to sample return. */
async function sampleReturnAt(search, target, returnHandler = null, outboundDlaDeg = 10) {
  await mount(search, returnHandler, outboundDlaDeg);
  await pin(target);
  await selectMode('sample-return');
  await flushEffects();
}

/** One selectable return in the first cell, with `o` on its branch. */
const oneReturn = (o) => syntheticReturn((gp, M) => (M === 0 ? [returnCell(gp, 0, 0, 'ok', o)] : [returnCell(gp, 0, 1, 'stall')]));

/** Two returns: the cheaper departs after the encounter, so the filter chooses between them. */
const twoReturns = syntheticReturn((gp, M) => (M === 0
  ? [
      returnCell(gp, 0, 0, 'ok', { vInfAsteroidDepartureKmps: 3.25, vInfEKmps: 8, vInfE: [8, 0, 0] }),
      returnCell(gp, 1, 0, 'ok', { vInfAsteroidDepartureKmps: 1.5, vInfEKmps: 9, vInfE: [9, 0, 0], departureAfterSupport: true }),
    ]
  : [returnCell(gp, 0, 1, 'stall')]));

const onlyUnsupported = oneReturn({ vInfAsteroidDepartureKmps: 1.5, vInfEKmps: 9, vInfE: [9, 0, 0], departureAfterSupport: true });

/**
 * The totals worked from first principles for one paired return (departure and Earth-arrival
 * v-infinity) at the synthetic outbound cell. Nothing here calls the code under test except
 * the launch vehicle's published payload curve.
 */
function byHand(departureKmps, vInfEarthKmps) {
  const entryRadiusKm = modules.entry.EARTH_ENTRY_RADIUS_KM;
  const vInfLimit = Math.sqrt(12 ** 2 - (2 * EARTH_MU) / entryRadiusKm);
  const entryKmps = Math.max(0, vInfEarthKmps - vInfLimit);
  const injection = Math.sqrt(C3 + (2 * EARTH_MU) / PARKING_RADIUS_KM) - Math.sqrt(EARTH_MU / PARKING_RADIUS_KM);
  const subtotal = injection + V_INF_ARR + departureKmps + entryKmps + 0.15;
  const margin = subtotal * 0.1;
  const cardMarginMps = 0.05 * (V_INF_ARR * 1000 + departureKmps * 1000 + entryKmps * 1000);
  const cardDvMps = V_INF_ARR * 1000 + departureKmps * 1000 + entryKmps * 1000 + 150 + cardMarginMps;
  const vehicle = modules.vehicles.LAUNCH_VEHICLES[0];
  const massKg = modules.vehicles.payloadAtC3(vehicle, C3) * Math.exp(-cardDvMps / (320 * 9.80665));
  const mps = (value) => `${Math.round(value).toLocaleString('en-US')} m/s`;
  return {
    entryKmps,
    stackDeparture: `${departureKmps.toFixed(3)} km/s`,
    stackEntry: `${entryKmps.toFixed(3)} km/s`,
    subtotal: `${subtotal.toFixed(3)} km/s`,
    margin: `${margin.toFixed(3)} km/s (10%)`,
    total: `${(subtotal + margin).toFixed(3)} km/s`,
    cardDeparture: mps(departureKmps * 1000),
    cardEntry: mps(entryKmps * 1000),
    cardMargin: `${mps(cardMarginMps)} (deterministic lines)`,
    mass: `${Math.round(massKg).toLocaleString('en-US')} kg`,
  };
}

/** Every place E-R1 says shows a dash: each starts with one, carries the reason, and no figure. */
function assertRefused(reason) {
  const l = labels();
  const values = {
    'card departure': row(card(), l.departure),
    'card mass': row(card(), SR_MASS_ROW),
    'stack departure': row(stack(), l.departure),
    total: row(stack(), 'Total \u0394V') + byAttr(stack(), 'data-sample-return', 'total-notes')[0].textContent,
  };
  for (const [name, value] of Object.entries(values)) {
    assert.ok(value.startsWith(DASH), `${name} is not a dash: ${value}`);
    assert.ok(value.includes(reason), `${name} lacks the reason "${reason}": ${value}`);
    assert.doesNotMatch(value.replace(/NHATS 12 km\/s/g, ''), FIGURE, `${name} shows a figure: ${value}`);
  }
  assert.equal(row(card(), l.entry), DASH);
  assert.equal(row(stack(), l.entry), DASH);
  assert.equal(row(stack(), 'Subtotal'), DASH);
  assert.equal(row(stack(), 'Margin (10% of full \u0394V stack)'), DASH);
  assert.equal(row(stack(), 'Total \u0394V'), DASH);
  assert.doesNotMatch(card().textContent, /Estimate, not certified/);
  assert.doesNotMatch(stack().textContent, /Estimate, not certified|departure = /);
}

// ---------------------------------------------------------------- selected

test('a supported total, checked by hand against its lines: paired departure, entry control inside both margins', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, oneReturn({ vInfAsteroidDepartureKmps: 3.25, vInfEKmps: 8, vInfE: [8, 0, 0] }));
  const hand = byHand(3.25, 8);
  assert.ok(hand.entryKmps > 1, 'setup: entry control must be non-zero');
  assert.notEqual(3.25, V_INF_ARR, 'setup: the departure burn must differ from the rendezvous burn');
  const l = labels();

  assert.equal(row(stack(), 'Rendezvous'), '2.000 km/s');
  assert.equal(row(stack(), l.departure), hand.stackDeparture);
  assert.equal(row(stack(), l.entry), hand.stackEntry);
  assert.equal(row(stack(), 'Subtotal'), hand.subtotal);
  assert.equal(row(stack(), 'Margin (10% of full \u0394V stack)'), hand.margin);
  assert.equal(row(stack(), 'Total \u0394V'), hand.total);

  assert.equal(row(card(), 'Rendezvous burn'), '2,000 m/s');
  assert.equal(row(card(), l.departure), hand.cardDeparture);
  assert.equal(row(card(), l.entry), hand.cardEntry);
  assert.equal(row(card(), 'Margin (5% of deterministic maneuver \u0394V; stationkeeping not margined)'), hand.cardMargin);
  assert.equal(row(card(), SR_MASS_ROW), hand.mass);
  assert.ok(card().textContent.includes(`${hand.mass}at Earth entry, after the round trip to 99942 `), card().textContent);
  assert.ok(!card().textContent.includes('delivered to'), card().textContent);
  assert.equal(row(card(), 'Delivered mass'), undefined);

  // MG-2 and MG-3 with MG-1 as the base.
  assert.ok(card().textContent.includes('Margin here is 5% of rendezvous, departure and entry-control \u0394V; the \u0394V stack below applies 10% to the full stack.'));
  assert.ok(stack().textContent.includes('Margin here is 10% of the full stack; the Modeled delivered mass card applies 5% to rendezvous, departure and entry-control \u0394V only.'));
  // E-2 names this return, E-6 the boundary, E-7 the choice; the retired text is gone.
  const dep = modules.formatJd.formatJdTdb(J2000 + harness.returnResults[0].cells[0].asteroidDepartureTdbSeconds / DAY);
  assert.ok(stack().textContent.includes(modules.sampleCopy.e2DepartureAssumption(dep, '0')), stack().textContent);
  assert.ok(stack().textContent.includes(modules.sampleCopy.E7_NO_DURATION_NOTE));
  assert.ok(stack().textContent.includes(modules.sampleCopy.e6FilterNote('2028-09-12', 'Earth')));
  assert.doesNotMatch(document.app.textContent, /symmetric-return|Sample-return totals here still assume|Sample-return total not computed/);
  assert.equal(estimateControls().length, 0);
});

test('entry speed within the profile: the entry-control line is 0 and adds nothing', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, oneReturn({ vInfAsteroidDepartureKmps: 3.25 }));
  assert.equal(kernelDerivation(true).entry.screen.exceedsLimit, false, 'setup: within the profile');
  const hand = byHand(3.25, 3);
  assert.equal(hand.entryKmps, 0);
  assert.equal(row(stack(), labels().entry), '0.000 km/s');
  assert.equal(row(card(), labels().entry), '0 m/s');
  assert.equal(row(stack(), 'Total \u0394V'), hand.total);
  assert.equal(row(card(), SR_MASS_ROW), hand.mass);
});

test('the total pays the return the Return leg panel shows (99942, real kernel)', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY);
  const derivation = kernelDerivation(true);
  assert.equal(derivation.selection.kind, 'selected');
  const { vInfAsteroidDepartureKmps, vInfEKmps } = derivation.branch;
  assert.notEqual(vInfAsteroidDepartureKmps.toFixed(3), V_INF_ARR.toFixed(3), 'setup: not the rendezvous burn');
  const hand = byHand(vInfAsteroidDepartureKmps, vInfEKmps);
  assert.equal(row(stack(), labels().departure), hand.stackDeparture);
  assert.equal(row(stack(), labels().entry), hand.stackEntry);
  assert.equal(row(stack(), 'Total \u0394V'), hand.total);
  assert.equal(row(card(), SR_MASS_ROW), hand.mass);
  assert.ok(panelText().includes(modules.copy.asteroidDepartureVInfText(vInfAsteroidDepartureKmps.toFixed(3))), panelText());
  // E2A-01: E-2 names this return's date and revolution count. The planner selects M=1 here.
  assert.equal(derivation.branch.M, 1, 'setup: a non-zero M, so a fixed 0 would be wrong');
  const dep = modules.formatJd.formatJdTdb(J2000 + derivation.cell.asteroidDepartureTdbSeconds / DAY);
  const e2 = modules.sampleCopy.e2DepartureAssumption(dep, String(derivation.branch.M));
  assert.ok(stack().textContent.includes(e2), stack().textContent);
});

test('the total follows the supported-windows filter, on and off, without recomputing', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, twoReturns);
  const supported = byHand(3.25, 8);
  const unfiltered = byHand(1.5, 9);
  assert.notEqual(supported.total, unfiltered.total, 'setup: the filter must change the total');
  assert.equal(row(stack(), 'Total \u0394V'), supported.total);
  assert.equal(row(stack(), labels().departure), supported.stackDeparture);
  assert.equal(row(card(), SR_MASS_ROW), supported.mass);

  await click(panelButton('show it'));
  assert.equal(row(stack(), 'Total \u0394V'), unfiltered.total);
  assert.equal(row(stack(), labels().departure), unfiltered.stackDeparture);
  // Filter off: the cell is still the supported outbound one, so nothing is withheld.
  assert.equal(row(card(), SR_MASS_ROW), unfiltered.mass);
  assert.ok(stack().textContent.includes(modules.sampleCopy.e6FilterNote('2028-09-12', 'Earth')));

  await click(panelButton('hide it'));
  assert.equal(row(stack(), 'Total \u0394V'), supported.total);
  assert.equal(harness.returnResults.length, 2);
});

test('one-way mode has no sample-return lines and the same total as before', async () => {
  await mount('?body=99942', oneReturn({ vInfAsteroidDepartureKmps: 3.25 }));
  await pin(PIN_EARLY);
  const injection = Math.sqrt(C3 + (2 * EARTH_MU) / PARKING_RADIUS_KM) - Math.sqrt(EARTH_MU / PARKING_RADIUS_KM);
  assert.equal(row(stack(), 'Total \u0394V'), `${((injection + V_INF_ARR + 0.15) * 1.1).toFixed(3)} km/s`);
  assert.equal(row(stack(), labels().departure), undefined);
  assert.equal(row(card(), labels().departure), undefined);
  assert.equal(byAttr(document.app, 'data-sample-return', 'total-notes').length, 0);
  assert.ok(!document.app.textContent.includes(modules.sampleCopy.E7_NO_DURATION_NOTE));
});

// ---------------------------------------------------------------- refusals

test('no-supported: dashes and D-29 everywhere, the estimate only behind E-9, and showing it changes nothing', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, onlyUnsupported);
  assertRefused('Sample-return total not computed: no supported return \u2014 turn off the filter');
  assert.equal(byAttr(document.app, 'data-sample-return', 'no-estimate').length, 0);
  assert.equal(estimateControls().length, 1);
  assert.equal(estimateControls()[0].textContent, 'show the estimate');

  const panelBefore = panelText();
  const urlBefore = location.search;
  const urlWrites = historyUrls.length;
  const stackBefore = stack().textContent;
  await click(estimateControls()[0]);
  const hand = byHand(1.5, 9);
  assert.equal(estimateControls()[0].textContent, 'hide the estimate');
  assert.ok(card().textContent.includes(modules.sampleCopy.e8TotalEstimate(hand.total, '2028-09-12', 'Earth')), card().textContent);
  assert.ok(card().textContent.includes(modules.sampleCopy.e8MassEstimate(hand.mass)), card().textContent);
  assert.equal(panelText(), panelBefore);
  assert.equal(location.search, urlBefore);
  assert.equal(historyUrls.length, urlWrites);
  assert.equal(stack().textContent, stackBefore);
  assert.equal(row(card(), SR_MASS_ROW).startsWith(DASH), true);

  await click(estimateControls()[0]);
  assert.doesNotMatch(document.app.textContent, /Estimate, not certified/);

  // D-29's control is the page's filter: the return is then selected and totalled.
  await click(byAttr(stack(), 'data-sample-return', 'turn-off-filter')[0]);
  assert.equal(row(stack(), 'Total \u0394V'), hand.total);
  assert.equal(row(card(), SR_MASS_ROW), hand.mass);
  assert.equal(estimateControls().length, 0);
});

test('no-supported on a RED cell: E-8 gives the estimate total and never a mass', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, onlyUnsupported, 75);
  assert.equal(row(card(), 'Dogleg penalty'), 'exceeds site capability', 'setup: a RED cell');
  assert.equal(estimateControls().length, 1);

  await click(estimateControls()[0]);
  const hand = byHand(1.5, 9);
  assert.ok(card().textContent.includes(modules.sampleCopy.e8TotalEstimate(hand.total, '2028-09-12', 'Earth')), card().textContent);
  assert.doesNotMatch(document.app.textContent, /on the same return/);
  assert.ok(!card().textContent.includes(hand.mass), card().textContent);
  assert.equal(row(card(), SR_MASS_ROW).startsWith(DASH), true);
});

test('no-supported on an AMBER cell: the revealed E-8 mass keeps the AMBER caveat after it', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, onlyUnsupported, 40);
  assert.match(row(card(), 'Dogleg penalty'), /AMBER/, 'setup: an AMBER cell');
  // The headline's own caveat is not the one asked for: read only the block that holds E-9.
  const block = () => byAttr(card(), 'data-sample-return', 'headline')[0].textContent;
  const { AMBER_MASS_CAVEAT } = modules.eligibilityCopy;
  assert.ok(!block().includes(AMBER_MASS_CAVEAT), block());

  await click(estimateControls()[0]);
  const mass = modules.sampleCopy.e8MassEstimate(byHand(1.5, 9).mass);
  assert.ok(block().includes(mass), block());
  assert.ok(block().indexOf(AMBER_MASS_CAVEAT) > block().indexOf(mass), block());
});

test('a post-boundary cell with no supported return: E1\'s status line comes first, then E-4, and E-8 uses the filter-off return (real kernel)', async () => {
  await sampleReturnAt('?body=99942', PIN_LATE);
  assert.equal(kernelDerivation(true).selection.kind, 'no-supported');
  const status = byAttr(card(), 'data-eligibility', 'status')[0].textContent;
  const notes = byAttr(stack(), 'data-sample-return', 'total-notes')[0].textContent;
  assert.ok(notes.startsWith(status), notes);
  assert.ok(notes.indexOf('Sample-return total not computed') === status.length, notes);
  assert.ok(card().textContent.indexOf(status) < card().textContent.indexOf('Sample-return total not computed'));
  assert.equal(estimateControls().length, 1);
  await click(estimateControls()[0]);
  const off = kernelDerivation(false);
  const hand = byHand(off.branch.vInfAsteroidDepartureKmps, off.branch.vInfEKmps);
  assert.ok(card().textContent.includes(modules.sampleCopy.e8TotalEstimate(hand.total, '2028-09-12', 'Earth')), card().textContent);
});

test('all-earth-span: D-30 and E-10, no estimate', async () => {
  await sampleReturnAt('?body=99942&unsupported=show', PIN_2040);
  assert.equal(kernelDerivation(false).selection.kind, 'all-earth-span');
  assertRefused('Sample-return total not computed: arrives after 2040-12-31 00:00 TDB');
  assert.equal(byAttr(card(), 'data-sample-return', 'no-estimate')[0].textContent, modules.sampleCopy.e10NoEarthPositions('2040-12-31 00:00 TDB'));
  assert.equal(estimateControls().length, 0);
});

test('none-converged: D-31 and E-11, no estimate', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, syntheticReturn((gp, M) => [returnCell(gp, 0, M, 'stall')]));
  assertRefused('Sample-return total not computed: no Lambert solution');
  assert.equal(byAttr(card(), 'data-sample-return', 'no-estimate')[0].textContent, modules.sampleCopy.E11_NO_LAMBERT_SOLUTION);
  assert.equal(estimateControls().length, 0);
});

test('not-propagatable: D-32 and E-12 with the message, no estimate', async () => {
  const message = 'Orbit is not elliptical (e = 1.0035), so it cannot be propagated.';
  await sampleReturnAt('?body=99942', PIN_EARLY, (request, worker) => worker.emit({
    type: 'grid-result', direction: 'return', bodyId: request.bodyId, M: request.M, cells: [],
    earthSpanRefusedCount: 0, metadata: {}, compute_ms: 0,
    propagationRefusal: { reason: 'not-elliptical', message },
  }));
  assertRefused('Sample-return total not computed: cannot be propagated');
  assert.equal(byAttr(card(), 'data-sample-return', 'no-estimate')[0].textContent, modules.sampleCopy.e12NotPropagatable(message));
  assert.equal(estimateControls().length, 0);
});

test('computing and error: D-34 and D-35 in place of the figures', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, () => {});
  assertRefused(modules.copy.RETURN_LEG_COMPUTING);
  assert.equal(estimateControls().length, 0);

  await sampleReturnAt('?body=99942', PIN_EARLY, (_message, worker) => worker.emit({ type: 'error', reason: 'kernel exploded' }));
  assertRefused(modules.copy.returnLegErrorText('kernel exploded'));
  assert.equal(estimateControls().length, 0);
});

test('a paired return for another cell never prices this one', () => {
  const pinA = { status: 'ok', depJD: 2_461_000.5, tofDays: 200, M: 0, selectedBranchIndex: 0, selectedBranchLabel: 'single' };
  const pinB = { ...pinA, tofDays: 201 };
  const derivation = {
    selection: { kind: 'selected' },
    cell: { asteroidDepartureTdbSeconds: 1 },
    branch: { vInfAsteroidDepartureKmps: 3, M: 0 },
    entry: { controlDvModelBKmps: 0 },
  };
  const state = { kind: 'computed', pin: pinA };
  assert.equal(modules.sample.readSampleReturn(pinA, state, derivation).kind, 'selected');
  assert.deepEqual(modules.sample.readSampleReturn(pinB, state, derivation), { kind: 'computing' });
  assert.deepEqual(modules.sample.readSampleReturn(pinA, { kind: 'empty' }, null), { kind: 'computing' });
});

// ---------------------------------------------------------------- E1 withholds the total the same way

test('an ineligible outbound cell with a selected return: status line first, total and mass withheld until E-9', async () => {
  await sampleReturnAt('?body=99942&unsupported=show', PIN_LATE);
  const derivation = kernelDerivation(false);
  assert.equal(derivation.selection.kind, 'selected');
  const hand = byHand(derivation.branch.vInfAsteroidDepartureKmps, derivation.branch.vInfEKmps);
  const status = byAttr(card(), 'data-eligibility', 'status')[0].textContent;
  assert.ok(byAttr(stack(), 'data-sample-return', 'total-notes')[0].textContent.startsWith(status));
  assert.equal(row(stack(), 'Total \u0394V'), DASH);
  assert.equal(row(stack(), 'Subtotal'), DASH);
  assert.equal(row(stack(), 'Margin (10% of full \u0394V stack)'), DASH);
  assert.equal(row(card(), SR_MASS_ROW), DASH);
  assert.ok(!document.app.textContent.includes(hand.total), 'the withheld total is on screen');
  assert.ok(!card().textContent.includes(hand.mass), card().textContent);
  assert.equal(estimateControls().length, 1);
  assertStackComponentsShown(labels().departure, labels().entry);

  await click(estimateControls()[0]);
  assert.equal(byAttr(stack(), 'data-sample-return', 'withheld-total')[0].textContent, `Estimate, not certified: ${hand.total}.`);
  assert.ok(card().textContent.includes(`Estimate, not certified: ${hand.mass}.`), card().textContent);
  assert.equal(row(stack(), 'Total \u0394V'), DASH);

  await click(estimateControls()[0]);
  assert.ok(!document.app.textContent.includes(hand.total));
});

test('changing the filter hides a revealed estimate (99942, real kernel)', async () => {
  await sampleReturnAt('?body=99942&unsupported=show', PIN_LATE);
  assert.equal(kernelDerivation(false).selection.kind, 'selected');
  await click(estimateControls()[0]);
  assert.match(card().textContent, /Estimate, not certified/);
  assert.match(stack().textContent, /Estimate, not certified/);

  // Filter on: this cell has no supported return, so E-8 is offered, and not yet shown.
  await click(panelButton('hide them'));
  assert.equal(kernelDerivation(true).selection.kind, 'no-supported');
  assert.equal(estimateControls().length, 1);
  assert.equal(estimateControls()[0].textContent, 'show the estimate');
  assert.doesNotMatch(document.app.textContent, /Estimate, not certified/);
});

test('an L0 body: the total is withheld with EL-4 first, and there is no control', async () => {
  await sampleReturnAt('?body=2018%20LA', PIN_EARLY, oneReturn({ vInfAsteroidDepartureKmps: 3.25 }));
  const refusal = byAttr(card(), 'data-eligibility', 'not-a-valid-target')[0].textContent;
  assert.match(refusal, /^Not a valid target\. /);
  assert.equal(row(stack(), 'Total \u0394V'), DASH);
  assert.equal(row(stack(), 'Subtotal'), DASH);
  assert.equal(row(stack(), 'Margin (10% of full \u0394V stack)'), DASH);
  assert.ok(byAttr(stack(), 'data-sample-return', 'total-notes')[0].textContent.startsWith(refusal));
  assert.equal(estimateControls().length, 0);
});

test('an L0 body: the total\'s notes are EL-4 alone, with no return reason and no E-7', async () => {
  // With a return selected, and while one is still computing (which would add D-34).
  for (const handler of [oneReturn({ vInfAsteroidDepartureKmps: 3.25 }), () => {}]) {
    await sampleReturnAt('?body=2018%20LA', PIN_EARLY, handler);
    const refusal = byAttr(card(), 'data-eligibility', 'not-a-valid-target')[0].textContent;
    assert.equal(byAttr(stack(), 'data-sample-return', 'total-notes')[0].textContent, refusal);
  }
});

// S20 close (SS9.26 item 2.6, E2B-03): a body refused by name shows no burn of a return.
test('an L0 body: the stack\'s departure and entry-control rows show a dash', async () => {
  for (const handler of [oneReturn({ vInfAsteroidDepartureKmps: 3.25 }), () => {}]) {
    await sampleReturnAt('?body=2018%20LA', PIN_EARLY, handler);
    assert.equal(row(stack(), labels().departure), DASH);
    assert.equal(row(stack(), labels().entry), DASH);
    assert.ok(row(stack(), 'Injection').endsWith(' km/s'), 'setup: the stack is shown');
  }
});

// SS9.27 item 2.6: nor does the stack's Assumptions sentence name one.
test('an L0 body: the stack\'s Assumptions sentence names no paired-return departure', async () => {
  // With a return selected, which the sentence would otherwise name, and while one is computing.
  for (const handler of [oneReturn({ vInfAsteroidDepartureKmps: 3.25 }), () => {}]) {
    await sampleReturnAt('?body=2018%20LA', PIN_EARLY, handler);
    // The sentence alone: the departure row's own label also reads "paired return".
    const sentence = stack().textContent.match(/Assumptions: .*?% margin\./)?.[0];
    assert.ok(sentence, stack().textContent);
    assert.ok(sentence.includes('rendezvous = arrival v∞; stationkeeping '), sentence);
    assert.doesNotMatch(sentence, /departure = |paired return/);
  }
});

// ------------------------------------------------ S20 close (SS9.26 item 2.1, A1): the total follows E1 in both modes

/** One-way, worked from first principles at the synthetic outbound cell, as byHand is. */
function byHandOneWay() {
  const injection = Math.sqrt(C3 + (2 * EARTH_MU) / PARKING_RADIUS_KM) - Math.sqrt(EARTH_MU / PARKING_RADIUS_KM);
  const vehicle = modules.vehicles.LAUNCH_VEHICLES[0];
  const cardDvMps = V_INF_ARR * 1000 + 150 + 0.05 * V_INF_ARR * 1000;
  const massKg = modules.vehicles.payloadAtC3(vehicle, C3) * Math.exp(-cardDvMps / (320 * 9.80665));
  return {
    total: `${((injection + V_INF_ARR + 0.15) * 1.1).toFixed(3)} km/s`,
    mass: `${Math.round(massKg).toLocaleString('en-US')} kg`,
  };
}

async function choose(labelStart, pick) {
  const label = findElements(document.app, 'label').find((entry) => entry.textContent.startsWith(labelStart));
  const select = findElements(label, 'select')[0];
  select.value = pick(findElements(select, 'option').map((option) => option.value), select.value);
  select.dispatchEvent({ type: 'input' });
  await flushEffects();
}
const chooseSite = (name) => choose('Launch site', () => name);
const otherOption = (values, current) => values.find((value) => value !== current);

const statusLines = () => byAttr(card(), 'data-eligibility', 'status').map((node) => node.textContent).join('');
const totalNotes = () => byAttr(stack(), 'data-sample-return', 'total-notes');
const withheldTotal = () => byAttr(stack(), 'data-sample-return', 'withheld-total').map((node) => node.textContent);
const estimateCount = () => document.app.textContent.split('Estimate, not certified').length - 1;

/** SS9.27 item 2.4: the stack's component rows stay shown when the total is withheld. */
function assertStackComponentsShown(...sampleReturnRows) {
  for (const name of ['Injection', 'Rendezvous', 'Stationkeeping', ...sampleReturnRows]) {
    assert.match(row(stack(), name), /^\d+\.\d{3} km\/s$/, name);
  }
}

function assertTotalWithheld(total) {
  assert.equal(row(stack(), 'Total \u0394V'), DASH);
  assert.equal(row(stack(), 'Subtotal'), DASH);
  assert.equal(row(stack(), 'Margin (10% of full \u0394V stack)'), DASH);
  assert.ok(!document.app.textContent.includes(total), 'the withheld total is on screen');
}

test('A1: one-way at a cell that fails E1, not RED: total hidden under its status line; E-9 reveals total and mass', async () => {
  await mount('?body=99942');
  await pin(PIN_LATE);
  const hand = byHandOneWay();
  const status = statusLines();
  assert.match(status, /^Outside the supported orbit model: /, status);
  assert.doesNotMatch(row(card(), 'Dogleg penalty'), /RED|AMBER|exceeds/, 'setup: a GREEN cell');
  assertTotalWithheld(hand.total);
  assertStackComponentsShown();
  // The notes are the status line alone: E-6 and E-7 are sample-return lines.
  assert.equal(totalNotes().length, 1);
  assert.equal(totalNotes()[0].textContent, status);
  assert.equal(estimateControls().length, 1);
  assert.equal(estimateCount(), 0);

  await click(estimateControls()[0]);
  assert.deepEqual(withheldTotal(), [`Estimate, not certified: ${hand.total}.`]);
  assert.ok(card().textContent.includes(`Estimate, not certified: ${hand.mass}.`), card().textContent);
  assert.equal(totalNotes()[0].textContent, `${status}Estimate, not certified: ${hand.total}.`);
  assert.equal(row(stack(), 'Total \u0394V'), DASH);
  assert.equal(row(card(), 'Delivered mass'), DASH);

  await click(estimateControls()[0]);
  assert.equal(estimateCount(), 0);
});

/** At RED plus an E1 failure: one control, the reveal is the total, and no mass appears. */
async function assertRedOffersTotalOnly(total, mass, massRow) {
  assert.equal(row(card(), 'Dogleg penalty'), 'exceeds site capability', 'setup: a RED cell');
  assert.match(statusLines(), /^Outside the supported orbit model: /);
  assertTotalWithheld(total);
  assert.equal(estimateControls().length, 1);
  assert.equal(estimateControls()[0].textContent, 'show the estimate');
  assert.ok(card().textContent.includes('show the estimate'), 'the control is on the card');
  assert.equal(estimateCount(), 0);
  assert.ok(!document.app.textContent.includes(mass), 'a mass is on screen at RED');

  await click(estimateControls()[0]);
  assert.equal(estimateControls()[0].textContent, 'hide the estimate');
  assert.deepEqual(withheldTotal(), [`Estimate, not certified: ${total}.`]);
  assert.equal(estimateCount(), 1, 'the total is the only estimate');
  assert.ok(!document.app.textContent.includes(mass), 'a mass is on screen at RED');
  assert.equal(row(card(), massRow), DASH);
  assert.equal(row(stack(), 'Total \u0394V'), DASH);
}

test('A1: one-way at RED plus an E1 failure: E-9 offers the total and never a mass', async () => {
  await mount('?body=99942', null, 75);
  await pin(PIN_LATE);
  const hand = byHandOneWay();
  await assertRedOffersTotalOnly(hand.total, hand.mass, 'Delivered mass');
});

test('A1: sample return at RED plus an E1 failure: the same', async () => {
  await sampleReturnAt('?body=99942&unsupported=show', PIN_LATE, null, 75);
  const derivation = kernelDerivation(false);
  assert.equal(derivation.selection.kind, 'selected');
  const hand = byHand(derivation.branch.vInfAsteroidDepartureKmps, derivation.branch.vInfEKmps);
  await assertRedOffersTotalOnly(hand.total, hand.mass, SR_MASS_ROW);
});

test('A1: sample return at RED plus an E1 failure with no supported return has one control, not two', async () => {
  await sampleReturnAt('?body=99942', PIN_LATE, null, 75);
  assert.equal(row(card(), 'Dogleg penalty'), 'exceeds site capability', 'setup: a RED cell');
  assert.equal(estimateControls().length, 1);
  await click(estimateControls()[0]);
  const off = kernelDerivation(false);
  const hand = byHand(off.branch.vInfAsteroidDepartureKmps, off.branch.vInfEKmps);
  assert.ok(card().textContent.includes(modules.sampleCopy.e8TotalEstimate(hand.total, '2028-09-12', 'Earth')), card().textContent);
  assert.ok(!document.app.textContent.includes(hand.mass), 'a mass is on screen at RED');
});

test('A1: a cell that passes E1 is unchanged in both modes, RED or not', async () => {
  for (const dla of [10, 75]) {
    await mount('?body=99942', oneReturn({ vInfAsteroidDepartureKmps: 3.25 }), dla);
    await pin(PIN_EARLY);
    assert.equal(row(stack(), 'Total \u0394V'), byHandOneWay().total);
    assert.equal(totalNotes().length, 0);
    assert.equal(estimateControls().length, 0);
    await selectMode('sample-return');
    assert.equal(row(stack(), 'Total \u0394V'), byHand(3.25, 3).total);
    assert.equal(totalNotes().length, 1);
    assert.equal(byAttr(stack(), 'data-sample-return', 'status').length, 0);
    assert.equal(estimateControls().length, 0);
  }
});

test('A1: an L0 body in one-way mode shows no total, EL-4 and no control', async () => {
  await mount('?body=2018%20LA');
  await pin(PIN_EARLY);
  const refusal = byAttr(card(), 'data-eligibility', 'not-a-valid-target')[0].textContent;
  assert.equal(row(stack(), 'Total \u0394V'), DASH);
  assert.equal(totalNotes()[0].textContent, refusal);
  assert.equal(estimateControls().length, 0);
});

const EL3_PREFIX = 'Vehicle\u2013site pairing unverified';
const stackNumbers = () => ['Total \u0394V', 'Subtotal', 'Margin (10% of full \u0394V stack)'].map((name) => row(stack(), name));

// SS9.29 N1: the stack is a vehicle- and site-agnostic total, so an unverified pairing (EL-3) does
// not withhold it. The card keeps EL-3 and its E-9 control, which now reveals the mass alone.
test('N1: an EL-3-only cell keeps its numeric Total, Subtotal and Margin, one-way and in sample return, with no EL-3 line in the stack', async () => {
  await mount('?body=99942', oneReturn({ vInfAsteroidDepartureKmps: 3.25 }));
  await pin(PIN_EARLY);
  await chooseSite('Vandenberg SFB');
  assert.ok(statusLines().startsWith(EL3_PREFIX), `the card keeps EL-3: ${statusLines()}`);
  assert.equal(estimateControls().length, 1, 'the control reveals the mass');
  for (const mode of ['one-way', 'sample-return']) {
    await selectMode(mode);
    const numbers = stackNumbers();
    for (const value of numbers) assert.match(value, /^\d+\.\d{3} km\/s/, `${mode}: ${value}`);
    assert.equal(numbers[0], mode === 'one-way' ? byHandOneWay().total : byHand(3.25, 3).total, mode);
    assert.ok(!stack().textContent.includes(EL3_PREFIX), `${mode}: no EL-3 line in the stack`);
    assert.equal(byAttr(stack(), 'data-sample-return', 'status').length, 0, mode);
    assert.ok(statusLines().startsWith(EL3_PREFIX), `${mode}: the card keeps EL-3`);
  }
  await selectMode('one-way');
  await click(estimateControls()[0]);
  assert.deepEqual(withheldTotal(), [], 'the control reveals no total: it is already shown');
  assert.equal(estimateCount(), 1, 'the mass only');
  assert.ok(card().textContent.includes(`Estimate, not certified: ${byHandOneWay().mass}.`), card().textContent);
});

test('N1: an EL-1 cell is still withheld, and the stack names EL-1 alone even where EL-3 also fails', async () => {
  await mount('?body=99942');
  await pin(PIN_LATE);
  await chooseSite('Vandenberg SFB');
  assert.ok(statusLines().includes(EL3_PREFIX) && statusLines().startsWith('Outside the supported orbit model: '), statusLines());
  assertTotalWithheld(byHandOneWay().total);
  assert.ok(!stack().textContent.includes(EL3_PREFIX), 'EL-3 is on the card, not in the stack');
  assert.deepEqual(byAttr(stack(), 'data-sample-return', 'status').map((node) => node.textContent), [statusLines().split(EL3_PREFIX)[0]]);
  assert.equal(estimateControls().length, 1);
  await click(estimateControls()[0]);
  assert.deepEqual(withheldTotal(), [`Estimate, not certified: ${byHandOneWay().total}.`]);
});

/** Reveal the estimate, make one change, and require it hidden again. */
async function assertHiddenAfter(name, change) {
  if (estimateControls()[0].textContent !== 'hide the estimate') await click(estimateControls()[0]);
  assert.ok(estimateCount() > 0, `${name}: setup, an estimate is shown`);
  await change();
  assert.equal(estimateCount(), 0, `${name} left the estimate on screen`);
  assert.equal(estimateControls()[0].textContent, 'show the estimate', name);
  assert.equal(row(stack(), 'Total \u0394V'), DASH, name);
}

test('A1: the pin, site, vehicle and mode each hide a revealed one-way total at RED', async () => {
  await mount('?body=99942', oneReturn({ vInfAsteroidDepartureKmps: 3.25 }), 75);
  await pin(PIN_LATE);
  await assertHiddenAfter('pin', () => pin({ clientX: PIN_LATE.clientX, clientY: PIN_LATE.clientY + 19 }));
  await assertHiddenAfter('vehicle', () => choose('Launch vehicle', otherOption));
  await assertHiddenAfter('mode', () => selectMode('sample-return'));
  await selectMode('one-way');
  // At Vandenberg SFB nothing is RED; the post-boundary cell still fails E1.
  await assertHiddenAfter('site', () => chooseSite('Vandenberg SFB'));
});

// SS9.29 N1: this test encoded EL-3 withholding the stack's total. The pairing alone no longer does:
// the stack shows its total at Vandenberg SFB, and E-9 reveals the mass only.
test('A1: the filter hides a revealed sample-return mass estimate; the total stays shown at an EL-3-only cell', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, twoReturns);
  // Vandenberg SFB fails the pairing only, so both filter states have a selected return.
  await chooseSite('Vandenberg SFB');
  assert.equal(row(stack(), 'Total \u0394V'), byHand(3.25, 8).total);
  await click(estimateControls()[0]);
  assert.deepEqual(withheldTotal(), []);
  assert.equal(estimateCount(), 1, 'the mass only');
  assert.ok(card().textContent.includes(`Estimate, not certified: ${byHand(3.25, 8).mass}.`), card().textContent);
  assert.equal(row(stack(), 'Total \u0394V'), byHand(3.25, 8).total);
  await click(panelButton('show it'));
  assert.equal(estimateCount(), 0);
  assert.equal(estimateControls()[0].textContent, 'show the estimate');
  assert.equal(row(stack(), 'Total \u0394V'), byHand(1.5, 9).total);
  await click(estimateControls()[0]);
  assert.deepEqual(withheldTotal(), []);
  assert.ok(card().textContent.includes(`Estimate, not certified: ${byHand(1.5, 9).mass}.`), card().textContent);
});

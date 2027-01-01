// S20 Front E2: the planner's sample-return total (SLICE_20_FOUNDING.md \u00a79.21 E-R1 to E-R8,
// E-1 to E-12), through the mounted page.
//
// The harness (fake DOM, fake worker, real return kernel or synthetic return grids) is the one
// of tests/v2-return-leg-panel.test.mjs, which describes the pin targets. Every expected figure
// is worked by hand (byHand), not taken from the code under test.
//
// S21-0B: the harness below was moved, unchanged, out of tests/v2-sample-return-total.test.mjs so that the
// three part files (tests/v2-sample-return-total-1..3.test.mjs) share it. Only the temp output folder
// (installHarness) and the repo-root depth differ.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { render } from 'preact';
import { runTsc } from './run-tsc.mjs';
import { ephemerisChunkResponse } from './ephemeris-chunk-fetch.mjs';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export let tempOutDir;
export const srcRoot = path.join(repoRoot, 'src', 'v2');

export const PIN_EARLY = { clientX: 1, clientY: 419 };
export const PIN_LATE = { clientX: 1, clientY: 1 };
export const PIN_2040 = { clientX: 759, clientY: 1 };
export const PIN_NONE = { clientX: 759, clientY: 419 };

// ---------------------------------------------------------------- fake DOM (v2-dla-render pattern)

export class FakeNode {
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

export class FakeTextNode extends FakeNode {
  constructor(ownerDocument, text) {
    super(ownerDocument, 3);
    this.data = text;
  }
  get nodeValue() { return this.data; }
  set nodeValue(value) { this.data = String(value); }
  get textContent() { return this.data; }
  set textContent(value) { this.data = String(value); }
}

export function canvasContext() {
  const noop = () => {};
  return {
    imageSmoothingEnabled: false, fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt',
    createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4), width, height }),
    putImageData: noop, clearRect: noop, drawImage: noop, fillRect: noop, save: noop, restore: noop,
    beginPath: noop, moveTo: noop, lineTo: noop, arc: noop, rect: noop, fill: noop, stroke: noop, setLineDash: noop,
  };
}

export const downloads = [];

export class FakeElement extends FakeNode {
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

export class FakeDocument {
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

export class FakeWindow {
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

export function findElements(node, localName) {
  const found = [];
  if (node.localName === localName) found.push(node);
  for (const child of node.childNodes ?? []) found.push(...findElements(child, localName));
  return found;
}

export function findByClass(node, className) {
  if (node.className === className) return node;
  for (const child of node.childNodes ?? []) {
    const hit = findByClass(child, className);
    if (hit) return hit;
  }
  return null;
}

export async function flushEffects(rounds = 60) {
  for (let index = 0; index < rounds; index += 1) {
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
}

export function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

export function jsonResponse(value) {
  return { ok: true, status: 200, statusText: 'OK', json: async () => value };
}

// ---------------------------------------------------------------- fake worker

/** The synthetic outbound grid; the (last departure, first TOF) cell has no converged branch. */
export function outboundCells(gridParams, M, dlaDeg) {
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

export const harness = {
  /** (message, worker) => void: answers a return compute. Default: the real kernel. */
  returnHandler: null,
  /** Every return result the page received, in order. */
  returnResults: [],
  realScopeListener: null,
  realScopeEmit: null,
  /** DLA of every synthetic outbound cell: 10 is GREEN at Cape Canaveral, 40 AMBER, 75 RED. */
  outboundDlaDeg: 10,
};

export class FakeWorker {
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
export function realReturn(message, worker) {
  harness.realScopeEmit = (reply) => worker.emit(reply);
  harness.realScopeListener({ data: message });
}

/** A synthetic return grid result: cellsFor(gridParams, M) builds the cells. */
export function syntheticReturn(cellsFor, earthSpanFor = () => 0) {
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

export const J2000 = 2_451_545.0;
export const DAY = 86_400;
export const MU_SUN = 132_712_440_041.279_42;

/** A return branch with every DEC-20-1 field; `o` overrides. */
export function returnBranch(depJD, tofDays, M, o = {}) {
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
export function returnCell(gridParams, index, M, kind = 'ok', o = {}) {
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

export let modules;
export let mainUrl;
export let document;
export let location;
export let mountCount = 0;
export let previous;
export let fixtures;
export let historyUrls;

export async function load(relativePath) {
  return import(pathToFileURL(path.join(tempOutDir, relativePath)).href);
}

export async function mount(search, returnHandler = null, outboundDlaDeg = 10) {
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

export async function pin(target) {
  const canvas = findElements(document.app, 'canvas')[0];
  assert.ok(canvas, 'expected the rendered porkchop heatmap canvas');
  canvas.dispatchEvent({ type: 'click', ...target });
  await flushEffects();
}

export function panel() {
  const node = findByClass(document.app, 'porkchop-return-leg');
  assert.ok(node, 'expected the Return leg panel');
  return node;
}

export function panelText() {
  return panel().textContent;
}

export function panelButton(label) {
  const button = findElements(panel(), 'button').find((element) => element.textContent === label);
  assert.ok(button, `expected the panel control "${label}"; panel: ${panelText()}`);
  return button;
}

/** The pinned arrival (JD TDB) of a pin target, from the page's own outbound grid. */
export function pinnedArrival(target) {
  const grid = modules.main.GRID_PARAMS;
  const depJD = target.clientX < 380 ? grid.depStartJD : grid.depEndJD;
  const tofDays = target.clientY > 210 ? grid.tofMinDays : grid.tofMaxDays;
  return { depJD, tofDays, arrivalJD: depJD + tofDays };
}

/** The return gridMeta the controller builds for a pin (D1). */
export function expectedGridMeta(target) {
  const { arrivalJD } = pinnedArrival(target);
  const window = modules.returnSelection.pairedReturnGridParams((arrivalJD - J2000) * DAY, { nDep: 200, nTof: 100 });
  return {
    ...window,
    stayMinDays: modules.returnSelection.RETURN_STAY_MIN_DAYS,
    stayMaxDays: modules.returnSelection.RETURN_STAY_MAX_DAYS,
  };
}

/** The kernel's selection and derived record from the two return results the page received. */
export function kernelDerivation(hideUnsupported) {
  assert.equal(harness.returnResults.length, 2, 'expected the M=0 and M=1 return results');
  const [m0, m1] = harness.returnResults;
  const selection = modules.filter.selectPairedReturn([m0, m1], hideUnsupported);
  return { m0, m1, selection, ...modules.view.derivePairedReturn(selection, [m0, m1], null) };
}

// ---------------------------------------------------------------- page helpers

export const DASH = '\u2014';
/** Any burn, total or mass figure. A refused total must not contain one (E-R1). */
export const FIGURE = /\d\s?(?:km\/s|m\/s|kg)/;
// The outbound numbers the synthetic outbound grid gives every pinned cell.
export const C3 = 5;
export const V_INF_ARR = 2;
export const EARTH_MU = 398_600.435_507_022_66;
export const PARKING_RADIUS_KM = 6_578.137;

export function all(node, found = []) {
  found.push(node);
  for (const child of node.childNodes ?? []) all(child, found);
  return found;
}

export const attr = (node, name) => (node.nodeType === 1 ? node.getAttribute(name) : null);
export const byAttr = (node, name, value) => all(node).filter((entry) => attr(entry, name) === value);

export function headingParent(startsWith) {
  const heading = all(document.app).find((node) => node.nodeType === 1 && node.childNodes.length === 1
    && node.childNodes[0].nodeType === 3 && node.textContent.startsWith(startsWith));
  assert.ok(heading, `expected the "${startsWith}" heading`);
  return heading.parentNode;
}

export const card = () => headingParent('Modeled delivered mass');
// SS9.27 item 3, T10: the card's bold mass row in sample return; one-way keeps "Delivered mass".
export const SR_MASS_ROW = 'Mass at Earth entry';
export const stack = () => headingParent('\u0394V stack \u2014 ');

/** The text of the cell after the label cell, or undefined when there is no such row. */
export function row(container, label) {
  const cell = all(container).find((node) => node.localName === 'span' && node.textContent === label);
  return cell === undefined ? undefined : cell.nextSibling.textContent;
}

export const labels = () => ({
  departure: modules.sampleCopy.E1_DEPARTURE_LABEL,
  entry: modules.sampleCopy.E3_ENTRY_CONTROL_LABEL,
});

export async function selectMode(mode) {
  const label = findElements(document.app, 'label').find((entry) => entry.textContent.startsWith('Mission mode'));
  const select = findElements(label, 'select')[0];
  select.value = mode;
  select.dispatchEvent({ type: 'input' });
  await flushEffects();
}

export async function click(button) {
  assert.ok(button, 'expected the control');
  button.dispatchEvent({ type: 'click' });
  await flushEffects();
}

export const estimateControls = () => byAttr(document.app, 'data-eligibility', 'estimate-control');

/** Mount, pin, and switch the planner to sample return. */
export async function sampleReturnAt(search, target, returnHandler = null, outboundDlaDeg = 10) {
  await mount(search, returnHandler, outboundDlaDeg);
  await pin(target);
  await selectMode('sample-return');
  await flushEffects();
}

/** One selectable return in the first cell, with `o` on its branch. */
export const oneReturn = (o) => syntheticReturn((gp, M) => (M === 0 ? [returnCell(gp, 0, 0, 'ok', o)] : [returnCell(gp, 0, 1, 'stall')]));

/** Two returns: the cheaper departs after the encounter, so the filter chooses between them. */
export const twoReturns = syntheticReturn((gp, M) => (M === 0
  ? [
      returnCell(gp, 0, 0, 'ok', { vInfAsteroidDepartureKmps: 3.25, vInfEKmps: 8, vInfE: [8, 0, 0] }),
      returnCell(gp, 1, 0, 'ok', { vInfAsteroidDepartureKmps: 1.5, vInfEKmps: 9, vInfE: [9, 0, 0], departureAfterSupport: true }),
    ]
  : [returnCell(gp, 0, 1, 'stall')]));

export const onlyUnsupported = oneReturn({ vInfAsteroidDepartureKmps: 1.5, vInfEKmps: 9, vInfE: [9, 0, 0], departureAfterSupport: true });

/**
 * The totals worked from first principles for one paired return (departure and Earth-arrival
 * v-infinity) at the synthetic outbound cell. Nothing here calls the code under test except
 * the launch vehicle's published payload curve.
 */
export function byHand(departureKmps, vInfEarthKmps) {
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
export function assertRefused(reason) {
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

// ------------------------------------------------ S20 close (SS9.26 item 2.1, A1): the total follows E1 in both modes

/** One-way, worked from first principles at the synthetic outbound cell, as byHand is. */
export function byHandOneWay() {
  const injection = Math.sqrt(C3 + (2 * EARTH_MU) / PARKING_RADIUS_KM) - Math.sqrt(EARTH_MU / PARKING_RADIUS_KM);
  const vehicle = modules.vehicles.LAUNCH_VEHICLES[0];
  const cardDvMps = V_INF_ARR * 1000 + 150 + 0.05 * V_INF_ARR * 1000;
  const massKg = modules.vehicles.payloadAtC3(vehicle, C3) * Math.exp(-cardDvMps / (320 * 9.80665));
  return {
    total: `${((injection + V_INF_ARR + 0.15) * 1.1).toFixed(3)} km/s`,
    mass: `${Math.round(massKg).toLocaleString('en-US')} kg`,
  };
}

export async function choose(labelStart, pick) {
  const label = findElements(document.app, 'label').find((entry) => entry.textContent.startsWith(labelStart));
  const select = findElements(label, 'select')[0];
  select.value = pick(findElements(select, 'option').map((option) => option.value), select.value);
  select.dispatchEvent({ type: 'input' });
  await flushEffects();
}
export const chooseSite = (name) => choose('Launch site', () => name);
export const otherOption = (values, current) => values.find((value) => value !== current);

export const statusLines = () => byAttr(card(), 'data-eligibility', 'status').map((node) => node.textContent).join('');
export const totalNotes = () => byAttr(stack(), 'data-sample-return', 'total-notes');
export const withheldTotal = () => byAttr(stack(), 'data-sample-return', 'withheld-total').map((node) => node.textContent);
export const estimateCount = () => document.app.textContent.split('Estimate, not certified').length - 1;

/** SS9.27 item 2.4: the stack's component rows stay shown when the total is withheld. */
export function assertStackComponentsShown(...sampleReturnRows) {
  for (const name of ['Injection', 'Rendezvous', 'Stationkeeping', ...sampleReturnRows]) {
    assert.match(row(stack(), name), /^\d+\.\d{3} km\/s$/, name);
  }
}

export function assertTotalWithheld(total) {
  assert.equal(row(stack(), 'Total \u0394V'), DASH);
  assert.equal(row(stack(), 'Subtotal'), DASH);
  assert.equal(row(stack(), 'Margin (10% of full \u0394V stack)'), DASH);
  assert.ok(!document.app.textContent.includes(total), 'the withheld total is on screen');
}

/** At RED plus an E1 failure: one control, the reveal is the total, and no mass appears. */
export async function assertRedOffersTotalOnly(total, mass, massRow) {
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

/** Reveal the estimate, make one change, and require it hidden again. */
export async function assertHiddenAfter(name, change) {
  if (estimateControls()[0].textContent !== 'hide the estimate') await click(estimateControls()[0]);
  assert.ok(estimateCount() > 0, `${name}: setup, an estimate is shown`);
  await change();
  assert.equal(estimateCount(), 0, `${name} left the estimate on screen`);
  assert.equal(estimateControls()[0].textContent, 'show the estimate', name);
  assert.equal(row(stack(), 'Total \u0394V'), DASH, name);
}
// Each part file calls this once, with its own temp output folder, so the parts never share one.
export function installHarness(tempName) {
  tempOutDir = path.join(repoRoot, '.tmp-tests', tempName);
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
      const ephemerisChunk = ephemerisChunkResponse(url);
      if (ephemerisChunk) return ephemerisChunk;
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
}

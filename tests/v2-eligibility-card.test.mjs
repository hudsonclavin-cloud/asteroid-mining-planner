// S20 Front E1, step 2: the planner's cost card (RL-1 heading) reads the one eligibility check
// (SLICE_20_FOUNDING.md \u00a79.22 items 6.3 to 6.5). The real page runs in a fake DOM (the
// tests/v2-dla-render.test.mjs pattern; the fake DOM is copied from it). Boundaries and
// tiers come from the committed tier artifact.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { render } from 'preact';
import { runTsc } from './helpers/run-tsc.mjs';
import { ephemerisChunkResponse } from './helpers/ephemeris-chunk-fetch.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-eligibility-card');
const mainSourcePath = path.join(repoRoot, 'src', 'v2', 'app', 'porkchop', 'main.ts');

class FakeNode {
  constructor(ownerDocument, nodeType) {
    this.ownerDocument = ownerDocument;
    this.nodeType = nodeType;
    this.parentNode = null;
    this.childNodes = [];
  }

  appendChild(child) {
    return this.insertBefore(child, null);
  }

  insertBefore(child, before) {
    if (child.parentNode) {
      child.parentNode.removeChild(child);
    }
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
    for (const child of [...this.childNodes]) {
      this.removeChild(child);
    }
    for (const child of children) {
      this.appendChild(child);
    }
  }

  remove() {
    this.parentNode?.removeChild(this);
  }

  get firstChild() {
    return this.childNodes[0] ?? null;
  }

  get nextSibling() {
    if (!this.parentNode) {
      return null;
    }
    const index = this.parentNode.childNodes.indexOf(this);
    return index >= 0 ? this.parentNode.childNodes[index + 1] ?? null : null;
  }

  get textContent() {
    return this.childNodes.map((child) => child.textContent).join('');
  }

  set textContent(value) {
    this.replaceChildren(this.ownerDocument.createTextNode(String(value)));
  }
}

class FakeTextNode extends FakeNode {
  constructor(ownerDocument, text) {
    super(ownerDocument, 3);
    this.data = text;
  }

  get nodeValue() {
    return this.data;
  }

  set nodeValue(value) {
    this.data = String(value);
  }

  get textContent() {
    return this.data;
  }

  set textContent(value) {
    this.data = String(value);
  }
}

function canvasContext() {
  return {
    imageSmoothingEnabled: false,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4), width, height }),
    putImageData() {},
    clearRect() {},
    drawImage() {},
    fillRect() {},
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    rect() {},
    fill() {},
    stroke() {},
    setLineDash() {},
  };
}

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

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  addEventListener(type, handler) {
    this.listeners.set(type, handler);
  }

  removeEventListener(type, handler) {
    if (this.listeners.get(type) === handler) {
      this.listeners.delete(type);
    }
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

  getContext(kind) {
    return kind === '2d' ? canvasContext() : null;
  }

  get clientWidth() {
    return 760;
  }

  get clientHeight() {
    return 420;
  }

  getBoundingClientRect() {
    return { left: 0, top: 0, right: 760, bottom: 420, width: 760, height: 420 };
  }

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

  getElementById(id) {
    return id === 'app' ? this.app : null;
  }

  createElement(localName) {
    return new FakeElement(this, localName);
  }

  createElementNS(_namespace, localName) {
    return new FakeElement(this, localName);
  }

  createTextNode(text) {
    return new FakeTextNode(this, String(text));
  }
}

class FakeWindow {
  constructor(document) {
    this.document = document;
    this.listeners = new Map();
    this.innerWidth = 1200;
    this.innerHeight = 900;
  }

  addEventListener(type, handler) {
    this.listeners.set(type, handler);
  }

  removeEventListener(type, handler) {
    if (this.listeners.get(type) === handler) {
      this.listeners.delete(type);
    }
  }
}

function findElements(node, localName) {
  const found = [];
  if (node.localName === localName) found.push(node);
  for (const child of node.childNodes ?? []) found.push(...findElements(child, localName));
  return found;
}

async function flushEffects(rounds = 80) {
  for (let index = 0; index < rounds; index += 1) {
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 5));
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

// Every cell converges with the same values, so a cell's mass is the same everywhere and only
// its arrival date (and the selected site) decides eligibility. c3 = 1 km^2/s^2 is inside every
// curve; DLA 10 deg is GREEN at both sites.
// The fake worker's DLA for every cell (degrees): 10 is GREEN at Cape Canaveral, 40 is AMBER.
let workerDlaDeg = 10;
// The departure C3 of every cell (km^2/s^2); 1 is inside every curve.
let workerC3 = 1;
// The solver status of every cell the fake worker returns; anything but 'ok' carries no branch.
let workerStatus = 'ok';

/** The paired return's M=0 and M=1 grids: every cell one selectable return. */
function returnCells(gridParams, M) {
  return gridCells(gridParams, M).map((cell) => {
    const asteroidDepartureTdbSeconds = (cell.depJD - 2_451_545.0) * 86_400;
    const earthArrivalTdbSeconds = asteroidDepartureTdbSeconds + cell.tofDays * 86_400;
    return {
      ...cell,
      asteroidDepartureTdbSeconds,
      earthArrivalTdbSeconds,
      branches: [{
        branch: 'single', converged: true, M, asteroidDepartureTdbSeconds, earthArrivalTdbSeconds,
        vInfE: [3, 0, 0], vInfEKmps: 3, arrivalC3: 9,
        vInfAsteroidDeparture: [0.6, 0.8, 0], vInfAsteroidDepartureKmps: 1,
        v1: [1, 0, 0], v2: [0, 1, 0], muKm3S2: 132_712_440_041.279_42, arrivalDeclinationDeg: -12,
        elementProvenance: null, tier: 'L1', notSupplied: ['elementProvenance'], departureAfterSupport: false,
        notEvaluated: {
          bPlane: null, entryFlightPathAngle: null, entryLocation: null,
          atmosphereRelativeEntrySpeed: null, earthMoonCapture: null, catchFeasibility: null,
        },
      }],
    };
  });
}

function gridCells(gridParams, M) {
  const cells = [];
  for (let depIndex = 0; depIndex < gridParams.nDep; depIndex += 1) {
    const depFraction = gridParams.nDep <= 1 ? 0 : depIndex / (gridParams.nDep - 1);
    const depJD = gridParams.depStartJD + (gridParams.depEndJD - gridParams.depStartJD) * depFraction;
    for (let tofIndex = 0; tofIndex < gridParams.nTof; tofIndex += 1) {
      const tofFraction = gridParams.nTof <= 1 ? 0 : tofIndex / (gridParams.nTof - 1);
      cells.push({
        depJD,
        tofDays: gridParams.tofMinDays + (gridParams.tofMaxDays - gridParams.tofMinDays) * tofFraction,
        status: workerStatus,
        M,
        branches: workerStatus === 'ok' ? [{ branch: 'single', converged: true, c3: workerC3, vInfDep: 1, vInfArr: 2, dlaDeg: workerDlaDeg, x: 0 }] : [],
        selectedBranch: workerStatus === 'ok' ? 0 : null,
      });
    }
  }
  return cells;
}

class FakeWorker {
  constructor() {
    this.listeners = new Map();
  }

  addEventListener(type, handler) {
    this.listeners.set(type, handler);
  }

  emit(message) {
    this.listeners.get('message')?.({ data: message });
  }

  postMessage(message) {
    if (message.type === 'init') {
      queueMicrotask(() => this.emit({ type: 'ready', earthSampleCount: message.earthStateSeries.length }));
      return;
    }
    if (message.type !== 'compute-grid') return;
    // A return compute gets return-shaped cells (it was answered with outbound cells).
    const isReturn = message.direction === 'return';
    const cells = (isReturn ? returnCells : gridCells)(message.gridParams, message.M);
    queueMicrotask(() => this.emit({
      type: 'grid-result',
      direction: message.direction,
      bodyId: message.bodyId,
      M: message.M,
      cells,
      ...(isReturn ? { earthSpanRefusedCount: 0, metadata: { units: {}, vectorFrame: 'FRAME_HELIO_J2000_ICRF' } } : {}),
      compute_ms: 1,
    }));
  }

  terminate() {}
}

function jsonResponse(value) {
  return { ok: true, status: 200, statusText: 'OK', json: async () => value };
}

const fixture = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src', 'v2', 'data', 'horizons-inner-solar-system-2026-2040.json'), 'utf8'));
const catalog = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests', 'fixtures', 'v2', 'nea-catalog-slice9.json'), 'utf8'));
const tiers = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tools', 'slice18-research', 'tier-sizing-per-body.json'), 'utf8'));
const provenance = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src', 'v2', 'data', 'validation-provenance.json'), 'utf8'));
const symmetricReturnError = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src', 'v2', 'data', 'symmetric-return-error.json'), 'utf8'));

let compiled = false;
function compileOnce() {
  if (compiled) return;
  fs.rmSync(tempOutDir, { recursive: true, force: true });
  const result = runTsc(
    [
      '--pretty', 'false',
      '--outDir', tempOutDir,
      '--rootDir', path.join(repoRoot, 'src', 'v2'),
      '--module', 'NodeNext',
      '--target', 'ES2020',
      '--moduleResolution', 'NodeNext',
      '--isolatedModules', 'true',
      mainSourcePath,
    ],
    { cwd: repoRoot, encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');
  compiled = true;
}

/** Loads the real page for `?body=\u2026` in a fresh fake DOM, runs `body`, and restores the globals. */
async function withPage(search, body) {
  compileOnce();
  const names = [
    'document', 'window', 'Node', 'Element', 'HTMLElement', 'HTMLCanvasElement', 'HTMLSelectElement', 'Worker',
    'fetch', 'location', 'sessionStorage', 'localStorage', 'requestAnimationFrame', 'cancelAnimationFrame',
  ];
  const previous = Object.fromEntries(names.map((name) => [name, globalThis[name]]));
  const document = new FakeDocument();
  globalThis.document = document;
  globalThis.window = new FakeWindow(document);
  globalThis.Node = FakeNode;
  globalThis.Element = FakeElement;
  globalThis.HTMLElement = FakeElement;
  globalThis.HTMLCanvasElement = FakeElement;
  globalThis.HTMLSelectElement = FakeElement;
  globalThis.Worker = FakeWorker;
  globalThis.location = { search, pathname: '/v2/porkchop/', hash: '', assign() {} };
  globalThis.history = { state: null, replaceState() {} };
  globalThis.sessionStorage = storage();
  globalThis.localStorage = storage({ 'aster.fk3TourSeen': '1' });
  globalThis.requestAnimationFrame = (callback) => setTimeout(() => callback(Date.now()), 0);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes('horizons-inner-solar-system-2026-2040')) return jsonResponse(fixture);
    const ephemerisChunk = ephemerisChunkResponse(url);
    if (ephemerisChunk) return ephemerisChunk;
    if (url.includes('nea-catalog-slice9')) return jsonResponse(catalog);
    if (url.includes('tier-sizing-per-body')) return jsonResponse(tiers);
    if (url.includes('validation-provenance')) return jsonResponse(provenance);
    if (url.includes('symmetric-return-error')) return jsonResponse(symmetricReturnError);
    throw new Error(`Unexpected test fetch: ${url}`);
  };
  try {
    await import(`${pathToFileURL(path.join(tempOutDir, 'app', 'porkchop', 'main.js')).href}?eligibility-card=${encodeURIComponent(search)}-${Date.now()}`);
    await flushEffects();
    await body(document);
  } finally {
    render(null, document.app);
    await flushEffects(10);
    for (const name of names) globalThis[name] = previous[name];
  }
}

/** The cost card: the element that holds the card's heading (RL-1). */
function costCard(document) {
  const all = (node) => [node, ...(node.childNodes ?? []).flatMap(all)];
  const heading = all(document.app).find((node) => node.nodeType === 1 && node.childNodes.length === 1 && node.textContent === 'Modeled delivered mass');
  assert.ok(heading, 'expected the cost card heading');
  let card = heading.parentNode;
  while (card !== null && !card.textContent.includes('Launch vehicle')) card = card.parentNode;
  assert.ok(card, 'expected the cost card');
  return card;
}

/** The value cell of the ΔV stack's Total ΔV row. */
function stackTotalRow(document) {
  const all = (node) => [node, ...(node.childNodes ?? []).flatMap(all)];
  const heading = all(document.app).find((node) => node.nodeType === 1 && node.childNodes.length === 1 && node.textContent.startsWith('ΔV stack — '));
  assert.ok(heading, 'expected the stack heading');
  const label = all(heading.parentNode).find((node) => node.localName === 'span' && node.textContent === 'Total ΔV');
  assert.ok(label, 'expected the Total ΔV row');
  return label.nextSibling.textContent;
}

function byData(node, value) {
  const all = (n) => [n, ...(n.childNodes ?? []).flatMap(all)];
  return all(node).filter((n) => n.nodeType === 1 && n.getAttribute('data-eligibility') === value);
}

async function pin(document, clientX, clientY) {
  const canvas = findElements(document.app, 'canvas')[0];
  assert.ok(canvas, 'expected the rendered porkchop heatmap canvas');
  canvas.dispatchEvent({ type: 'click', clientX, clientY });
  await flushEffects();
}

async function selectSite(document, siteName) {
  const siteLabel = findElements(document.app, 'label').find((label) => label.textContent.includes('Launch site'));
  assert.ok(siteLabel, 'expected the launch-site picker');
  const select = findElements(siteLabel, 'select')[0];
  select.value = siteName;
  select.dispatchEvent({ type: 'input' });
  await flushEffects();
}

async function clickControl(document) {
  const [control] = byData(document.app, 'estimate-control');
  assert.ok(control, 'expected the E-9 control');
  control.dispatchEvent({ type: 'click' });
  await flushEffects();
}

const UNSUPPORTED_PANEL = /Arrival is at or after this object's \d{4}-\d{2}-\d{2} encounter\./;
const MASS = /([0-9][0-9,]*(?:\.[0-9]+)? kg)/;
// A cell on the first departure column (2026-01-01): the shortest flight (bottom row) arrives
// before Apophis's boundary; the longest (top row, 1,826 d) arrives after it.
const SHORT_TOF = { x: 1, y: 419 };
const LONG_TOF = { x: 1, y: 1 };
const MONTHS = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
const apophis = tiers.records['99942'];
const apophisDate = (() => {
  const [year, month, day] = apophis.encounter.cd.slice(0, 11).split('-');
  return `${year}-${MONTHS[month]}-${day}`;
})();
const EL1 = `Outside the supported orbit model: arrival is at or after the ${apophisDate} ${apophis.encounter.body} encounter. Delivered mass not certified.`;
const EL3 =
  'Vehicle\u2013site pairing unverified: the Falcon Heavy \u2014 Expendable launch curve is quoted for KSC, not Vandenberg SFB. Delivered mass not certified.';

test('99942: a supported cell shows its mass; the post-boundary cell withholds it behind E-9 with EL-1 and EL-5', async () => {
  await withPage('?body=asteroid-99942', async (document) => {
    // Supported control cell.
    await pin(document, SHORT_TOF.x, SHORT_TOF.y);
    const supportedText = document.app.textContent;
    assert.doesNotMatch(supportedText, UNSUPPORTED_PANEL, 'the short-flight cell arrives before the boundary');
    const supportedCard = costCard(document).textContent;
    const supportedMass = supportedCard.match(MASS)?.[1];
    assert.ok(supportedMass, supportedCard);
    assert.ok(supportedCard.includes(`${supportedMass}delivered to`), supportedCard);
    assert.ok(!supportedCard.includes('Outside the supported orbit model'), supportedCard);
    assert.equal(byData(document.app, 'estimate-control').length, 0);
    assert.equal(byData(document.app, 'withheld').length, 0);
    assert.match(supportedCard, new RegExp(`Delivered mass${supportedMass.replace(/[.]/g, '\\.')}`));

    // Post-boundary cell: no headline mass, the status line, the control.
    await pin(document, LONG_TOF.x, LONG_TOF.y);
    assert.match(document.app.textContent, UNSUPPORTED_PANEL, 'the long-flight cell arrives after the boundary');
    let card = costCard(document).textContent;
    assert.ok(card.includes(EL1), card);
    assert.equal(card.split(EL1).length - 1, 1, 'EL-1 is shown once');
    assert.ok(!card.includes(supportedMass), `no mass anywhere on the card before the control is used:\n${card}`);
    assert.match(card, /\u2014delivered to/);
    assert.match(card, /Delivered mass\u2014/);
    assert.ok(card.includes('show the estimate'), card);
    assert.ok(!card.includes('Estimate, not certified'), card);

    await clickControl(document);
    card = costCard(document).textContent;
    assert.ok(card.includes(`Estimate, not certified: ${supportedMass}.`), card);
    assert.ok(card.includes('hide the estimate'), card);
    assert.match(card, /Delivered mass\u2014/, 'the bottom row stays withheld');

    await clickControl(document);
    card = costCard(document).textContent;
    assert.ok(!card.includes('Estimate, not certified'), card);
    assert.ok(card.includes('show the estimate'), card);
  });
});

test('Vandenberg SFB: the pairing is unverified (EL-3); with a post-boundary cell both lines show, orbit first', async () => {
  await withPage('?body=asteroid-99942', async (document) => {
    await pin(document, SHORT_TOF.x, SHORT_TOF.y);
    const capeMass = costCard(document).textContent.match(MASS)?.[1];
    assert.ok(capeMass);

    await selectSite(document, 'Vandenberg SFB');
    let card = costCard(document).textContent;
    assert.ok(card.includes(EL3), card);
    assert.ok(!card.includes('Outside the supported orbit model'), card);
    assert.ok(card.includes('show the estimate'), card);
    assert.equal(byData(document.app, 'withheld').length, 1);

    await pin(document, LONG_TOF.x, LONG_TOF.y);
    card = costCard(document).textContent;
    const orbitAt = card.indexOf(EL1);
    const pairingAt = card.indexOf(EL3);
    assert.ok(orbitAt >= 0 && pairingAt >= 0, card);
    assert.ok(orbitAt < pairingAt, 'orbit first');
    assert.equal(card.split(EL3).length - 1, 1, 'EL-3 is shown once');

    await selectSite(document, 'Cape Canaveral');
    card = costCard(document).textContent;
    assert.ok(!card.includes(EL3), card);
    assert.ok(card.includes(EL1), card);
  });
});

test('2018 LA (L0): the card refuses the body by name with EL-4, with no mass and no control', async () => {
  const record = tiers.records['2018 LA'];
  assert.equal(record.tier, 'L0');
  await withPage('?body=2018%20LA', async (document) => {
    const before = costCard(document).textContent;
    assert.match(before, /Not a valid target\. This object no longer exists\. Its JPL ephemeris terminates 2018-06-02 at a verified Earth impact\./);
    await pin(document, SHORT_TOF.x, SHORT_TOF.y);
    const card = costCard(document).textContent;
    assert.ok(card.startsWith('Modeled delivered mass') || card.includes('Not a valid target. '), card);
    assert.equal(byData(document.app, 'not-a-valid-target').length, 1);
    assert.doesNotMatch(card, MASS, card);
    assert.ok(!card.includes('show the estimate'), card);
    assert.equal(byData(document.app, 'estimate-control').length, 0);
  });
});

test('2020 FK3 (L2 unmeasured, the default page): the mass shows with its disclosure beside it', async () => {
  await withPage('', async (document) => {
    await pin(document, SHORT_TOF.x, SHORT_TOF.y);
    const card = costCard(document).textContent;
    assert.match(card, MASS);
    assert.ok(
      card.includes(
        'Aster has not measured the screening error for this object. Two-body propagation over the screening window drifted 0.46 to 330 million km across the 17 asteroids that were measured. This object was not among them.',
      ),
      card,
    );
    assert.equal(byData(document.app, 'l2-unmeasured').length, 1);
    assert.equal(byData(document.app, 'withheld').length, 0);
  });
});

// Mutant killed (audit mutant C, E1-07): the card keeps a revealed estimate showing when the pinned
// cell changes, so the next post-boundary cell opens with an estimate nobody asked for.
test('a revealed estimate is hidden again when another post-boundary cell is pinned', async () => {
  await withPage('?body=asteroid-99942', async (document) => {
    await pin(document, LONG_TOF.x, LONG_TOF.y);
    await clickControl(document);
    let card = costCard(document).textContent;
    assert.ok(card.includes('Estimate, not certified'), card);
    assert.ok(card.includes('hide the estimate'), card);

    await pin(document, LONG_TOF.x, LONG_TOF.y + 19);
    assert.match(document.app.textContent, UNSUPPORTED_PANEL, 'setup: the second cell is also post-boundary');
    card = costCard(document).textContent;
    assert.ok(card.includes('show the estimate'), card);
    assert.ok(!card.includes('Estimate, not certified'), card);
    // E1F-06: a vehicle or mode change hides it too (a site change re-pins the cell, so it cannot show this).
    for (const picker of ['Launch vehicle', 'Mission mode']) {
      await clickControl(document);
      const select = findElements(findElements(document.app, 'label').find((entry) => entry.textContent.startsWith(picker)), 'select')[0];
      select.value = findElements(select, 'option').find((option) => option.value !== select.value).value;
      select.dispatchEvent({ type: 'input' });
      await flushEffects();
      assert.ok(costCard(document).textContent.includes('show the estimate'), picker);
    }
  });
});

// S20 Front E1 audit fix (SLICE_20_FOUNDING.md \u00a79.23, E1-16a): the revealed estimate keeps the card's
// existing AMBER caveat; a GREEN cell has none. The caveat is the sentence the supported AMBER card shows.
test('a revealed estimate on an AMBER cell keeps the AMBER caveat; GREEN has none; hidden, neither', async () => {
  const CAVEAT = 'Delivered mass excludes the launch-site payload penalty for this DLA band; Aster does not model that penalty.';
  workerDlaDeg = 40;
  try {
    await withPage('?body=asteroid-99942', async (document) => {
      await pin(document, SHORT_TOF.x, SHORT_TOF.y);
      assert.ok(costCard(document).textContent.includes(CAVEAT), 'setup: the supported AMBER card shows the caveat beside its mass');
      await pin(document, LONG_TOF.x, LONG_TOF.y);
      let card = costCard(document).textContent;
      assert.ok(card.includes('AMBER'), card);
      assert.ok(card.includes('show the estimate'), card);
      assert.ok(!card.includes(CAVEAT), 'no mass, no caveat');
      await clickControl(document);
      card = costCard(document).textContent;
      assert.ok(card.includes('Estimate, not certified'), card);
      assert.equal(card.split(CAVEAT).length - 1, 1, card);
      await clickControl(document);
      assert.ok(!costCard(document).textContent.includes(CAVEAT));
    });
  } finally {
    workerDlaDeg = 10;
  }
  await withPage('?body=asteroid-99942', async (document) => {
    await pin(document, LONG_TOF.x, LONG_TOF.y);
    await clickControl(document);
    const card = costCard(document).textContent;
    assert.ok(card.includes('Estimate, not certified'), card);
    assert.ok(card.includes('GREEN'), card);
    assert.ok(!card.includes(CAVEAT), card);
  });
});

// S20 close (SS9.26 item 4, C1 and C7): the planner's two new sentences, on the mounted page.
async function selectMode(document, mode) {
  const label = findElements(document.app, 'label').find((entry) => entry.textContent.startsWith('Mission mode'));
  const select = findElements(label, 'select')[0];
  select.value = mode;
  select.dispatchEvent({ type: 'input' });
  await flushEffects();
}

test('C1: a pinned cell with no converged branch says the modeled delivered mass is unavailable', async () => {
  workerStatus = 'no_solution';
  try {
    await withPage('?body=asteroid-99942', async (document) => {
      await pin(document, SHORT_TOF.x, SHORT_TOF.y);
      const card = costCard(document).textContent;
      assert.ok(card.includes('Pinned cell has no converged branch, so the modeled delivered mass is unavailable.'), card);
      assert.ok(!document.app.textContent.includes('mission cost card is unavailable'), card);
    });
  } finally {
    workerStatus = 'ok';
  }
});

// SS9.27 item 3, T5 (replaces C7) and T6.
test('T5 and T6: each mission mode says what the shown mass is, and the older sentences are gone', async () => {
  const ONE_WAY = 'Delivered mass is the wet mass left after the rendezvous burn with its margin, and stationkeeping (no dry-mass modeling).';
  const SAMPLE_RETURN = 'In sample return, the mass shown is what remains after the rendezvous, asteroid-departure and entry-control burns with their margin, and stationkeeping (no dry-mass modeling).';
  const RETIRED = [
    'Delivered mass is arrival wet mass (no dry-mass modeling).',
    'In sample return, the mass shown is what remains after the rendezvous, asteroid-departure and entry-control burns (no dry-mass modeling).',
  ];
  await withPage('?body=asteroid-99942', async (document) => {
    await pin(document, SHORT_TOF.x, SHORT_TOF.y);
    let card = costCard(document).textContent;
    assert.ok(card.includes(`Mission mode: One-way rendezvous. ${ONE_WAY}`), card);
    assert.ok(!card.includes(SAMPLE_RETURN), card);

    await selectMode(document, 'sample-return');
    card = costCard(document).textContent;
    assert.ok(card.includes(`Mission mode: Sample return. ${SAMPLE_RETURN}`), card);
    assert.ok(!card.includes(ONE_WAY), card);
    for (const retired of RETIRED) assert.ok(!document.app.textContent.includes(retired), retired);
  });
});

// SS9.27 item 2.9 and item 3, T7 and T9 to T11: the renamed strings on the mounted page in both
// modes, and the strings they replace are gone. C3 is the fake worker's 1 km^2/s^2.
test('T7, T9 to T11: the card and the stack carry the ruled wording; one-way keeps "delivered to" and "Delivered mass"', async () => {
  const PAYLOAD_ROW = 'Launch-vehicle payload at C3 1.00 km²/s² (pinned cell, shown to 3 significant figures)';
  const EXPLAINER = 'the Modeled delivered mass card above does not, because the launch-vehicle payload at this C3 already pays for injection.';
  await withPage('?body=asteroid-99942', async (document) => {
    await pin(document, SHORT_TOF.x, SHORT_TOF.y);
    let card = costCard(document).textContent;
    let page = document.app.textContent;
    assert.match(card, /[0-9,]+ kgdelivered to 99942 /);
    assert.match(card, /Delivered mass[0-9,]+ kg/);
    assert.ok(!page.includes('at Earth entry, after the round trip'), page);
    assert.ok(!page.includes('Mass at Earth entry'), page);
    for (const mode of ['one-way', 'sample-return']) {
      await selectMode(document, mode);
      card = costCard(document).textContent;
      page = document.app.textContent;
      assert.ok(card.includes(PAYLOAD_ROW), card);
      assert.ok(!page.includes('C3 used for payload lookup'), mode);
      assert.ok(page.includes(EXPLAINER), mode);
      assert.match(page, /of the full stack; the Modeled delivered mass card applies 5% to /);
      assert.ok(!page.includes('cost card'), mode);
    }
    // Sample return: the headline's subline and the bold row name the mass left at Earth entry.
    assert.match(card, /[0-9,]+ kgat Earth entry, after the round trip to 99942 /);
    assert.match(card, /Mass at Earth entry[0-9,]+ kg/);
    assert.ok(!card.includes('delivered to'), card);
    assert.ok(!card.includes('Delivered mass'), card);
    // The withheld headline (a post-boundary cell) carries the same subline.
    await pin(document, LONG_TOF.x, LONG_TOF.y);
    card = costCard(document).textContent;
    assert.equal(byData(document.app, 'withheld').length, 1, 'setup: the headline is withheld');
    assert.match(byData(document.app, 'withheld')[0].textContent, /^—at Earth entry, after the round trip to 99942 /);
    assert.match(card, /Mass at Earth entry—/);
  });
});

// S20 close (SS9.26 item 2.3, A3): at a cell both RED and ineligible the status line leads the card.
test('A3: at RED plus an eligibility failure the status line comes before the RED headline', async () => {
  const HEADLINE = 'Not feasible at screening fidelity';
  workerDlaDeg = 75;
  try {
    await withPage('?body=asteroid-99942', async (document) => {
      await pin(document, LONG_TOF.x, LONG_TOF.y);
      const card = costCard(document).textContent;
      assert.ok(card.includes(HEADLINE), card);
      assert.ok(card.includes(EL1), card);
      assert.ok(card.indexOf(EL1) < card.indexOf(HEADLINE), card);
      assert.equal(card.split(EL1).length - 1, 1, 'EL-1 is shown once');
      // A RED cell that passes keeps the headline and gains no status line.
      await pin(document, SHORT_TOF.x, SHORT_TOF.y);
      const passing = costCard(document).textContent;
      assert.ok(passing.includes(HEADLINE) && !passing.includes(EL1), passing);
      assert.equal(byData(document.app, 'status').length, 0);
    });
  } finally {
    workerDlaDeg = 10;
  }
});

// S20 close (SS9.26 item 2.1, A1): past the published curve there is no mass, but the total is
// still computed, so a cell that fails E1 offers it behind E-9.
test('A1: past the curve, a cell that fails E1 offers the total alone behind E-9', async () => {
  workerC3 = 1_000;
  workerDlaDeg = 40;
  try {
    await withPage('?body=asteroid-99942', async (document) => {
      await pin(document, SHORT_TOF.x, SHORT_TOF.y);
      assert.equal(byData(document.app, 'estimate-control').length, 0, 'a passing cell offers nothing');
      assert.ok(!document.app.textContent.includes('Estimate, not certified'));
      // SS9.27 item 2.3 (CA1-02, audit A2-01): the cell fails only on the launch curve, so it keeps
      // its Total ΔV, a number and not withheld, one-way and in sample return.
      for (const mode of ['one-way', 'sample-return']) {
        await selectMode(document, mode);
        const total = stackTotalRow(document);
        assert.match(total, /^\d+\.\d{3} km\/s$/, `${mode}: the total is shown past the curve`);
        assert.equal(byData(document.app, 'withheld').length, 0, `${mode}: nothing is withheld`);
      }
      await selectMode(document, 'one-way');

      await pin(document, LONG_TOF.x, LONG_TOF.y);
      assert.ok(costCard(document).textContent.includes(EL1), costCard(document).textContent);
      assert.equal(byData(document.app, 'estimate-control').length, 1);
      await clickControl(document);
      const page = document.app.textContent;
      assert.equal(page.split('Estimate, not certified').length - 1, 1, 'the total only');
      assert.match(page, /Estimate, not certified: \d+\.\d{3} km\/s\./);
      assert.ok(!costCard(document).textContent.includes('Delivered mass excludes the launch-site payload penalty'), 'no mass, no AMBER caveat');
    });
  } finally {
    workerC3 = 1;
    workerDlaDeg = 10;
  }
});

/** The stack panel: the heading's parent. */
function stackPanel(document) {
  const all = (node) => [node, ...(node.childNodes ?? []).flatMap(all)];
  const heading = all(document.app).find((node) => node.nodeType === 1 && node.childNodes.length === 1 && node.textContent.startsWith('\u0394V stack \u2014 '));
  assert.ok(heading, 'expected the stack heading');
  return heading.parentNode;
}

function stackRow(document, label) {
  const all = (node) => [node, ...(node.childNodes ?? []).flatMap(all)];
  const cell = all(stackPanel(document)).find((node) => node.localName === 'span' && node.textContent === label);
  assert.ok(cell, `expected the ${label} row`);
  return cell.nextSibling.textContent;
}

// SS9.29 N1: the stack is a vehicle- and site-agnostic total, so an unverified pairing (EL-3) does
// not withhold it. The card keeps EL-3, and its E-9 control reveals the mass alone.
test('N1: an EL-3-only cell keeps its numeric Total, Subtotal and Margin in both modes, with no EL-3 line in the stack', async () => {
  await withPage('?body=asteroid-99942', async (document) => {
    await pin(document, SHORT_TOF.x, SHORT_TOF.y);
    await selectSite(document, 'Vandenberg SFB');
    assert.ok(costCard(document).textContent.includes(EL3), 'the card keeps EL-3');
    for (const mode of ['one-way', 'sample-return']) {
      await selectMode(document, mode);
      for (const label of ['Total \u0394V', 'Subtotal', 'Margin (10% of full \u0394V stack)']) {
        assert.match(stackRow(document, label), /^\d+\.\d{3} km\/s/, `${mode}: ${label} is a number`);
      }
      assert.ok(!stackPanel(document).textContent.includes('Vehicle\u2013site pairing unverified'), `${mode}: no EL-3 line in the stack`);
      assert.ok(costCard(document).textContent.includes(EL3), `${mode}: the card keeps EL-3`);
    }
    await selectMode(document, 'one-way');
    assert.equal(byData(document.app, 'estimate-control').length, 1, 'E-9 is offered: it reveals the mass');
    await clickControl(document);
    const page = document.app.textContent;
    assert.equal(page.split('Estimate, not certified').length - 1, 1, 'the mass only: the total is already shown');
    assert.match(costCard(document).textContent, /Estimate, not certified: [0-9][0-9,]* kg\./);
    assert.match(stackRow(document, 'Total \u0394V'), /^\d+\.\d{3} km\/s$/);
  });
});

test('N1: an EL-1 cell is still withheld, and the stack names EL-1 alone even where EL-3 also fails', async () => {
  await withPage('?body=asteroid-99942', async (document) => {
    await pin(document, LONG_TOF.x, LONG_TOF.y);
    await selectSite(document, 'Vandenberg SFB');
    const card = costCard(document).textContent;
    assert.ok(card.includes(EL1) && card.includes(EL3), 'the card shows both');
    const stack = stackPanel(document).textContent;
    assert.ok(stack.includes(EL1), 'the stack names EL-1');
    assert.ok(!stack.includes('Vehicle\u2013site pairing unverified'), 'EL-3 is on the card, not in the stack');
    for (const label of ['Total \u0394V', 'Subtotal', 'Margin (10% of full \u0394V stack)']) {
      assert.equal(stackRow(document, label), '\u2014', `${label} is withheld`);
    }
    assert.equal(byData(document.app, 'estimate-control').length, 1);
    await clickControl(document);
    assert.match(document.app.textContent, /Estimate, not certified: \d+\.\d{3} km\/s\./, 'E-9 reveals the withheld total');
  });
});

// SS9.27 item 2.1, SS9.28 item 2.7 (L1): a `max-content` label column sizes itself to the longest label
// and pushes the values out of the sidebar. The fake DOM has no layout, so this pins the structure;
// tools/layout-gate measures it in a real browser.
test('L1: neither the card nor the stack sizes a label column with max-content, in either mode', async () => {
  const all = (node) => [node, ...(node.childNodes ?? []).flatMap(all)];
  const grids = (panel) => all(panel).filter((node) => node.nodeType === 1 && node.style.cssText.includes('display:grid'));
  await withPage('?body=asteroid-99942', async (document) => {
    await pin(document, SHORT_TOF.x, SHORT_TOF.y);
    for (const mode of ['one-way', 'sample-return']) {
      await selectMode(document, mode);
      const stackHeading = all(document.app).find((node) => node.nodeType === 1 && node.childNodes.length === 1 && node.textContent.startsWith('\u0394V stack \u2014 '));
      assert.ok(stackHeading, `expected the stack heading in ${mode}`);
      for (const [name, panel, row] of [
        ['card', costCard(document), 'Launch-vehicle payload at C3'],
        ['stack', stackHeading.parentNode, 'Injection'],
      ]) {
        const found = grids(panel);
        assert.ok(found.some((grid) => grid.textContent.includes(row)), `${name}, ${mode}: its value grid is rendered`);
        for (const grid of found) {
          assert.match(grid.style.cssText, /grid-template-columns:/, `${name}, ${mode}`);
          assert.ok(!grid.style.cssText.includes('max-content'), `${name}, ${mode}: ${grid.style.cssText}`);
        }
      }
    }
  });
});

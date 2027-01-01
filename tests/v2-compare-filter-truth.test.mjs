// S20 Front C round 5 (S20_FRONT_C_FIX_ROUND5_2026-12-04): checks that the filter's
// sentences are true, not only verbatim, plus the guards the round-4 audit found
// missing (R4-5, R4-6, R4-N8). Each test names the mutant it kills.
//
// The fake DOM below is the round-4 audit's page-mount harness, itself taken from
// tests/v2-dla-render.test.mjs.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { render } from 'preact';
import { runTsc } from './helpers/run-tsc.mjs';
import { ephemerisChunkResponse } from './helpers/ephemeris-chunk-fetch.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-compare-filter-truth');
const DASH = String.fromCharCode(0x2014);

const readJson = (relative) => JSON.parse(fs.readFileSync(path.join(repoRoot, relative), 'utf8'));
const tierArtifact = readJson('docs/tier-sizing-per-body.json');
const APOPHIS_TIER = tierArtifact.records['99942'];
assert.equal(APOPHIS_TIER.tier, 'L1');
const ENC = APOPHIS_TIER.encounter.jd;

// One compile. main.js keeps its page mount (the mounted test imports it); the
// render tests import a copy with the mount cut off and renderOkRow exported.
let modulesPromise = null;
function loadModules() {
  modulesPromise ??= (async () => {
    fs.rmSync(tempOutDir, { recursive: true, force: true });
    fs.mkdirSync(tempOutDir, { recursive: true });
    const result = runTsc([
      '--pretty', 'false', '--outDir', tempOutDir, '--rootDir', path.join(repoRoot, 'src', 'v2'),
      '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
      path.join(repoRoot, 'src', 'v2', 'app', 'compare', 'main.ts'),
    ], { cwd: repoRoot, encoding: 'utf8' });
    assert.equal(result.status, 0, `tsc compilation failed\n${result.stderr || result.stdout}`);
    const at = (...parts) => pathToFileURL(path.join(tempOutDir, ...parts)).href;
    const emitted = fs.readFileSync(path.join(tempOutDir, 'app', 'compare', 'main.js'), 'utf8');
    const mountStart = emitted.lastIndexOf("const mount = document.getElementById('app');");
    assert.notEqual(mountStart, -1);
    fs.writeFileSync(
      path.join(tempOutDir, 'app', 'compare', 'main.render.js'),
      `${emitted.slice(0, mountStart)}\nexport { renderOkRow };\n`,
    );
    return {
      page: at('app', 'compare', 'main.js'),
      renderOkRow: (await import(at('app', 'compare', 'main.render.js'))).renderOkRow,
      segmentWithSupportFilter: (await import(at('porkchop', 'supported-filter.js'))).segmentWithSupportFilter,
      computeCompareData: (await import(at('porkchop', 'compare-data.js'))).computeCompareData,
      boundary: (await import(at('porkchop', 'support-boundary.js'))).supportBoundaryFor(APOPHIS_TIER),
    };
  })();
  return modulesPromise;
}

function textOf(value) {
  if (value === null || value === undefined || typeof value === 'boolean') return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(textOf).join('');
  if (typeof value === 'object' && value.props) return textOf(value.props.children);
  return '';
}

// --- Synthetic grids with real epochs around the Apophis encounter. ----------
// Two departures 10 d apart (ENC-12, ENC-2) and TOFs of 1..4 d, so exactly the
// (dep 1, TOF >= 2 d) cells arrive at or after the encounter.
const GEOMETRY = { nDep: 2, nTof: 4, depStartJd: ENC - 12, depCellDays: 10, tofMinDays: 1, tofCellDays: 1 };
const RELATIVE = { thresholdMode: 'relative', deltaKm2S2: 5, absoluteKm2S2: 25, connectivity: 8, bMinCells: 2 };
const ABSOLUTE = { ...RELATIVE, thresholdMode: 'absolute' };

/** `solved` maps "dep,tofIndex" to a C3; every other cell has no solution. */
function gridOf(solved) {
  const cells = [];
  for (let dep = 0; dep < GEOMETRY.nDep; dep += 1) {
    for (let tof = 0; tof < GEOMETRY.nTof; tof += 1) {
      const c3 = solved[`${dep},${tof}`];
      cells.push({
        depJD: GEOMETRY.depStartJd + dep * GEOMETRY.depCellDays,
        tofDays: GEOMETRY.tofMinDays + tof * GEOMETRY.tofCellDays,
        M: 0,
        status: c3 === undefined ? 'no_solution' : 'ok',
        branches: c3 === undefined ? [] : [{ branch: 'single', converged: true, c3, dlaDeg: 0, v1: [0, 0, 0], v2: [0, 0, 0] }],
        selectedBranch: c3 === undefined ? null : 0,
      });
    }
  }
  return cells;
}

// Window A at TOF 4 d: best departure on dep 0 (arrives early), its only other member late.
// Window B at TOF 1 d: both cells arrive early. Same departure column as A's best, other TOF.
const SQUEEZED_AND_SURVIVOR = { '0,3': 1, '1,3': 2, '0,0': 3, '1,0': 4 };

/** The result shape renderOkRow reads, built from the production segmentation. */
function resultFrom(cells, outcome) {
  const segmentation = outcome.filtered;
  const liveMin = outcome.filterApplied ? outcome.supportedLiveMin : outcome.unfilteredLiveMin;
  return {
    ok: true,
    bodyId: 'asteroid-99942',
    grid: { cells, computeMs: 1 },
    segmentation,
    deliveredMass: segmentation.bestPractical === null ? null : 900,
    payloadAtC3: null,
    echo: {
      liveMin, liveMinNearZeroC3Degenerate: false, bestPracticalNearZeroC3Degenerate: false,
      deltaKm2S2: 5, absoluteKm2S2: 25, dvBudgetMps: 1200, nDep: 2, nTof: 4, depCellDays: 10,
    },
    support: outcome,
  };
}

const rowFor = (m, result, view) =>
  m.renderOkRow(result, 'Apophis', 'vehicle', false, () => {}, undefined, undefined, APOPHIS_TIER, false, 0, undefined, view);

function rowTextFor(m, solved, params, hideUnsupported) {
  const cells = gridOf(solved);
  const outcome = m.segmentWithSupportFilter(cells, GEOMETRY, params, m.boundary, hideUnsupported);
  return { outcome, text: textOf(rowFor(m, resultFrom(cells, outcome), { hideUnsupported, onToggle: () => {} })) };
}

// Mutant killed: the old C-3 ("Showing 1 window that arrives after the date ..."), or any
// notice that says a counted window arrives late when its best departure does not.
test('a counted window whose best cell arrives before the encounter is never said to arrive after it', async () => {
  const m = await loadModules();
  const cells = gridOf(SQUEEZED_AND_SURVIVOR);
  for (const hideUnsupported of [true, false]) {
    const { outcome, text } = rowTextFor(m, SQUEEZED_AND_SURVIVOR, RELATIVE, hideUnsupported);
    assert.equal(outcome.hiddenWindowCount, 1);
    assert.equal(outcome.noSupportedWindow, false);
    const [counted] = outcome.unfiltered.practical;
    assert.ok(counted.argmin.depJd + counted.argmin.tofDays < ENC, 'setup: the counted window\'s best cell arrives early');
    assert.ok(cells.some((c) => c.status === 'ok' && c.depJD + c.tofDays >= ENC), 'setup: a late solved cell exists');
    assert.doesNotMatch(text, /windows? that arrives?|it arrives|they arrive|ARRIVES AT OR AFTER/i, text);
    assert.match(text, /1 of the 2 windows that qualify without the filter has its best transfer \(departure date and flight time\) in no window that qualifies|1 of these windows would have its best transfer \(departure date and flight time\) in no qualifying window/);
  }
});

// Mutant killed: the membership match comparing departure date only (TOF dropped).
test('a counted window stays counted when the same departure at another TOF survives', async () => {
  const m = await loadModules();
  const { outcome } = rowTextFor(m, SQUEEZED_AND_SURVIVOR, RELATIVE, true);
  const [gone, kept] = outcome.unfiltered.practical;
  assert.equal(gone.argmin.depJd, kept.argmin.depJd, 'setup: both windows have their best on the same departure');
  assert.notEqual(gone.argmin.tofDays, kept.argmin.tofDays);
  assert.equal(outcome.filtered.practical.length, 1);
  assert.equal(outcome.hiddenWindowCount, 1);
});

// Mutant killed: the unqualified no-window note while the filter hides solved cells.
test('filter on with the best grid energy only in late cells: the text speaks only of cells before the encounter', async () => {
  const m = await loadModules();
  const among = 'among cells arriving before the 2028-09-12 Earth encounter';

  // No component among the early cells; the grid's lowest C3 is late.
  const none = rowTextFor(m, { '0,0': 60, '1,0': 60, '1,3': 2 }, ABSOLUTE, true).text;
  assert.ok(none.includes(`No window at or below 25.0 km²/s² ${among}`), none);
  assert.ok(none.includes('Best departure energy among those cells: 60.0 km²/s². Later arrivals are excluded by the filter.'), none);
  assert.doesNotMatch(none, /anywhere in the grid|binding/);

  // One early component, too narrow.
  const narrow = rowTextFor(m, { '0,0': 10, '1,3': 2 }, ABSOLUTE, true).text;
  assert.ok(narrow.includes(`Every window at or below 25.0 km²/s² ${among} is too narrow to qualify ${DASH} the widest spans 1 departure, and 2 are required. Best departure energy among those cells: 10.0 km²/s².`), narrow);
  assert.doesNotMatch(narrow, /anywhere in the grid|binding/);

  // Filter off, or filter on with no solved cell hidden: the whole-grid wording stands.
  const off = rowTextFor(m, { '0,0': 60, '1,0': 60, '1,3': 30 }, ABSOLUTE, false).text;
  assert.ok(off.includes('Best departure energy found anywhere in the grid: 30.0 km²/s². The threshold is the binding constraint here.'), off);
  const nothingHidden = rowTextFor(m, { '0,0': 60, '1,0': 60 }, ABSOLUTE, true).text;
  assert.ok(nothingHidden.includes('Best departure energy found anywhere in the grid: 60.0 km²/s². The threshold is the binding constraint here.'), nothingHidden);
});

// Mutant killed: the old singular headline, "1 window found, it is wide enough".
test('one window that is too narrow: the headline says it is not wide enough', async () => {
  const m = await loadModules();
  const { outcome, text } = rowTextFor(m, { '0,0': 10 }, ABSOLUTE, false);
  assert.equal(outcome.filtered.components.length, 1);
  assert.equal(outcome.filtered.practical.length, 0);
  assert.ok(text.includes('1 window found, it is not wide enough'), text);
  assert.doesNotMatch(text, /it is wide enough/);
});

// Mutant killed: allUnsupportedNoWindow forced to false.
test('zero supported cells: segmentWithSupportFilter reports allUnsupportedNoWindow', async () => {
  const m = await loadModules();
  const cells = gridOf({ '1,1': 3, '1,2': 3 });
  const on = m.segmentWithSupportFilter(cells, GEOMETRY, RELATIVE, m.boundary, true);
  assert.equal(on.supportedLiveMin, null, 'setup: no supported solved cell');
  assert.equal(on.allUnsupportedNoWindow, true);
  assert.equal(m.segmentWithSupportFilter(cells, GEOMETRY, RELATIVE, m.boundary, false).allUnsupportedNoWindow, false);
});

// computeCompareData on a small grid whose every cell arrives after the boundary. The
// solver is stubbed to solve one cell only: no practical window exists even without the
// filter, so noSupportedWindow is false and only allUnsupportedNoWindow applies (C-11).
function allLateCompareResult(m) {
  const startJd = 2461041.500800741;
  let calls = 0;
  const [result] = m.computeCompareData(
    [{
      bodyId: 'asteroid-99942',
      bodyElements: {
        aM: 1.1 * 149_597_870_700, e: 0.1, iRad: 0.035, omRad: 0.17, wRad: 0.35, maRad: 0.52,
        epochTdbSeconds: (startJd - 2_451_545) * 86_400,
      },
      supportBoundary: { encounterJd: startJd, encounterDateLabel: '2026-01-01', encounterBody: 'Earth' },
    }],
    {
      depStartJdTdb: startJd, depEndJdTdb: startJd + 28, nDep: 5, nTof: 3, tofMinDays: 182.5, tofMaxDays: 215.5,
      M: 0, thresholdMode: 'relative', deltaKm2S2: 5, absoluteKm2S2: 25, bMinCells: 2,
      earthSpanJdTdb: { firstSample: 2461041.5, lastSample: 2466519.5 },
      vehicle: { name: 'LV', config: 'x', site: 'x', fairingM: 5, curve: [{ c3: 0, payloadKg: 10000 }, { c3: 60, payloadKg: 1000 }], source: 'x', asOf: '2026-01-01' },
      dvBudget: { rendezvousMps: 1000, stationkeepingMps: 150, marginMps: 100 },
      hideUnsupported: true,
    },
    {
      getEarthStateAtTdbSeconds: () => ({ positionM: { x: 1.5e11, y: 0, z: 0 }, velocityMps: { x: 0, y: 0, z: 0 } }),
      propagateTargetStateAtTdbSeconds: () => ({ positionM: { x: 2e11, y: 0, z: 0 }, velocityMps: { x: 0, y: 0, z: 0 } }),
      solveLambert: () => (calls++ === 0 ? { branches: [{ branch: 'single', converged: true, x: 0, v1: [2, 0, 0], v2: [0, 0, 0] }] } : null),
      nowMs: () => 0,
    },
  );
  assert.equal(result.ok, true, result.detail);
  return result;
}

// Mutant killed: the flag dropped (or forced false) between the filter and the compare result.
test('computeCompareData carries allUnsupportedNoWindow through to the result', async () => {
  const m = await loadModules();
  const result = allLateCompareResult(m);
  assert.equal(result.support.supportedLiveMin, null, 'setup: no supported solved cell');
  assert.equal(result.support.noSupportedWindow, false);
  assert.equal(result.support.allUnsupportedNoWindow, true);
});

// Mutant killed: the threshold cell's gate removed.
test('that row\'s threshold cell is a bare dash', async () => {
  const m = await loadModules();
  const row = rowFor(m, allLateCompareResult(m), { hideUnsupported: true, onToggle: () => {} });
  const cells = row.props.children;
  assert.equal(textOf(cells[6]), DASH, 'column 7 is Threshold');
});

// ---------------------------------------------------------------------------
// Mounted page: fake DOM, mocked fetch / location / history.
// ---------------------------------------------------------------------------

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

function jsonResponse(value) {
  return { ok: true, status: 200, statusText: 'OK', json: async () => value };
}

async function waitFor(predicate, what, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (!predicate()) {
    assert.ok(Date.now() < deadline, `timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

// Mutants killed: the checkbox's onInput made a no-op (R4-5); rows rendered with the
// current setting while they still hold the previous result (R4-N3).
test('mounted compare page: the checkbox flips the URL and the rows', async () => {
  const m = await loadModules();
  const files = {
    'horizons-inner-solar-system-2026-2040': readJson('src/v2/data/horizons-inner-solar-system-2026-2040.json'),
    'nea-catalog-slice9': readJson('tests/fixtures/v2/nea-catalog-slice9.json'),
    'tier-sizing-per-body': tierArtifact,
    'lambert-screen-cache': readJson('tests/fixtures/v2/lambert-screen-cache.json'),
  };
  const document = new FakeDocument();
  const window = new FakeWindow(document);
  const location = { search: '?bodies=99942', pathname: '/v2/compare/', hash: '', assign() {} };
  const history = {
    state: null,
    replaceState(_state, _title, url) { location.search = url.includes('?') ? url.slice(url.indexOf('?')) : ''; },
  };
  Object.assign(window, { location, history, setTimeout, clearTimeout });
  Object.assign(globalThis, {
    document, window, location, Node: FakeNode, Element: FakeElement, HTMLElement: FakeElement,
    HTMLCanvasElement: FakeElement, sessionStorage: storage(), localStorage: storage(),
    requestAnimationFrame: (callback) => setTimeout(() => callback(Date.now()), 0),
    cancelAnimationFrame: clearTimeout,
    fetch: async (url) => {
      const ephemerisChunk = ephemerisChunkResponse(url);
      if (ephemerisChunk) return ephemerisChunk;
      const key = Object.keys(files).find((name) => String(url).includes(name));
      if (!key) throw new Error(`unexpected fetch ${url}`);
      return jsonResponse(files[key]);
    },
  });
  await import(m.page);

  const checkbox = () => findElements(document.app, 'input').find((input) => (input.id || input.getAttribute('id')) === 'compare-hide-unsupported');
  const rowToggle = () => findElements(document.app, 'button').map((b) => b.textContent).find((t) => /unsupported windows$/.test(t));
  const text = () => document.app.textContent;
  const settled = () => !/Recomputing every grid/.test(text());
  const flip = () => checkbox().dispatchEvent({ type: 'input' });

  await waitFor(() => rowToggle() !== undefined && settled(), 'the first rows');
  assert.equal(rowToggle(), 'show unsupported windows');
  assert.match(text(), /lowest supported C3/);
  assert.doesNotMatch(text(), /global minimum/);

  flip();
  assert.equal(location.search, '?bodies=99942&unsupported=show', 'the URL records filter off');
  // Re-rendered with the new setting, recompute not yet run: the rows keep the old state.
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(checkbox().checked, false, 'the checkbox shows the current setting');
  assert.equal(rowToggle(), 'show unsupported windows', 'the rows still show the state they were computed with');
  assert.match(text(), /lowest supported C3/);

  await waitFor(() => rowToggle() === 'hide unsupported windows' && settled(), 'the filter-off rows');
  assert.match(text(), /global minimum/);
  assert.doesNotMatch(text(), /lowest supported C3/);

  flip();
  assert.equal(location.search, '?bodies=99942', 'the URL records filter on again');
  await waitFor(() => rowToggle() === 'show unsupported windows' && settled(), 'the filter-on rows');
  assert.match(text(), /lowest supported C3/);
  render(null, document.app);
});

// S20 Front C round 6 (audit F2), on the mounted page. Each mount imports a fresh copy of
// main.js so the page runs again with its own address.
const FLOOR_CLAUSE = /; where the filter excludes arrivals, the floor counts only the cells that remain\. Switching modes/;
const PLAIN_METHOD = /relative: each body's window threshold is its own energy floor plus 5 km²\/s²\. Switching modes/;

async function mountComparePage(m, search, tag) {
  const files = {
    'horizons-inner-solar-system-2026-2040': readJson('src/v2/data/horizons-inner-solar-system-2026-2040.json'),
    'nea-catalog-slice9': readJson('tests/fixtures/v2/nea-catalog-slice9.json'),
    'tier-sizing-per-body': tierArtifact,
    'lambert-screen-cache': readJson('tests/fixtures/v2/lambert-screen-cache.json'),
  };
  const document = new FakeDocument();
  const window = new FakeWindow(document);
  const location = { search, pathname: '/v2/compare/', hash: '', assign() {} };
  const history = {
    state: null,
    replaceState(_state, _title, url) { location.search = url.includes('?') ? url.slice(url.indexOf('?')) : ''; },
  };
  Object.assign(window, { location, history, setTimeout, clearTimeout });
  Object.assign(globalThis, {
    document, window, location, Node: FakeNode, Element: FakeElement, HTMLElement: FakeElement,
    HTMLCanvasElement: FakeElement, sessionStorage: storage(), localStorage: storage(),
    requestAnimationFrame: (callback) => setTimeout(() => callback(Date.now()), 0),
    cancelAnimationFrame: clearTimeout,
    fetch: async (url) => {
      const ephemerisChunk = ephemerisChunkResponse(url);
      if (ephemerisChunk) return ephemerisChunk;
      const key = Object.keys(files).find((name) => String(url).includes(name));
      if (!key) throw new Error(`unexpected fetch ${url}`);
      return jsonResponse(files[key]);
    },
  });
  await import(`${m.page}?${tag}`);
  const text = () => document.app.textContent;
  const settled = () => /Segmentation mode/.test(text()) && !/Recomputing every grid/.test(text());
  await waitFor(settled, `the rows for ${search}`);
  const checkbox = () => findElements(document.app, 'input').find((input) => (input.id || input.getAttribute('id')) === 'compare-hide-unsupported');
  return { document, text, settled, flip: () => checkbox().dispatchEvent({ type: 'input' }) };
}

// Mutants killed: the threshold note or method line reverted; the method line following the
// checkbox in place of the filter value that produced the rows.
test('mounted compare page: the relative floor wording follows the rows, filter on and off', async () => {
  const m = await loadModules();
  const page = await mountComparePage(m, '?bodies=99942', 'floor');
  assert.match(page.text(), /above this body's lowest supported C3 of /);
  assert.match(page.text(), FLOOR_CLAUSE);

  page.flip();
  await Promise.resolve();
  await Promise.resolve();
  assert.match(page.text(), FLOOR_CLAUSE, 'before the recompute the method line still describes the filtered rows');

  await waitFor(() => /above this body's own floor of /.test(page.text()) && page.settled(), 'the filter-off rows');
  assert.doesNotMatch(page.text(), /lowest supported C3 of /);
  assert.match(page.text(), PLAIN_METHOD);
  assert.doesNotMatch(page.text(), /where the filter excludes arrivals/);
  render(null, page.document.app);
});

// Mutant killed: the method-line clause keyed on the filter setting alone.
test('mounted compare page: filter on with nothing hidden leaves the floor wording unchanged', async () => {
  const m = await loadModules();
  const page = await mountComparePage(m, '?bodies=433', 'nothing-hidden');
  assert.match(page.text(), /above this body's own floor of /);
  assert.match(page.text(), PLAIN_METHOD);
  assert.doesNotMatch(page.text(), /lowest supported C3 of |where the filter excludes arrivals/);
  render(null, page.document.app);
});

// S20 Front C round 7 (audit NOTE 1, ruled false): in the C-2 state the body has a window
// without the filter, so the mass note may not say "no practical window". The rows are
// 391508's (Venus encounter), with the synthetic grid moved onto that encounter.
const VENUS_TIER = tierArtifact.records['391508'];
assert.equal(VENUS_TIER.encounter.body, 'Venus');
const VENUS_ENC = VENUS_TIER.encounter.jd;
const VENUS_BOUNDARY = { encounterJd: VENUS_ENC, encounterDateLabel: '2026-06-01', encounterBody: 'Venus' };
const FILTER_ON_NOTE = 'no window qualifies with the filter on';

function venusMassRow(m, solved, computedWithFilter, viewFilter = computedWithFilter) {
  const shift = VENUS_ENC - ENC;
  const cells = gridOf(solved).map((cell) => ({ ...cell, depJD: cell.depJD + shift }));
  const geometry = { ...GEOMETRY, depStartJd: GEOMETRY.depStartJd + shift };
  const outcome = m.segmentWithSupportFilter(cells, geometry, RELATIVE, VENUS_BOUNDARY, computedWithFilter);
  const row = m.renderOkRow(resultFrom(cells, outcome), '391508', 'vehicle', false, () => {}, undefined, undefined,
    VENUS_TIER, false, 0, undefined, { hideUnsupported: viewFilter, onToggle: () => {} });
  const [, , windowCell, , , massCell] = row.props.children;
  return { outcome, windowText: textOf(windowCell), massCell, massText: textOf(massCell) };
}

// One window, whose only other member arrives late: it qualifies only without the filter.
const ONLY_WITHOUT_FILTER = { '0,3': 1, '1,3': 2 };

// Mutants killed: the note reverted to "no practical window"; the value or tone changed.
test('C-2 row: the mass note says no window qualifies with the filter on, never "no practical window"', async () => {
  const m = await loadModules();
  const { outcome, windowText, massCell, massText } = venusMassRow(m, ONLY_WITHOUT_FILTER, true);
  assert.equal(outcome.noSupportedWindow, true, 'setup: the C-2 state');
  assert.equal(outcome.unfiltered.practical.length, 1, 'setup: a window qualifies without the filter');
  assert.ok(windowText.includes('No window qualifies once arrivals at or after the 2026-06-01 Venus encounter are excluded; 1 window qualifies without the filter'), windowText);
  assert.equal(massText, `${DASH}${FILTER_ON_NOTE}`);
  assert.doesNotMatch(massText, /no practical window/);
  const [value] = massCell.props.children;
  assert.equal(value.props.style, 'color:#cbd5e1;', 'the negative tone is unchanged');
});

// Mutants killed: the predicate ignoring the without-filter count; the new note used for
// any no-window row.
test('no window even without the filter: the mass note stays "no practical window"', async () => {
  const m = await loadModules();
  // A single early cell; and a single early cell beside a hidden late one.
  for (const solved of [{ '0,0': 10 }, { '0,0': 10, '1,3': 2 }]) {
    for (const hideUnsupported of [true, false]) {
      const { outcome, massText } = venusMassRow(m, solved, hideUnsupported);
      assert.equal(outcome.unfiltered.practical.length, 0, 'setup: nothing qualifies without the filter');
      assert.equal(massText, `${DASH}no practical window`);
    }
  }
  // Every cell late (C-11): nothing qualified without the filter either.
  const allLate = m.renderOkRow(allLateCompareResult(m), 'Apophis', 'vehicle', false, () => {}, undefined, undefined,
    APOPHIS_TIER, false, 0, undefined, { hideUnsupported: true, onToggle: () => {} });
  assert.equal(textOf(allLate.props.children[5]), `${DASH}no practical window`);
});

// Mutant killed: the predicate ignoring the filter setting. Production data never pairs a
// C-2 result with a filter-off view; this holds the view's own half of the predicate.
test('the C-2 wording needs the filter on: a filter-off view shows neither the notice nor the note', async () => {
  const m = await loadModules();
  const { outcome, windowText, massText } = venusMassRow(m, ONLY_WITHOUT_FILTER, true, false);
  assert.equal(outcome.noSupportedWindow, true, 'setup: the result says C-2');
  assert.doesNotMatch(windowText, /No window qualifies once/);
  assert.equal(massText, `${DASH}no practical window`);
});

// S20 Front C round 7 (audit FIX 3): the method line is about the rows on screen, so it
// carries the floor clause when ANY compared body has a solved cell the filter removes.
// 99942 has such cells; 433 has none. Mutant killed: `some` changed to `every` in the
// page's filterRemovesCells (the clause then vanishes for the mixed pair).
test('mounted compare page: one body the filter trims and one it does not: the method line still carries the floor clause', async () => {
  const m = await loadModules();
  const page = await mountComparePage(m, '?bodies=99942,433', 'mixed');
  assert.match(page.text(), /above this body's lowest supported C3 of /, 'setup: the filter trims 99942');
  assert.match(page.text(), /above this body's own floor of /, 'setup: the filter trims nothing for 433');
  assert.match(page.text(), FLOOR_CLAUSE);
  render(null, page.document.app);
});

// ---------------------------------------------------------------------------
// S20 Front E1 audit fix (SLICE_20_FOUNDING.md \u00a79.23, E1-04, E1-02, E1-16b), on the mounted page.
// ---------------------------------------------------------------------------

function elementsWith(node, attribute, value) {
  const found = [];
  if (node.getAttribute?.(attribute) === value) found.push(node);
  for (const child of node.childNodes ?? []) found.push(...elementsWith(child, attribute, value));
  return found;
}

const rowOf = (document, label) =>
  findElements(document.app, 'tr').find((tr) => tr.childNodes[0]?.textContent.startsWith(label) && findElements(tr, 'td').length >= 8);

// Mutant killed (audit mutant E): the page calls computeDominance without the tiers, so an
// Apophis best window that arrives after the boundary ranks again and pushes the other row down.
// The other row's own chip is read: with the check it is "nondominated" (nothing can dominate it
// once Apophis is out of the comparison); without it, Apophis (lower C3, wider, heavier) dominates it.
test('mounted compare page, filter off: an Apophis post-boundary best window reads "not certified" and dominates nothing', async () => {
  const m = await loadModules();
  const page = await mountComparePage(m, '?bodies=99942,719&unsupported=show', 'e1-pareto');
  const apophis = rowOf(page.document, '99942');
  const other = rowOf(page.document, '719');
  assert.ok(apophis && other, 'both rows render');
  assert.match(apophis.textContent, /ARRIVES AT OR AFTER SUPPORTED DATE/, 'setup: the best window arrives at or after the boundary');
  assert.match(apophis.childNodes[0].textContent, /not certified/);
  assert.doesNotMatch(apophis.childNodes[0].textContent, /insufficient data/);
  assert.match(apophis.textContent, /Not certified; kept in its place in the list but left out of the Pareto comparison\./);
  // SS9.27 item 2.9, T8, on the mounted page.
  assert.match(apophis.textContent, /Reference mass not certified\./);
  assert.doesNotMatch(page.text(), /Delivered mass not certified\./);
  assert.match(other.childNodes[0].textContent, /nondominated/);
  assert.doesNotMatch(other.childNodes[0].textContent, /(?<!non)dominated/);
  assert.match(page.text(), /Rows whose best window is not certified read "not certified" and are left out of the comparison\./);
  render(null, page.document.app);
});

// Mutant killed (E1-16b): the page keeps the revealed E-9 estimates when the rows are recomputed,
// so turning the filter on and off again shows an estimate nobody asked to see on those rows.
test('mounted compare page: a revealed estimate is hidden again when the rows are recomputed (filter flip)', async () => {
  const m = await loadModules();
  const page = await mountComparePage(m, '?bodies=99942&unsupported=show', 'e1-reset');
  const control = () => elementsWith(page.document.app, 'data-eligibility', 'estimate-control')[0];
  assert.ok(control(), 'setup: the post-boundary Apophis window has the E-9 control');
  assert.equal(control().textContent, 'show the estimate');
  control().dispatchEvent({ type: 'click' });
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(control().textContent, 'hide the estimate', 'setup: the click revealed the estimate');
  assert.match(page.text(), /Estimate, not certified: [0-9,]+ kg\./);

  page.flip(); // filter on: the row's best window is supported, no control
  await waitFor(() => page.settled() && control() === undefined, 'the filter-on rows');
  assert.doesNotMatch(page.text(), /Estimate, not certified/);
  page.flip(); // filter off again: new rows, estimate hidden
  await waitFor(() => page.settled() && control() !== undefined, 'the filter-off rows');
  assert.equal(control().textContent, 'show the estimate');
  assert.doesNotMatch(page.text(), /Estimate, not certified/);
  render(null, page.document.app);
});

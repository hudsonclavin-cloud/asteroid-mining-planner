// S20-TESTS-ONLY-2026-12-09-A: tests for the porkchop view's honesty states, the survivors of the
// night-1209 W3 mutation sample (research/s20-night-1209, w3/SURVIVORS.md entries 1 to 5, 7 to 8,
// 10 to 12 and 15). Every test mounts PorkchopView (or calls the exported function) and asserts what a
// user sees or what the canvas is told to draw; none reads the source text.
//
// The canvas context here RECORDS every fillRect with the fillStyle in force, so a test can say which
// cells were darkened and which cells carry the M=1 stipple.
//
// Expected strings are written out, not computed from the product's own helpers: the dates are
// 2026-01-01 + n days (JD 2461041.5 is 2026-01-01 00:00), the grid label is "{nDep}x{nTof} grid" plus the
// two step sizes of the grid under test.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { h, render } from 'preact';
import { runTsc } from './helpers/run-tsc.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-porkchop-view-survivors');
const viewSourcePath = path.join(repoRoot, 'src', 'v2', 'porkchop', 'porkchop-view.ts');

let viewPromise = null;
function loadView() {
  viewPromise ??= (async () => {
    fs.rmSync(tempOutDir, { recursive: true, force: true });
    fs.mkdirSync(tempOutDir, { recursive: true });
    const result = runTsc([
      '--pretty', 'false',
      '--outDir', tempOutDir,
      '--rootDir', path.join(repoRoot, 'src', 'v2'),
      '--module', 'NodeNext',
      '--target', 'ES2020',
      '--moduleResolution', 'NodeNext',
      '--isolatedModules', 'true',
      viewSourcePath,
    ], { cwd: repoRoot, encoding: 'utf8' });
    assert.equal(result.status, 0, `tsc compilation failed\n${result.stderr || result.stdout}`);
    return import(`${pathToFileURL(path.join(tempOutDir, 'porkchop', 'porkchop-view.js')).href}?survivors=${Date.now()}`);
  })();
  return viewPromise;
}

// ---------------------------------------------------------------- fake DOM with a recording canvas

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

/** A 2D context that records every fillRect with the fillStyle in force; clearRect starts a new frame. */
function recordingContext() {
  const context = {
    imageSmoothingEnabled: false,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    frames: [[]],
    createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4), width, height }),
    putImageData() {},
    clearRect() {
      context.frames.push([]);
    },
    drawImage() {},
    fillRect(x, y, width, height) {
      context.frames[context.frames.length - 1].push({ x, y, width, height, fillStyle: context.fillStyle });
    },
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
  return context;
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
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === 'class') {
      this.className = String(value);
    }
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
    if (kind !== '2d') {
      return null;
    }
    this.recordedContext ??= recordingContext();
    return this.recordedContext;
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
}

class FakeDocument {
  constructor() {
    this.nodeType = 9;
    this.body = new FakeElement(this, 'body');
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
  if (node.localName === localName) {
    found.push(node);
  }
  for (const child of node.childNodes ?? []) {
    found.push(...findElements(child, localName));
  }
  return found;
}

async function flushEffects() {
  for (let index = 0; index < 20; index += 1) {
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

async function withFakeDom(callback) {
  const previous = {
    document: globalThis.document,
    window: globalThis.window,
    Node: globalThis.Node,
    Element: globalThis.Element,
    HTMLElement: globalThis.HTMLElement,
  };
  const document = new FakeDocument();
  globalThis.document = document;
  globalThis.window = new FakeWindow(document);
  globalThis.Node = FakeNode;
  globalThis.Element = FakeElement;
  globalThis.HTMLElement = FakeElement;
  try {
    return await callback(document);
  } finally {
    globalThis.document = previous.document;
    globalThis.window = previous.window;
    globalThis.Node = previous.Node;
    globalThis.Element = previous.Element;
    globalThis.HTMLElement = previous.HTMLElement;
  }
}

// ---------------------------------------------------------------- fixtures

const ELLIPTICAL = {
  aM: 1.1 * 149597870700,
  e: 0.1,
  iRad: 0,
  omRad: 0,
  wRad: 0,
  maRad: 0,
  epochTdbSeconds: 0,
};

// 2 x 2: departures 2026-01-01 and 2026-01-02 (1 d step), TOF 200 d and 300 d (100 d step).
const GRID_2X2 = {
  depStartJD: 2461041.5,
  depEndJD: 2461042.5,
  tofMinDays: 200,
  tofMaxDays: 300,
  nDep: 2,
  nTof: 2,
};

// 3 x 3: departures 2026-01-01, -02, -03; TOF 200, 300, 400 d.
const GRID_3X3 = {
  depStartJD: 2461041.5,
  depEndJD: 2461043.5,
  tofMinDays: 200,
  tofMaxDays: 400,
  nDep: 3,
  nTof: 3,
};

function gridPoints(gridParams) {
  const points = [];
  for (let depIndex = 0; depIndex < gridParams.nDep; depIndex += 1) {
    for (let tofIndex = 0; tofIndex < gridParams.nTof; tofIndex += 1) {
      points.push({
        depIndex,
        tofIndex,
        depJD: gridParams.depStartJD + depIndex * ((gridParams.depEndJD - gridParams.depStartJD) / (gridParams.nDep - 1)),
        tofDays: gridParams.tofMinDays + tofIndex * ((gridParams.tofMaxDays - gridParams.tofMinDays) / (gridParams.nTof - 1)),
      });
    }
  }
  return points;
}

function okCell(point, M, c3, dlaDeg = 0) {
  return {
    depJD: point.depJD,
    tofDays: point.tofDays,
    status: 'ok',
    M,
    branches: [{ branch: 'single', converged: true, c3, vInfDep: Math.sqrt(c3), vInfArr: 1, dlaDeg, x: 0, v1: [0, 0, 0], v2: [0, 0, 0] }],
    selectedBranch: 0,
  };
}

function unsolvedCell(point, M) {
  return { depJD: point.depJD, tofDays: point.tofDays, status: 'no_solution', M, branches: [], selectedBranch: null };
}

/** Cells in the kernel's order (departure-major); `make(point)` builds one. */
function gridCells(gridParams, make) {
  return gridPoints(gridParams).map(make);
}

/** A client whose computeGrid answers `cellsForM(M)` and records every request. */
function recordingClient(cellsForM) {
  const calls = [];
  return {
    calls,
    computeGrid: async (request) => {
      calls.push(request);
      return { cells: cellsForM(request.M), compute_ms: 1 };
    },
  };
}

function baseProps(client, gridParams, extra = {}) {
  return {
    client,
    bodyId: 'asteroid-99942',
    bodyLabel: 'Apophis',
    bodyElements: ELLIPTICAL,
    gridParams,
    M: 0,
    ...extra,
  };
}

/** The canvas pixel that lands in cell (depIndex, tofIndex): 760 x 420 box, TOF increasing upward. */
function clickCell(canvas, gridParams, depIndex, tofIndex) {
  canvas.dispatchEvent({
    type: 'click',
    clientX: ((depIndex + 0.5) / gridParams.nDep) * 760,
    clientY: ((gridParams.nTof - 1 - tofIndex + 0.5) / gridParams.nTof) * 420,
  });
}

/** The value span beside a pinned-readout row label such as 'C3' or 'Arrival'. */
function pinnedRowValue(mount, rowLabel) {
  const label = findElements(mount, 'span').find((span) => span.textContent === rowLabel);
  assert.ok(label, `expected a pinned-readout row labelled ${rowLabel}\n${mount.textContent}`);
  return label.nextSibling;
}

function lastFrame(canvas) {
  const frames = canvas.recordedContext.frames;
  return frames[frames.length - 1];
}

async function mountView(document, PorkchopView, props) {
  const mount = document.createElement('div');
  render(h(PorkchopView, props), mount);
  await flushEffects();
  return mount;
}

async function unmount(mount) {
  render(null, mount);
  await flushEffects();
}

// ---------------------------------------------------------------- survivor 1: the non-elliptical refusal

test('S1 an orbit that is not elliptical is refused: nothing reaches the client, the sentence is shown, no loading text', async () => {
  const { PorkchopView } = await loadView();
  await withFakeDom(async (document) => {
    const cells = gridCells(GRID_2X2, (point) => okCell(point, 0, 5));
    const refusal = 'Aster cannot propagate this object. Its eccentricity is 1.5000, which is not an elliptical orbit. No transfer windows are computed.';
    for (const extra of [{}, { showFamilyToggle: true }]) {
      const client = recordingClient(() => cells);
      const mount = await mountView(document, PorkchopView, baseProps(client, GRID_2X2, { ...extra, bodyElements: { ...ELLIPTICAL, e: 1.5 } }));
      assert.equal(client.calls.length, 0, `no compute request for e = 1.5 (${JSON.stringify(extra)})`);
      assert.ok(mount.textContent.includes(refusal), mount.textContent);
      assert.doesNotMatch(mount.textContent, /Loading screening data/);
      assert.equal(findElements(mount, 'canvas').length, 0, 'no heatmap is drawn for a refused body');
      await unmount(mount);
    }
    // The same mount with an elliptical orbit does compute, so the refusal above is not what every mount does.
    const client = recordingClient(() => cells);
    const mount = await mountView(document, PorkchopView, baseProps(client, GRID_2X2));
    assert.equal(client.calls.length, 1);
    assert.equal(client.calls[0].M, 0);
    assert.doesNotMatch(mount.textContent, /Aster cannot propagate this object/);
    assert.equal(findElements(mount, 'canvas').length, 1);
    await unmount(mount);
  });
});

// ---------------------------------------------------------------- survivor 2: which cells are darkened

test('S2 the de-emphasis overlay darkens exactly the cells that arrive at or after the encounter', async () => {
  const { PorkchopView } = await loadView();
  await withFakeDom(async (document) => {
    const DARKEN = 'rgba(5,7,13,0.55)';
    const cells = gridCells(GRID_3X3, (point) => okCell(point, 0, 5));
    // Arrival = depJD + tofDays = 2461241.5 + depIndex + 100 * tofIndex. An encounter at 2461442.0 is reached
    // only by (depIndex 1, tofIndex 2) at 2461442.5 and (2, 2) at 2461443.5; (0, 2) arrives at 2461441.5.
    const encounterJd = 2461442.0;
    const mount = await mountView(document, PorkchopView, baseProps(recordingClient(() => cells), GRID_3X3, {
      supportBoundary: { encounterJd, encounterDateLabel: '2031-01-02', encounterBody: 'Earth' },
    }));
    const canvas = findElements(mount, 'canvas')[0];
    const darkened = lastFrame(canvas).filter((rect) => rect.fillStyle === DARKEN);
    const expected = gridPoints(GRID_3X3)
      .filter((point) => point.depJD + point.tofDays >= encounterJd)
      .map((point) => ({
        x: (point.depIndex * 1000) / 3,
        y: ((GRID_3X3.nTof - 1 - point.tofIndex) * 500) / 3,
      }));
    assert.equal(expected.length, 2, 'the fixture darkens two of nine cells');
    assert.equal(darkened.length, expected.length, `darkened rectangles: ${JSON.stringify(darkened)}`);
    for (const rect of darkened) {
      assert.ok(Math.abs(rect.width - 1000 / 3) < 1e-9 && Math.abs(rect.height - 500 / 3) < 1e-9, 'one cell per rectangle');
    }
    for (const want of expected) {
      assert.ok(
        darkened.some((rect) => Math.abs(rect.x - want.x) < 1e-9 && Math.abs(rect.y - want.y) < 1e-9),
        `cell at x ${want.x}, y ${want.y} is darkened: ${JSON.stringify(darkened)}`,
      );
    }
    await unmount(mount);

    // An encounter after the whole grid darkens nothing.
    const late = await mountView(document, PorkchopView, baseProps(recordingClient(() => cells), GRID_3X3, {
      supportBoundary: { encounterJd: 2461500, encounterDateLabel: '2031-04-01', encounterBody: 'Earth' },
    }));
    const lateCanvas = findElements(late, 'canvas')[0];
    assert.equal(lastFrame(lateCanvas).filter((rect) => rect.fillStyle === DARKEN).length, 0);
    await unmount(late);
  });
});

// ---------------------------------------------------------------- survivors 3 and 11: badge labels and advisories

test('S3 and S11 the feasibility badge names its band, the RED advisory refuses to price, the screening caveat shows', async () => {
  const { PorkchopView } = await loadView();
  await withFakeDom(async (document) => {
    // Cape Canaveral: GREEN up to 28.5 deg, AMBER up to 57 deg, RED beyond.
    const dla = { '0:0': 0, '0:1': 40, '1:0': 80, '1:1': 10 };
    const cells = gridCells(GRID_2X2, (point) => okCell(point, 0, 5, dla[`${point.depIndex}:${point.tofIndex}`]));
    const mount = await mountView(document, PorkchopView, baseProps(recordingClient(() => cells), GRID_2X2));
    const canvas = findElements(mount, 'canvas')[0];
    const caveat = 'Screening estimate. Actual launch geometry may differ (see azimuth constraints).';
    const redAdvisory = 'Dogleg required — beyond direct-injection capability; not feasible at screening fidelity (no priced number: a plane change of this class consumes most vehicle payload).';

    assert.ok(!mount.textContent.includes(caveat), 'nothing is pinned yet');
    clickCell(canvas, GRID_2X2, 0, 0);
    await flushEffects();
    assert.equal(pinnedRowValue(mount, 'DLA').textContent, '0.0°Direct· Cape Canaveral');
    assert.ok(mount.textContent.includes(caveat), mount.textContent);
    assert.ok(!mount.textContent.includes('Dogleg required'));

    clickCell(canvas, GRID_2X2, 0, 1);
    await flushEffects();
    assert.equal(pinnedRowValue(mount, 'DLA').textContent, '40.0°Raised inclination· Cape Canaveral');
    assert.ok(mount.textContent.includes(caveat), mount.textContent);
    assert.ok(!mount.textContent.includes('Dogleg required'));

    clickCell(canvas, GRID_2X2, 1, 0);
    await flushEffects();
    assert.equal(pinnedRowValue(mount, 'DLA').textContent, '80.0°Dogleg req.· Cape Canaveral');
    assert.ok(mount.textContent.includes(caveat), mount.textContent);
    const advisory = findElements(mount, 'span').find((span) => span.textContent === redAdvisory);
    assert.ok(advisory, `the RED advisory sentence is shown\n${mount.textContent}`);
    assert.doesNotMatch(advisory.textContent, /\d/, 'the RED advisory carries no priced number');
    await unmount(mount);
  });
});

// SS9.27 item 2.9: the pinned readout names the branch, not its internal index.
test('the pinned readout shows the Branch row and no "Branch index" row', async () => {
  const { PorkchopView } = await loadView();
  await withFakeDom(async (document) => {
    const cells = gridCells(GRID_2X2, (point) => okCell(point, 0, 5));
    const mount = await mountView(document, PorkchopView, baseProps(recordingClient(() => cells), GRID_2X2));
    clickCell(findElements(mount, 'canvas')[0], GRID_2X2, 0, 0);
    await flushEffects();
    assert.ok(pinnedRowValue(mount, 'Branch').textContent.length > 0, mount.textContent);
    assert.equal(pinnedRowValue(mount, 'Branch').nextSibling.textContent, 'C3', 'C3 follows the Branch row');
    assert.ok(!mount.textContent.includes('Branch index'), mount.textContent);
    await unmount(mount);
  });
});

// ---------------------------------------------------------------- survivor 4: one unsupported cell still gets its notice

test('S4 the shown-unsupported notice appears for exactly one cell, for two, and not for none', async () => {
  const { PorkchopView } = await loadView();
  await withFakeDom(async (document) => {
    // Arrivals: 2461241.5, 2461341.5 (dep 0) and 2461242.5, 2461342.5 (dep 1).
    const cells = gridCells(GRID_2X2, (point) => okCell(point, 0, 5 + point.depIndex + point.tofIndex));
    const cases = [
      { encounterJd: 2461400, text: null },
      { encounterJd: 2461342.0, text: 'Showing 1 solved cell that arrives at or after the 2031-01-02 Earth encounter — hide it' },
      { encounterJd: 2461341.0, text: 'Showing 2 solved cells that arrive at or after the 2031-01-02 Earth encounter — hide them' },
    ];
    for (const { encounterJd, text } of cases) {
      const mount = await mountView(document, PorkchopView, baseProps(recordingClient(() => cells), GRID_2X2, {
        showGridExtremes: true,
        supportBoundary: { encounterJd, encounterDateLabel: '2031-01-02', encounterBody: 'Earth' },
      }));
      if (text === null) {
        assert.doesNotMatch(mount.textContent, /Showing \d+ solved cell/, 'no cell arrives after the encounter: no notice');
      } else {
        assert.ok(mount.textContent.includes(text), `encounter ${encounterJd}\n${mount.textContent}`);
      }
      await unmount(mount);
    }
  });
});

// ---------------------------------------------------------------- survivor 5: the M=1 stipple

test('S5 the M=1 stipple is drawn on the one M=1 cell and on no M=0 cell', async () => {
  const { PorkchopView } = await loadView();
  await withFakeDom(async (document) => {
    const DOT = 'rgba(255,255,255,0.62)';
    // M=0 solves every cell at C3 10. M=1 solves only the middle cell, at C3 1, so the composite takes
    // exactly that one cell from M=1 and it is the grid's global minimum (never skipped by the checkerboard).
    const client = recordingClient((M) => gridCells(GRID_3X3, (point) => {
      if (M === 0) {
        return okCell(point, 0, 10);
      }
      return point.depIndex === 1 && point.tofIndex === 1 ? okCell(point, 1, 1) : unsolvedCell(point, 1);
    }));
    const mount = await mountView(document, PorkchopView, baseProps(client, GRID_3X3, { showFamilyToggle: true }));
    assert.deepEqual(client.calls.map((call) => call.M), [0, 1]);
    const canvas = findElements(mount, 'canvas')[0];
    const dots = lastFrame(canvas).filter((rect) => rect.fillStyle === DOT);
    const cellWidth = 1000 / 3;
    const cellHeight = 500 / 3;
    const dotSize = 2;
    const rowFromTop = 3 - 1 - 1;
    assert.equal(dots.length, 1, `one stippled cell, got ${JSON.stringify(dots)}`);
    assert.ok(Math.abs(dots[0].x - (1 * cellWidth + (cellWidth - dotSize) / 2)) < 1e-9, `dot x ${dots[0].x}`);
    assert.ok(Math.abs(dots[0].y - (rowFromTop * cellHeight + (cellHeight - dotSize) / 2)) < 1e-9, `dot y ${dots[0].y}`);
    assert.equal(dots[0].width, dotSize);
    await unmount(mount);
  });
});

// ---------------------------------------------------------------- survivor 6: a pinned cell without a solution

test('S6 a pinned cell with no solution publishes and shows its arrival as departure plus time of flight', async () => {
  const { PorkchopView } = await loadView();
  await withFakeDom(async (document) => {
    const cells = gridCells(GRID_2X2, (point) => (point.depIndex === 0 && point.tofIndex === 0 ? unsolvedCell(point, 0) : okCell(point, 0, 5)));
    const events = [];
    const mount = await mountView(document, PorkchopView, baseProps(recordingClient(() => cells), GRID_2X2, {
      onPinnedCellChange: (readout) => events.push(readout),
    }));
    const canvas = findElements(mount, 'canvas')[0];
    clickCell(canvas, GRID_2X2, 0, 0);
    await flushEffects();
    const published = events.at(-1);
    assert.equal(published.status, 'no_solution');
    assert.equal(published.depJD, 2461041.5);
    assert.equal(published.tofDays, 200);
    // 2026-01-01 plus 200 days is 2026-07-20 (JD 2461241.5); departing 200 days earlier would read 2025-06-15.
    assert.equal(published.arrivalJD, 2461241.5);
    assert.equal(pinnedRowValue(mount, 'Departure').textContent, '2026 Jan 01');
    assert.equal(pinnedRowValue(mount, 'Arrival').textContent, '2026 Jul 20');
    await unmount(mount);
  });
});

// ---------------------------------------------------------------- survivors 7 and 12: C3 readout labels

test('S7 and S12 the C3 readouts carry their grid label and family label, in the grid extremes and the pinned cell', async () => {
  const { PorkchopView } = await loadView();
  await withFakeDom(async (document) => {
    const gridLabel = '2×2 grid · 1 d × 100 d steps';
    const m0 = (point) => okCell(point, 0, 5 + 3 * point.depIndex + point.tofIndex);
    // M=0 cells have C3 5, 6, 8, 9 (minimum 5 at dep 2026 Jan 01 / TOF 200 d, maximum 9 at 2026 Jan 02 / 300 d).
    // M=1 cells have C3 105, 106, 108, 109 (minimum 105 at the same place, maximum 109 at the same place).
    const m1 = (point) => okCell(point, 1, 105 + 3 * point.depIndex + point.tofIndex);

    const extremesLines = (mount) => ['Lowest departure C3 in this grid', 'Highest departure C3 in this grid'].map((title) => {
      const button = findElements(mount, 'button').find((candidate) => candidate.childNodes[0]?.textContent === title);
      assert.ok(button, `expected the ${title} button\n${mount.textContent}`);
      return button.childNodes[1].textContent;
    });

    // Without the family toggle the family is props.M.
    for (const [M, familyLabel, minC3, maxC3] of [[0, 'single-revolution (M=0)', '5.000000', '9.000000'], [1, 'multi-revolution (M=1)', '5.000000', '9.000000']]) {
      const mount = await mountView(document, PorkchopView, baseProps(recordingClient(() => gridCells(GRID_2X2, m0)), GRID_2X2, { M, showGridExtremes: true }));
      assert.deepEqual(extremesLines(mount), [
        `${minC3} km²/s² (${gridLabel}) · ${familyLabel} · Departure 2026 Jan 01 · TOF 200.000 d`,
        `${maxC3} km²/s² (${gridLabel}) · ${familyLabel} · Departure 2026 Jan 02 · TOF 300.000 d`,
      ]);
      // Pin the lowest cell from its button: the pinned C3 row carries the same value and grid label.
      findElements(mount, 'button').find((candidate) => candidate.childNodes[0]?.textContent === 'Lowest departure C3 in this grid').dispatchEvent({ type: 'click' });
      await flushEffects();
      assert.equal(pinnedRowValue(mount, 'C3').textContent, `${minC3} km²/s² (${gridLabel})`);
      await unmount(mount);
    }

    // With the family toggle the label follows the mode: both, M=0 only, M=1 only.
    const client = recordingClient((M) => gridCells(GRID_2X2, M === 0 ? m0 : m1));
    const mount = await mountView(document, PorkchopView, baseProps(client, GRID_2X2, { showFamilyToggle: true, showGridExtremes: true }));
    const modeInput = (value) => findElements(mount, 'input').find((input) => input.getAttribute('id') === `porkchop-family-${value}`);
    const expectations = {
      both: ['families M=0 + M=1', '5.000000', '9.000000'],
      m0: ['single-revolution (M=0)', '5.000000', '9.000000'],
      m1: ['multi-revolution (M=1)', '105.000000', '109.000000'],
    };
    for (const mode of ['both', 'm0', 'm1']) {
      if (mode !== 'both') {
        modeInput(mode).dispatchEvent({ type: 'input' });
        await flushEffects();
      }
      const [familyLabel, minC3, maxC3] = expectations[mode];
      assert.deepEqual(extremesLines(mount), [
        `${minC3} km²/s² (${gridLabel}) · ${familyLabel} · Departure 2026 Jan 01 · TOF 200.000 d`,
        `${maxC3} km²/s² (${gridLabel}) · ${familyLabel} · Departure 2026 Jan 02 · TOF 300.000 d`,
      ], `mode ${mode}`);
    }
    await unmount(mount);
  });
});

// ---------------------------------------------------------------- survivor 8: the DLA contour levels

test('S8 the DLA contour levels are +iMin, -iMin, +ceiling, -ceiling with the green and red strokes', async () => {
  const { buildDlaContourLevels } = await loadView();
  const capeCanaveral = { name: 'Cape Canaveral', latitudeDeg: 28.5, iMinDeg: 28.5, iMaxDeg: 57, dlaCeilingDeg: 57 };
  assert.deepEqual(buildDlaContourLevels(capeCanaveral).map((level) => ({ ...level })), [
    { value: 28.5, strokeStyle: '#22c55e' },
    { value: -28.5, strokeStyle: '#22c55e' },
    { value: 57, strokeStyle: '#ef4444' },
    { value: -57, strokeStyle: '#ef4444' },
  ]);
  const vandenberg = { name: 'Vandenberg SFB', latitudeDeg: 34.7, iMinDeg: 70, iMaxDeg: 104, dlaCeilingDeg: 90 };
  assert.deepEqual(buildDlaContourLevels(vandenberg).map((level) => level.value), [70, -70, 90, -90]);
});

// ---------------------------------------------------------------- survivor 10: empty and loading states

test('S10 the loading, computing, empty and click-to-pin states say so', async () => {
  const { PorkchopView } = await loadView();
  await withFakeDom(async (document) => {
    // A compute that never resolves: loading, and the extremes panel is still computing.
    const pending = await mountView(document, PorkchopView, baseProps({ computeGrid: () => new Promise(() => {}) }, GRID_2X2, { showGridExtremes: true }));
    assert.ok(pending.textContent.includes('Loading screening data…'), pending.textContent);
    assert.ok(pending.textContent.includes('Computing…'), pending.textContent);
    assert.ok(pending.textContent.includes('Click a cell to pin departure/arrival values.'), pending.textContent);
    assert.doesNotMatch(pending.textContent, /No solvable cells/);
    await unmount(pending);

    // A grid in which no cell solves: the empty sentence, and no C3 value anywhere.
    const empty = await mountView(document, PorkchopView, baseProps(recordingClient(() => gridCells(GRID_2X2, (point) => unsolvedCell(point, 0))), GRID_2X2, { showGridExtremes: true }));
    assert.ok(empty.textContent.includes('No solvable cells in this grid.'), empty.textContent);
    assert.doesNotMatch(empty.textContent, /Loading screening data|Computing…/);
    assert.doesNotMatch(empty.textContent, /\d km²\/s² \(/, 'no C3 value is shown for a grid with no solution');
    await unmount(empty);

    // A solved grid: no empty sentence; the pin prompt is there until a cell is pinned, then gone.
    const solved = await mountView(document, PorkchopView, baseProps(recordingClient(() => gridCells(GRID_2X2, (point) => okCell(point, 0, 5))), GRID_2X2, { showGridExtremes: true }));
    assert.doesNotMatch(solved.textContent, /No solvable cells|Loading screening data|Computing…/);
    assert.ok(solved.textContent.includes('Click a cell to pin departure/arrival values.'));
    clickCell(findElements(solved, 'canvas')[0], GRID_2X2, 0, 0);
    await flushEffects();
    assert.ok(!solved.textContent.includes('Click a cell to pin departure/arrival values.'));
    await unmount(solved);
  });
});

// ---------------------------------------------------------------- survivor 15: a stale compute never lands

function deferred() {
  const entry = {};
  entry.promise = new Promise((resolve, reject) => {
    entry.resolve = resolve;
    entry.reject = reject;
  });
  return entry;
}

test('S15 a slow earlier compute that resolves after the props changed does not replace the newer grid', async () => {
  const { PorkchopView } = await loadView();
  await withFakeDom(async (document) => {
    const slow = deferred();
    const cellsA = gridCells(GRID_2X2, (point) => okCell(point, 0, 77));
    const cellsB = gridCells(GRID_2X2, (point) => okCell(point, 0, 11 + point.depIndex));
    const clientA = { computeGrid: () => slow.promise };
    const clientB = { computeGrid: async () => ({ cells: cellsB, compute_ms: 1 }) };
    const mount = await mountView(document, PorkchopView, baseProps(clientA, GRID_2X2, { showGridExtremes: true }));
    assert.ok(mount.textContent.includes('Loading screening data…'));
    render(h(PorkchopView, baseProps(clientB, GRID_2X2, { showGridExtremes: true })), mount);
    await flushEffects();
    assert.ok(mount.textContent.includes('11.000000 km²/s²'), `B's grid is shown\n${mount.textContent}`);
    assert.ok(mount.textContent.includes('12.000000 km²/s²'));
    slow.resolve({ cells: cellsA, compute_ms: 9 });
    await flushEffects();
    assert.ok(mount.textContent.includes('11.000000 km²/s²'), `still B's grid after A resolved late\n${mount.textContent}`);
    assert.doesNotMatch(mount.textContent, /77\.000000/, "A's late result was applied");
    await unmount(mount);
  });
});

test('S15 a slow earlier compute that fails after the props changed shows no error over the newer grid', async () => {
  const { PorkchopView } = await loadView();
  await withFakeDom(async (document) => {
    const slow = deferred();
    const cellsB = gridCells(GRID_2X2, (point) => okCell(point, 0, 11 + point.depIndex));
    const clientA = { computeGrid: () => slow.promise };
    const clientB = { computeGrid: async () => ({ cells: cellsB, compute_ms: 1 }) };
    const mount = await mountView(document, PorkchopView, baseProps(clientA, GRID_2X2, { showGridExtremes: true }));
    render(h(PorkchopView, baseProps(clientB, GRID_2X2, { showGridExtremes: true })), mount);
    await flushEffects();
    assert.ok(mount.textContent.includes('11.000000 km²/s²'));
    slow.reject(new Error('stale worker failure'));
    await flushEffects();
    assert.doesNotMatch(mount.textContent, /stale worker failure/, "A's late failure was shown");
    assert.ok(mount.textContent.includes('11.000000 km²/s²'), `B's grid is still shown\n${mount.textContent}`);
    await unmount(mount);
  });
});

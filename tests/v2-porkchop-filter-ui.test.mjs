import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { h, render } from 'preact';
import { runTsc } from './helpers/run-tsc.mjs';

// S20 Front C, Step 9 commit B (DEC-20-6, SLICE_20 SS9.11 items 5 and 6; DEC-20-14):
// the porkchop view's ranked readouts (grid extremes, global-minimum readout) honour
// the supported-windows filter, with copy C-5..C-7 and their controls; the through-sun
// token and its C-9 sentence reach the pinned readout. Each test names the mutant it kills.
// The fake-DOM harness below is copied verbatim from tests/v2-porkchop-honesty.test.mjs
// (that file is not edited).

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-porkchop-filter-ui');
const viewSourcePath = path.join(repoRoot, 'src', 'v2', 'porkchop', 'porkchop-view.ts');
const DASH = String.fromCharCode(0x2014);

async function loadPorkchopView() {
  fs.rmSync(tempOutDir, { recursive: true, force: true });
  fs.mkdirSync(tempOutDir, { recursive: true });
  const result = runTsc([
    '--pretty', 'false', '--outDir', tempOutDir, '--rootDir', path.join(repoRoot, 'src', 'v2'),
    '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
    viewSourcePath,
  ], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(result.status, 0, `tsc compilation failed\n${result.stderr || result.stdout}`);
  return import(`${pathToFileURL(path.join(tempOutDir, 'porkchop', 'porkchop-view.js')).href}?filterui=${Date.now()}`);
}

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

function makeCell(depJD, tofDays, c3) {
  return {
    depJD,
    tofDays,
    status: 'ok',
    M: 0,
    branches: [{
      branch: 'single',
      converged: true,
      c3,
      vInfDep: Math.sqrt(c3),
      vInfArr: 1,
      dlaDeg: 0,
      x: 0,
      v1: [0, 0, 0],
      v2: [0, 0, 0],
    }],
    selectedBranch: 0,
  };
}

const bodyElements = {
  aM: 1.1 * 149597870700,
  e: 0.1,
  iRad: 0,
  omRad: 0,
  wRad: 0,
  maRad: 0,
  epochTdbSeconds: 0,
};

const gridParams = {
  depStartJD: 2461041.500800741,
  depEndJD: 2461042.500800741,
  tofMinDays: 200,
  tofMaxDays: 300,
  nDep: 2,
  nTof: 2,
};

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

// ---------------------------------------------------------------- Step 9B tests
// Cells in the view's order: [dep0 tofMin, dep0 tofMax, dep1 tofMin, dep1 tofMax].
const A00 = gridParams.depStartJD + gridParams.tofMinDays;
const A10 = gridParams.depEndJD + gridParams.tofMinDays;
const A11 = gridParams.depEndJD + gridParams.tofMaxDays;
const boundaryAt = (encounterJd) => ({ encounterJd, encounterDateLabel: '2028-09-12', encounterBody: 'Earth' });
const gridCells = () => [
  makeCell(gridParams.depStartJD, gridParams.tofMinDays, 5), // arrives A00: supported when the boundary is A10
  makeCell(gridParams.depStartJD, gridParams.tofMaxDays, 1.5), // arrives dep0 + tofMax
  makeCell(gridParams.depEndJD, gridParams.tofMinDays, 2), // arrives A10
  makeCell(gridParams.depEndJD, gridParams.tofMaxDays, 9), // arrives A11
];

async function mountView(PorkchopView, document, extra) {
  const readouts = { minimum: undefined };
  const props = {
    client: { computeGrid: async () => ({ cells: gridCells(), compute_ms: 1 }) },
    bodyId: 'asteroid-99942', bodyLabel: 'Apophis', bodyElements, gridParams, M: 0, showGridExtremes: true,
    onGlobalMinimumCellChange: (readout) => { readouts.minimum = readout; },
    ...extra,
  };
  const mount = document.createElement('div');
  render(h(PorkchopView, props), mount);
  await flushEffects();
  return { mount, readouts, props };
}

// Mutants killed: filter ignored (extremes still name the unsupported 1.5 and 9); count not shown; plural/singular swapped.
test('filter on: extremes and the global-minimum readout come from supported cells; C-5 under the heading', async () => {
  const { PorkchopView } = await loadPorkchopView();
  await withFakeDom(async (document) => {
    const { mount, readouts } = await mountView(PorkchopView, document, { supportBoundary: boundaryAt(A10), hideUnsupported: true, onHideUnsupportedChange: () => {} });
    const text = mount.textContent;
    assert.ok(text.includes(`3 solved cells hidden from these extremes: they arrive at or after the 2028-09-12 Earth encounter ${DASH} show them`), text);
    assert.match(text, /Lowest departure C3 among cells arriving before the 2028-09-12 Earth encounter.*5\.000000/);
    assert.doesNotMatch(text, /1\.500000|9\.000000/);
    assert.equal(readouts.minimum.c3, 5, 'the global-minimum readout is the lowest SUPPORTED c3');
    render(null, mount);
    await flushEffects();
  });
});

test('filter on, exactly one cell hidden: C-5s', async () => {
  const { PorkchopView } = await loadPorkchopView();
  await withFakeDom(async (document) => {
    const { mount } = await mountView(PorkchopView, document, { supportBoundary: boundaryAt(A11), hideUnsupported: true, onHideUnsupportedChange: () => {} });
    assert.ok(mount.textContent.includes(`1 solved cell hidden from these extremes: it arrives at or after the 2028-09-12 Earth encounter ${DASH} show it`));
    render(null, mount);
    await flushEffects();
  });
});

// Mutants killed: C-7 missing; filter-off extremes changing; the existing unsupported-region note on an extreme dropped.
test('filter off: C-7, the unfiltered extremes, and the unchanged unsupported-region note', async () => {
  const { PorkchopView } = await loadPorkchopView();
  await withFakeDom(async (document) => {
    const { mount, readouts } = await mountView(PorkchopView, document, { supportBoundary: boundaryAt(A10), hideUnsupported: false, onHideUnsupportedChange: () => {} });
    const text = mount.textContent;
    assert.ok(text.includes(`Showing 3 solved cells that arrive at or after the 2028-09-12 Earth encounter ${DASH} hide them`), text);
    assert.doesNotMatch(text, /hidden from these extremes/);
    assert.match(text, /1\.500000/);
    assert.match(text, /9\.000000/);
    assert.match(text, /arrives at or after the 2028-09-12 encounter \(unsupported region\)/);
    assert.equal(readouts.minimum.c3, 1.5);
    render(null, mount);
    await flushEffects();
  });
});

// Mutant killed: the filter applied when the prop is absent (every other surface must be unchanged).
test('hideUnsupported absent behaves as off; no boundary (L2) shows no notice in either state', async () => {
  const { PorkchopView } = await loadPorkchopView();
  await withFakeDom(async (document) => {
    const absent = await mountView(PorkchopView, document, { supportBoundary: boundaryAt(A10) });
    assert.match(absent.mount.textContent, /1\.500000/);
    assert.equal(absent.readouts.minimum.c3, 1.5);
    for (const hideUnsupported of [true, false]) {
      const l2 = await mountView(PorkchopView, document, { hideUnsupported, onHideUnsupportedChange: () => {} });
      assert.doesNotMatch(l2.mount.textContent, /hidden from these extremes|Showing \d+ solved cells?|No cell in this grid/);
      assert.match(l2.mount.textContent, /1\.500000/);
      assert.equal(l2.readouts.minimum.c3, 1.5);
      render(null, l2.mount);
    }
    render(null, absent.mount);
    await flushEffects();
  });
});

// Mutants killed: "No solvable cells" shown instead of C-6; an empty panel; the extremes list still shown.
test('filter on, no supported cell: C-6 and a refusal state, never an empty panel', async () => {
  const { PorkchopView } = await loadPorkchopView();
  await withFakeDom(async (document) => {
    const { mount, readouts } = await mountView(PorkchopView, document, { supportBoundary: boundaryAt(A00), hideUnsupported: true, onHideUnsupportedChange: () => {} });
    const text = mount.textContent;
    assert.ok(text.includes(`No cell in this grid arrives before the 2028-09-12 Earth encounter; the filter hides all 4 cells, 4 of them solved ${DASH} turn off the filter`), text);
    assert.doesNotMatch(text, /No solvable cells in this grid/);
    assert.doesNotMatch(text, /Lowest departure C3 (in this grid|among cells arriving)/);
    assert.equal(readouts.minimum, null, 'no supported cell, so no global-minimum readout');
    const single = await mountView(PorkchopView, document, {
      supportBoundary: boundaryAt(A00), hideUnsupported: true, onHideUnsupportedChange: () => {},
      client: { computeGrid: async () => ({ cells: gridCells().map((cell, i) => (i === 0 ? cell : { ...cell, status: 'no_solution', selectedBranch: null, branches: [] })), compute_ms: 1 }) },
    });
    assert.ok(single.mount.textContent.includes(`the filter hides all 4 cells, 1 of them solved ${DASH} turn off the filter`), single.mount.textContent);
    render(null, mount);
    render(null, single.mount);
    await flushEffects();
  });
});

// H-1 fix (S20_FRONT_C_FIX_ROUND3_2026-12-04): noPreDateSolutionNotice (C-13) used to
// short-circuit before the `hidden >= 1` check below it, so a body with BOTH (a) at
// least one pre-date cell that never solved and (b) at least one solvable cell the
// filter hides lost the second disclosure entirely. Re-derived case (body 1620, M=1,
// production grid): 4 pre-date cells, 0 solved, AND 15,930 solvable cells arriving at
// or after the boundary — both facts must render. Fixture here: cell 0 (the grid's
// only pre-date cell, arrives before the boundary) never solved; cells 1-3 solve and
// arrive at/after the boundary, so both C-13 and C-5 apply simultaneously.
// Mutant killed: either notice dropped when both conditions hold; the C-13 branch
// short-circuiting before the hidden-count check (the exact H-1 regression).
test('filter on, both no-pre-date-solution AND hidden solvable cells: C-13 and C-5 both render', async () => {
  const { PorkchopView } = await loadPorkchopView();
  await withFakeDom(async (document) => {
    const noPreDateSolutionCells = () => [
      { depJD: gridParams.depStartJD, tofDays: gridParams.tofMinDays, status: 'no_solution', M: 0, branches: [], selectedBranch: null },
      makeCell(gridParams.depStartJD, gridParams.tofMaxDays, 1.5),
      makeCell(gridParams.depEndJD, gridParams.tofMinDays, 2),
      makeCell(gridParams.depEndJD, gridParams.tofMaxDays, 9),
    ];
    const { mount, readouts } = await mountView(PorkchopView, document, {
      supportBoundary: boundaryAt(A10), hideUnsupported: true, onHideUnsupportedChange: () => {},
      client: { computeGrid: async () => ({ cells: noPreDateSolutionCells(), compute_ms: 1 }) },
    });
    const text = mount.textContent;
    assert.ok(text.includes(`No cell arriving before the 2028-09-12 Earth encounter has a solution ${DASH} turn off the filter`), text);
    assert.ok(text.includes(`3 solved cells hidden from these extremes: they arrive at or after the 2028-09-12 Earth encounter ${DASH} show them`), text);
    assert.doesNotMatch(text, /No solvable cells in this grid/);
    assert.equal(readouts.minimum, null, 'the only pre-date cell never solved, so no global-minimum readout');
    render(null, mount);
    await flushEffects();
  });
});

// H-4 fix (S20_FRONT_C_FIX_ROUND3_2026-12-04): G-2's porkchop-view.ts wiring for
// `noPreDateSolution` (the `if (readoutFilter.noPreDateSolution) return
// noPreDateSolutionNotice(...)` branch added in 8497d6e) shipped with NO UI-level
// test at all — 8497d6e touched porkchop-view.ts but never touched this test file;
// the only coverage was at the data layer (filterCellsForReadouts itself, in
// src/v2/porkchop/supported-filter.test.mjs), which cannot tell whether the VIEW
// actually renders C-13 when `hidden` is 0 and no other notice applies. This is one
// of H-4's "three unprotected fixes" (the other two: the encounterBody hardcoding
// test above, and the H-1 fix's own compound case). Fixture: the grid's one
// pre-date cell never solved, and every other cell is ALSO unsolvable, so
// hiddenSolvableCellCount is 0 and C-13 must stand alone with no C-5 beside it.
// Mutant killed: the noPreDateSolution branch removed or never reached at the view
// layer, or rendering "No solvable cells in this grid" instead of C-13.
test('filter on, no-pre-date-solution alone (hidden = 0): C-13 renders with no C-5 beside it', async () => {
  const { PorkchopView } = await loadPorkchopView();
  await withFakeDom(async (document) => {
    const allUnsolvedCells = () => [
      { depJD: gridParams.depStartJD, tofDays: gridParams.tofMinDays, status: 'no_solution', M: 0, branches: [], selectedBranch: null },
      { depJD: gridParams.depStartJD, tofDays: gridParams.tofMaxDays, status: 'no_solution', M: 0, branches: [], selectedBranch: null },
      { depJD: gridParams.depEndJD, tofDays: gridParams.tofMinDays, status: 'no_solution', M: 0, branches: [], selectedBranch: null },
      { depJD: gridParams.depEndJD, tofDays: gridParams.tofMaxDays, status: 'no_solution', M: 0, branches: [], selectedBranch: null },
    ];
    const { mount, readouts } = await mountView(PorkchopView, document, {
      supportBoundary: boundaryAt(A10), hideUnsupported: true, onHideUnsupportedChange: () => {},
      client: { computeGrid: async () => ({ cells: allUnsolvedCells(), compute_ms: 1 }) },
    });
    const text = mount.textContent;
    assert.ok(text.includes(`No cell arriving before the 2028-09-12 Earth encounter has a solution ${DASH} turn off the filter`), text);
    assert.doesNotMatch(text, /cells? hidden from these extremes/);
    assert.doesNotMatch(text, /No solvable cells in this grid/);
    assert.equal(readouts.minimum, null);
    render(null, mount);
    await flushEffects();
  });
});

// Mutants killed: the control being a span; the handler not receiving the NEW state; accessible name != visible text.
test('the control is a real button named by its text and reports the new state', async () => {
  const { PorkchopView } = await loadPorkchopView();
  await withFakeDom(async (document) => {
    const calls = [];
    const on = await mountView(PorkchopView, document, { supportBoundary: boundaryAt(A10), hideUnsupported: true, onHideUnsupportedChange: (v) => calls.push(v) });
    const showThem = findElements(on.mount, 'button').find((b) => b.textContent === 'show them');
    assert.ok(showThem, 'a button named "show them"');
    showThem.dispatchEvent({ type: 'click' });
    assert.deepEqual(calls, [false], 'turning the filter off');
    const off = await mountView(PorkchopView, document, { supportBoundary: boundaryAt(A10), hideUnsupported: false, onHideUnsupportedChange: (v) => calls.push(v) });
    const hideThem = findElements(off.mount, 'button').find((b) => b.textContent === 'hide them');
    assert.ok(hideThem, 'a button named "hide them"');
    hideThem.dispatchEvent({ type: 'click' });
    assert.deepEqual(calls, [false, true], 'turning the filter back on');
    render(null, on.mount);
    render(null, off.mount);
    await flushEffects();
  });
});

// Mutant killed: the status token or its C-9 sentence missing from the pinned readout.
test('a pinned through-sun cell shows the token (C-8) and the C-9 sentence', async () => {
  const { PorkchopView } = await loadPorkchopView();
  await withFakeDom(async (document) => {
    const flagged = (depJD, tofDays) => ({
      depJD, tofDays, status: 'through-sun', M: 0, selectedBranch: null,
      branches: [{ branch: 'single', converged: true, c3: 3, vInfDep: 1, vInfArr: 1, dlaDeg: 0, x: 0, v1: [0, 0, 0], v2: [0, 0, 0], refusalReason: 'through-sun' }],
    });
    const cells = [makeCell(gridParams.depStartJD, gridParams.tofMinDays, 5), flagged(gridParams.depStartJD, gridParams.tofMaxDays),
      makeCell(gridParams.depEndJD, gridParams.tofMinDays, 6), makeCell(gridParams.depEndJD, gridParams.tofMaxDays, 7)];
    const events = [];
    const { mount } = await mountView(PorkchopView, document, {
      client: { computeGrid: async () => ({ cells, compute_ms: 1 }) }, onPinnedCellChange: (r) => events.push(r),
    });
    findElements(mount, 'canvas')[0].dispatchEvent({ type: 'click', clientX: 1, clientY: 1 });
    await flushEffects();
    assert.equal(events.at(-1).status, 'through-sun');
    assert.ok(mount.textContent.includes('through-sun'));
    assert.ok(mount.textContent.includes('Refused: every solution for this cell flies through the Sun (perihelion below one solar radius).'));
    render(null, mount);
    await flushEffects();
  });
});

// S20 Front C round 6 (audit F3): every call site names the boundary's own encounter body.
// The boundary here is a Venus one, so a call site that passes 'Earth' cannot pass. Mutant
// killed, one per site: that site's encounterBody argument replaced with 'Earth'.
const venusAt = (encounterJd) => ({ encounterJd, encounterDateLabel: '2026-06-01', encounterBody: 'Venus' });
const unsolvedCell = (depJD, tofDays) => ({ depJD, tofDays, status: 'no_solution', M: 0, branches: [], selectedBranch: null });

/** The view's text for a Venus boundary at `encounterJd`, optionally with its own cells. */
async function venusViewText(encounterJd, hideUnsupported, cells = gridCells()) {
  const { PorkchopView } = await loadPorkchopView();
  return withFakeDom(async (document) => {
    const { mount } = await mountView(PorkchopView, document, {
      supportBoundary: venusAt(encounterJd), hideUnsupported, onHideUnsupportedChange: () => {},
      client: { computeGrid: async () => ({ cells, compute_ms: 1 }) },
    });
    const text = mount.textContent;
    render(null, mount);
    await flushEffects();
    return text;
  });
}

test('encounter body at the C-5 call site', async () => {
  const text = await venusViewText(A10, true);
  assert.ok(text.includes(`3 solved cells hidden from these extremes: they arrive at or after the 2026-06-01 Venus encounter ${DASH}`), text);
});

test('encounter body at the C-6 call site', async () => {
  const text = await venusViewText(A00, true);
  assert.ok(text.includes(`No cell in this grid arrives before the 2026-06-01 Venus encounter; the filter hides all 4 cells, 4 of them solved ${DASH}`), text);
});

test('encounter body at the C-7 call site', async () => {
  const text = await venusViewText(A10, false);
  assert.ok(text.includes(`Showing 3 solved cells that arrive at or after the 2026-06-01 Venus encounter ${DASH}`), text);
});

test('encounter body at the C-13 call site, and at the C-5 call site beside it', async () => {
  const cells = [unsolvedCell(gridParams.depStartJD, gridParams.tofMinDays), ...gridCells().slice(1)];
  const text = await venusViewText(A10, true, cells);
  assert.ok(text.includes(`No cell arriving before the 2026-06-01 Venus encounter has a solution ${DASH}`), text);
  assert.ok(text.includes(`3 solved cells hidden from these extremes: they arrive at or after the 2026-06-01 Venus encounter ${DASH}`), text);
});

// S20 Front C round 7 (audit BLOCKER 1): with a solved cell hidden, the extremes are not
// the grid's, so the heading text and both labels name the cells they are taken over.
const extremesStrings = (date, body) => [
  `Facts about the cells arriving before the ${date} ${body} encounter. Lowest departure C3 is not the best mission`,
  `Lowest departure C3 among cells arriving before the ${date} ${body} encounter`,
  `Highest departure C3 among cells arriving before the ${date} ${body} encounter`,
];
const GRID_EXTREMES_STRINGS = [
  'Facts about the displayed grid. Lowest departure C3 is not the best mission',
  'Lowest departure C3 in this grid',
  'Highest departure C3 in this grid',
];

// Mutants killed: either label or the sentence reverted to the whole-grid wording.
test('filter on with hidden solved cells: the extremes wording names the cells before the encounter', async () => {
  const { PorkchopView } = await loadPorkchopView();
  await withFakeDom(async (document) => {
    const { mount } = await mountView(PorkchopView, document, { supportBoundary: boundaryAt(A10), hideUnsupported: true, onHideUnsupportedChange: () => {} });
    const text = mount.textContent;
    for (const wanted of extremesStrings('2028-09-12', 'Earth')) assert.ok(text.includes(wanted), `${wanted} :: ${text}`);
    assert.doesNotMatch(text, /in this grid|displayed grid/);
    render(null, mount);
    await flushEffects();
  });
});

// Mutants killed: the condition ignoring the filter setting, or ignoring the hidden count.
test('nothing hidden, filter off, or no boundary: the whole-grid extremes wording stands', async () => {
  const { PorkchopView } = await loadPorkchopView();
  await withFakeDom(async (document) => {
    // Cells 1-3 arrive at or after A10 but never solved: the filter removes them and hides no solved cell.
    const lateUnsolved = [gridCells()[0], ...gridCells().slice(1).map((cell) => ({ ...cell, status: 'no_solution', selectedBranch: null, branches: [] }))];
    const states = {
      'filter on, nothing late': { supportBoundary: boundaryAt(A11 + 1), hideUnsupported: true },
      'filter on, late cells unsolved': {
        supportBoundary: boundaryAt(A10), hideUnsupported: true,
        client: { computeGrid: async () => ({ cells: lateUnsolved, compute_ms: 1 }) },
      },
      'filter off': { supportBoundary: boundaryAt(A10), hideUnsupported: false },
      'no boundary': { hideUnsupported: true },
    };
    for (const [name, extra] of Object.entries(states)) {
      const { mount } = await mountView(PorkchopView, document, { onHideUnsupportedChange: () => {}, ...extra });
      const text = mount.textContent;
      for (const wanted of GRID_EXTREMES_STRINGS) assert.ok(text.includes(wanted), `${name}: ${wanted} :: ${text}`);
      assert.doesNotMatch(text, /among cells arriving|Facts about the cells/, name);
      render(null, mount);
    }
    await flushEffects();
  });
});

// Mutant killed: the encounter body hard-coded as "Earth" at any of the three call sites.
test('encounter body at the C-14, C-15 and C-16 call sites', async () => {
  const text = await venusViewText(A10, true);
  for (const wanted of extremesStrings('2026-06-01', 'Venus')) assert.ok(text.includes(wanted), `${wanted} :: ${text}`);
});

// C-6 state: the first sentence describes an empty set, which holds only while no extreme is
// printed under it. Mutant killed: a lowest or highest entry rendered with no cell left.
test('filter on, no cell arrives before the encounter: no extreme label and no number from the extremes', async () => {
  const { PorkchopView } = await loadPorkchopView();
  await withFakeDom(async (document) => {
    const { mount, props } = await mountView(PorkchopView, document, { supportBoundary: boundaryAt(A11 + 1), hideUnsupported: true, onHideUnsupportedChange: () => {} });
    assert.match(mount.textContent, /Highest departure C3 in this grid.*9\.000000/, 'setup: extremes on screen first');
    // The same mounted view, moved to a boundary no cell arrives before: nothing may stay behind.
    render(h(PorkchopView, { ...props, supportBoundary: boundaryAt(A00) }), mount);
    await flushEffects();
    const text = mount.textContent;
    assert.ok(text.includes('Facts about the cells arriving before the 2028-09-12 Earth encounter.'), text);
    assert.doesNotMatch(text, /(Lowest|Highest) departure C3 (in this grid|among cells arriving)/);
    assert.doesNotMatch(text, /1\.500000|2\.000000|5\.000000|9\.000000/);
    render(null, mount);
    await flushEffects();
  });
});

// S20 Front C round 7 (audit FIX 1 and part of FIX 2): the caption under the heatmap says
// what the canvas shows. The curve is drawn only when the boundary is inside the TOF range
// in two or more consecutive departure columns (the grid here has two columns, 1 day apart,
// and TOF 200..300 d). The boundary is a Venus one, so a hard-coded "Earth" cannot pass.
const CAPTION_TAIL = 'computed from an orbit that encounter invalidates. Colour is still C3.';
const CURVE_CAPTION = `Dashed curve: arrival on the 2026-06-01 Venus encounter. Darkened cells arrive at or after it ${DASH} ${CAPTION_TAIL}`;
const DARKENED_CAPTION = `Darkened cells arrive at or after the 2026-06-01 Venus encounter ${DASH} ${CAPTION_TAIL}`;
const NO_CELL_CAPTION = 'No cell in this grid arrives at or after the 2026-06-01 Venus encounter.';
const CURVE_AT = A10 + 50; // flight time 251 d and 250 d: inside the range in both columns
const ONE_COLUMN_AT = A11; // 301 d (outside) and 300 d (inside): one column, no stroke
const NO_LATE_CELL_AT = A11 + 1; // outside in both columns, and no cell arrives that late

/** Mounts the view with a recording 2D context; returns the text and the strokes of the dashed curve. */
async function captionAndCurve(encounterJd) {
  const { PorkchopView } = await loadPorkchopView();
  return withFakeDom(async (document) => {
    const original = FakeElement.prototype.getContext;
    const curve = { moveTo: 0, lineTo: 0 };
    FakeElement.prototype.getContext = function recordingContext(kind) {
      const context = original.call(this, kind);
      if (context === null) return null;
      let dash = '';
      const saved = [];
      context.save = () => { saved.push(dash); };
      context.restore = () => { dash = saved.pop() ?? ''; };
      context.setLineDash = (pattern) => { dash = pattern.join(','); };
      context.moveTo = () => { if (dash === '5,4') curve.moveTo += 1; };
      context.lineTo = () => { if (dash === '5,4') curve.lineTo += 1; };
      return context;
    };
    try {
      const { mount } = await mountView(PorkchopView, document, { supportBoundary: venusAt(encounterJd) });
      const text = mount.textContent;
      render(null, mount);
      await flushEffects();
      return { text, curve };
    } finally {
      FakeElement.prototype.getContext = original;
    }
  });
}

// Mutants killed: the caption's "after" reverted to "at or after" wording; the body hard-coded.
test('caption, curve drawn: the dashed-curve sentence, naming the encounter body from the boundary', async () => {
  const { text, curve } = await captionAndCurve(CURVE_AT);
  assert.ok(text.includes(CURVE_CAPTION), text);
  assert.deepEqual(curve, { moveTo: 1, lineTo: 1 }, 'the canvas draws one two-point stroke');
});

// Mutants killed: "Dashed curve" shown with no curve; the caption's curve test disagreeing
// with the canvas (one in-range column counted as a curve); "after" for "at or after"; "Earth".
test('caption, no curve but darkened cells: says so, and does not name a curve', async () => {
  for (const encounterJd of [ONE_COLUMN_AT, A00]) {
    const { text, curve } = await captionAndCurve(encounterJd);
    assert.ok(text.includes(DARKENED_CAPTION), text);
    assert.doesNotMatch(text, /Dashed curve/);
    assert.deepEqual(curve, { moveTo: 0, lineTo: 0 }, 'the canvas draws no stroke');
  }
});

// Mutants killed: "Dashed curve" or "Darkened cells" shown when nothing is darkened; "Earth".
test('caption, no curve and nothing darkened: no cell arrives at or after the encounter', async () => {
  const { text, curve } = await captionAndCurve(NO_LATE_CELL_AT);
  assert.ok(text.includes(NO_CELL_CAPTION), text);
  assert.doesNotMatch(text, /Dashed curve|Darkened cells/);
  assert.deepEqual(curve, { moveTo: 0, lineTo: 0 });
});

test('no boundary: no caption at all', async () => {
  const { PorkchopView } = await loadPorkchopView();
  await withFakeDom(async (document) => {
    const { mount } = await mountView(PorkchopView, document, {});
    assert.doesNotMatch(mount.textContent, /Dashed curve|Darkened cells|No cell in this grid arrives/);
    render(null, mount);
    await flushEffects();
  });
});

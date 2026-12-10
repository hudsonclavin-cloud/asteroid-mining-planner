// W1 step 3 (planner path, exact): drive the REAL porkchop page (src/v2/app/porkchop/main.ts, compiled with tsc)
// for body 99942 in a fake DOM, with the REAL worker logic (installPorkchopWorker) answering grid requests,
// pin a cell that arrives after the 2028-09-12 support boundary, and read the rendered text.
//
// The fake DOM (everything down to FakeWindow/findElements/flushEffects/storage) is copied VERBATIM from
// tests/v2-dla-render.test.mjs at origin/main 47ba67d; only the worker, the fixtures and the driver below it are new.
// Usage: node page-harness.mjs <repo-root> <out.json>
// Writes compiled output under <repo-root>/.tmp-tests/w1-page-harness (gitignored) and one JSON file.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const repoRoot = path.resolve(process.argv[2]);
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'w1-page-harness');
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
        status: 'ok',
        M,
        branches: [{
          branch: 'single',
          converged: true,
          // The GREEN cell (depIndex 0, tofIndex 0) sits past every published payload curve so the
          // card renders its "no delivered mass" state (2026-11-04 live review fix 1.2).
          c3: depIndex === 0 && tofIndex === 0 ? 10_000 : depIndex === gridParams.nDep - 1 && tofIndex === gridParams.nTof - 1 ? 0.00005 : 1,
          vInfDep: 1,
          vInfArr: 2,
          dlaDeg: depIndex === 0 && tofIndex > 0 ? 40 : depIndex === 0 ? 0 : 80,
          x: 0,
        }],
        selectedBranch: 0,
      });
    }
  }
  return cells;
}


function jsonResponse(value) {
  return { ok: true, status: 200, statusText: 'OK', json: async () => value };
}

// The REAL worker logic (installPorkchopWorker) behind the fake Worker the page constructs.
let installPorkchopWorker = null;
class BridgeWorker {
  constructor() {
    this.pageListeners = new Map();
    this.scopeListeners = new Map();
    const scope = {
      addEventListener: (type, handler) => this.scopeListeners.set(type, handler),
      postMessage: (message) => queueMicrotask(() => this.pageListeners.get('message')?.({ data: message })),
    };
    installPorkchopWorker(scope, { nowMs: () => Date.now() });
  }
  addEventListener(type, handler) { this.pageListeners.set(type, handler); }
  postMessage(message) { queueMicrotask(() => this.scopeListeners.get('message')?.({ data: message })); }
  terminate() {}
}

const outPath = path.resolve(process.argv[3]);
const { runTsc } = await import(pathToFileURL(path.join(repoRoot, 'tests', 'helpers', 'run-tsc.mjs')).href);
const compile = runTsc(
  ['--pretty', 'false', '--outDir', tempOutDir, '--rootDir', path.join(repoRoot, 'src', 'v2'), '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
    path.join(repoRoot, 'src', 'v2', 'app', 'porkchop', 'main.ts'), path.join(repoRoot, 'src', 'v2', 'porkchop', 'porkchop.worker.ts')],
  { cwd: repoRoot, encoding: 'utf8' },
);
assert.equal(compile.status, 0, compile.stderr || compile.stdout || 'tsc failed');
({ installPorkchopWorker } = await import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'porkchop.worker.js')).href));
const preact = await import(pathToFileURL(path.join(repoRoot, 'node_modules', 'preact', 'dist', 'preact.module.js')).href);

// Candidate cells on the page's own grid, found with the MCP package's compiled compute code (same kernel).
const cs = await import(pathToFileURL(path.join(repoRoot, 'mcp', 'dist', 'mcp', 'src', 'tools', 'compute-shared.js')).href);
const gridSpan = await import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'grid-span.js')).href);
const GP = { depStartJD: cs.utcMidnightToJdTdb(gridSpan.PORKCHOP_DEPARTURE_START_UTC), depEndJD: cs.utcMidnightToJdTdb(gridSpan.PORKCHOP_DEPARTURE_END_UTC), tofMinDays: 182.5, tofMaxDays: 1826.25, nDep: 200, nTof: 100 };
const body = await cs.resolveBodyByDesignation('99942');
const boundaryJd = 2462026.674559462; // docs/tier-sizing-per-body.json records['99942'].encounter.jd
const g0 = await cs.computeGridForBody(body, GP, 0);
const cand = (pred, label) => {
  let best = null;
  g0.cells.forEach((c, i) => {
    if (c.status !== 'ok' || c.selectedBranch === null) return;
    const b = c.branches[c.selectedBranch];
    if (!pred(c, b)) return;
    if (best === null || b.c3 < best.c3) best = { i, depIndex: Math.floor(i / GP.nTof), tofIndex: i % GP.nTof, dep: cs.jdTdbToUtcDateString(c.depJD), tofDays: c.tofDays, arrival: cs.jdTdbToUtcDateString(c.depJD + c.tofDays), c3: b.c3, label };
  });
  return best;
};
const targets = [
  cand((c, b) => c.depJD + c.tofDays < boundaryJd && b.c3 >= 5 && b.c3 <= 20, 'control: arrives before the boundary, C3 5..20'),
  cand((c, b) => c.depJD + c.tofDays >= boundaryJd && b.c3 >= 5 && b.c3 <= 20, 'after the boundary, C3 5..20'),
  cand((c, b) => c.depJD + c.tofDays >= boundaryJd && b.c3 >= 20 && b.c3 <= 40, 'after the boundary, C3 20..40'),
  cand((c, b) => c.depJD + c.tofDays >= Date.UTC(2029, 3, 1) / 86400000 + 2440587.5 && c.depJD + c.tofDays <= Date.UTC(2029, 3, 30) / 86400000 + 2440587.5, 'arrives April 2029 (review month), lowest C3'),
].filter(Boolean);

const fixture = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src', 'v2', 'data', 'horizons-inner-solar-system-2026-2040.json'), 'utf8'));
const catalog = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests', 'fixtures', 'v2', 'nea-catalog-slice9.json'), 'utf8'));
const tiers = JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs', 'tier-sizing-per-body.json'), 'utf8'));
const provenance = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src', 'v2', 'data', 'validation-provenance.json'), 'utf8'));
const symmetricReturnError = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src', 'v2', 'data', 'symmetric-return-error.json'), 'utf8'));

const document = new FakeDocument();
const window = new FakeWindow(document);
const location = { search: '?body=asteroid-99942', pathname: '/v2/porkchop/', hash: '', assign() {} };
Object.assign(globalThis, {
  document, window, location, Node: FakeNode, Element: FakeElement, HTMLElement: FakeElement, HTMLCanvasElement: FakeElement, HTMLSelectElement: FakeElement,
  Worker: BridgeWorker, sessionStorage: storage(), localStorage: storage({ 'aster.fk3TourSeen': '1' }),
  requestAnimationFrame: (callback) => setTimeout(() => callback(Date.now()), 0), cancelAnimationFrame: (id) => clearTimeout(id),
  fetch: async (input) => {
    const url = String(input);
    if (url.includes('horizons-inner-solar-system-2026-2040')) return jsonResponse(fixture);
    if (url.includes('nea-catalog-slice9')) return jsonResponse(catalog);
    if (url.includes('tier-sizing-per-body')) return jsonResponse(tiers);
    if (url.includes('validation-provenance')) return jsonResponse(provenance);
    if (url.includes('symmetric-return-error')) return jsonResponse(symmetricReturnError);
    throw new Error(`Unexpected harness fetch: ${url}`);
  },
});

const out = { generatedAt: new Date().toISOString(), node: process.version, body: 'asteroid-99942', boundaryJd, boundaryLabel: '2028-09-12', grid: GP, targets, pins: [] };
const textOf = () => document.app.textContent;
const slice = (text, from, to) => { const a = text.indexOf(from); if (a < 0) return null; const b = to ? text.indexOf(to, a) : -1; return text.slice(a, b < 0 ? a + 2500 : b); };
try {
  await import(`${pathToFileURL(path.join(tempOutDir, 'app', 'porkchop', 'main.js')).href}?w1=${Date.now()}`);
  await flushEffects(400);
  const canvas = findElements(document.app, 'canvas')[0];
  assert.ok(canvas, 'expected the heatmap canvas');
  out.preClickText = slice(textOf(), 'Porkchop Analysis', 'Grid');
  for (const t of targets) {
    const clientX = ((t.depIndex + 0.5) / GP.nDep) * 760;
    const clientY = ((GP.nTof - 1 - t.tofIndex + 0.5) / GP.nTof) * 420;
    canvas.dispatchEvent({ type: 'click', clientX, clientY });
    await flushEffects(400);
    const text = textOf();
    out.pins.push({
      target: t,
      pinnedCell: slice(text, 'Pinned cell', 'Click a cell') ?? slice(text, 'Pinned cell'),
      missionCostCard: slice(text, 'Mission cost', 'ΔV stack'),
      mentionsUnsupported: /at or after this object's|unsupported region|encounter invalidates/.test(text),
      unsupportedSentence: (text.match(/Arrival is at or after this object's[^.]*\.[^.]*\./) ?? [null])[0],
      costCardMentionsEncounter: /encounter/.test(slice(text, 'Mission cost', 'ΔV stack') ?? ''),
    });
  }
} finally {
  preact.render(null, document.app);
  await flushEffects(10);
}
fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log('wrote', outPath, fs.statSync(outPath).size, 'bytes');

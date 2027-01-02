// The measured interpolation error (Slice 21 DEC-21-1): errors.json is what a recomputation gives, every body is
// within 0.5 km, and the About page states the numbers, rounded up.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { render } from 'preact';
import { runTsc } from './helpers/run-tsc.mjs';
import { BODY_ORDER, measureErrors } from '../tools/ephemeris-chunks/measure-errors.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-position-error');
const committed = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src', 'v2', 'data', 'ephemeris-chunks', 'errors.json'), 'utf8'));
const provenance = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src', 'v2', 'data', 'validation-provenance.json'), 'utf8'));
const PARAGRAPH =
  'Planet positions come from JPL Horizons. Aster stores the Sun, the Moon and the eight planets at fixed steps from 2026 to 2060 and interpolates between them. Largest difference from JPL at the middle of any step, in km: Sun under 0.01, Mercury 0.08, Venus 0.19, Earth 0.11, Moon 0.32, Mars under 0.01, Jupiter 0.04, Saturn 0.24, Uranus 0.39, Neptune 0.33. Aster\'s limit for each of them is 1 km. The 3D page draws the Moon and the planets out to Saturn from these positions, and the launch search uses Earth\'s.';

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const tsc = runTsc([
  '--pretty', 'false', '--outDir', outDir, '--rootDir', path.join(repoRoot, 'src', 'v2'),
  '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext',
  '--isolatedModules', 'true', path.join(repoRoot, 'src', 'v2', 'app', 'about', 'main.ts'),
], { cwd: repoRoot, encoding: 'utf8' });
assert.equal(tsc.status, 0, tsc.stdout || tsc.stderr);
const load = (relative) => import(pathToFileURL(path.join(outDir, relative)).href);

test('errors.json is what the committed chunks give against JPL, and every body is within 0.5 km', async () => {
  const { document, errorAt } = await measureErrors();
  assert.deepEqual(Object.keys(committed.bodies), BODY_ORDER);
  for (const name of BODY_ORDER) {
    const stored = committed.bodies[name];
    const measured = document.bodies[name];
    assert.equal(stored.midpoints, measured.midpoints, `${name}: midpoints`);
    assert.equal(stored.stepHours, measured.stepHours, `${name}: step`);
    assert.ok(measured.maxKm <= 0.5, `${name}: ${measured.maxKm} km`);
    assert.ok(Math.abs(stored.maxKm - measured.maxKm) <= 0.000001, `${name}: stored ${stored.maxKm}, measured ${measured.maxKm}`);
    // The stored date is a place where that largest error happens (a tie within the tolerance is allowed).
    assert.ok(Math.abs(errorAt(name, stored.maxAt) - measured.maxKm) <= 0.000001, `${name}: ${stored.maxAt}`);
  }
});

test('each number is rounded up to 0.01 km, and a value below 0.01 km prints as under 0.01', async () => {
  const { positionErrorList } = await load('app/about/position-error-copy.js');
  const doc = (km) => ({ bodies: Object.fromEntries(BODY_ORDER.map((name) => [name, { maxKm: km }])) });
  const first = (km) => positionErrorList(doc(km)).split(', ')[0];
  assert.equal(first(0.0099), 'Sun under 0.01');
  assert.equal(first(0.01), 'Sun 0.01');
  assert.equal(first(0.1001), 'Sun 0.11');
  assert.equal(first(0.11), 'Sun 0.11');
  assert.equal(first(0.07), 'Sun 0.07');
  const missing = doc(0.2);
  delete missing.bodies.neptune;
  assert.equal(positionErrorList(missing), null);
  assert.equal(positionErrorList(null), null);
});

class Node_ {
  constructor(nodeType) { this.nodeType = nodeType; this.childNodes = []; this.parentNode = null; }
  get firstChild() { return this.childNodes[0] ?? null; }
  get nextSibling() { return this.parentNode?.childNodes[this.parentNode.childNodes.indexOf(this) + 1] ?? null; }
  appendChild(child) { return this.insertBefore(child, null); }
  insertBefore(child, ref) {
    child.parentNode?.removeChild(child);
    const index = ref === null || ref === undefined ? this.childNodes.length : this.childNodes.indexOf(ref);
    this.childNodes.splice(index, 0, child);
    child.parentNode = this;
    return child;
  }
  removeChild(child) { this.childNodes.splice(this.childNodes.indexOf(child), 1); child.parentNode = null; return child; }
  get textContent() { return this.childNodes.map((child) => child.textContent).join(''); }
}
class Text_ extends Node_ {
  constructor(data) { super(3); this.data = String(data); }
  get textContent() { return this.data; }
  set nodeValue(value) { this.data = String(value); }
  get nodeValue() { return this.data; }
}
class Element_ extends Node_ {
  constructor(name) { super(1); this.localName = name; this.nodeName = name.toUpperCase(); this.attributes = new Map(); this.style = {}; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
  addEventListener() {}
  removeEventListener() {}
}

const flush = async () => {
  for (let index = 0; index < 20; index += 1) await new Promise((resolve) => setTimeout(resolve, 5));
};

/** Mounts the About page with the given fetch and hands its paragraphs, in order, to check. */
async function withAboutPage(tag, answer, check) {
  const previous = { document: globalThis.document, window: globalThis.window, Node: globalThis.Node, Element: globalThis.Element, HTMLElement: globalThis.HTMLElement, fetch: globalThis.fetch, location: globalThis.location };
  const mount = new Element_('div');
  const doc = {
    getElementById: () => mount,
    createElement: (name) => new Element_(name),
    createElementNS: (_ns, name) => new Element_(name),
    createTextNode: (data) => new Text_(data),
    title: '',
  };
  const originalConsoleError = console.error;
  Object.assign(globalThis, { document: doc, Node: Node_, Element: Element_, HTMLElement: Element_ });
  globalThis.window = { document: doc, location: { search: '', pathname: '/v2/about/' }, addEventListener() {}, removeEventListener() {} };
  globalThis.location = globalThis.window.location;
  globalThis.fetch = async (input) => answer(String(input));
  console.error = () => {};
  try {
    await import(`${pathToFileURL(path.join(outDir, 'app', 'about', 'main.js')).href}?${tag}`);
    await flush();
    const paragraphs = [];
    const walk = (node) => {
      if (node.localName === 'p') paragraphs.push(node.textContent);
      for (const child of node.childNodes) walk(child);
    };
    walk(mount);
    check(paragraphs);
  } finally {
    render(null, mount);
    await flush();
    console.error = originalConsoleError;
    Object.assign(globalThis, previous);
  }
}
const json = (body) => ({ ok: true, status: 200, json: async () => body });
const errorsUrl = (url) => url.includes('errors.json') || url.startsWith('data:application/json');

test('the About page states the errors in the paragraph directly after the validation paragraph', async () => {
  await withAboutPage('with-errors', (url) => json(errorsUrl(url) ? committed : provenance), (paragraphs) => {
    const validation = paragraphs.findIndex((text) => text.startsWith('The trajectory solver is validated against poliastro'));
    assert.ok(validation >= 0);
    assert.equal(paragraphs[validation + 1], PARAGRAPH);
    assert.equal(paragraphs[validation + 2], 'Every number here carries its source file and commit in the validation panel beside the porkchop.');
  });
});

test('the validation panel has a row for the position errors: each of them, the largest rounded up, and the file they are in', async () => {
  const { positionErrorList } = await load('app/about/position-error-copy.js');
  const [name, largest] = Object.entries(committed.bodies).reduce((a, b) => (b[1].maxKm > a[1].maxKm ? b : a));
  const row = provenance.rows.find((candidate) => candidate.id === 'planet-positions');
  assert.ok(row, 'the row');
  assert.equal(row.sourceArtifact, 'src/v2/data/ephemeris-chunks/errors.json');
  assert.equal(row.sourceCommit, '512182d');
  assert.equal(row.label, 'Planet positions vs JPL Horizons');
  // A class would make the panel draw this row as one of its two worst cases.
  assert.equal(row.class, null);
  assert.equal(row.sourceValue, `bodies.${name}.maxKm ${largest.maxKm}`);
  assert.equal(row.value, `${(Math.ceil(largest.maxKm * 100) / 100).toFixed(2)} km`);
  assert.equal(row.format, 'largest difference, at Uranus (limit: 1 km)');
  assert.equal(name, 'uranus');
  const steps = Object.values(committed.bodies).map((body) => body.stepHours);
  assert.equal(row.solverConfig, `Stored at fixed steps of ${Math.min(...steps)} to ${Math.max(...steps)} hours, interpolated between them.`);
  assert.equal(row.measures, "Largest distance between Aster's interpolated position and JPL's own at the middle of any step, for the Sun, the Moon and the eight planets, 2026 to 2060");
  // The same list, from the same file, as the About paragraph above it.
  assert.equal(row.note, `By body, in km: ${positionErrorList(committed)}. The source file gives the date of each.`);
  assert.ok(PARAGRAPH.includes(positionErrorList(committed)));
});

test('without errors.json the page leaves the paragraph out', async () => {
  await withAboutPage('without-errors', (url) => (errorsUrl(url) ? { ok: false, status: 404 } : json(provenance)), (paragraphs) => {
    assert.ok(paragraphs.some((text) => text.startsWith('The trajectory solver is validated against poliastro')));
    assert.ok(!paragraphs.some((text) => text.startsWith('Planet positions come from')));
  });
});

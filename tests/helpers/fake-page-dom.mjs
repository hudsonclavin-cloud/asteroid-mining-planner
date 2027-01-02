// A stand-in browser for tests that mount a whole page with real Preact: elements with children, attributes and
// listeners, a worker that says it is ready and never answers, and a fetch that serves committed files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ephemerisChunkResponse } from './ephemeris-chunk-fetch.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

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
  get nodeValue() { return this.data; }
  set nodeValue(value) { this.data = String(value); }
}
const context2d = new Proxy({}, {
  get: (object, name) => (name in object ? object[name] : () => ({ addColorStop() {}, width: 0, data: [] })),
  set: (object, name, value) => { object[name] = value; return true; },
});
class FakeElement extends FakeNode {
  constructor(name) {
    super(1);
    this.localName = name;
    this.nodeName = name.toUpperCase();
    this.tagName = this.nodeName;
    this.attributes = new Map();
    this.listeners = new Map();
    this.style = { cssText: '', setProperty() {} };
    this.scrollTop = 0;
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
  addEventListener(type, handler) { this.listeners.set(type.toLowerCase(), { type, handler }); }
  removeEventListener(type) { this.listeners.delete(type.toLowerCase()); }
  click() {
    const listener = this.listeners.get('click');
    if (!listener) throw new Error(`no click listener on <${this.localName}>`);
    listener.handler.call(this, { type: listener.type, target: this, currentTarget: this, stopPropagation() {}, preventDefault() {} });
  }
  getContext() { return context2d; }
  toDataURL() { return 'data:,'; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 1440, height: 900 }; }
  get clientWidth() { return 1440; }
  get clientHeight() { return 900; }
}

/** Every element under (and including) a node that passes the test. */
export function elements(node, test, found = []) {
  if (node.nodeType === 1 && test(node)) found.push(node);
  for (const child of node.childNodes) elements(child, test, found);
  return found;
}

const FILES = [
  'tests/fixtures/v2/nea-catalog-slice9.json',
  'tests/fixtures/v2/lambert-screen-cache.json',
  'docs/tier-sizing-per-body.json',
];
const bytesOf = new Map(FILES.map((file) => [path.basename(file), fs.readFileSync(path.join(repoRoot, file))]));

/**
 * Puts a stand-in browser on globalThis for the life of the test file. `chunk(url)` may replace the answer for a
 * position file: return a response, a promise of one, or undefined for the committed file. `files` are further
 * committed files to serve, by path from the repository's root.
 */
export function installFakeBrowser({ search = '', chunk = () => undefined, files = [] } = {}) {
  for (const file of files) bytesOf.set(path.basename(file), fs.readFileSync(path.join(repoRoot, file)));
  const app = new FakeElement('div');
  const document = {
    nodeType: 9,
    head: new FakeElement('head'),
    body: new FakeElement('body'),
    createElement: (name) => new FakeElement(name),
    createElementNS: (_namespace, name) => new FakeElement(name),
    createTextNode: (data) => new FakeText(data),
    getElementById: (id) => (id === 'app' ? app : null),
    addEventListener() {},
    removeEventListener() {},
  };
  const fetch = async (input) => {
    const url = String(input);
    const chunkResponse = ephemerisChunkResponse(url);
    if (chunkResponse) return (await chunk(url)) ?? chunkResponse;
    const bytes = bytesOf.get(url.split('/').pop());
    if (!bytes) return { ok: false, status: 404, statusText: 'Not Found' };
    return {
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => JSON.parse(bytes.toString('utf8')),
      arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    };
  };
  class Worker {
    listeners = new Map();
    addEventListener(type, handler) { this.listeners.set(type, handler); }
    postMessage(message) {
      if (message.type === 'init') queueMicrotask(() => this.listeners.get('message')?.({ data: { type: 'ready' } }));
    }
    terminate() {}
  }
  const location = { search, pathname: '/v2/', hash: '', origin: 'http://localhost', href: `http://localhost/v2/${search}`, assign() {} };
  const history = { state: null, replaceState() {} };
  const window = {
    document, location, history, fetch, devicePixelRatio: 1, innerWidth: 1440, innerHeight: 900,
    addEventListener() {}, removeEventListener() {},
    setTimeout: (...args) => setTimeout(...args), clearTimeout: (timer) => clearTimeout(timer),
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  };
  Object.assign(globalThis, {
    document, window, location, history, fetch, Worker,
    Node: FakeNode, Element: FakeElement, HTMLElement: FakeElement, HTMLCanvasElement: FakeElement,
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    requestAnimationFrame: window.requestAnimationFrame,
    cancelAnimationFrame: window.cancelAnimationFrame,
  });
  return { app, document, element: (name) => new FakeElement(name) };
}

/** Waits until `ready()` is truthy, or fails after the time given. */
export async function until(ready, what, ms = 60_000) {
  const start = Date.now();
  while (!ready()) {
    if (Date.now() - start > ms) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

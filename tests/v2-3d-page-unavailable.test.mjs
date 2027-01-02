// The 3D page says why it cannot start (S21 3c). Until 2027-01-01 a missing or damaged data file left it blank.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { elements, installFakeBrowser, until } from './helpers/fake-page-dom.mjs';
import { runTsc } from './helpers/run-tsc.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-3d-page-unavailable');
const source = (...parts) => path.join(repoRoot, 'src', 'v2', ...parts);

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const tsc = runTsc([
  '--pretty', 'false', '--outDir', outDir, '--rootDir', source(),
  '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
  '--skipLibCheck', 'true',
  source('app', 'solar-system', 'main.ts'),
], { cwd: repoRoot, encoding: 'utf8' });
assert.equal(tsc.status, 0, tsc.stdout || tsc.stderr);

const mercury = path.join(repoRoot, 'src', 'v2', 'data', 'ephemeris-chunks', 'mercury-2026-2029.bin');
let answer = () => undefined;
const browser = installFakeBrowser({
  chunk: (url) => (url.endsWith('/mercury-2026-2029.bin') ? answer() : undefined),
  files: [
    'src/v2/data/horizons-jupiter-system-rolling.json',
    'src/v2/data/horizons-saturn-system-rolling.json',
    'src/v2/data/horizons-mars-system-rolling.json',
    'tests/fixtures/v2/star-catalog-tycho2-mag75.bin',
  ],
});

/** Opens the page afresh and returns what it shows once it has given up. */
async function open(tag, shows = /./) {
  browser.app.replaceChildren();
  const realError = console.error;
  console.error = () => {};
  try {
    await import(`${pathToFileURL(path.join(outDir, 'app', 'solar-system', 'main.js')).href}?${tag}`);
    await until(() => shows.test(browser.app.textContent), 'the page');
    return browser.app.textContent;
  } finally {
    console.error = realError;
  }
}

test('a missing planet file: the page names it and says what to do', async () => {
  answer = () => ({ ok: false, status: 404, statusText: 'Not Found' });
  assert.match(
    await open('missing'),
    /^3D page unavailable.*mercury-2026-2029\.bin.*404 Not Found\. Reload the page to try again\.$/,
  );
  assert.equal(elements(browser.app, (el) => el.getAttribute('role') === 'alert').length, 1);
  assert.equal(elements(browser.app, (el) => el.localName === 'canvas').length, 0);
});

test('a page that had begun to draw: the panel takes its place', async () => {
  answer = () => {
    const canvas = browser.element('canvas');
    const label = browser.element('div');
    label.textContent = 'half a page';
    browser.app.replaceChildren(canvas, label);
    return { ok: false, status: 404, statusText: 'Not Found' };
  };
  await open('half-drawn', /^3D page unavailable/);
  assert.equal(browser.app.childNodes.length, 1);
  assert.equal(elements(browser.app, (el) => el.localName === 'canvas').length, 0);
});

test('a damaged planet file: the page says it does not match', async () => {
  answer = () => {
    const bytes = new Uint8Array(fs.readFileSync(mercury));
    bytes[bytes.length - 1] ^= 0x01;
    return { ok: true, status: 200, statusText: 'OK', arrayBuffer: async () => bytes.buffer };
  };
  assert.match(
    await open('damaged'),
    /^3D page unavailable.*mercury-2026-2029\.bin.*does not match its manifest entry\. Reload the page to try again\.$/,
  );
});

// Last, because this load succeeds and a page keeps a good file.
test('no WebGL: the page says what it needs, and does not advise a reload', async () => {
  answer = () => undefined;
  const element = Object.getPrototypeOf(browser.app);
  const { getContext } = element;
  element.getContext = function (kind) { return /webgl/.test(kind) ? null : getContext.call(this, kind); };
  try {
    assert.equal(
      await open('no-webgl'),
      '3D page unavailableError creating WebGL context. The 3D page needs WebGL, which this browser could not start. The porkchop and Compare pages do not need it.',
    );
  } finally {
    element.getContext = getContext;
  }
});

// What a visitor is told when the porkchop cannot be computed (S21 3c, audit findings 3 and 5): the launch dates
// need more Earth data than there is (DEC-21-3), and the 3D page's "PC" button while loading, failed and busy.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { elements, installFakeBrowser, until } from './helpers/fake-page-dom.mjs';
import { runTsc } from './helpers/run-tsc.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-porkchop-states');
const source = (...parts) => path.join(repoRoot, 'src', 'v2', ...parts);

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const tsc = runTsc([
  '--pretty', 'false', '--outDir', outDir, '--rootDir', source(),
  '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
  '--skipLibCheck', 'true',
  source('app', 'porkchop', 'main.ts'), source('app', 'ui-overlay', 'overlay.ts'),
], { cwd: repoRoot, encoding: 'utf8' });
assert.equal(tsc.status, 0, tsc.stdout || tsc.stderr);

// An Earth series that ends at JD 2466154.5, 2040-01-01 00:00 TDB: 69 s before the grid's last departure. The
// loader cannot be asked for one, so the pages that need it are given this stand-in for their Earth source.
fs.writeFileSync(path.join(outDir, 'short-earth.js'), `
import { loadEarthLongWindowStates as whole } from './app/ephemeris/browser-ephemeris.js';
export async function loadEarthLongWindowStates() {
  return (await whole()).filter((state) => state.tdbSeconds <= (2466154.5 - 2451545) * 86400);
}
`);
function withShortEarth(relative, copy) {
  const compiled = fs.readFileSync(path.join(outDir, relative), 'utf8');
  assert.match(compiled, /'\.\.\/ephemeris\/browser-ephemeris\.js'/);
  const out = path.join(outDir, path.dirname(relative), copy);
  fs.writeFileSync(out, compiled.replace("'../ephemeris/browser-ephemeris.js'", "'../../short-earth.js'"));
  return pathToFileURL(out).href;
}

const REFUSAL = 'Earth position data runs from 2026-01-01 to 2040-01-01 (TDB). These launch dates need 2026-01-01 to 2040-01-02.';
const LOADING = 'Loading porkchop data';
const UNAVAILABLE = 'Porkchop unavailable: Earth position data did not load. Reload the page to try again.';

let earthAnswer = () => undefined;
const browser = installFakeBrowser({
  search: '?body=asteroid-99942',
  chunk: (url) => (url.includes('/earth-') ? earthAnswer() : undefined),
});
const load = (relative) => import(pathToFileURL(path.join(outDir, relative)).href);
const pcButtons = (mount) => elements(mount, (el) => el.localName === 'button' && el.textContent === 'PC');
const titleOf = (mount) => pcButtons(mount)[0]?.getAttribute('title');

/** Mounts the 3D page's overlay on its own element and waits for the catalog rows. */
async function mountOverlay(overlayHref) {
  const overlay = await import(overlayHref);
  const mount = browser.element('div');
  const dispose = overlay.mountPhaseCOverlay(mount);
  return { mount, dispose };
}

// These run in this order in one process: the failing loads come first, because a page keeps a good file.
test('the "PC" button says it is loading, then that the Earth data did not load', async () => {
  let fail;
  const held = new Promise((resolve) => { fail = () => resolve({ ok: false, status: 404, statusText: 'Not Found' }); });
  earthAnswer = () => held;
  const realError = console.error;
  console.error = () => {};
  const { mount, dispose } = await mountOverlay(pathToFileURL(path.join(outDir, 'app', 'ui-overlay', 'overlay.js')).href);
  try {
    await until(() => pcButtons(mount).length > 0, 'the catalog rows');
    assert.equal(titleOf(mount), LOADING);
    fail();
    await until(() => titleOf(mount) !== LOADING, 'the failed load');
    assert.equal(titleOf(mount), UNAVAILABLE);
  } finally {
    console.error = realError;
    dispose();
    earthAnswer = () => undefined;
  }
});

test('the button names the calculation when that is what did not start', async () => {
  const realWorker = globalThis.Worker;
  const realError = console.error;
  console.error = () => {};
  globalThis.Worker = class extends realWorker {
    postMessage(message) {
      if (message.type === 'init') {
        queueMicrotask(() => this.listeners.get('message')?.({ data: { type: 'error', reason: 'no worker here' } }));
      }
    }
  };
  const { mount, dispose } = await mountOverlay(`${pathToFileURL(path.join(outDir, 'app', 'ui-overlay', 'overlay.js')).href}?worker`);
  try {
    await until(() => pcButtons(mount).length > 0 && titleOf(mount) !== LOADING, 'the failed start');
    assert.equal(titleOf(mount), 'Porkchop unavailable: the grid calculation did not start. Reload the page to try again.');
  } finally {
    globalThis.Worker = realWorker;
    console.error = realError;
    dispose();
  }
});

test('the button says busy while a porkchop window is open, and the window asks for 00:00 UTC of its dates', async () => {
  const realWorker = globalThis.Worker;
  const asked = [];
  globalThis.Worker = class extends realWorker {
    postMessage(message) {
      if (message.type === 'compute-grid') asked.push(message.gridParams);
      super.postMessage(message);
    }
  };
  const { mount, dispose } = await mountOverlay(`${pathToFileURL(path.join(outDir, 'app', 'ui-overlay', 'overlay.js')).href}?good`);
  try {
    await until(() => titleOf(mount) === 'Open porkchop view', 'the porkchop client');
    pcButtons(mount)[0].click();
    await until(() => titleOf(mount) !== 'Open porkchop view', 'the window');
    assert.equal(titleOf(mount), 'Porkchop busy');
    await until(() => asked.length > 0, 'the request for a grid');
    // 2026-01-01 and 2040-01-01 at 00:00 are JD 2461041.5 and 2466154.5; TDB is 69.184 s ahead of UTC.
    assert.ok(Math.abs(asked[0].depStartJD - 2461041.5008007407) < 6e-9, String(asked[0].depStartJD));
    assert.ok(Math.abs(asked[0].depEndJD - 2466154.5008007407) < 6e-9, String(asked[0].depEndJD));
  } finally {
    globalThis.Worker = realWorker;
    dispose();
  }
});

test('the refusal counts whole days: data that starts at noon covers from the next day', async () => {
  const { earthSpanRefusal } = await load(path.join('porkchop', 'earth-span-refusal.js'));
  const at = (jd) => ({ tdbSeconds: (jd - 2451545) * 86400 });
  const grid = { depStartJD: 2461041.5008007407, depEndJD: 2466154.5008007407, nDep: 200 };
  // JD 2461042.0 is 2026-01-01 12:00 TDB, and JD 2466519.0 is 2040-12-30 12:00 TDB.
  assert.equal(
    earthSpanRefusal(grid, [at(2461042), at(2466519)]),
    'Earth position data runs from 2026-01-02 to 2040-12-30 (TDB). These launch dates need 2026-01-01 to 2040-01-02.',
  );
  assert.equal(earthSpanRefusal(grid, [at(2461041.5), at(2466519)]), null);
});

test('the porkchop window on the 3D page refuses launch dates the Earth data does not cover', async () => {
  const { mount, dispose } = await mountOverlay(withShortEarth(path.join('app', 'ui-overlay', 'overlay.js'), 'overlay-short.js'));
  try {
    await until(() => titleOf(mount) === 'Open porkchop view', 'the porkchop client');
    pcButtons(mount)[0].click();
    await until(() => /porkchop/i.test(mount.textContent) && /Porkchop view unavailable|M=0 porkchop/.test(mount.textContent), 'the window');
    assert.match(mount.textContent, /Porkchop view unavailable/);
    assert.ok(mount.textContent.includes(REFUSAL), mount.textContent.slice(-400));
    assert.equal(elements(mount, (el) => el.localName === 'canvas').length, 0);
  } finally {
    dispose();
  }
});

test('the porkchop page refuses launch dates the Earth data does not cover', async () => {
  await import(withShortEarth(path.join('app', 'porkchop', 'main.js'), 'main-short.js'));
  await until(() => !browser.app.textContent.includes('Loading dedicated porkchop view'), 'the page');
  assert.equal(browser.app.textContent, `Porkchop page unavailable${REFUSAL}`);
});

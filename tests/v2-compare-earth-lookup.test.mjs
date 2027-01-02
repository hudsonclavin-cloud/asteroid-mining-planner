// Compare reads the long Earth series by bisection, not by the linear lookup (S21 3c, audit finding 20), and its
// method line names what it reads. The test mounts the page for one body and counts the reads of the series.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { installFakeBrowser, until } from './helpers/fake-page-dom.mjs';
import { runTsc } from './helpers/run-tsc.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-compare-earth-lookup');
const source = (...parts) => path.join(repoRoot, 'src', 'v2', ...parts);

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const tsc = runTsc([
  '--pretty', 'false', '--outDir', outDir, '--rootDir', source(),
  '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
  '--skipLibCheck', 'true', source('app', 'compare', 'main.ts'),
], { cwd: repoRoot, encoding: 'utf8' });
assert.equal(tsc.status, 0, tsc.stdout || tsc.stderr);

// The page is given its real Earth series behind a counter of element reads.
fs.writeFileSync(path.join(outDir, 'counted-earth.js'), `
import { loadEarthLongWindowStates as real } from './app/ephemeris/browser-ephemeris.js';
export async function loadEarthLongWindowStates() {
  return new Proxy(await real(), {
    get(series, name) {
      if (typeof name === 'string' && name >= '0' && name <= '9999') globalThis.__asterEarthReads += 1;
      return Reflect.get(series, name);
    },
  });
}
`);
// The page's search is the real one, with the launch window it was asked for written down.
fs.writeFileSync(path.join(outDir, 'noted-search.js'), `
export * from './porkchop/compare-data.js';
import { computeCompareData as real } from './porkchop/compare-data.js';
export function computeCompareData(bodies, params, ...rest) {
  globalThis.__asterCompareWindow = { first: params.depStartJdTdb, last: params.depEndJdTdb };
  return real(bodies, params, ...rest);
}
`);
globalThis.__asterEarthReads = 0;
const page = path.join(outDir, 'app', 'compare', 'main.js');
const compiled = fs.readFileSync(page, 'utf8');
assert.match(compiled, /'\.\.\/ephemeris\/browser-ephemeris\.js'/);
assert.match(compiled, /'\.\.\/\.\.\/porkchop\/compare-data\.js'/);
fs.writeFileSync(page, compiled
  .replace("'../ephemeris/browser-ephemeris.js'", "'../../counted-earth.js'")
  .replace("'../../porkchop/compare-data.js'", "'../../noted-search.js'"));

const browser = installFakeBrowser({ search: '?bodies=asteroid-99942' });

test('Compare looks Earth up without walking the series, and names the positions it reads', async () => {
  await import(pathToFileURL(page).href);
  await until(() => browser.app.textContent.includes('Departure window'), 'the table', 120_000);
  assert.ok(
    browser.app.textContent.includes('Ephemeris \u2014 JPL Horizons Earth positions, covering JD 2461041.5 to 2466519.5 (TDB).'),
    'the method line',
  );
  // 731 departures and the paired return, each at most 14 probes of 5,479 samples by bisection. The linear lookup
  // reads about half the series each time: millions of reads.
  assert.ok(globalThis.__asterEarthReads > 731, `the counter saw ${globalThis.__asterEarthReads} reads`);
  assert.ok(globalThis.__asterEarthReads < 600_000, `${globalThis.__asterEarthReads} reads of the Earth series`);
});

test('Compare searches from 00:00 UTC of its first launch date to 00:00 UTC of its last', () => {
  // 2026-01-01 and 2040-01-01 at 00:00 are JD 2461041.5 and 2466154.5; TDB is 69.184 s ahead of UTC.
  const { first, last } = globalThis.__asterCompareWindow;
  assert.ok(Math.abs(first - 2461041.5008007407) < 6e-9, String(first));
  assert.ok(Math.abs(last - 2466154.5008007407) < 6e-9, String(last));
});

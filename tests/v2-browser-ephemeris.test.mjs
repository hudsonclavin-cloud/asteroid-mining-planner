// The pages' own Earth source and their one date conversion (S21 3c, audit findings 2, 6, 7 and 11).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ephemerisChunkResponse } from './helpers/ephemeris-chunk-fetch.mjs';
import { runTsc } from './helpers/run-tsc.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-browser-ephemeris');
const source = (...parts) => path.join(repoRoot, 'src', 'v2', ...parts);

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const tsc = runTsc([
  '--pretty', 'false', '--outDir', outDir, '--rootDir', source(),
  '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
  '--skipLibCheck', 'true',
  source('app', 'ephemeris', 'browser-ephemeris.ts'), source('boundary', 'utc-date-to-jd-tdb.ts'),
], { cwd: repoRoot, encoding: 'utf8' });
assert.equal(tsc.status, 0, tsc.stdout || tsc.stderr);
const load = (relative) => import(pathToFileURL(path.join(outDir, relative)).href);

// One fetch function for the whole file, as a page has one. `damaged` names a file the server has wrong for now.
let damaged = null;
const asked = [];
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input) => {
  const url = String(input);
  asked.push(url.split('/').pop());
  const response = ephemerisChunkResponse(url);
  assert.ok(response, `unexpected fetch ${url}`);
  if (damaged === null || !url.endsWith(`/${damaged}`)) return response;
  const bytes = new Uint8Array(await response.arrayBuffer());
  bytes[bytes.length - 1] ^= 0x01;
  return { ...response, arrayBuffer: async () => bytes.buffer };
};
test.after(() => { globalThis.fetch = originalFetch; });

const pages = await load('app/ephemeris/browser-ephemeris.js');

test('the pages refuse a damaged Earth file, and get the good one at the next try', async () => {
  damaged = 'earth-2030-2039.bin';
  await assert.rejects(pages.loadEarthLongWindowStates(), /does not match its manifest entry/);
  damaged = null;
  await assert.doesNotReject(pages.loadEarthLongWindowStates());
  assert.equal(asked.filter((name) => name === 'earth-2030-2039.bin').length, 2, 'the damaged file was fetched again');
  assert.equal(asked.filter((name) => name === 'earth-2026-2029.bin').length, 1, 'a good file is not fetched twice');
  assert.equal(asked.filter((name) => name === 'manifest.json').length, 1);
});

test('what the pages read as Earth is Earth in the 2026-2040 file, value for value', async () => {
  const { ingestSlice2Fixture } = await load('boundary/horizons.js');
  const fixture = JSON.parse(fs.readFileSync(source('data', 'horizons-inner-solar-system-2026-2040.json'), 'utf8'));
  const expected = ingestSlice2Fixture(fixture).earth.map((sample) => sample.state);
  const states = await pages.loadEarthLongWindowStates();
  assert.equal(states.length, expected.length);
  // Counted, not deep-compared: a diff of two 5,479-state series takes minutes to print.
  const differing = expected.filter((state, i) => JSON.stringify(state) !== JSON.stringify(states[i]));
  assert.equal(differing.length, 0, `${differing.length} of ${expected.length} states differ from the file's Earth`);
});

test('a UTC date is 00:00 UTC of that date plus 69.184 s, as a Julian date (TDB)', async () => {
  const { utcDateToJdTdb } = await load('boundary/utc-date-to-jd-tdb.js');
  // 2026-01-01 00:00 is JD 2461041.5, and 69.184 s is 0.000800740... day. Half a millisecond is 6e-9 day.
  assert.ok(Math.abs(utcDateToJdTdb('2026-01-01') - 2461041.5008007407) < 6e-9, String(utcDateToJdTdb('2026-01-01')));
  assert.ok(Math.abs(utcDateToJdTdb('2040-01-01') - 2466154.5008007407) < 6e-9, String(utcDateToJdTdb('2040-01-01')));
  assert.throws(() => utcDateToJdTdb('not a date'), /Invalid UTC date/);
});

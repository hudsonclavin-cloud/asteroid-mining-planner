// The chunk generator (Slice 21): it reads the committed raw JPL answers itself, checks each file's hashes, joins the
// yearly files, and writes the same bytes every time. The frame the loader gives each body is pinned here, because
// the origin the generator writes decides it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import test, { after } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';
import { BODIES, buildChunks, joinFiles } from '../tools/ephemeris-chunks/build-chunks.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-ephemeris-generator');
const night = path.join(repoRoot, 'tools', 'slice21-research', 'night-1224', 'WS1');
const rawDir = path.join(night, 'raw');
const pullManifest = path.join(night, 'pull-manifest.tsv');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'aster-chunks-'));
after(() => fs.rmSync(work, { recursive: true, force: true }));

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const tsc = runTsc(
  [
    '--pretty', 'false',
    '--outDir', outDir,
    '--rootDir', path.join(repoRoot, 'src', 'v2'),
    '--module', 'NodeNext',
    '--target', 'ES2020',
    '--moduleResolution', 'NodeNext',
    '--isolatedModules', 'true',
    '--skipLibCheck', 'true',
    path.join(repoRoot, 'src', 'v2', 'boundary', 'ephemeris-chunks.ts'),
  ],
  { cwd: repoRoot, encoding: 'utf8' },
);
assert.equal(tsc.status, 0, tsc.stdout || tsc.stderr);
const load = (relative) => import(pathToFileURL(path.join(outDir, relative)).href);
const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

const first = path.join(work, 'first');
buildChunks(rawDir, pullManifest, first);

test('two runs write the same .bin files and the same manifest, with LF line ends and no backslash', () => {
  const second = path.join(work, 'second');
  buildChunks(rawDir, pullManifest, second);
  const names = fs.readdirSync(first).filter((name) => name !== 'PROVENANCE.json').sort();
  assert.deepEqual(fs.readdirSync(second).filter((name) => name !== 'PROVENANCE.json').sort(), names);
  assert.equal(names.filter((name) => name.endsWith('.bin')).length, 40);
  for (const name of names) {
    assert.ok(fs.readFileSync(path.join(first, name)).equals(fs.readFileSync(path.join(second, name))), `${name} differs`);
  }
  for (const name of ['manifest.json', 'PROVENANCE.json']) {
    const text = fs.readFileSync(path.join(first, name), 'utf8');
    assert.ok(!text.includes('\r'), `${name}: CR`);
    assert.ok(!text.includes('\\\\'), `${name}: backslash`);
  }
  const provenance = JSON.parse(fs.readFileSync(path.join(first, 'PROVENANCE.json'), 'utf8'));
  assert.equal(provenance.inputs.length, 113); // the pull manifest and 112 answers
  for (const input of provenance.inputs) {
    assert.ok(!path.isAbsolute(input.file), input.file);
    assert.equal(sha256(fs.readFileSync(path.join(repoRoot, input.file))), input.sha256, input.file);
  }
});

test('the frame of all ten bodies, as the loader serves them', async () => {
  const chunks = await load('boundary/ephemeris-chunks.js');
  const core = await load('core/index.js');
  const loader = chunks.createEphemerisChunkLoader({
    loadManifest: async () => JSON.parse(fs.readFileSync(path.join(first, 'manifest.json'), 'utf8')),
    loadChunk: async (file) => new Uint8Array(fs.readFileSync(path.join(first, file))),
  });
  const frames = {};
  // The Sun is stored relative to the barycentre (S21 3c, audit finding 4): no reader gets it as a state.
  await assert.rejects(loader.loadBodyStates('sun', 2461041.5, 2461043.5), (error) => {
    assert.equal(error.refusal?.reason, 'barycentric-origin');
    return true;
  });
  for (const { name } of BODIES.filter((body) => body.name !== 'sun')) {
    const states = await loader.loadBodyStates(name, 2461041.5, 2461043.5);
    frames[name] = [...new Set(states.map((state) => state.frame))].join();
  }
  const helio = core.FRAME_HELIO_J2000_ICRF;
  assert.deepEqual(frames, {
    mercury: helio, venus: helio, earth: helio, moon: core.FRAME_GCRS_EARTH,
    mars: helio, jupiter: helio, saturn: helio, uranus: helio, neptune: helio,
  });
});

/** A folder with the Sun's answer only, and a pull manifest whose hashes the caller may set. */
function sunOnly(name, stored, hashes) {
  const dir = path.join(work, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'full_sun_2026-2060_1d.txt.gz'), stored);
  const [head, ...rows] = fs.readFileSync(pullManifest, 'utf8').split('\n');
  const columns = head.split('\t');
  const cells = rows.find((row) => row.startsWith('full_sun_')).split('\t');
  for (const [column, value] of Object.entries(hashes)) cells[columns.indexOf(column)] = value;
  const manifestFile = path.join(dir, 'pull-manifest.tsv');
  fs.writeFileSync(manifestFile, `${head}\n${cells.join('\t')}\n`);
  return [dir, manifestFile];
}

test('an answer whose bytes differ from the pull manifest is refused before it is parsed, and nothing is written', () => {
  const original = fs.readFileSync(path.join(rawDir, 'full_sun_2026-2060_1d.txt.gz'));
  const text = zlib.gunzipSync(original).toString('utf8');
  const altered = zlib.gzipSync(text.replace('2461041.500000000', '2461041.500000001'));
  const out = path.join(work, 'refused');
  // The stored file is not the one the manifest names.
  assert.throws(() => buildChunks(...sunOnly('bad-file', altered, {}), out), /sha256 of the file differs/);
  // The file's hash is right, the answer's hash is not.
  assert.throws(() => buildChunks(...sunOnly('bad-text', altered, { sha256_gz: sha256(altered) }), out), /sha256 of the answer differs/);
  assert.equal(fs.existsSync(out), false);
});

test('an answer requested for another center is refused', () => {
  const stored = fs.readFileSync(path.join(rawDir, 'full_sun_2026-2060_1d.txt.gz'));
  const row = fs.readFileSync(pullManifest, 'utf8').split('\n').find((line) => line.startsWith('full_sun_')).split('\t');
  const otherUrl = row[1].replace('CENTER=%40ssb', 'CENTER=%40sun');
  assert.throws(() => buildChunks(...sunOnly('bad-center', stored, { url: otherUrl }), path.join(work, 'refused-center')), /expected 10 @ssb/);
});

test('yearly files join on the day they share, and stop when they disagree there', () => {
  const record = (jd, x) => [jd, x, 2, 3, 4, 5, 6];
  const early = { id: 'a', records: [record(1.5, 10), record(2.5, 11)] };
  const late = { id: 'b', records: [record(2.5, 11), record(3.5, 12)] };
  assert.deepEqual(joinFiles([late, early], 'body').map((r) => r[0]), [1.5, 2.5, 3.5]);
  const disagreeing = { id: 'c', records: [record(2.5, 11.000000001), record(3.5, 12)] };
  assert.throws(() => joinFiles([early, disagreeing], 'body'), /disagree at the day they share/);
  const gap = { id: 'd', records: [record(3.5, 12)] };
  assert.throws(() => joinFiles([early, gap], 'body'), /does not start on the day/);
});

test('the regenerated files are the committed ones, byte for byte', () => {
  const committed = path.join(repoRoot, 'src', 'v2', 'data', 'ephemeris-chunks');
  const names = fs.readdirSync(first).filter((name) => name !== 'PROVENANCE.json').sort();
  assert.equal(names.filter((name) => name.endsWith('.bin')).length, 40);
  for (const name of names) {
    assert.ok(fs.readFileSync(path.join(first, name)).equals(fs.readFileSync(path.join(committed, name))), `${name} differs`);
  }
});

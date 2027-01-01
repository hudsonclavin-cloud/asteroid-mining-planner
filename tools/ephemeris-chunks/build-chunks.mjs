// node tools/ephemeris-chunks/build-chunks.mjs <raw folder> <pull-manifest.tsv> [out folder]
// Writes <out>/<body>-<span>.bin, manifest.json and PROVENANCE.json (out: src/v2/data/ephemeris-chunks).
// Input: the raw JPL Horizons answers as they were stored, <raw folder>/<id>.txt.gz, one vectors table each
// (km, km/s, TDB), and the pull's manifest, which names each answer, its request URL and its sha256 (of the file
// and of its decompressed text). Both hashes are checked before anything is parsed. The yearly files of a body are
// joined here, and two files that disagree at the day they share stop the run. No intermediate file is written.
// The encoding is documented in src/v2/boundary/ephemeris-chunks.ts, which holds the decoder.
// Run from a clean committed state; the output is generated and never edited by hand.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const defaultOut = path.join(repoRoot, 'src', 'v2', 'data', 'ephemeris-chunks');

/**
 * The ten bodies, in the order the product lists them. targetId, center and origin are spelled as the six-body
 * fixture spells them. The origin decides the frame the loader gives the states: with a wrong origin the Moon
 * silently becomes a heliocentric body.
 */
export const BODIES = [
  { name: 'sun', targetId: '10', center: '@ssb', origin: 'ssb', stepDays: 1 },
  { name: 'mercury', targetId: '199', center: '@sun', origin: 'heliocentric', stepDays: 0.25 },
  { name: 'venus', targetId: '299', center: '@sun', origin: 'heliocentric', stepDays: 1 },
  { name: 'earth', targetId: '399', center: '@sun', origin: 'heliocentric', stepDays: 1 },
  { name: 'moon', targetId: '301', center: '500@399', origin: 'geocentric', stepDays: 0.5 },
  { name: 'mars', targetId: '499', center: '@sun', origin: 'heliocentric', stepDays: 1 },
  { name: 'jupiter', targetId: '599', center: '@sun', origin: 'heliocentric', stepDays: 0.25 },
  { name: 'saturn', targetId: '699', center: '@sun', origin: 'heliocentric', stepDays: 1 },
  { name: 'uranus', targetId: '799', center: '@sun', origin: 'heliocentric', stepDays: 1 },
  { name: 'neptune', targetId: '899', center: '@sun', origin: 'heliocentric', stepDays: 1 },
];

// Spans by decade. Each chunk includes both end nodes; neighbours share one node.
export const SPANS = [
  { key: '2026-2029', startJd: 2461041.5, endJd: 2462502.5 }, // 2026-01-01 .. 2030-01-01 TDB
  { key: '2030-2039', startJd: 2462502.5, endJd: 2466154.5 }, // 2030-01-01 .. 2040-01-01
  { key: '2040-2049', startJd: 2466154.5, endJd: 2469807.5 }, // 2040-01-01 .. 2050-01-01
  { key: '2050-2060', startJd: 2469807.5, endJd: 2473824.5 }, // 2050-01-01 .. 2060-12-31, the data's last node
];
const MAGIC = 0x31565341;
const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

export function readPullManifest(file) {
  const [head, ...lines] = fs.readFileSync(file, 'utf8').split('\n').filter((line) => line.trim() !== '');
  const columns = head.split('\t');
  for (const name of ['id', 'url', 'sha256', 'sha256_gz']) {
    if (!columns.includes(name)) throw new Error(`${file}: no column '${name}'`);
  }
  return lines.map((line) => Object.fromEntries(line.replace(/\r$/, '').split('\t').map((value, i) => [columns[i], value])));
}

/** The records of one Horizons answer (JSON layout), [jdTdb, x, y, z, vx, vy, vz], numbers as Horizons printed them. */
export function parseVectors(text, label) {
  const result = JSON.parse(text).result;
  const from = result.indexOf('$$SOE');
  const to = result.indexOf('$$EOE');
  if (from < 0 || to < from) throw new Error(`${label}: no $$SOE .. $$EOE block`);
  const lines = result.slice(from + 5, to).split('\n').filter((line) => line.trim() !== '');
  if (lines.length === 0 || lines.length % 3 !== 0) throw new Error(`${label}: the vectors block is not three lines per record`);
  const number = '\\s*(\\S+)';
  const position = new RegExp(`^\\s*X =${number}\\s+Y =${number}\\s+Z =${number}\\s*$`);
  const velocity = new RegExp(`^\\s*VX=${number}\\s+VY=${number}\\s+VZ=${number}\\s*$`);
  const records = [];
  for (let i = 0; i < lines.length; i += 3) {
    const jd = /^(\d+\.\d+) = /.exec(lines[i]);
    const p = position.exec(lines[i + 1]);
    const v = velocity.exec(lines[i + 2]);
    if (!jd || !p || !v) throw new Error(`${label}: record ${i / 3} is not a vectors record`);
    const record = [jd[1], p[1], p[2], p[3], v[1], v[2], v[3]].map(Number);
    if (!record.every(Number.isFinite)) throw new Error(`${label}: record ${i / 3} holds a value that is not a number`);
    records.push(record);
  }
  return records;
}

/** Joins the files of one body. Neighbouring files share one day, and must give it the same values. */
export function joinFiles(parts, label) {
  const sorted = [...parts].sort((a, b) => a.records[0][0] - b.records[0][0]);
  const joined = [...sorted[0].records];
  for (const part of sorted.slice(1)) {
    const last = joined[joined.length - 1];
    const first = part.records[0];
    if (first[0] !== last[0]) throw new Error(`${label}: ${part.id} does not start on the day the file before it ends`);
    if (!first.every((value, i) => Object.is(value, last[i]))) {
      throw new Error(`${label}: ${part.id} and the file before it disagree at the day they share (JD ${first[0]})`);
    }
    for (let i = 1; i < part.records.length; i += 1) joined.push(part.records[i]);
  }
  return joined;
}

/** Reads, hash-checks, parses and joins one body's answers. Returns its records and the input files used. */
function readBody(body, rawDir, rows) {
  const mine = rows.filter((row) => row.id.startsWith(`full_${body.name}_`));
  if (mine.length === 0) throw new Error(`${body.name}: no file in the pull manifest`);
  const inputs = [];
  const parts = mine.map((row) => {
    const url = new URL(row.url);
    // The request itself must be for this target from this center, or the labels written below would be wrong.
    if (url.searchParams.get('COMMAND') !== body.targetId || url.searchParams.get('CENTER') !== body.center) {
      throw new Error(`${row.id}: the request was COMMAND=${url.searchParams.get('COMMAND')} CENTER=${url.searchParams.get('CENTER')}, expected ${body.targetId} ${body.center}`);
    }
    const file = path.join(rawDir, `${row.id}.txt.gz`);
    const stored = fs.readFileSync(file);
    if (sha256(stored) !== row.sha256_gz) throw new Error(`${row.id}: sha256 of the file differs from the pull manifest`);
    const text = zlib.gunzipSync(stored);
    if (sha256(text) !== row.sha256) throw new Error(`${row.id}: sha256 of the answer differs from the pull manifest`);
    inputs.push({ file: path.relative(repoRoot, file).split(path.sep).join('/'), sha256: row.sha256_gz });
    return { id: row.id, records: parseVectors(text.toString('utf8'), row.id) };
  });
  return { records: joinFiles(parts, body.name), inputs };
}

export function encodeChunk(records) {
  const count = records.length;
  const header = Buffer.alloc(32);
  header.writeUInt32LE(MAGIC, 0);
  header.writeUInt32LE(count, 4);
  header.writeDoubleLE(records[0][0], 8);
  header.writeDoubleLE(records[1][0] - records[0][0], 16);
  header.writeUInt32LE(6, 24);
  header.writeUInt32LE(4, 28);
  const body = Buffer.alloc(count * 48);
  let out = 0;
  for (let column = 0; column < 6; column += 1) {
    const values = new Float64Array(count);
    for (let i = 0; i < count; i += 1) values[i] = records[i][column + 1];
    const words = new BigUint64Array(values.buffer);
    const deltas = new BigUint64Array(count);
    let previous = 0n;
    for (let i = 0; i < count; i += 1) {
      deltas[i] = BigInt.asUintN(64, words[i] - previous);
      previous = words[i];
    }
    const bytes = new Uint8Array(deltas.buffer);
    for (let byteIndex = 7; byteIndex >= 0; byteIndex -= 1) {
      for (let i = 0; i < count; i += 1) {
        body[out] = bytes[i * 8 + byteIndex];
        out += 1;
      }
    }
  }
  return Buffer.concat([header, body]);
}

const git = (...args) => execFileSync('git', ['-C', repoRoot, ...args], { encoding: 'utf8' }).trim();

export function buildChunks(rawDir, pullManifestFile, outDir = defaultOut) {
  // Read before anything is written: is the working tree exactly what the commit holds?
  const outRelative = path.relative(repoRoot, outDir).split(path.sep).join('/');
  const exclude = outRelative.startsWith('..') ? [] : [`:!${outRelative}`];
  const cleanBefore = git('status', '--porcelain', '--', '.', ...exclude) === '';
  const rows = readPullManifest(pullManifestFile);

  const manifest = {
    source: 'NASA/JPL Horizons API',
    frame: 'ICRF/J2000',
    timeScale: 'TDB',
    units: { position: 'km', velocity: 'km/s', time: 'TDB Julian Date' },
    encoding: 'float64-columns-delta-shuffled-v1',
    spans: SPANS,
    bodies: {},
  };
  const inputs = [{ file: path.relative(repoRoot, pullManifestFile).split(path.sep).join('/'), sha256: sha256(fs.readFileSync(pullManifestFile)) }];
  const files = [];
  for (const body of BODIES) {
    const read = readBody(body, rawDir, rows);
    inputs.push(...read.inputs);
    const { records } = read;
    for (let i = 1; i < records.length; i += 1) {
      if (records[i][0] !== records[0][0] + i * body.stepDays) throw new Error(`${body.name}: record ${i} is off the ${body.stepDays} d time grid`);
    }
    const chunks = {};
    for (const span of SPANS) {
      const part = records.filter((record) => record[0] >= span.startJd && record[0] <= span.endJd);
      if (part.length === 0 || part[0][0] !== span.startJd || part[part.length - 1][0] !== span.endJd) {
        throw new Error(`${body.name} ${span.key}: the data does not reach the span's end nodes`);
      }
      const bytes = encodeChunk(part);
      const file = `${body.name}-${span.key}.bin`;
      files.push({ file, bytes });
      chunks[span.key] = { file, records: part.length, bytes: bytes.length, sha256: sha256(bytes) };
    }
    manifest.bodies[body.name] = { targetId: body.targetId, center: body.center, origin: body.origin, stepDays: body.stepDays, chunks };
  }

  // Everything was read and checked; only now is the output touched. Other files in the folder stay.
  fs.mkdirSync(outDir, { recursive: true });
  for (const name of fs.readdirSync(outDir)) {
    if (name.endsWith('.bin')) fs.rmSync(path.join(outDir, name));
  }
  for (const { file, bytes } of files) fs.writeFileSync(path.join(outDir, file), bytes);
  fs.writeFileSync(path.join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  fs.writeFileSync(path.join(outDir, 'PROVENANCE.json'), `${JSON.stringify({
    generator: 'tools/ephemeris-chunks/build-chunks.mjs',
    commit: git('rev-parse', 'HEAD'),
    cleanTree: cleanBefore,
    node: process.version,
    host: `${os.hostname()} ${os.platform()} ${os.release()}`,
    generatedAtUtc: new Date().toISOString(),
    inputs,
  }, null, 2)}\n`);
  return manifest;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [rawDir, pullManifestFile, outDir] = process.argv.slice(2);
  if (!rawDir || !pullManifestFile) {
    console.error('usage: node tools/ephemeris-chunks/build-chunks.mjs <raw folder> <pull-manifest.tsv> [out folder]');
    process.exit(2);
  }
  const out = outDir ? path.resolve(outDir) : defaultOut;
  const manifest = buildChunks(path.resolve(rawDir), path.resolve(pullManifestFile), out);
  console.log(`wrote ${Object.keys(manifest.bodies).length} bodies x ${SPANS.length} spans to ${path.relative(repoRoot, out) || '.'}`);
}

// S21-NIGHT-A (2026-12-24), WS1: copy of tools/slice21-research/longrun-1219/WS1/scripts/fetcher.mjs.
// Changed from the 1219 copy (dispatch WS1 step 1 and "Rules for every JPL request"):
//   - output location: raw bodies go to WS1/raw/<id>.txt.gz in the repository (1219: $HOME store, lost);
//   - raw-saving step: the bytes as received are hashed (sha256) before any parsing, then written with
//     deterministic gzip (level 9, mtime 0, OS byte forced to 3 so the .gz does not depend on the host);
//     the .gz is decompressed again at once and its sha256 must equal the raw sha256;
//   - the manifest row holds id, url, utc, status, bytes, sha256 (raw), sha256_gz, seconds, attempt, ok, note;
//   - retries follow the dispatch rule (HTTP 429/503 or a network failure: doubling wait from 15 s, capped
//     at 5 min; five refusals in a row throw TripwireA). Any other failure (another HTTP status, a JSON
//     `error`, the caller's validator) is not retried: it throws ItemFailed, recorded in the manifest.
//   - WS1_ROOT (env) points every path at a throwaway copy, for the WS1 step 4 control.
// The Horizons parameters, bodies, User-Agent, 1.1 s minimum gap and the parser are unchanged.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const UA = 'aster-mission-planner (+https://github.com/hudsonclavin-cloud/asteroid-mining-planner)';
export const BASE = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const MIN_GAP_MS = 1100;
const BACKOFF0_MS = 15_000;
const BACKOFF_MAX_MS = 300_000;
const MAX_REFUSALS = 5;
const here = path.dirname(fileURLToPath(import.meta.url));
export const WS1_ROOT = process.env.WS1_ROOT ? path.resolve(process.env.WS1_ROOT) : path.resolve(here, '..');
const STORE_RAW = path.join(WS1_ROOT, 'raw');
fs.mkdirSync(STORE_RAW, { recursive: true });

// Parameters copied from tools/slice21-research/night-1210/w3/fetch.mjs (url()); only START, STOP
// and STEP vary. COMMAND/CENTER per body as W3's BODIES table and the committed fixture.
export const BODIES = [
  { name: 'sun', command: '10', center: '@ssb' },
  { name: 'mercury', command: '199', center: '@sun' },
  { name: 'venus', command: '299', center: '@sun' },
  { name: 'earth', command: '399', center: '@sun' },
  { name: 'moon', command: '301', center: '500@399' },
  { name: 'mars', command: '499', center: '@sun' },
  { name: 'jupiter', command: '599', center: '@sun' },
  { name: 'saturn', command: '699', center: '@sun' },
  { name: 'uranus', command: '799', center: '@sun' },
  { name: 'neptune', command: '899', center: '@sun' },
];
export function horizonsUrl(body, start, stop, step) {
  const p = { format: 'json', COMMAND: body.command, CENTER: body.center, EPHEM_TYPE: 'VECTORS', REF_SYSTEM: 'ICRF', REF_PLANE: 'FRAME', TIME_TYPE: 'TDB', OUT_UNITS: 'KM-S', VEC_TABLE: '2', START_TIME: start, STOP_TIME: stop, STEP_SIZE: step };
  return `${BASE}?${new URLSearchParams(p).toString()}`;
}

export class TripwireA extends Error {}
export class ItemFailed extends Error {}
let last = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');

export function rawPath(id) { return path.join(STORE_RAW, `${id}.txt.gz`); }
// Deterministic gzip: zlib level 9; Node writes mtime 0 and no name; byte 9 (OS) is set to 3.
export function gzipDeterministic(buf) {
  const g = zlib.gzipSync(buf, { level: 9 });
  if (g.readUInt32LE(4) !== 0 || g[3] !== 0) throw new Error('gzip header not deterministic (mtime/flags)');
  g[9] = 3;
  return g;
}
export function readRaw(id) { return zlib.gunzipSync(fs.readFileSync(rawPath(id))); }
export function readJson(id) { return JSON.parse(readRaw(id).toString('utf8')); }

const HEADER = 'id\turl\tutc\tstatus\tbytes\tsha256\tsha256_gz\tseconds\tattempt\tok\tnote\n';
// Saves the bytes as received: sha256 first, then the deterministic .gz, then a read-back check.
function saveRaw(file, buf) {
  const rawSha = sha256(buf);
  const gz = gzipDeterministic(buf);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, gz);
  const back = zlib.gunzipSync(fs.readFileSync(file));
  if (sha256(back) !== rawSha) throw new Error(`read-back sha256 mismatch for ${file}`);
  return { rawSha, gzSha: sha256(gz) };
}

// manifestPath: TSV with the header above. Returns the parsed JSON of the accepted response.
export async function fetchHorizons(id, url, manifestPath, validate = () => null) {
  if (!fs.existsSync(manifestPath)) fs.writeFileSync(manifestPath, HEADER);
  let refusals = 0, delay = BACKOFF0_MS;
  for (let attempt = 1; ; attempt++) {
    const wait = last + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    const utc = new Date().toISOString();
    const t0 = performance.now();
    last = Date.now();
    let status = 0, buf = Buffer.alloc(0), note = '';
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      status = res.status;
      buf = Buffer.from(await res.arrayBuffer());
    } catch (e) { note = 'network: ' + String(e.cause?.code || e.cause?.message || e.message); }
    const seconds = ((performance.now() - t0) / 1000).toFixed(3);
    last = Date.now();
    let rawSha = sha256(buf), gzSha = '';
    if (buf.length) {
      const file = status === 200 && !note ? rawPath(id) : path.join(STORE_RAW, 'failed', `${id}.a${attempt}.txt.gz`);
      ({ rawSha, gzSha } = saveRaw(file, buf));
    }
    let ok = false, retryable = false, json = null;
    if (note) retryable = true;
    else if (status === 429 || status === 503) { retryable = true; note = `HTTP ${status}: ` + buf.toString('utf8').slice(0, 200).replace(/\s+/g, ' '); }
    else if (status !== 200) note = `HTTP ${status}: ` + buf.toString('utf8').slice(0, 200).replace(/\s+/g, ' ');
    else {
      try { json = JSON.parse(buf.toString('utf8')); } catch (e) { note = 'json parse: ' + e.message; }
      if (json && json.error) note = 'horizons error: ' + String(json.error).slice(0, 200).replace(/\s+/g, ' ');
      if (json && !json.error) { const v = validate(json); if (v) note = 'validate: ' + v; else ok = true; }
    }
    fs.appendFileSync(manifestPath, [id, url, utc, status, buf.length, rawSha, gzSha, seconds, attempt, ok ? 'yes' : 'no', note].join('\t') + '\n');
    if (ok) return { id, url, utc, status, bytes: buf.length, sha256: rawSha, sha256Gz: gzSha, seconds: Number(seconds), json };
    if (!retryable) throw new ItemFailed(`${id}: ${note}`);
    refusals++;
    if (refusals >= MAX_REFUSALS) throw new TripwireA(`tripwire (a): ${id} refused ${refusals} times in a row; see ${manifestPath}`);
    await sleep(delay);
    delay = Math.min(delay * 2, BACKOFF_MAX_MS);
  }
}

// Parser: the regexes of parseSamples in tools/slice10-research/extend-horizons-fixture.mjs:61-97,
// copied verbatim, so each value is Number(<text>) exactly as the committed generator reads it.
export function parseSamples(resultText) {
  const startIndex = resultText.indexOf('$$SOE');
  const endIndex = resultText.indexOf('$$EOE');
  if (startIndex < 0 || endIndex < 0 || endIndex <= startIndex) throw new Error('Horizons response did not contain a $$SOE/$$EOE vectors block');
  const block = resultText.slice(startIndex + 5, endIndex).trim();
  const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
  const samples = [];
  for (let i = 0; i < lines.length; i += 3) {
    const timeLine = lines[i], positionLine = lines[i + 1], velocityLine = lines[i + 2];
    if (!timeLine || !positionLine || !velocityLine) throw new Error(`Unexpected Horizons vectors block shape near line index ${i}`);
    const jdMatch = timeLine.match(/^([0-9.]+)\s*=\s*A\.D\.\s*(.+?)\s*TDB$/);
    const positionMatch = positionLine.match(/^X\s*=\s*([+-]?\d+(?:\.\d+)?E[+-]?\d+)\s+Y\s*=\s*([+-]?\d+(?:\.\d+)?E[+-]?\d+)\s+Z\s*=\s*([+-]?\d+(?:\.\d+)?E[+-]?\d+)$/i);
    const velocityMatch = velocityLine.match(/^VX\s*=\s*([+-]?\d+(?:\.\d+)?E[+-]?\d+)\s+VY\s*=\s*([+-]?\d+(?:\.\d+)?E[+-]?\d+)\s+VZ\s*=\s*([+-]?\d+(?:\.\d+)?E[+-]?\d+)$/i);
    if (!jdMatch || !positionMatch || !velocityMatch) throw new Error(`Unable to parse Horizons sample near line index ${i}`);
    samples.push([Number(jdMatch[1]), Number(positionMatch[1]), Number(positionMatch[2]), Number(positionMatch[3]), Number(velocityMatch[1]), Number(velocityMatch[2]), Number(velocityMatch[3])]);
  }
  return samples;
}

// Ephemeris source lines from the response header ("Target body name: ... {source: X}", "Center body name: ... {source: Y}").
export function ephemSources(resultText) {
  const t = resultText.match(/Target body name:.*\{source:\s*([^}]+)\}/);
  const c = resultText.match(/Center body name:.*\{source:\s*([^}]+)\}/);
  return { target: t ? t[1].trim() : '?', center: c ? c[1].trim() : '?' };
}

// Run xmas-1225, WS2: the ONE sequential JPL fetcher of this run (dispatch rule 7.7, LOCK-2, LOCK-12).
// Rules reused from tools/slice21-research/longrun-1219/WS1/scripts/fetcher.mjs:
//   - one request at a time (callers await), at least 1.1 s between requests;
//   - on any error (network, HTTP != 200, an error text from Horizons, or the caller's validator rejecting the
//     body) wait 60 s and retry once; a second failure throws TripwireA (the item is parked, not routed around);
//   - the raw body is written to the store BEFORE any parsing; one manifest row per attempt.
// Added for this run:
//   - User-Agent carries the package version (LOCK-12);
//   - the raw body is stored gzip-compressed; sha256 is of the body as received;
//   - the data block between $$SOE and $$EOE is hashed too (two pulls of the same data never hash equal as a
//     whole, because each response carries a generation time);
//   - every attempt is appended to the run's ledger (<store>/jpl/ledger.tsv); the ledger is the count held
//     against the run's ceiling of 1,000 JPL requests, and the fetcher refuses to send past REQUEST_CEILING.
// Never called from a page or a browser.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

export const STORE = process.env.XMAS_STORE ?? '/root/aster-xmas-1225-A';
export const UA = 'aster-mission-planner/0.1.0 (+https://github.com/hudsonclavin-cloud/asteroid-mining-planner)';
export const BASE = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const MIN_GAP_MS = 1100;
const BACKOFF_MS = 60_000;
const REQUEST_CEILING = 900;
const RAW = path.join(STORE, 'jpl', 'raw');
const LEDGER = path.join(STORE, 'jpl', 'ledger.tsv');
fs.mkdirSync(RAW, { recursive: true });

// COMMAND and CENTER per body: the table of the 2026-12-19 fetcher, which matches the committed fixture's
// targetId and center for its six bodies.
export const BODIES = [
  { name: 'sun', command: '10', center: '@ssb', origin: 'ssb' },
  { name: 'mercury', command: '199', center: '@sun', origin: 'heliocentric' },
  { name: 'venus', command: '299', center: '@sun', origin: 'heliocentric' },
  { name: 'earth', command: '399', center: '@sun', origin: 'heliocentric' },
  { name: 'moon', command: '301', center: '500@399', origin: 'geocentric' },
  { name: 'mars', command: '499', center: '@sun', origin: 'heliocentric' },
  { name: 'jupiter', command: '599', center: '@sun', origin: 'heliocentric' },
  { name: 'saturn', command: '699', center: '@sun', origin: 'heliocentric' },
  { name: 'uranus', command: '799', center: '@sun', origin: 'heliocentric' },
  { name: 'neptune', command: '899', center: '@sun', origin: 'heliocentric' },
];
// LOCK-5 steps in hours.
export const STEP_HOURS = { sun: 24, mercury: 6, venus: 24, earth: 24, moon: 12, mars: 24, jupiter: 6, saturn: 24, uranus: 24, neptune: 24 };

const VECTOR_PARAMS = { EPHEM_TYPE: 'VECTORS', REF_SYSTEM: 'ICRF', REF_PLANE: 'FRAME', TIME_TYPE: 'TDB', OUT_UNITS: 'KM-S', VEC_TABLE: '2' };
// The stored grid: the request of the 2026-12-19 run, parameter for parameter (format=json).
export function horizonsUrl(body, start, stop, step) {
  const p = { format: 'json', COMMAND: body.command, CENTER: body.center, ...VECTOR_PARAMS, START_TIME: start, STOP_TIME: stop, STEP_SIZE: step };
  return `${BASE}?${new URLSearchParams(p).toString()}`;
}
// The independent check: same physical quantity, another envelope and layout (plain text, comma-separated rows),
// so that it is read by other code than the stored grid.
export function horizonsCsvUrl(body, start, stop, step) {
  const p = { format: 'text', COMMAND: `'${body.command}'`, CENTER: `'${body.center}'`, ...VECTOR_PARAMS, CSV_FORMAT: 'YES', START_TIME: `'${start}'`, STOP_TIME: `'${stop}'`, STEP_SIZE: `'${step}'` };
  return `${BASE}?${new URLSearchParams(p).toString()}`;
}

export class TripwireA extends Error {}
let last = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

export function ledgerCount() {
  if (!fs.existsSync(LEDGER)) return 0;
  return fs.readFileSync(LEDGER, 'utf8').split('\n').filter((l) => /^\d+\t/.test(l)).length;
}
export function dataBlock(text) {
  const a = text.indexOf('$$SOE'); const b = text.indexOf('$$EOE');
  return a >= 0 && b > a ? text.slice(a + 5, b) : null;
}
export function rawPath(id, ext) { return path.join(RAW, `${id}.${ext}.gz`); }
export function readRaw(id, ext) { return zlib.gunzipSync(fs.readFileSync(rawPath(id, ext))).toString('utf8'); }

export const MANIFEST_HEADER = 'id\turl\tutc\tstatus\tbytes\tsha256\tsha256_data_block\tattempt\tok\tnote\n';
// kind: 'json' (the Horizons JSON envelope; the vectors text is in .result) or 'text'.
// validate(vectorsText) returns null when the body is acceptable, else a reason.
export async function fetchJpl({ id, url, kind, manifestPath, purpose, validate = () => null }) {
  if (!fs.existsSync(manifestPath)) fs.writeFileSync(manifestPath, MANIFEST_HEADER);
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const sent = ledgerCount();
    if (sent >= REQUEST_CEILING) throw new TripwireA(`request ceiling: ${sent} JPL requests already in the ledger`);
    const wait = last + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    const utc = new Date().toISOString();
    last = Date.now();
    let status = 0; let buf = Buffer.alloc(0); let note = '';
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      status = res.status;
      buf = Buffer.from(await res.arrayBuffer());
    } catch (e) { note = `network: ${String(e.cause?.message || e.message)}`; }
    last = Date.now();
    fs.appendFileSync(LEDGER, [sent + 1, utc, url, status, purpose].join('\t') + '\n');
    const ext = kind === 'json' ? 'json' : 'txt';
    if (buf.length) fs.writeFileSync(rawPath(id, ext), zlib.gzipSync(buf, { level: 9 }));
    let ok = false; let text = null;
    if (!note) {
      if (status !== 200) note = `HTTP ${status}: ${buf.toString('utf8').slice(0, 200).replace(/\s+/g, ' ')}`;
      else {
        const body = buf.toString('utf8');
        if (kind === 'json') {
          let j = null;
          try { j = JSON.parse(body); } catch (e) { note = `json parse: ${e.message}`; }
          if (j && j.error) note = `horizons error: ${String(j.error).slice(0, 200).replace(/\s+/g, ' ')}`;
          if (j && !j.error) text = String(j.result ?? '');
        } else text = body;
        if (text !== null && !note) {
          if (dataBlock(text) === null) note = `no $$SOE/$$EOE block: ${text.slice(0, 160).replace(/\s+/g, ' ')}`;
          else { const v = validate(text); if (v) note = `validate: ${v}`; else ok = true; }
        }
      }
    }
    const block = text !== null ? dataBlock(text) : null;
    fs.appendFileSync(manifestPath, [id, url, utc, status, buf.length, sha(buf), block !== null ? sha(Buffer.from(block, 'utf8')) : '', attempt, ok ? 'yes' : 'no', note].join('\t') + '\n');
    if (ok) return { id, url, utc, status, bytes: buf.length, text };
    if (attempt === 1) await sleep(BACKOFF_MS);
  }
  throw new TripwireA(`tripwire (a): ${id} failed twice; see ${manifestPath}`);
}

// Parser of the stored grid: the three regular expressions of parseSamples in
// tools/slice10-research/extend-horizons-fixture.mjs, as carried by the 2026-12-19 fetcher, so that each value is
// Number(<printed text>) exactly as the committed generator reads it. Record: [jdTdb, x, y, z, vx, vy, vz], km, km/s.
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

// Reader of the independent check (CSV_FORMAT=YES): one row per epoch,
//   JDTDB, Calendar Date (TDB), X, Y, Z, VX, VY, VZ,
// Written for this run; shares no code with parseSamples.
export function parseCsvVectors(text) {
  const block = dataBlock(text);
  if (block === null) throw new Error('no data block');
  const rows = [];
  for (const line of block.split('\n')) {
    if (line.trim() === '') continue;
    const cells = line.split(',').map((c) => c.trim());
    if (cells.length < 8) throw new Error(`short CSV row: ${line.slice(0, 80)}`);
    const numbers = [cells[0], cells[2], cells[3], cells[4], cells[5], cells[6], cells[7]].map(Number);
    if (!numbers.every(Number.isFinite)) throw new Error(`non-numeric CSV row: ${line.slice(0, 80)}`);
    rows.push({ jdTdb: numbers[0], calendar: cells[1], km: numbers.slice(1, 4), kmPerS: numbers.slice(4, 7) });
  }
  return rows;
}

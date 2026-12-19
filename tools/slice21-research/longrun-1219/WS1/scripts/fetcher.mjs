// S21 longrun 1219, WS1: the one sequential JPL fetcher (INV-040; dispatch "Standing rules").
// Every Horizons request of this run goes through fetchHorizons(). Rules enforced here:
//   - one request at a time (callers await), at most one request per second (MIN_GAP_MS);
//   - User-Agent exactly as the dispatch gives it;
//   - on any error (network, HTTP != 200, JSON `error`, or the caller's validator rejecting the
//     body) wait 60 s and retry once; a second failure throws TripwireA (dispatch tripwire (a));
//   - raw bytes are written to the store before any parsing, and the manifest row records
//     URL, UTC request time, HTTP status, bytes and sha256 of the bytes as received (INV-040 (b)).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const UA = 'aster-mission-planner (+https://github.com/hudsonclavin-cloud/asteroid-mining-planner)';
export const BASE = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const MIN_GAP_MS = 1100;
const BACKOFF_MS = 60_000;
const STORE_RAW = path.join(process.env.HOME, 's21-longrun-1219-store', 'ws1', 'raw');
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
let last = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function rawPath(id) { return path.join(STORE_RAW, `${id}.json`); }

// manifestPath: TSV with header id url utc status bytes sha256 attempt ok note
export async function fetchHorizons(id, url, manifestPath, validate = () => null) {
  if (!fs.existsSync(manifestPath)) fs.writeFileSync(manifestPath, 'id\turl\tutc\tstatus\tbytes\tsha256\tattempt\tok\tnote\n');
  for (let attempt = 1; attempt <= 2; attempt++) {
    const wait = last + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    const utc = new Date().toISOString();
    last = Date.now();
    let status = 0, buf = Buffer.alloc(0), note = '';
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      status = res.status;
      buf = Buffer.from(await res.arrayBuffer());
    } catch (e) { note = 'network: ' + String(e.cause?.message || e.message); }
    last = Date.now();
    const sha = crypto.createHash('sha256').update(buf).digest('hex');
    if (buf.length) fs.writeFileSync(rawPath(id), buf);
    let ok = false;
    if (!note) {
      if (status !== 200) note = `HTTP ${status}: ` + buf.toString('utf8').slice(0, 200).replace(/\s+/g, ' ');
      else {
        let j = null;
        try { j = JSON.parse(buf.toString('utf8')); } catch (e) { note = 'json parse: ' + e.message; }
        if (j && j.error) note = 'horizons error: ' + String(j.error).slice(0, 200).replace(/\s+/g, ' ');
        if (j && !j.error) { const v = validate(j); if (v) note = 'validate: ' + v; else ok = true; }
      }
    }
    fs.appendFileSync(manifestPath, [id, url, utc, status, buf.length, sha, attempt, ok ? 'yes' : 'no', note].join('\t') + '\n');
    if (ok) return { id, url, utc, status, bytes: buf.length, sha256: sha, json: JSON.parse(buf.toString('utf8')) };
    if (attempt === 1) await sleep(BACKOFF_MS);
  }
  throw new TripwireA(`tripwire (a): ${id} failed twice; see ${manifestPath}`);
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

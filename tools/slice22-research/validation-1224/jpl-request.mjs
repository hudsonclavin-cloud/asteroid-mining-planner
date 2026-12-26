// S21-NIGHT-A (2026-12-24), WS2: the one JPL request path of the validation pipeline.
// Same rules as tools/slice21-research/night-1224/WS1/scripts/fetcher.mjs (dispatch "Rules for every JPL request"):
//   - one request at a time (callers await), at least 1.1 s between requests;
//   - the application User-Agent of the committed S21 fetchers (no personal email);
//   - HTTP 429/503 or a network failure: wait and retry, doubling from 15 s, capped at 5 min; five refusals in
//     a row throw TripwireA (dispatch tripwire (a));
//   - every response is hashed (sha256) as received, before any parsing, and stored as raw/<id>.txt.gz with
//     deterministic gzip (level 9, mtime 0, OS byte 3); the .gz is read back and must hash to the raw sha256;
//   - manifest row: id, url, utc, status, bytes, sha256, sha256_gz, seconds, attempt, ok, note.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

export const UA = 'aster-mission-planner (+https://github.com/hudsonclavin-cloud/asteroid-mining-planner)';
export const HORIZONS = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const MIN_GAP_MS = 1100;
const BACKOFF0_MS = 15_000;
const BACKOFF_MAX_MS = 300_000;
const MAX_REFUSALS = 5;
export class TripwireA extends Error {}
let last = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
export function gzipDeterministic(buf) {
  const g = zlib.gzipSync(buf, { level: 9 });
  if (g.readUInt32LE(4) !== 0 || g[3] !== 0) throw new Error('gzip header not deterministic (mtime/flags)');
  g[9] = 3;
  return g;
}
const HEADER = 'id\turl\tutc\tstatus\tbytes\tsha256\tsha256_gz\tseconds\tattempt\tok\tnote\n';

export function makeStore(rawDir, manifestPath) {
  fs.mkdirSync(rawDir, { recursive: true });
  if (!fs.existsSync(manifestPath)) fs.writeFileSync(manifestPath, HEADER);
  const rawPath = (id) => path.join(rawDir, `${id}.txt.gz`);
  const readRaw = (id) => zlib.gunzipSync(fs.readFileSync(rawPath(id)));
  function save(file, buf) {
    const rawSha = sha256(buf);
    const gz = gzipDeterministic(buf);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, gz);
    if (sha256(zlib.gunzipSync(fs.readFileSync(file))) !== rawSha) throw new Error(`read-back sha256 mismatch for ${file}`);
    return { rawSha, gzSha: sha256(gz) };
  }
  // Returns { status, buf, json, ... } for the first response that is not a refusal. HTTP 200 responses are
  // stored as raw/<id>.txt.gz; others under raw/failed/. The caller judges the content.
  async function get(id, url) {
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
      if (buf.length) ({ rawSha, gzSha } = save(status === 200 && !note ? rawPath(id) : path.join(rawDir, 'failed', `${id}.a${attempt}.txt.gz`), buf));
      const refused = Boolean(note) || status === 429 || status === 503;
      let json = null;
      if (!refused && status === 200) { try { json = JSON.parse(buf.toString('utf8')); } catch (e) { note = 'json parse: ' + e.message; } }
      if (!note && status !== 200) note = `HTTP ${status}: ` + buf.toString('utf8').slice(0, 200).replace(/\s+/g, ' ');
      if (refused && !note.startsWith('network')) note = `HTTP ${status} (refusal): ` + buf.toString('utf8').slice(0, 160).replace(/\s+/g, ' ');
      if (json && json.error) note = 'horizons error: ' + String(json.error).slice(0, 200).replace(/\s+/g, ' ');
      const ok = !refused && status === 200 && json && !json.error;
      fs.appendFileSync(manifestPath, [id, url, utc, status, buf.length, rawSha, gzSha, seconds, attempt, ok ? 'yes' : 'no', note].join('\t') + '\n');
      if (!refused) return { id, url, utc, status, bytes: buf.length, sha256: rawSha, sha256Gz: gzSha, seconds: Number(seconds), json, note, ok };
      refusals++;
      if (refusals >= MAX_REFUSALS) throw new TripwireA(`tripwire (a): ${id} refused ${refusals} times in a row`);
      await sleep(delay);
      delay = Math.min(delay * 2, BACKOFF_MAX_MS);
    }
  }
  return { rawPath, readRaw, get };
}

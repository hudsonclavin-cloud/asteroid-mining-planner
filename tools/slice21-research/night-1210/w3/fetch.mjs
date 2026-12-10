// W3 fetcher: resumable. Request parameters copied from tools/slice10-research/extend-horizons-fixture.mjs:31-47.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const STORE = 'C:/Users/hudso/s21-night-store/W3/raw';
const ROWS = path.join(here, 'manifest-rows.jsonl');
const LOG = path.join(here, 'LOG.md');
const BASE = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const BODIES = [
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (s) => fs.appendFileSync(LOG, `- ${new Date().toISOString()} ${s}\n`);
function url(body, start, stop) {
  const p = { format: 'json', COMMAND: body.command, CENTER: body.center, EPHEM_TYPE: 'VECTORS', REF_SYSTEM: 'ICRF', REF_PLANE: 'FRAME', TIME_TYPE: 'TDB', OUT_UNITS: 'KM-S', VEC_TABLE: '2', START_TIME: start, STOP_TIME: stop, STEP_SIZE: '1d' };
  return `${BASE}?${new URLSearchParams(p).toString()}`;
}
const done = new Set();
if (fs.existsSync(ROWS)) for (const l of fs.readFileSync(ROWS, 'utf8').split('\n').filter(Boolean)) { const r = JSON.parse(l); if (r.ok) done.add(r.id); }

async function req(id, u) {
  if (done.has(id)) return;
  let attempt = 0, rec;
  while (attempt < 3) {
    attempt++;
    const t = new Date().toISOString();
    try {
      const res = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (research)' } });
      const buf = Buffer.from(await res.arrayBuffer());
      const sha = crypto.createHash('sha256').update(buf).digest('hex');
      fs.writeFileSync(path.join(STORE, `${id}.json`), buf);
      rec = { id, url: u, utc: t, status: res.status, bytes: buf.length, sha256: sha, attempt, ok: res.status === 200 };
      if (res.status === 200) {
        try { const j = JSON.parse(buf.toString('utf8')); if (j.error) { rec.ok = false; rec.error = String(j.error).slice(0, 300); } } catch (e) { rec.ok = false; rec.error = 'json parse: ' + e.message; }
      } else { rec.error = buf.toString('utf8').slice(0, 300); }
      if (rec.ok) break;
    } catch (e) {
      rec = { id, url: u, utc: t, status: 0, bytes: 0, sha256: '', attempt, ok: false, error: String(e.message || e) };
    }
    fs.appendFileSync(ROWS, JSON.stringify(rec) + '\n');
    if (attempt < 3) await sleep(500 * 2 ** (attempt - 1));
    rec = null;
  }
  if (rec) fs.appendFileSync(ROWS, JSON.stringify(rec) + '\n');
  else fs.appendFileSync(ROWS, JSON.stringify({ id, url: u, ok: false, final: 'three attempts failed' }) + '\n');
  await sleep(1500);
}

const mode = process.argv[2];
if (mode === 'earth-single') {
  const b = BODIES.find((x) => x.name === 'earth');
  await req('earth_single_2026-2060', url(b, '2026-01-01', '2060-12-31'));
  log('earth single-request done');
} else {
  for (const b of BODIES) {
    for (let y = 2026; y <= 2060; y++) {
      await req(`${b.name}_${y}`, url(b, `${y}-01-01`, `${y}-12-31`));
    }
    log(`${b.name} all years attempted`);
  }
  log('ALL CHUNKS ATTEMPTED');
}

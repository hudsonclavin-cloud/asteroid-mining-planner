// node pull-all.mjs            (run from anywhere; XMAS_STORE names the store, default /root/aster-xmas-1225-A)
// The two pulls of WS2, one request at a time through fetcher.mjs, in this order:
//   A. the stored grid 2026-01-01 00:00 .. 2060-12-31 00:00 TDB at the LOCK-5 steps: the plan of the 2026-12-19
//      full pull (112 requests: one per 1 d body, one per year for the 6 h and 12 h bodies);
//   B. the independent check: every interval MIDPOINT of that grid (epochs offset by half a step), asked for in
//      plain-text CSV layout (112 requests). A census, not a sample: every lunar perigee, every Mercury
//      perihelion and every phase of Jupiter about its barycentre in 2026-2060 is in it.
// A request already marked ok in its manifest is not sent again, so the script can be resumed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BODIES, STEP_HOURS, horizonsUrl, horizonsCsvUrl, fetchJpl, parseSamples, parseCsvVectors, TripwireA, ledgerCount } from './fetcher.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const GRID_MANIFEST = path.join(here, '..', 'pull-manifest.tsv');
export const MIDPOINT_MANIFEST = path.join(here, '..', 'midpoint-manifest.tsv');
const stepLabel = (h) => (h % 24 === 0 ? `${h / 24}d` : `${h}h`);
const days = (a, b) => (Date.UTC(...b) - Date.UTC(...a)) / 86400000;
const pad = (n) => String(n).padStart(2, '0');

export function gridPlan() {
  const reqs = [];
  for (const body of BODIES) {
    const h = STEP_HOURS[body.name];
    if (h === 24) reqs.push({ id: `full_${body.name}_2026-2060_${stepLabel(h)}`, body, start: '2026-01-01', stop: '2060-12-31', step: stepLabel(h), rows: days([2026, 0, 1], [2060, 11, 31]) + 1 });
    else for (let y = 2026; y <= 2060; y += 1) {
      const d = y === 2060 ? days([2060, 0, 1], [2060, 11, 31]) : days([y, 0, 1], [y + 1, 0, 1]);
      reqs.push({ id: `full_${body.name}_${y}_${stepLabel(h)}`, body, start: `${y}-01-01`, stop: y === 2060 ? '2060-12-31' : `${y + 1}-01-01`, step: stepLabel(h), rows: d * (24 / h) + 1 });
    }
  }
  return reqs;
}
export function midpointPlan() {
  const reqs = [];
  for (const body of BODIES) {
    const h = STEP_HOURS[body.name];
    const half = `${pad(h / 2)}:00`;
    if (h === 24) reqs.push({ id: `mid_${body.name}_2026-2060_${stepLabel(h)}`, body, start: `2026-01-01 ${half}`, stop: `2060-12-30 ${half}`, step: stepLabel(h), rows: days([2026, 0, 1], [2060, 11, 31]) });
    else for (let y = 2026; y <= 2060; y += 1) {
      const d = y === 2060 ? days([2060, 0, 1], [2060, 11, 31]) : days([y, 0, 1], [y + 1, 0, 1]);
      reqs.push({ id: `mid_${body.name}_${y}_${stepLabel(h)}`, body, start: `${y}-01-01 ${half}`, stop: y === 2060 ? '2060-12-31' : `${y + 1}-01-01`, step: stepLabel(h), rows: d * (24 / h) });
    }
  }
  return reqs;
}
export function okIds(manifestPath) {
  const done = new Set();
  if (fs.existsSync(manifestPath)) for (const line of fs.readFileSync(manifestPath, 'utf8').split('\n').slice(1)) { const c = line.split('\t'); if (c[8] === 'yes') done.add(c[0]); }
  return done;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    let done = okIds(GRID_MANIFEST);
    for (const r of gridPlan()) {
      if (done.has(r.id)) continue;
      await fetchJpl({ id: r.id, url: horizonsUrl(r.body, r.start, r.stop, r.step), kind: 'json', manifestPath: GRID_MANIFEST, purpose: 'ws2-grid',
        validate: (text) => { const n = parseSamples(text).length; return n === r.rows ? null : `rows ${n} != ${r.rows}`; } });
      console.log(new Date().toISOString(), 'ok', r.id, 'ledger', ledgerCount());
    }
    console.log('GRID PULL DONE');
    done = okIds(MIDPOINT_MANIFEST);
    for (const r of midpointPlan()) {
      if (done.has(r.id)) continue;
      await fetchJpl({ id: r.id, url: horizonsCsvUrl(r.body, r.start, r.stop, r.step), kind: 'text', manifestPath: MIDPOINT_MANIFEST, purpose: 'ws2-midpoints',
        validate: (text) => { const n = parseCsvVectors(text).length; return n === r.rows ? null : `rows ${n} != ${r.rows}`; } });
      console.log(new Date().toISOString(), 'ok', r.id, 'ledger', ledgerCount());
    }
    console.log('MIDPOINT PULL DONE');
  } catch (e) { if (e instanceof TripwireA) { console.log('TRIPWIRE', e.message); process.exit(3); } throw e; }
}

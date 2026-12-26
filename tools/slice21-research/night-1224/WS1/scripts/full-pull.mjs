// WS1 step 5: full pull 2026-01-01 00:00 .. 2060-12-31 00:00 TDB at the chosen steps.
// Single request where W3 verified the size (1 d, 12,784 rows, 2.77 MB); for the sub-day bodies, one request per
// year (START <y>-01-01, STOP <y+1>-01-01, so each chunk's last row duplicates the next chunk's first row: the
// duplicate must be identical and is the seam check; the 2060 chunk stops at 2060-12-31).
// Splitting is by year for any body whose single response would exceed 12,784 rows (W3's largest verified
// request; Mercury and Jupiter would also exceed the dispatch's ~9 MB).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BODIES, horizonsUrl, fetchHorizons, parseSamples, TripwireA, ItemFailed, WS1_ROOT } from './fetcher.mjs';
// S21-NIGHT-A copy: manifest under WS1_ROOT; ok is column 10 of the new manifest layout; ItemFailed parks the run.
const MANIFEST = path.join(WS1_ROOT, 'pull-manifest.tsv');
export const PULL_STEP_H = { sun: 24, mercury: 6, venus: 24, earth: 24, moon: 12, mars: 24, jupiter: 6, saturn: 24, uranus: 24, neptune: 24 };
const stepLabel = (h) => (h % 24 === 0 ? `${h / 24}d` : `${h}h`);
const days = (a, b) => (Date.UTC(...b) - Date.UTC(...a)) / 86400000;
export function plan() {
  const reqs = [];
  for (const b of BODIES) {
    const h = PULL_STEP_H[b.name];
    if (h === 24) reqs.push({ id: `full_${b.name}_2026-2060_${stepLabel(h)}`, body: b, start: '2026-01-01', stop: '2060-12-31', step: stepLabel(h), rows: days([2026, 0, 1], [2060, 11, 31]) + 1 });
    else for (let y = 2026; y <= 2060; y++) {
      const stop = y === 2060 ? '2060-12-31' : `${y + 1}-01-01`;
      const d = y === 2060 ? days([2060, 0, 1], [2060, 11, 31]) : days([y, 0, 1], [y + 1, 0, 1]);
      reqs.push({ id: `full_${b.name}_${y}_${stepLabel(h)}`, body: b, start: `${y}-01-01`, stop, step: stepLabel(h), rows: d * (24 / h) + 1 });
    }
  }
  return reqs;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const done = new Set();
  if (fs.existsSync(MANIFEST)) for (const l of fs.readFileSync(MANIFEST, 'utf8').split('\n').slice(1)) { const c = l.split('\t'); if (c[9] === 'yes') done.add(c[0]); }
  try {
    for (const r of plan()) {
      if (done.has(r.id)) continue;
      await fetchHorizons(r.id, horizonsUrl(r.body, r.start, r.stop, r.step), MANIFEST, (j) => {
        const s = parseSamples(j.result);
        return s.length === r.rows ? null : `rows ${s.length} != ${r.rows}`;
      });
      console.log(new Date().toISOString(), 'ok', r.id);
    }
    console.log('FULL PULL DONE');
  } catch (e) { if (e instanceof TripwireA || e instanceof ItemFailed) { console.log('TRIPWIRE', e.message); process.exit(3); } throw e; }
}

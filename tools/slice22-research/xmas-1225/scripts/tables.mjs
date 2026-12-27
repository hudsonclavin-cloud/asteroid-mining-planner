// tables.mjs --repo <clone> --out <folder with errors-by-epoch.tsv>
// WS6 step 4, from the per-epoch table: Apophis around 2029-04-13, every body with a close approach in the
// window, and how long each body stays within 1e3, 1e4 and 1e5 km of JPL, per rung. Recomputes nothing.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, loadTruth, jdToIso } from './lib.mjs';
const args = parseArgs(process.argv.slice(2)); const out = path.resolve(args.out); const { bodies } = loadTruth(path.resolve(args.repo));
const rows = fs.readFileSync(path.join(out, 'errors-by-epoch.tsv'), 'utf8').trim().split('\n').map((l) => l.split('\t')); const head = rows.shift();
const rungCols = head.map((h, i) => ({ h, i })).filter((x) => x.h.startsWith('error_km_rung'));
const by = new Map(); for (const r of rows) { if (!by.has(r[0])) by.set(r[0], []); by.get(r[0]).push(r); }
const jdOf = (r) => Number(r[2]);
// ---- every close approach in the fixture (JPL's close-approach table, under 0.1 au)
const ca = [['body', 'band', 'approach_tdb', 'relative_to', 'distance_km', 'relative_speed_km_s', 'rung', 'last_sample_before', 'km_before', 'first_sample_after', 'km_after', 'km_one_year_after', 'km_at_last_sample', 'max_km_before_the_approach', 'max_km_after_it'].join('\t')];
for (const b of bodies) {
  const series = by.get(b.key); if (!series) continue;
  for (const a of b.closeApproaches) {
    const iBefore = series.findLastIndex((r) => jdOf(r) <= a.jdTdb); const iAfter = iBefore + 1; const iYear = series.findIndex((r) => jdOf(r) >= a.jdTdb + 365.25);
    for (const c of rungCols) {
      const v = (i) => (i >= 0 && i < series.length ? Number(series[i][c.i]) : NaN);
      let mb = 0; let ma = 0; for (let i = 0; i < series.length; i += 1) { const x = v(i); if (i <= iBefore) mb = Math.max(mb, x); else ma = Math.max(ma, x); }
      ca.push([b.key, b.band, a.calendarDate, a.relativeTo, a.distKm.toFixed(0), a.vRelKmS.toFixed(2), c.h.replace('error_km_', ''), iBefore >= 0 ? series[iBefore][3] : '', iBefore >= 0 ? v(iBefore).toFixed(3) : '', iAfter < series.length ? series[iAfter][3] : 'after the window', iAfter < series.length ? v(iAfter).toFixed(3) : '', iYear >= 0 ? v(iYear).toFixed(3) : 'after the window', v(series.length - 1).toFixed(3), mb.toFixed(3), iAfter < series.length ? ma.toFixed(3) : ''].join('\t'));
    }
  }
}
fs.writeFileSync(path.join(out, 'close-approaches.tsv'), ca.join('\n') + '\n');
// ---- Apophis through 2029-04-13
const ap = by.get('99942'); const iPre = ap.findIndex((r) => r[3] === '2029-04-12');
const apo = [['rung', 'max_km_2026-01-01_to_2029-04-12', 'km_at_2027-01-07_(1_year)', 'km_at_2029-04-12', 'km_at_2029-04-19', 'km_at_2030-04-18', 'km_at_2034-04-13', 'max_km_whole_window', 'max_at', 'km_at_last_sample'].join('\t')];
const find = (d) => ap.findIndex((r) => r[3] >= d);
for (const c of rungCols) {
  let pre = 0; let mx = 0; let mi = 0; ap.forEach((r, i) => { const x = Number(r[c.i]); if (i <= iPre) pre = Math.max(pre, x); if (x > mx) { mx = x; mi = i; } });
  apo.push([c.h.replace('error_km_', ''), pre.toFixed(3), Number(ap[52][c.i]).toFixed(3), ap[iPre][c.i], ap[iPre + 1][c.i], ap[find('2030-04-18')][c.i], ap[find('2034-04-13')][c.i], mx.toFixed(3), ap[mi][3], ap[ap.length - 1][c.i]].join('\t'));
}
fs.writeFileSync(path.join(out, 'apophis.tsv'), apo.join('\n') + '\n');
// ---- how long within a distance
const tw = [['body', 'band', 'rung', 'years_within_1e3_km', 'years_within_1e4_km', 'years_within_1e5_km', 'first_date_over_1e3_km', 'first_date_over_1e4_km', 'first_date_over_1e5_km'].join('\t')];
const span = (jdOf(rows[rows.length - 1]) - jdOf(rows[0])) / 365.25;
for (const b of bodies) { const series = by.get(b.key); if (!series) continue; for (const c of rungCols) {
  const first = (t) => series.findIndex((r) => Number(r[c.i]) > t); const y = (i) => (i < 0 ? `whole window (${span.toFixed(2)})` : Number(series[i][4]).toFixed(2)); const d = (i) => (i < 0 ? 'never' : series[i][3]);
  const a = first(1e3); const b4 = first(1e4); const b5 = first(1e5);
  tw.push([b.key, b.band, c.h.replace('error_km_', ''), y(a), y(b4), y(b5), d(a), d(b4), d(b5)].join('\t'));
} }
fs.writeFileSync(path.join(out, 'years-within.tsv'), tw.join('\n') + '\n');
console.log(`close approaches: ${ca.length - 1} rows; apophis: ${apo.length - 1} rows; years-within: ${tw.length - 1} rows`);
console.log(apo.map((l) => l.split('\t').join(' | ')).join('\n'));

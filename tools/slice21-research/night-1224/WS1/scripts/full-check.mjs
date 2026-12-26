// WS1 step 5 checks + step 6 bytes. Reads the raw bodies from the store (written by fetcher.mjs, hashed as received).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { BODIES, parseSamples, readJson, ephemSources, WS1_ROOT } from './fetcher.mjs';
// S21-NIGHT-A copy: raw bodies read from WS1_ROOT/raw/<id>.txt.gz (readJson); outputs written under WS1_ROOT.
import { plan, PULL_STEP_H } from './full-pull.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, '..', '..', '..', '..', '..');
const STORE = WS1_ROOT;
const JD0 = 2461041.5; // 2026-01-01 00:00 TDB
const JD1 = 2473824.5; // 2060-12-31 00:00 TDB
const reqs = plan();
const byBody = {};
const checkRows = [['id', 'rows', 'expected_rows', 'first_jd', 'last_jd', 'max_spacing_dev_d', 'target_source', 'center_source', 'ok'].join('\t')];
const seams = [];
for (const r of reqs) {
  const j = readJson(r.id);
  const s = parseSamples(j.result);
  const src = ephemSources(j.result);
  const stepD = PULL_STEP_H[r.body.name] / 24;
  let dev = 0;
  for (let i = 1; i < s.length; i++) dev = Math.max(dev, Math.abs(s[i][0] - s[i - 1][0] - stepD));
  const ok = s.length === r.rows && dev < 1e-8;
  checkRows.push([r.id, s.length, r.rows, s[0][0], s[s.length - 1][0], dev.toExponential(2), src.target, src.center, ok ? 'yes' : 'NO'].join('\t'));
  const arr = (byBody[r.body.name] ??= { recs: [], sources: new Set() });
  arr.sources.add(`${src.target}|${src.center}`);
  if (arr.recs.length) {
    const prev = arr.recs[arr.recs.length - 1];
    if (prev[0] === s[0][0]) { // duplicate seam row: must be identical
      const same = prev.every((v, k) => v === s[0][k]);
      seams.push({ body: r.body.name, jd: s[0][0], identical: same });
      s.shift();
    } else seams.push({ body: r.body.name, jd: s[0][0], identical: null, gap_d: s[0][0] - prev[0] });
  }
  for (const x of s) arr.recs.push(x);
}
fs.writeFileSync(path.join(WS1_ROOT, 'pull-checks.tsv'), checkRows.join('\n') + '\n');
// stitched series checks
const series = {};
const summary = [];
for (const b of BODIES) {
  const recs = byBody[b.name].recs;
  const stepD = PULL_STEP_H[b.name] / 24;
  let dev = 0;
  for (let i = 1; i < recs.length; i++) dev = Math.max(dev, Math.abs(recs[i][0] - recs[i - 1][0] - stepD));
  const expected = Math.round((JD1 - JD0) / stepD) + 1;
  const sm = seams.filter((x) => x.body === b.name);
  summary.push({ body: b.name, step_h: PULL_STEP_H[b.name], rows: recs.length, expected, first: recs[0][0], last: recs[recs.length - 1][0], maxSpacingDev: dev, seams: sm.length, seamsIdentical: sm.filter((x) => x.identical === true).length, sources: [...byBody[b.name].sources] });
  series[b.name] = recs;
}
// Overlap with the committed six-body fixture, 2026-2040, at 1 d epochs.
const fixPath = path.join(REPO, 'src', 'v2', 'data', 'horizons-inner-solar-system-2026-2040.json');
const fixBytes = fs.readFileSync(fixPath);
const fix = JSON.parse(fixBytes.toString('utf8'));
const overlap = [['body', 'pull_step_h', 'fixture_records', 'pulled_records_at_fixture_epochs', 'identical', 'differing', 'max_abs_pos_diff_km', 'max_abs_vel_diff_km_s'].join('\t')];
const rebuilt = { source: fix.source, frame: fix.frame, timeScale: fix.timeScale, units: fix.units, targets: {} };
for (const name of Object.keys(fix.targets)) {
  const ft = fix.targets[name];
  const map = new Map(series[name].map((r) => [r[0], r]));
  let same = 0, diff = 0, dp = 0, dv = 0, found = 0;
  const recs = [];
  for (const fr of ft.records) {
    const pr = map.get(fr[0]);
    if (!pr) { diff++; continue; }
    found++;
    recs.push(pr);
    if (pr.every((v, k) => v === fr[k])) same++; else diff++;
    for (let k = 1; k <= 3; k++) dp = Math.max(dp, Math.abs(pr[k] - fr[k]));
    for (let k = 4; k <= 6; k++) dv = Math.max(dv, Math.abs(pr[k] - fr[k]));
  }
  overlap.push([name, PULL_STEP_H[name], ft.records.length, found, same, diff, dp, dv].join('\t'));
  rebuilt.targets[name] = { targetId: ft.targetId, center: ft.center, origin: ft.origin, records: recs };
}
// Re-derive W3's byte-identity claim by this code path: serialise the pulled 2026-2040 daily records in the
// fixture's layout (key order read from the committed file, JSON.stringify(x, null, 2) + "\n").
const rebuiltBytes = Buffer.from(JSON.stringify(rebuilt, null, 2) + '\n', 'utf8');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const byteIdentity = { committed_bytes: fixBytes.length, committed_sha256: sha(fixBytes), rebuilt_bytes: rebuiltBytes.length, rebuilt_sha256: sha(rebuiltBytes), identical: Buffer.compare(fixBytes, rebuiltBytes) === 0 };
overlap.push('');
overlap.push(['byte_identity', 'committed_bytes=' + byteIdentity.committed_bytes, 'committed_sha256=' + byteIdentity.committed_sha256, 'rebuilt_bytes=' + byteIdentity.rebuilt_bytes, 'rebuilt_sha256=' + byteIdentity.rebuilt_sha256, 'identical=' + byteIdentity.identical].join('\t'));
fs.writeFileSync(path.join(WS1_ROOT, 'overlap.tsv'), overlap.join('\n') + '\n');
// Step 6: bytes per body per decade in the fixture's layout (one target per file), pretty (the committed form) and minified.
const DECADES = [['2026-2029', 2026, 2029], ['2030-2039', 2030, 2039], ['2040-2049', 2040, 2049], ['2050-2059', 2050, 2059], ['2060', 2060, 2060], ['2026-2040', 2026, 2040], ['2026-2060', 2026, 2060]];
const jdOfYear = (y) => (Date.UTC(y, 0, 1) - Date.UTC(2026, 0, 1)) / 86400000 + JD0;
const bytes = [['body', 'span', 'step_h', 'records', 'pretty_raw', 'pretty_gzip6', 'pretty_gzip9', 'min_raw', 'min_gzip6', 'min_gzip9'].join('\t')];
const meta = { sun: ['10', '@ssb', 'ssb'], mercury: ['199', '@sun', 'heliocentric'], venus: ['299', '@sun', 'heliocentric'], earth: ['399', '@sun', 'heliocentric'], moon: ['301', '500@399', 'geocentric'], mars: ['499', '@sun', 'heliocentric'], jupiter: ['599', '@sun', 'heliocentric'], saturn: ['699', '@sun', 'heliocentric'], uranus: ['799', '@sun', 'heliocentric'], neptune: ['899', '@sun', 'heliocentric'] };
const tot = {};
for (const b of BODIES) for (const [label, y0, y1] of DECADES) {
  const lo = jdOfYear(y0), hi = jdOfYear(y1 + 1);
  const recs = series[b.name].filter((r) => r[0] >= lo && r[0] < hi);
  const doc = { source: fix.source, frame: fix.frame, timeScale: fix.timeScale, units: fix.units, targets: { [b.name]: { targetId: meta[b.name][0], center: meta[b.name][1], origin: meta[b.name][2], records: recs } } };
  const pretty = Buffer.from(JSON.stringify(doc, null, 2) + '\n');
  const min = Buffer.from(JSON.stringify(doc));
  const g = (x, l) => zlib.gzipSync(x, { level: l }).length;
  const row = [b.name, label, PULL_STEP_H[b.name], recs.length, pretty.length, g(pretty, 6), g(pretty, 9), min.length, g(min, 6), g(min, 9)];
  bytes.push(row.join('\t'));
  if (label === '2026-2060') for (let k = 4; k < row.length; k++) (tot.all ??= Array(10).fill(0))[k] += row[k];
}
bytes.push(['ALL_TEN', '2026-2060', '', '', ...tot.all.slice(4)].join('\t'));
// The porkchop page today: it fetches the whole six-body fixture (src/v2/app/porkchop/main.ts:130-133, 578-588) and uses Earth only.
const g6 = zlib.gzipSync(fixBytes, { level: 6 }).length, g9 = zlib.gzipSync(fixBytes, { level: 9 }).length;
bytes.push(['porkchop_today_six_body_fixture', '2026-2040', 24, 5479 * 6, fixBytes.length, g6, g9, '', '', ''].join('\t'));
fs.writeFileSync(path.join(WS1_ROOT, 'bytes.tsv'), bytes.join('\n') + '\n');
fs.writeFileSync(path.join(STORE, 'full-summary.json'), JSON.stringify({ summary, byteIdentity, seamsNonIdentical: seams.filter((x) => x.identical !== true) }, null, 1));
console.log(JSON.stringify({ summary, byteIdentity, seamsNonIdentical: seams.filter((x) => x.identical !== true) }, null, 1));

// S21-NIGHT-A (2026-12-24), WS1 step 3: the four checks, each written to a .tsv under WS1_ROOT.
// New in this run (not a 1219 copy). Run after full-check.mjs and measure-analyze.mjs, which write
// overlap.tsv and errors.tsv. No network. Exit 0 only if checks 0-3 all pass; check 4 is counted, not judged.
//   0 integrity.tsv  every accepted response: gunzip(raw/<id>.txt.gz) hashes to the manifest sha256, the .gz
//                    hashes to the manifest sha256_gz, and the byte count matches;
//   1 counts.tsv     rows per request equal the plan, spacing is exact, every year seam's duplicate row is
//                    identical, the stitched series has the planned row count;
//   2 overlap-check.tsv  every epoch shared with src/v2/data/horizons-inner-solar-system-2026-2040.json is
//                    identical value for value, per body (from overlap.tsv), and the byte-identity rebuild holds;
//   3 interp.tsv     held-out cubic-Hermite error (errors.tsv, the 1219 method) at the ruled LR-R1 step is
//                    at most 0.5 km in all three windows, per body;
//   4 sha-vs-1219.tsv  raw sha256 of each request against the 1219 manifests for the same URL: equal or different.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { BODIES, parseSamples, rawPath, WS1_ROOT } from './fetcher.mjs';
import { plan, PULL_STEP_H } from './full-pull.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, '..', '..', '..', '..', '..');
const L1219 = path.join(REPO, 'tools', 'slice21-research', 'longrun-1219', 'WS1');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const readTsv = (f) => { const [h, ...rows] = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean); const k = h.split('\t'); return rows.map((r) => Object.fromEntries(r.split('\t').map((v, i) => [k[i], v]))); };
const write = (name, rows) => fs.writeFileSync(path.join(WS1_ROOT, name), rows.map((r) => r.join('\t')).join('\n') + '\n');
const result = {};

// ---- 0 integrity ----
const accepted = [...readTsv(path.join(WS1_ROOT, 'pull-manifest.tsv')), ...readTsv(path.join(WS1_ROOT, 'measure-manifest.tsv'))].filter((r) => r.ok === 'yes');
const integ = [['id', 'manifest_bytes', 'gunzip_bytes', 'manifest_sha256', 'gunzip_sha256', 'manifest_sha256_gz', 'file_sha256_gz', 'ok']];
let integFail = 0;
const raws = new Map();
for (const r of accepted) {
  const gz = fs.readFileSync(rawPath(r.id));
  const raw = zlib.gunzipSync(gz);
  raws.set(r.id, raw);
  const ok = String(raw.length) === r.bytes && sha(raw) === r.sha256 && sha(gz) === r.sha256_gz;
  if (!ok) integFail++;
  integ.push([r.id, r.bytes, raw.length, r.sha256, sha(raw), r.sha256_gz, sha(gz), ok ? 'yes' : 'NO']);
}
write('integrity.tsv', integ);
result.integrity = { responses: accepted.length, failing: integFail, pass: integFail === 0 && accepted.length === 112 + 30 };

// ---- 1 counts and seams ----
const counts = [['id', 'rows', 'planned_rows', 'max_spacing_dev_d', 'seam_with_previous', 'ok']];
let countFail = 0;
const series = {};
for (const r of plan()) {
  const raw = raws.get(r.id);
  if (!raw) { counts.push([r.id, 'MISSING', r.rows, '', '', 'NO']); countFail++; continue; }
  const s = parseSamples(JSON.parse(raw.toString('utf8')).result);
  const stepD = PULL_STEP_H[r.body.name] / 24;
  let dev = 0;
  for (let i = 1; i < s.length; i++) dev = Math.max(dev, Math.abs(s[i][0] - s[i - 1][0] - stepD));
  const arr = (series[r.body.name] ??= []);
  let seam = 'first';
  if (arr.length) {
    const prev = arr[arr.length - 1];
    if (prev[0] !== s[0][0]) seam = `GAP ${s[0][0] - prev[0]} d`;
    else { seam = prev.every((v, k) => v === s[0][k]) ? 'identical' : 'DIFFERENT'; s.shift(); }
  }
  arr.push(...s);
  const ok = (s.length + (seam === 'first' ? 0 : 1)) === r.rows && dev < 1e-8 && (seam === 'first' || seam === 'identical');
  if (!ok) countFail++;
  counts.push([r.id, s.length + (seam === 'first' ? 0 : 1), r.rows, dev.toExponential(2), seam, ok ? 'yes' : 'NO']);
}
const JD0 = 2461041.5, JD1 = 2473824.5;
counts.push([]);
counts.push(['body', 'stitched_rows', 'planned_rows', 'first_jd', 'last_jd', 'ok']);
for (const b of BODIES) {
  const s = series[b.name] || [];
  const planned = Math.round((JD1 - JD0) / (PULL_STEP_H[b.name] / 24)) + 1;
  const ok = s.length === planned && s[0]?.[0] === JD0 && s.at(-1)?.[0] === JD1;
  if (!ok) countFail++;
  counts.push([b.name, s.length, planned, s[0]?.[0], s.at(-1)?.[0], ok ? 'yes' : 'NO']);
}
write('counts.tsv', counts);
result.counts = { failing: countFail, pass: countFail === 0 };

// ---- 2 overlap ----
const ovLines = fs.readFileSync(path.join(WS1_ROOT, 'overlap.tsv'), 'utf8').split('\n').filter(Boolean);
const ov = [['body', 'fixture_records', 'identical', 'differing', 'ok']];
let ovFail = 0;
for (const l of ovLines.slice(1)) {
  const c = l.split('\t');
  if (c[0] === 'byte_identity') { const ok = l.includes('identical=true'); if (!ok) ovFail++; ov.push(['byte_identity', '', '', '', ok ? 'yes' : 'NO']); continue; }
  const ok = c[2] === c[4] && c[5] === '0';
  if (!ok) ovFail++;
  ov.push([c[0], c[2], c[4], c[5], ok ? 'yes' : 'NO']);
}
if (ov.length !== 8) ovFail++;
write('overlap-check.tsv', ov);
result.overlap = { failing: ovFail, pass: ovFail === 0 };

// ---- 3 held-out interpolation error at the ruled step ----
const label = (h) => (h % 24 === 0 ? `${h / 24}d` : `${h}h`);
const errs = readTsv(path.join(WS1_ROOT, 'errors.tsv'));
const it = [['body', 'ruled_step', 'worst_km_2027', 'worst_km_2043', 'worst_km_2059', 'worst_km_max', 'limit_km', 'ok']];
let itFail = 0;
for (const b of BODIES) {
  const st = label(PULL_STEP_H[b.name]);
  const w = [2027, 2043, 2059].map((y) => errs.find((e) => e.body === b.name && e.window === String(y) && e.step === st)?.worst_km);
  const mx = Math.max(...w.map(Number));
  const ok = w.every((x) => x !== undefined && Number(x) <= 0.5);
  if (!ok) itFail++;
  it.push([b.name, st, ...w, mx, 0.5, ok ? 'yes' : 'NO']);
}
write('interp.tsv', it);
result.interp = { failing: itFail, pass: itFail === 0 };

// ---- 4 sha vs 1219 ----
const old = new Map();
for (const f of ['pull-manifest.tsv', 'measure-manifest.tsv']) for (const r of readTsv(path.join(L1219, f))) if (r.ok === 'yes') old.set(r.url, r);
const sv = [['id', 'sha256_1224', 'sha256_1219', 'bytes_1224', 'bytes_1219', 'same']];
let same = 0, diff = 0, missing = 0;
for (const r of accepted) {
  const o = old.get(r.url);
  const v = !o ? 'no-1219-row' : o.sha256 === r.sha256 ? 'equal' : 'different';
  if (v === 'equal') same++; else if (v === 'different') diff++; else missing++;
  sv.push([r.id, r.sha256, o?.sha256 ?? '', r.bytes, o?.bytes ?? '', v]);
}
write('sha-vs-1219.tsv', sv);
result.shaVs1219 = { equal: same, different: diff, noRow: missing };

// ---- request seconds ----
const secs = accepted.map((r) => Number(r.seconds)).sort((a, b) => a - b);
const q = (p) => secs[Math.min(secs.length - 1, Math.ceil(p * secs.length) - 1)];
result.seconds = { n: secs.length, p50: q(0.5), p95: q(0.95), max: secs.at(-1), total: +secs.reduce((a, b) => a + b, 0).toFixed(1) };
let rawBytes = 0, gzBytes = 0;
for (const r of accepted) { rawBytes += Number(r.bytes); gzBytes += fs.statSync(rawPath(r.id)).size; }
result.bytes = { raw: rawBytes, gz: gzBytes, largestGz: Math.max(...accepted.map((r) => fs.statSync(rawPath(r.id)).size)) };
write('checks.tsv', [['check', 'result', 'detail'], ...Object.entries(result).map(([k, v]) => [k, v.pass === undefined ? 'counted' : v.pass ? 'PASS' : 'FAIL', JSON.stringify(v)])]);
console.log(JSON.stringify(result, null, 1));
process.exit(['integrity', 'counts', 'overlap', 'interp'].every((k) => result[k].pass) ? 0 : 1);

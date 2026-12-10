// W3 analysis. Parser = regexes copied from tools/slice10-research/extend-horizons-fixture.mjs:61-97 (parseSamples).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../../..');
const STORE = 'C:/Users/hudso/s21-night-store/W3/raw';
const FIXTURE = path.join(repo, 'src/v2/data/horizons-inner-solar-system-2026-2040.json');
const NAMES = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const SIX = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars'];

function parseSamples(resultText) {
  const s = resultText.indexOf('$$SOE'), e = resultText.indexOf('$$EOE');
  if (s < 0 || e < 0 || e <= s) throw new Error('no SOE/EOE');
  const lines = resultText.slice(s + 5, e).trim().split('\n').map((l) => l.trim()).filter(Boolean);
  const out = [];
  for (let i = 0; i < lines.length; i += 3) {
    const [t, p, v] = [lines[i], lines[i + 1], lines[i + 2]];
    if (!t || !p || !v) throw new Error(`shape near ${i}`);
    const jd = t.match(/^([0-9.]+)\s*=\s*A\.D\.\s*(.+?)\s*TDB$/);
    const pm = p.match(/^X\s*=\s*([+-]?\d+(?:\.\d+)?E[+-]?\d+)\s+Y\s*=\s*([+-]?\d+(?:\.\d+)?E[+-]?\d+)\s+Z\s*=\s*([+-]?\d+(?:\.\d+)?E[+-]?\d+)$/i);
    const vm = v.match(/^VX\s*=\s*([+-]?\d+(?:\.\d+)?E[+-]?\d+)\s+VY\s*=\s*([+-]?\d+(?:\.\d+)?E[+-]?\d+)\s+VZ\s*=\s*([+-]?\d+(?:\.\d+)?E[+-]?\d+)$/i);
    if (!jd || !pm || !vm) throw new Error(`parse ${i}`);
    out.push([Number(jd[1]), Number(pm[1]), Number(pm[2]), Number(pm[3]), Number(vm[1]), Number(vm[2]), Number(vm[3])]);
  }
  return out;
}
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const JD_2026 = 2461041.5;
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const daysIn = (y) => (isLeap(y) ? 366 : 365);
const fmt = (n) => (Number.isFinite(n) ? n.toExponential(6) : String(n));

const out = { chunks: {}, seams: {}, overlap: {}, bytes: {}, earthSingle: {}, issues: [] };
const series = {};
const bytesRaw = {}, bytesGz = {};
for (const name of NAMES) {
  series[name] = [];
  bytesRaw[name] = {}; bytesGz[name] = {};
  out.chunks[name] = [];
  for (let y = 2026; y <= 2060; y++) {
    const f = path.join(STORE, `${name}_${y}.json`);
    if (!fs.existsSync(f)) { out.issues.push(`missing ${name}_${y}`); continue; }
    const buf = fs.readFileSync(f);
    const j = JSON.parse(buf.toString('utf8'));
    if (j.error) { out.issues.push(`${name}_${y} error: ${j.error}`); continue; }
    const recs = parseSamples(j.result);
    const expectedRows = daysIn(y); // 1 Jan..31 Dec inclusive at 1 d step
    const expectedDaysPlus1 = ((Date.UTC(y, 11, 31) - Date.UTC(y, 0, 1)) / 86400000) + 1;
    let uniform = true, maxSpacingErr = 0;
    for (let i = 1; i < recs.length; i++) { const d = recs[i][0] - recs[i - 1][0]; maxSpacingErr = Math.max(maxSpacingErr, Math.abs(d - 1)); if (d !== 1) uniform = false; }
    const gz = zlib.gzipSync(buf);
    bytesRaw[name][y] = buf.length; bytesGz[name][y] = gz.length;
    out.chunks[name].push({ year: y, rows: recs.length, expectedRows: expectedDaysPlus1, firstJd: recs[0][0], lastJd: recs[recs.length - 1][0], uniform, maxSpacingErr, sigVersion: j.signature?.version, rawBytes: buf.length, gzBytes: gz.length, sha256: sha(buf) });
    if (recs.length !== expectedDaysPlus1) out.issues.push(`${name}_${y} rows ${recs.length} != ${expectedDaysPlus1}`);
    series[name].push({ year: y, recs });
  }
}

// Seams
const seamRows = [['body', 'boundary', 'prevJd', 'nextJd', 'dJd', 'ratio', 'ratioMinus1']];
for (const name of NAMES) {
  const ys = series[name];
  const nonSeamDev = [];
  for (const { recs } of ys) for (let i = 1; i < recs.length; i++) nonSeamDev.push(ratio(recs[i - 1], recs[i]));
  const seamDev = [];
  for (let k = 1; k < ys.length; k++) {
    const a = ys[k - 1].recs[ys[k - 1].recs.length - 1], b = ys[k].recs[0];
    const r = ratio(a, b);
    seamDev.push(r);
    seamRows.push([name, `${ys[k - 1].year}-12-31|${ys[k].year}-01-01`, a[0], b[0], b[0] - a[0], r.toFixed(6), (r - 1).toExponential(3)]);
  }
  const nsMin = Math.min(...nonSeamDev), nsMax = Math.max(...nonSeamDev);
  out.seams[name] = { seams: seamDev.length, min: Math.min(...seamDev), max: Math.max(...seamDev), nonSeamMin: nsMin, nonSeamMax: nsMax,
    gaps: ys.slice(1).filter((c, k) => c.recs[0][0] - ys[k].recs[ys[k].recs.length - 1][0] !== 1).map((c) => c.year) };
}
function ratio(a, b) {
  const dx = b[1] - a[1], dy = b[2] - a[2], dz = b[3] - a[3];
  const dr = Math.hypot(dx, dy, dz);
  const sa = Math.hypot(a[4], a[5], a[6]), sb = Math.hypot(b[4], b[5], b[6]);
  return dr / (((sa + sb) / 2) * 86400);
}
fs.writeFileSync(path.join(here, 'seams.csv'), seamRows.map((r) => r.join(',')).join('\n') + '\n');

// Overlap with committed fixture
const fx = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
const olRows = [['body', 'year', 'records_pull', 'records_fixture', 'identical', 'differing', 'jd_differing', 'max_abs_pos_km', 'max_abs_vel_kms', 'max_rel_pos', 'max_rel_vel']];
for (const name of SIX) {
  const fr = fx.targets[name].records;
  const pull = series[name].filter((c) => c.year <= 2040).flatMap((c) => c.recs);
  const o = { pull: pull.length, fixture: fr.length, identical: 0, differing: 0, jdDiff: 0, maxPos: 0, maxVel: 0, maxPosIdx: -1, maxVelIdx: -1, firstDiff: null, centreMeta: { id: fx.targets[name].targetId, center: fx.targets[name].center } };
  const byYear = {};
  for (let i = 0; i < Math.min(pull.length, fr.length); i++) {
    const y = 2026 + 0; // placeholder
    const a = pull[i], b = fr[i];
    const yr = year(a[0]);
    byYear[yr] ??= { n: 0, ident: 0, diff: 0, jd: 0, mp: 0, mv: 0, rp: 0, rv: 0 };
    const by = byYear[yr]; by.n++;
    let same = true;
    for (let c = 0; c < 7; c++) if (a[c] !== b[c]) same = false;
    if (a[0] !== b[0]) { o.jdDiff++; by.jd++; }
    if (same) { o.identical++; by.ident++; } else {
      o.differing++; by.diff++; if (!o.firstDiff) o.firstDiff = { i, jd: a[0] };
      const dp = Math.max(Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]), Math.abs(a[3] - b[3]));
      const dv = Math.max(Math.abs(a[4] - b[4]), Math.abs(a[5] - b[5]), Math.abs(a[6] - b[6]));
      const dpv = Math.hypot(a[1] - b[1], a[2] - b[2], a[3] - b[3]);
      const dvv = Math.hypot(a[4] - b[4], a[5] - b[5], a[6] - b[6]);
      by.mp = Math.max(by.mp, dpv); by.mv = Math.max(by.mv, dvv);
      by.rp = Math.max(by.rp, dpv / Math.hypot(b[1], b[2], b[3])); by.rv = Math.max(by.rv, dvv / Math.hypot(b[4], b[5], b[6]));
      if (dpv > o.maxPos) { o.maxPos = dpv; o.maxPosIdx = i; }
      if (dvv > o.maxVel) { o.maxVel = dvv; o.maxVelIdx = i; }
    }
  }
  out.overlap[name] = o;
  for (const [yr, by] of Object.entries(byYear)) olRows.push([name, yr, by.n, by.n, by.ident, by.diff, by.jd, by.mp.toExponential(6), by.mv.toExponential(6), by.rp.toExponential(3), by.rv.toExponential(3)]);
}
function year(jd) { return new Date((jd - 2440587.5) * 86400000).getUTCFullYear(); }
fs.writeFileSync(path.join(here, 'overlap.csv'), olRows.map((r) => r.join(',')).join('\n') + '\n');

// Earth single vs chunked
{
  const f = path.join(STORE, 'earth_single_2026-2060.json');
  const single = parseSamples(JSON.parse(fs.readFileSync(f, 'utf8')).result);
  const chunked = series.earth.flatMap((c) => c.recs);
  let diff = 0, maxd = 0;
  for (let i = 0; i < Math.min(single.length, chunked.length); i++) for (let c = 0; c < 7; c++) if (single[i][c] !== chunked[i][c]) { diff++; maxd = Math.max(maxd, Math.abs(single[i][c] - chunked[i][c])); }
  out.earthSingle = { singleRows: single.length, chunkedRows: chunked.length, differingValues: diff, maxAbs: maxd };
}

// Bytes: raw (Horizons response) and fixture-format (JSON.stringify(...,null,2)) sizes
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
out.bytes.responses = Object.fromEntries(NAMES.map((n) => [n, { years: Object.keys(bytesRaw[n]).length, raw: sum(bytesRaw[n]), gzSumOfChunks: sum(bytesGz[n]), minYear: Math.min(...Object.values(bytesRaw[n])), maxYear: Math.max(...Object.values(bytesRaw[n])) }]));
function fixtureText(names, lastYear, firstYear = 2026) {
  const targets = {};
  for (const n of names) {
    const meta = n in fx.targets ? fx.targets[n] : { targetId: { jupiter: '599', saturn: '699', uranus: '799', neptune: '899' }[n], center: '@sun', origin: 'heliocentric' };
    targets[n] = { targetId: meta.targetId, center: meta.center, origin: meta.origin, records: series[n].filter((c) => c.year <= lastYear && c.year >= firstYear).flatMap((c) => c.recs) };
  }
  return JSON.stringify({ source: fx.source, frame: fx.frame, timeScale: fx.timeScale, units: fx.units, targets }, null, 2) + '\n';
}
const gz = (s) => zlib.gzipSync(Buffer.from(s, 'utf8')).length;
// regenerated six-body 2026-2040 file vs committed bytes
{
  const t = fixtureText(SIX, 2040);
  const committed = fs.readFileSync(FIXTURE);
  out.regenFile = { regenBytes: Buffer.byteLength(t), committedBytes: committed.length, sha256Regen: sha(Buffer.from(t, 'utf8')), sha256Committed: sha(committed), byteIdentical: Buffer.from(t, 'utf8').equals(committed) };
}
out.bytes.fixtureFormat = {};
const per = {};
for (const n of NAMES) {
  const t = fixtureText([n], 2060);
  per[n] = { raw: Buffer.byteLength(t), gz: gz(t) };
}
out.bytes.fixtureFormat.perBodyFull = per;
const sets = { 'earth only 2026-2060': [['earth'], 2060], 'six bodies 2026-2060': [SIX, 2060], 'ten bodies 2026-2060': [NAMES, 2060], 'six bodies 2026-2040 (regen)': [SIX, 2040], 'earth only 2026-2040': [['earth'], 2040] };
out.bytes.fixtureFormat.sets = {};
for (const [k, [ns, ly]] of Object.entries(sets)) { const t = fixtureText(ns, ly); out.bytes.fixtureFormat.sets[k] = { raw: Buffer.byteLength(t), gz: gz(t) }; }
// Earth-only 2041-2060 increment and six-body 2041-2060 increment (body-years 2041..2060 only)
{
  const e = fixtureText(['earth'], 2060, 2041); const s6 = fixtureText(SIX, 2060, 2041); const s10 = fixtureText(NAMES, 2060, 2041);
  out.bytes.fixtureFormat.increment2041_2060 = { earth: { raw: Buffer.byteLength(e), gz: gz(e) }, six: { raw: Buffer.byteLength(s6), gz: gz(s6) }, ten: { raw: Buffer.byteLength(s10), gz: gz(s10) } };
}
fs.writeFileSync(path.join(here, 'analysis.json'), JSON.stringify(out, null, 1));
console.log('issues', out.issues);
console.log(JSON.stringify({ seams: out.seams, overlap: out.overlap, earthSingle: out.earthSingle, regenFile: out.regenFile }, null, 1));

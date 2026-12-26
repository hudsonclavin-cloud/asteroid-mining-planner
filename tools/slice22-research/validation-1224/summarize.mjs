// S21-NIGHT-A (2026-12-24), WS2 step 7 numbers: distributions, Wilson intervals, request seconds, bytes, and
// control 3 (re-fetch of 433, 2010 KD, 99942 against the committed fixture). No network. Writes summary.json
// and the .tsv tables the report quotes.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { parseRecords } from './fetch-body-truth.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, '..', '..', '..');
const ROOT = process.env.WS2_ROOT ? path.resolve(process.env.WS2_ROOT) : here;
const readTsv = (f) => { const [h, ...rows] = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean); const k = h.split('\t'); return rows.map((r) => Object.fromEntries(r.split('\t').map((v, i) => [k[i], v]))); };
const write = (name, rows) => fs.writeFileSync(path.join(ROOT, name), rows.map((r) => r.join('\t')).join('\n') + '\n');
const raw = (id) => zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'raw', `${id}.txt.gz`)));
const res = JSON.parse(fs.readFileSync(path.join(ROOT, 'phase-a-results.json'), 'utf8'));
const queue = readTsv(path.join(ROOT, 'queue.tsv'));
const manifest = readTsv(path.join(ROOT, 'manifest.tsv'));
const STRATA = ['unmeasured', 'materially-degraded-delta-v', 'structurally-blind-jupiter-crossing', 'structurally-blind-comet'];
const LIM = [1e3, 1e4, 1e5, 1e6];
const SP = [14, 28, 56, 91, 182, 364];
const S = {};
function wilson(k, n, z = 1.96) {
  if (!n) return [NaN, NaN];
  const p = k / n, d = 1 + (z * z) / n, c = (p + (z * z) / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [c - h, c + h];
}
const q = (arr, p) => { const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))]; };

// ---- queue ----
S.queue = { total: queue.length, done: queue.filter((x) => x.state === 'done').length, failed: queue.filter((x) => x.state === 'failed').length, todo: queue.filter((x) => x.state === 'todo').length };
S.failed = queue.filter((x) => x.state === 'failed').map((x) => ({ des: x.des, stratum: x.stratum, reason: x.reason }));
S.resolvedByApparition = queue.filter((x) => x.state === 'done' && x.reason).map((x) => ({ des: x.des, reason: x.reason }));

// ---- request seconds and cycle time (phase-A requests only, ctl_ excluded) ----
const phase = manifest.filter((r) => !r.id.startsWith('ctl_'));
const secs = phase.map((r) => Number(r.seconds));
const t = phase.map((r) => Date.parse(r.utc));
const cycles = t.slice(1).map((x, i) => (x - t[i]) / 1000);
const reqPerBody = phase.length / queue.filter((x) => x.state !== 'todo').length;
S.requests = { n: phase.length, refusals: phase.filter((r) => r.ok !== 'yes' && /refusal|network/.test(r.note)).length, p50_s: q(secs, 0.5), p95_s: q(secs, 0.95), max_s: Math.max(...secs), mean_s: secs.reduce((a, b) => a + b, 0) / secs.length,
  cycle_p50_s: q(cycles, 0.5), cycle_mean_s: cycles.reduce((a, b) => a + b, 0) / cycles.length, wall_s: (t.at(-1) - t[0]) / 1000, requestsPerBody: reqPerBody };
S.projection41906 = {
  at_p50_plus_1p1s_gap_h: (41906 * (S.requests.p50_s + 1.1)) / 3600,
  at_measured_mean_cycle_h: (41906 * S.requests.cycle_mean_s) / 3600,
  at_measured_mean_cycle_and_requests_per_body_h: (41906 * reqPerBody * S.requests.cycle_mean_s) / 3600,
};

// ---- distributions ----
const dist = [['stratum', 'measure', 'spacing_d', 'n', 'lt_1e3', 'lt_1e4', 'lt_1e5', 'lt_1e6', 'ge_1e6', 'median_km', 'max_km']];
const row = (st, measure, sp, vals) => { const v = vals.filter(Number.isFinite); dist.push([st, measure, sp, v.length, ...LIM.map((L) => v.filter((x) => x < L).length), v.filter((x) => x >= 1e6).length, v.length ? q(v, 0.5).toPrecision(4) : '', v.length ? Math.max(...v).toPrecision(4) : '']); };
for (const st of STRATA) {
  const B = res.bodies.filter((b) => b.group === st);
  row(st, 'a_max', '', B.map((b) => b.a?.max_km));
  row(st, 'a_fwd_1y', '', B.map((b) => b.a?.fwd_1y_km));
  row(st, 'a_fwd_5y', '', B.map((b) => b.a?.fwd_5y_km));
  row(st, 'a_fwd_10y', '', B.map((b) => b.a?.fwd_10y_km));
  row(st, 'a_2040_12_27', '', B.map((b) => b.a?.at_2040_12_27_km));
  row(st, 'a_last_record', '', B.map((b) => b.a?.at_last_record_km));
  for (const sp of SP) row(st, 'b_max', sp, B.map((b) => b.b[sp].max_km));
  for (const sp of SP) row(st, 'b_same_side_max', sp, B.filter((b) => b.bSameSide).map((b) => b.bSameSide[sp].max_km));
}
write('distributions.tsv', dist);

// ---- unmeasured stratum: share under 1e5 km, Wilson 95% ----
const U = res.bodies.filter((b) => b.group === 'unmeasured');
const wl = [['measure', 'spacing_d', 'n', 'under_1e5', 'share', 'wilson95_lo', 'wilson95_hi']];
const addW = (m, sp, vals) => { const k = vals.filter((x) => x < 1e5).length; const [lo, hi] = wilson(k, vals.length); wl.push([m, sp, vals.length, k, (k / vals.length).toFixed(4), lo.toFixed(4), hi.toFixed(4)]); };
addW('a_max', '', U.map((b) => b.a.max_km));
for (const sp of SP) addW('b_max', sp, U.map((b) => b.b[sp].max_km));
write('unmeasured-wilson.tsv', wl);

// ---- same-side uncovered counts ----
S.sameSide = SP.map((sp) => { const B = res.bodies.filter((b) => b.bSameSide); return { spacing_d: sp, bodies: B.length, uncoveredSamples: B.reduce((n, b) => n + b.bSameSide[sp].uncovered, 0), bodiesWithUncovered: B.filter((b) => b.bSameSide[sp].uncovered > 0).length }; });

// ---- bytes per body for anchors at each spacing ----
const by = [['spacing_d', 'anchors_per_body', 'bodies', 'json_bytes_mean', 'json_bytes_max', 'gzip9_bytes_mean', 'gzip9_bytes_max', 'phaseB_41706_json_MB', 'phaseB_41706_gzip9_MB', 'all_41906_gzip9_MB']];
const recs = queue.filter((x) => x.state === 'done').map((x) => parseRecords(JSON.parse(raw(x.ids.split(',').at(-1)).toString('utf8')).result));
for (const [i, n] of [2, 4, 8, 13, 26, 52].entries()) {
  const sizes = recs.map((r) => { const last = Math.floor((r.length - 1) / n) * n; const a = []; for (let k = 0; k <= last; k += n) a.push(r[k]); const j = Buffer.from(JSON.stringify(a)); return [a.length, j.length, zlib.gzipSync(j, { level: 9 }).length]; });
  const mean = (k) => sizes.reduce((s, x) => s + x[k], 0) / sizes.length;
  by.push([SP[i], sizes[0][0], sizes.length, mean(1).toFixed(0), Math.max(...sizes.map((x) => x[1])), mean(2).toFixed(0), Math.max(...sizes.map((x) => x[2])), (41706 * mean(1) / 1e6).toFixed(1), (41706 * mean(2) / 1e6).toFixed(1), (41906 * mean(2) / 1e6).toFixed(1)]);
}
write('anchor-bytes.tsv', by);
const okRows = phase.filter((r) => r.ok === 'yes');
S.truthBytes = { responses: okRows.length, rawTotal: okRows.reduce((s, r) => s + Number(r.bytes), 0), gzTotal: okRows.reduce((s, r) => s + fs.statSync(path.join(ROOT, 'raw', `${r.id}.txt.gz`)).size, 0) };
S.truthBytes.rawPerBody = S.truthBytes.rawTotal / S.queue.done; S.truthBytes.gzPerBody = S.truthBytes.gzTotal / S.queue.done;
S.phaseB = { bodies: 41706, hours_at_mean_cycle: (41706 * reqPerBody * S.requests.cycle_mean_s) / 3600, rawTruthGB: (41706 * S.truthBytes.rawPerBody) / 1e9, gzTruthGB: (41706 * S.truthBytes.gzPerBody) / 1e9 };

// ---- control 3: re-fetch vs committed fixture ----
const ctlFile = path.join(ROOT, 'control-refetch.json');
if (fs.existsSync(ctlFile)) {
  const fx = JSON.parse(fs.readFileSync(path.join(REPO, 'tests/fixtures/v2/nea-drift-truth-2026-2046.json'), 'utf8'));
  S.control3 = JSON.parse(fs.readFileSync(ctlFile, 'utf8')).map((c) => {
    if (c.state !== 'done') return { des: c.des, state: c.state, reason: c.reason };
    const r = parseRecords(JSON.parse(raw(c.ids.at(-1)).toString('utf8')).result), f = fx.targets[c.des].records;
    let same = 0, maxPos = 0, maxAt = null, maxVel = 0;
    for (let i = 0; i < Math.min(r.length, f.length); i++) {
      if (r[i].every((v, k) => v === f[i][k])) same++;
      const dp = Math.hypot(r[i][1] - f[i][1], r[i][2] - f[i][2], r[i][3] - f[i][3]);
      if (dp > maxPos) { maxPos = dp; maxAt = r[i][0]; }
      maxVel = Math.max(maxVel, Math.hypot(r[i][4] - f[i][4], r[i][5] - f[i][5], r[i][6] - f[i][6]));
    }
    const tn = JSON.parse(raw(c.ids.at(-1)).toString('utf8')).result.match(/Target body name:.*\{source:\s*([^}]+)\}/);
    return { des: c.des, records: r.length, fixtureRecords: f.length, identicalRecords: same, epochsAligned: r.every((x, i) => x[0] === f[i]?.[0]), maxPosDiffKm: maxPos, maxPosDiffAtJd: maxAt, maxVelDiffKmS: maxVel,
      solutionNow: tn ? tn[1].trim() : null, solutionFixture: (fx.targets[c.des].responseVerification.targetBodyName.match(/\{source:\s*([^}]+)\}/) || [])[1] ?? null };
  });
}
// ---- JPL solution date of each fetched body against the catalog re-anchor epoch (2026-05-01) ----
const MON = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const byDes = new Map(res.bodies.map((b) => [b.des, b]));
const sol = [['des', 'stratum', 'soln_date', 'after_2026_05_01', 'a_at_jd2461160_5_km']];
for (const x of queue.filter((y) => y.state === 'done')) {
  const m = JSON.parse(raw(x.ids.split(',').at(-1)).toString('utf8')).result.match(/Soln\.date:\s*(\d{4})-(\w{3})-(\d{2})/);
  const dt = m ? `${m[1]}-${String(MON[m[2]]).padStart(2, '0')}-${m[3]}` : '';
  sol.push([x.des, x.stratum, dt, dt ? (dt > '2026-05-01' ? 'yes' : 'no') : '', byDes.get(x.des).a.at_jd2461160_5_km.toPrecision(4)]);
}
write('solution-dates.tsv', sol);
S.solutionDates = { bodies: sol.length - 1, after_2026_05_01: sol.filter((r) => r[3] === 'yes').length, noSolutionLine: sol.slice(1).filter((r) => !r[2]).length };
S.controls = res.controls;
fs.writeFileSync(path.join(ROOT, 'summary.json'), JSON.stringify(S, null, 1) + '\n');
console.log(JSON.stringify(S, null, 1));

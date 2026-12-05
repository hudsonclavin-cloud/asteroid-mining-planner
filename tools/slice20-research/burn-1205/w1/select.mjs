// W1 selection. Seed 20261205. Rule (recorded in selection.json):
//  P = NHATS mode-S summary (W0 raw) ∩ Aster catalog, minus the 100 bodies of tools/slice20-research/nhats (N1).
//  Strata: L1-late (support >= 2031-01-01), L1-early (support < 2031-01-01), L2; min-ΔV tertile on P.
//  Stage A pool: 90 L1-late, 45 L1-early, 45 L2, each split equally across tertiles, seeded shuffle.
//  Stage B: fetch NHATS detail for the pool; classify by the min_dv_traj asteroid-DEPARTURE epoch t2 (DEC-20-5):
//    A = L1, t2 < support, t2 in [2026-01-01, 2041-01-01)   (inside support, inside Aster's grid span)
//    B = L1, t2 >= support
//    C = L1, t2 < support, t2 outside 2026-2040
//    D = L2 (no boundary)
//  Stage A2 (AMENDMENT, added after Stage B yielded A = 20 of 180; disclosed): continue the SAME seeded L1-late
//    shuffles past the Stage A cut, round-robin over tertiles, fetching details until A = 45 or 150 extra bodies.
//  Final 100: up to 45 A, then 30 B, then 25 D; shortfalls filled from C, then B, then D, in pool order.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mulberry32 } from '../lib/aster.mjs';
import { initCaches, nhatsDetail, calendarToJd0h } from './apis.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..', '..', '..');
const SEED = 20261205;
const egress = fs.readFileSync(path.join(here, '..', 'w0', 'raw-egress.jsonl'), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const summaryRec = egress.find((x) => x.url === 'https://ssd-api.jpl.nasa.gov/nhats.api');
const nh = JSON.parse(summaryRec.body).data;
const cat = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/v2/nea-catalog-slice9.json'), 'utf8')).asteroids;
const tiers = JSON.parse(fs.readFileSync(path.join(root, 'docs/tier-sizing-per-body.json'), 'utf8')).records;
const prior = new Set(JSON.parse(fs.readFileSync(path.join(root, 'tools/slice20-research/nhats/n1-sample/n1-sample.json'), 'utf8')).bodies.map((b) => b.des));
const L1_LATE_JD = calendarToJd0h('2031-01-01');

const P = nh.filter((r) => cat[`asteroid-${r.des}`] && !prior.has(r.des) && tiers[r.des]).map((r) => {
  const t = tiers[r.des];
  const stratum = t.tier === 'L2' ? 'L2' : t.tier === 'L1' ? (t.encounter && t.encounter.jd >= L1_LATE_JD ? 'L1-late' : 'L1-early') : t.tier;
  return { des: r.des, minDv: Number(r.min_dv.dv), stratum, tier: t.tier, supportJd: t.encounter?.jd ?? null };
});
const dvs = P.map((p) => p.minDv).sort((a, b) => a - b);
const cut1 = dvs[Math.floor(dvs.length / 3)], cut2 = dvs[Math.floor((2 * dvs.length) / 3)];
for (const p of P) p.tertile = p.minDv < cut1 ? 0 : p.minDv < cut2 ? 1 : 2;

const rand = mulberry32(SEED);
const shuffle = (xs) => { const o = xs.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
const QUOTA = { 'L1-late': 90, 'L1-early': 45, L2: 45 };
const pool = [];
const lateRest = [];
for (const [stratum, q] of Object.entries(QUOTA)) {
  for (let tt = 0; tt < 3; tt++) {
    const sh = shuffle(P.filter((p) => p.stratum === stratum && p.tertile === tt));
    pool.push(...sh.slice(0, q / 3));
    if (stratum === 'L1-late') lateRest.push(sh.slice(q / 3));
  }
}

initCaches();
const W0 = calendarToJd0h('2026-01-01'), W1 = calendarToJd0h('2041-01-01');
for (const p of pool) {
  const { json } = await nhatsDetail(p.des);
  const t = json.min_dv_traj;
  const t2 = calendarToJd0h(t.launch) + t.dur_out + t.dur_at;
  p.minDvDepartureJd = t2; p.minDvLaunch = t.launch;
  p.cls = p.tier === 'L2' ? 'D' : t2 >= p.supportJd ? 'B' : t2 >= W0 && t2 < W1 ? 'A' : 'C';
  process.stdout.write(p.cls);
}
console.log();
const classify = async (p) => {
  const { json } = await nhatsDetail(p.des);
  const t = json.min_dv_traj;
  const t2 = calendarToJd0h(t.launch) + t.dur_out + t.dur_at;
  p.minDvDepartureJd = t2; p.minDvLaunch = t.launch; p.stage = 'A2';
  p.cls = p.tier === 'L2' ? 'D' : t2 >= p.supportJd ? 'B' : t2 >= W0 && t2 < W1 ? 'A' : 'C';
};
let extra = 0;
for (let i = 0; pool.filter((p) => p.cls === 'A').length < 45 && extra < 150; i++) {
  const p = lateRest[i % 3][Math.floor(i / 3)];
  if (!p) continue;
  await classify(p); pool.push(p); extra++; process.stdout.write(p.cls);
}
console.log(` A2 extra=${extra}`);
const byCls = (c) => pool.filter((p) => p.cls === c);
const final = [];
const take = (list, n) => { for (const p of list) { if (n <= 0) break; if (!final.includes(p)) { final.push(p); n--; } } return n; };
let shortA = take(byCls('A'), 45);
let shortB = take(byCls('B'), 30);
let shortD = take(byCls('D'), 25);
let need = 100 - final.length;
need = take(byCls('C'), need); need = take(byCls('B'), need); need = take(byCls('D'), need);
const out = {
  generatedUtc: new Date().toISOString(), node: process.version, seed: SEED,
  rule: fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).join('\n'),
  nhatsSummary: { url: summaryRec.url, retrievedUtc: summaryRec.retrievedUtc, sha256: summaryRec.sha256, count: nh.length },
  population: { size: P.length, byStratum: Object.fromEntries(Object.keys(QUOTA).map((s) => [s, P.filter((p) => p.stratum === s).length])), tertileCutsKmS: [cut1, cut2] },
  poolClassCounts: Object.fromEntries(['A', 'B', 'C', 'D'].map((c) => [c, byCls(c).length])),
  shortfalls: { A: shortA, B: shortB, D: shortD },
  stageA2Extra: extra,
  finalClassCounts: Object.fromEntries(['A', 'B', 'C', 'D'].map((c) => [c, final.filter((p) => p.cls === c).length])),
  pool, final: final.map((p) => p.des),
};
fs.writeFileSync(path.join(here, 'selection.json'), JSON.stringify(out, null, 1) + '\n');
fs.writeFileSync(path.join(here, 'final-list.json'), JSON.stringify(out.final) + '\n');
console.log(JSON.stringify({ population: out.population, poolClassCounts: out.poolClassCounts, finalClassCounts: out.finalClassCounts, n: final.length }));

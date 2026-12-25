// S21-NIGHT-A (2026-12-24), WS2 step 3: measure position error per body against JPL truth. No network.
// Repo math only (INV-024): propagateKeplerianStateVectors from src/v2/core/propagators/keplerian.ts and
// ingestSlice9Fixture from src/v2/boundary/slice9-nea-catalog.ts, both compiled by tsc OUTSIDE the repository
// (BUILD_CORE env; flags of tests/v2-core-hermite.test.mjs, entries src/v2/core/index.ts and
// src/v2/boundary/slice9-nea-catalog.ts), as the Slice 18 scripts do; cartesianToElements from
// tools/slice7-research/state-to-elements.mjs. No frame rotation anywhere: truth ICRF, propagator ICRF.
//   (a) today's drift: the catalog's own elements (through the Slice 9 boundary, as nea-drift-measure.mjs B)
//       propagated to every truth epoch. Milestones as nea-drift-measure.mjs: +1 y, +5 y, +10 y counted in 7 d
//       samples from the record at JD 2461160.5 (the sample nearest the catalog's mass element epoch), the
//       record at JD 2466515.5 (2040-12-27), the last record (JD 2468342.5, 2045-12-28; the 1218 scripts call
//       it 2046-01-01), and the maximum with its date.
//   (b) anchored error: the method of S22_ANCHOR_PILOT_REFERENCE_2026-12-24.mjs. Anchors every n samples
//       (n = 2, 4, 8, 13, 26, 52: 14, 28, 56, 91, 182, 364 d); every other sample is propagated two-body from the
//       nearest anchor (Math.min(lastAnchor, Math.round(i / n) * n)); the anchor's own error is the self-check.
//       Same-side variant, for bodies whose tier record has encounter or maxDriftEncounter: the nearest grid
//       anchor in the same segment between those dates (never across one; a tie goes to the later anchor, as
//       Math.round does); a sample with no anchor in its segment is counted as uncovered, not measured.
// Usage:
//   node measure-body.mjs --fixture   the committed 20-body fixture (WS2 step 6 proof and step 4 control 1)
//   node measure-body.mjs             the done bodies of queue.tsv, truth from raw/*.txt.gz
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseRecords, safeId } from './fetch-body-truth.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, '..', '..', '..');
const ROOT = process.env.WS2_ROOT ? path.resolve(process.env.WS2_ROOT) : here;
const BUILD = process.env.BUILD_CORE;
if (!BUILD) { console.error('BUILD_CORE is not set'); process.exit(2); }
const { propagateKeplerianStateVectors } = await import(pathToFileURL(path.join(BUILD, 'core/propagators/keplerian.js')).href);
const { ingestSlice9Fixture } = await import(pathToFileURL(path.join(BUILD, 'boundary/slice9-nea-catalog.js')).href);
const { cartesianToElements } = await import(pathToFileURL(path.join(REPO, 'tools/slice7-research/state-to-elements.mjs')).href);

const SPD = 86400, J2000 = 2451545.0;
const jdToSec = (jd) => (jd - J2000) * SPD;
export const jdToIso = (jd) => new Date((jd - 2440587.5) * 86400000).toISOString().slice(0, 10);
export const SPACINGS = [2, 4, 8, 13, 26, 52];
const elOf = (r) => { const el = cartesianToElements({ position_km: [r[1], r[2], r[3]], velocity_km_per_s: [r[4], r[5], r[6]], epoch_tdb_jd: r[0] });
  return { aM: el.a * 1000, e: el.e, iRad: el.i, omRad: el.om, wRad: el.w, maRad: el.ma, epochTdbSeconds: jdToSec(el.epoch_tdb_jd) }; };
const err = (el, r) => { const p = propagateKeplerianStateVectors(el, jdToSec(r[0]));
  return Math.hypot(p.positionM.x / 1000 - r[1], p.positionM.y / 1000 - r[2], p.positionM.z / 1000 - r[3]); };
const stats = (errs) => { const s = errs.slice().sort((x, y) => x - y); return { p99: s[Math.min(s.length - 1, Math.floor(s.length * 0.99))], med: s[Math.floor(s.length / 2)] }; };

/** (a) the catalog's own elements against truth. */
export function driftA(rec, catEl) {
  const A = rec.findIndex((r) => r[0] === 2461160.5), I40 = rec.findIndex((r) => r[0] === 2466515.5), END = rec.length - 1;
  const steps = (y) => Math.round((y * 365.25) / 7);
  const d = rec.map((r) => err(catEl, r));
  let mx = -1, mi = -1; for (let i = 0; i < d.length; i++) if (d[i] > mx) { mx = d[i]; mi = i; }
  return { at_jd2461160_5_km: d[A], fwd_1y_km: d[A + steps(1)], fwd_5y_km: d[A + steps(5)], fwd_10y_km: d[A + steps(10)], at_2040_12_27_km: d[I40], at_last_record_km: d[END], max_km: mx, max_at: jdToIso(rec[mi][0]), first_record_km: d[0] };
}

/** (b) nearest-anchor error at spacing n; boundaries: sorted encounter JDs for the same-side variant, or []. */
export function anchoredB(rec, n, boundaries = []) {
  const N = rec.length, lastAnchor = Math.floor((N - 1) / n) * n;
  const els = new Map(); let self = 0;
  for (let a = 0; a <= lastAnchor; a += n) { const el = elOf(rec[a]); els.set(a, el); self = Math.max(self, err(el, rec[a])); }
  const seg = (jd) => boundaries.filter((b) => b < jd).length;
  const anchorsBySeg = new Map();
  for (const a of els.keys()) { const s = seg(rec[a][0]); if (!anchorsBySeg.has(s)) anchorsBySeg.set(s, []); anchorsBySeg.get(s).push(a); }
  const errs = []; let mx = 0, at = rec[0][0], uncovered = 0;
  for (let i = 0; i < N; i++) {
    if (i % n === 0 && i <= lastAnchor) continue;
    let a;
    if (!boundaries.length) a = Math.min(lastAnchor, Math.round(i / n) * n);
    else {
      const cands = anchorsBySeg.get(seg(rec[i][0])) || [];
      if (!cands.length) { uncovered++; continue; }
      a = cands.reduce((best, c) => { const dc = Math.abs(c - i), db = Math.abs(best - i); return dc < db || (dc === db && c > best) ? c : best; });
    }
    const d = err(els.get(a), rec[i]); errs.push(d); if (d > mx) { mx = d; at = rec[i][0]; }
  }
  const { p99, med } = errs.length ? stats(errs) : { p99: NaN, med: NaN };
  return { spacing_d: n * 7, anchors: els.size, max_km: mx, max_at: jdToIso(at), p99_km: p99, median_km: med, heldout: errs.length, uncovered, anchor_self_max_km: self };
}

/** Control 1: 433 from the single anchor JD 2461160.5 (NEA_DRIFT_MEASUREMENT.md section 2). */
export function singleAnchor433(rec) {
  const ai = rec.findIndex((r) => r[0] === 2461160.5); const el = elOf(rec[ai]);
  let mx = 0, at = 0; for (const r of rec) { const d = err(el, r); if (d > mx) { mx = d; at = r[0]; } }
  return { at_anchor_km: err(el, rec[ai]), plus364d_km: err(el, rec[ai + 52]), max_km: mx, max_at: jdToIso(at) };
}

export function encounterBoundaries(tier, rec) {
  const jds = [tier?.encounter?.jd, tier?.maxDriftEncounter?.jd].filter((x) => Number.isFinite(x) && x > rec[0][0] && x < rec.at(-1)[0]);
  return [...new Set(jds)].sort((x, y) => x - y);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const fixtureMode = process.argv.includes('--fixture');
  const catalog = ingestSlice9Fixture(JSON.parse(fs.readFileSync(path.join(REPO, 'tests/fixtures/v2/nea-catalog-slice9.json'), 'utf8')));
  const catByDes = new Map(Object.values(catalog.asteroids).map((b) => [b.designation, b]));
  const tierRecs = JSON.parse(fs.readFileSync(path.join(REPO, 'tools/slice18-research/tier-sizing-per-body.json'), 'utf8')).records;
  const bodies = [];
  if (fixtureMode) {
    const fx = JSON.parse(fs.readFileSync(path.join(REPO, 'tests/fixtures/v2/nea-drift-truth-2026-2046.json'), 'utf8'));
    for (const [des, t] of Object.entries(fx.targets)) bodies.push({ des, group: t.band, rec: t.records });
  } else {
    const q = fs.readFileSync(path.join(ROOT, 'queue.tsv'), 'utf8').split('\n').filter(Boolean).slice(1).map((l) => l.split('\t'));
    for (const [des, stratum, state, , ids] of q) {
      if (state !== 'done') continue;
      const id = ids.split(',').at(-1);
      const text = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'raw', `${id}.txt.gz`))).toString('utf8')).result;
      bodies.push({ des, group: stratum, rec: parseRecords(text) });
    }
  }
  const out = { generatedAtUtc: new Date().toISOString(), node: process.version, mode: fixtureMode ? 'fixture' : 'phase-a', bodies: [] };
  for (const b of bodies) {
    const cat = catByDes.get(b.des), tier = tierRecs[b.des];
    const bounds = encounterBoundaries(tier, b.rec);
    const R = { des: b.des, group: b.group, records: b.rec.length, orbitClass: cat?.orbitClass ?? null, anchorSource: cat?.anchorSource ?? null,
      catalogElementEpochJd: cat ? cat.elements.epochTdbSeconds / SPD + J2000 : null, encounterBoundariesJd: bounds,
      a: cat ? driftA(b.rec, cat.elements) : null, b: {}, bSameSide: bounds.length ? {} : null };
    for (const n of SPACINGS) { R.b[n * 7] = anchoredB(b.rec, n); if (bounds.length) R.bSameSide[n * 7] = anchoredB(b.rec, n, bounds); }
    out.bodies.push(R);
  }
  // Controls (step 4): the anchor self-error and, with the fixture, the 433 single anchor.
  const selfMax = Math.max(...out.bodies.flatMap((R) => [...Object.values(R.b), ...Object.values(R.bSameSide ?? {})].map((x) => x.anchor_self_max_km)));
  out.controls = { anchorSelfMaxKm: selfMax, anchorSelfPass: selfMax <= 1e-3 };
  if (fixtureMode) {
    const rec433 = bodies.find((b) => b.des === '433').rec;
    const c = singleAnchor433(rec433);
    out.controls.single433 = { ...c, expected: '22.7k km at +364 d; max 620k km on 2045-06-29',
      pass: (c.plus364d_km / 1e3).toPrecision(3) === '22.7' && (c.max_km / 1e3).toPrecision(3) === '620' && c.max_at === '2045-06-29' };
    const g = (des, d) => out.bodies.find((R) => R.des === des).b[d];
    const nea91 = out.bodies.filter((R) => R.group === 'nea').map((R) => R.b[91].max_km).sort((x, y) => x - y);
    const proof = {
      p433_91: { max_km: g('433', 91).max_km.toFixed(3), at: g('433', 91).max_at, expected: '1895.068 on 2034-05-11' },
      p99942_14: { max_km: g('99942', 14).max_km.toFixed(3), at: g('99942', 14).max_at, expected: '458101.246 on 2029-04-12' },
      nea91: { n: nea91.length, median_of_max_km: nea91[Math.floor(nea91.length / 2)], under_1e5: nea91.filter((x) => x < 1e5).length, expected: 'n 17, median 3.50k, 14 under 1e5' },
    };
    proof.pass = proof.p433_91.max_km === '1895.068' && proof.p433_91.at === '2034-05-11' && proof.p99942_14.max_km === '458101.246' && proof.p99942_14.at === '2029-04-12'
      && proof.nea91.n === 17 && (proof.nea91.median_of_max_km / 1e3).toPrecision(3) === '3.50' && proof.nea91.under_1e5 === 14;
    out.noNetworkProof = proof;
  }
  const file = path.join(ROOT, fixtureMode ? 'fixture-proof-results.json' : 'phase-a-results.json');
  fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
  console.log(JSON.stringify({ bodies: out.bodies.length, controls: out.controls, noNetworkProof: out.noNetworkProof }, null, 1));
  const pass = out.controls.anchorSelfPass && (!fixtureMode || (out.controls.single433.pass && out.noNetworkProof.pass));
  process.exit(pass ? 0 : 1);
}

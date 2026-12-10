// W1 summary: per-trajectory CSV + summary JSON from results.json (and control.json).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { quantile } from '../lib/aster.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const R = JSON.parse(fs.readFileSync(path.join(here, 'results.json'), 'utf8'));
const sel = JSON.parse(fs.readFileSync(path.join(here, 'selection.json'), 'utf8'));
const clsOf = new Map(sel.pool.map((p) => [p.des, p.cls]));
const bodies = Object.values(R.bodies).filter((b) => b.done);
const W0 = 2461041.5, W1 = 2466520.5; // 2026-01-01, 2041-01-01 (0h TDB)

const stats = (xs) => {
  const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  return s.length ? { n: s.length, median: quantile(s, 0.5), p95: quantile(s, 0.95), max: s[s.length - 1] } : { n: 0 };
};

// ---- agreement on Horizons positions -----------------------------------------------------------
const rows = []; const csv = [];
const QN = ['c3', 'v_dep_earth', 'dec_dep', 'vrel_arr_neo', 'vrel_dep_neo', 'entry_speed_uncontrolled', 'ctrl_dv_modelB', 'dec_arr_vinf', 'dv_dep_park_400', 'dv_total_400', 'dv_total_minus_park'];
csv.push(['des', 'tier', 'selClass', 'kind', 'launch', 'dur_out', 'dur_at', 'dur_ret', 'controlled', 'supportDate',
  'depEpochVsSupport', ...QN.flatMap((q) => [`${q}_aster`, `${q}_nhats`, `${q}_abs`, `${q}_in`]),
  'posErrArrKm', 'posErrDepKm', 'yrsFromElemEpochDep', 'ownPos_dv_total_400', 'ownPos_dv_total_err', 'ownPos_vrel_dep_neo_err', 'orbitIdMatch'].join(','));
let solnMismatch = 0;
for (const b of bodies) {
  const solnMatch = b.horizonsSoln.length === 1 && b.horizonsSoln[0] === String(b.nhatsOrbitId);
  if (!solnMatch) solnMismatch++;
  for (const t of b.trajectories) {
    const byName = Object.fromEntries(t.compare.rows.map((r) => [r.name, r]));
    const pe = (jd) => b.positionErrors.find((p) => p.jd === jd);
    const depTag = b.tier !== 'L1' ? 'no-boundary' : t.t2 >= b.supportJd ? 'post-support' : 'pre-support';
    const inWin = t.t2 >= W0 && t.t2 < W1;
    const own = t.asterOwnPositions;
    rows.push({ des: b.des, tier: b.tier, kind: t.kind, controlled: t.compare.controlled, byName, depTag, inWin,
      posArr: pe(t.t1)?.errKm, posDep: pe(t.t2)?.errKm, ownDvErr: own.dv_total_400 - t.aster.dv_total_400,
      ownDepErr: own.vrel_dep_neo - t.aster.vrel_dep_neo, frameCheck: t.aster.frameCheck, launch: t.launch, nh: t.nhats });
    csv.push([JSON.stringify(b.des), b.tier, clsOf.get(b.des) ?? '', t.kind, t.launch, t.nhats.dur_out, t.nhats.dur_at, t.nhats.dur_ret,
      t.compare.controlled, b.supportLabel ?? '', depTag,
      ...QN.flatMap((q) => { const r = byName[q]; return r ? [r.aster, r.nhats, r.absErr, r.withinRounding] : ['', '', '', '']; }),
      pe(t.t1)?.errKm, pe(t.t2)?.errKm, pe(t.t2)?.yearsFromElementEpoch, own.dv_total_400, own.dv_total_400 - t.aster.dv_total_400,
      own.vrel_dep_neo - t.aster.vrel_dep_neo, solnMatch].join(','));
  }
}
fs.writeFileSync(path.join(here, 'w1-trajectories.csv'), csv.join('\n') + '\n');

const agreement = {};
for (const q of QN) {
  const rs = rows.map((r) => r.byName[q]).filter(Boolean);
  agreement[q] = {
    n: rs.length, withinRounding: rs.filter((r) => r.withinRounding).length,
    absErr: stats(rs.map((r) => r.absErr)), relErr: stats(rs.map((r) => r.relErr)),
  };
}
// declination: signed error and ratio check (|aster| vs |nhats|)
const decDiag = {};
for (const q of ['dec_dep', 'dec_arr_vinf']) {
  const rs = rows.map((r) => r.byName[q]).filter(Boolean);
  const signed = rs.map((r) => Math.abs(r.aster) - Math.abs(r.nhats));
  decDiag[q] = {
    n: rs.length, absAsterGreater: signed.filter((x) => x > 0).length, absAsterLess: signed.filter((x) => x < 0).length,
    signedAbsDiffDeg: stats(signed), relScale: stats(rs.filter((r) => Math.abs(r.nhats) > 1).map((r) => (Math.abs(r.aster) - Math.abs(r.nhats)) / Math.abs(r.nhats))),
  };
}
const frameFlips = rows.filter((r) => (r.frameCheck.outRelDiffC3 ?? 1) > 1e-9 || (r.frameCheck.retRelDiffVinf ?? 1) > 1e-9);
const outliers = [];
for (const r of rows) for (const q of QN) {
  const x = r.byName[q];
  if (x && !x.withinRounding && !q.startsWith('dec_')) outliers.push({ des: r.des, kind: r.kind, launch: r.launch, q, aster: x.aster, nhats: x.nhats, absErr: x.absErr, halfUnits: x.absErr / 0.0005 });
}

// ---- position error, Aster Keplerian vs Horizons ------------------------------------------------
const allPos = bodies.flatMap((b) => b.positionErrors.map((p) => ({ ...p, des: b.des, tier: b.tier })));
const posBy = (f) => stats(allPos.filter(f).map((p) => p.errKm));
const position = {
  nhatsEpochs: {
    'pre-support': posBy((p) => p.role !== 'yearly' && p.tag === 'pre-support'),
    'pre-support, in 2026-2040': posBy((p) => p.role !== 'yearly' && p.tag === 'pre-support' && p.inWindow),
    'post-support': posBy((p) => p.role !== 'yearly' && p.tag === 'post-support'),
    'post-support, in 2026-2040': posBy((p) => p.role !== 'yearly' && p.tag === 'post-support' && p.inWindow),
    'no-boundary (L2)': posBy((p) => p.role !== 'yearly' && p.tag === 'no-boundary'),
    'no-boundary (L2), in 2026-2040': posBy((p) => p.role !== 'yearly' && p.tag === 'no-boundary' && p.inWindow),
  },
  yearlyGrid2026to2040: {
    'pre-support': posBy((p) => p.role === 'yearly' && p.tag === 'pre-support'),
    'post-support': posBy((p) => p.role === 'yearly' && p.tag === 'post-support'),
    'no-boundary (L2)': posBy((p) => p.role === 'yearly' && p.tag === 'no-boundary'),
  },
  byAgeYears: [[-99, -1], [-1, 0], [0, 1], [1, 3], [3, 5.5], [5.5, 10], [10, 99]].map(([lo, hi]) => ({
    range: `[${lo}, ${hi})`, all: posBy((p) => p.yearsFromElementEpoch >= lo && p.yearsFromElementEpoch < hi),
    L1pre: posBy((p) => p.tag === 'pre-support' && p.yearsFromElementEpoch >= lo && p.yearsFromElementEpoch < hi),
    L1post: posBy((p) => p.tag === 'post-support' && p.yearsFromElementEpoch >= lo && p.yearsFromElementEpoch < hi),
    L2: posBy((p) => p.tag === 'no-boundary' && p.yearsFromElementEpoch >= lo && p.yearsFromElementEpoch < hi),
  })),
  worstPreSupportInWindow: allPos.filter((p) => p.tag === 'pre-support' && p.inWindow).sort((a, b) => b.errKm - a.errKm).slice(0, 8)
    .map((p) => ({ des: p.des, role: p.role, jd: p.jd, errKm: p.errKm, yrs: p.yearsFromElementEpoch })),
};
// effect on the trajectory numbers when Aster's own positions are used (by asteroid-departure tag)
const ownEffect = {};
for (const tag of ['pre-support', 'post-support', 'no-boundary']) {
  for (const win of [false, true]) {
    const rs = rows.filter((r) => r.depTag === tag && (!win || r.inWin));
    ownEffect[`${tag}${win ? ', departs in 2026-2040' : ''}`] = {
      dv_total_abs_err_kms: stats(rs.map((r) => Math.abs(r.ownDvErr))), vrel_dep_neo_abs_err_kms: stats(rs.map((r) => Math.abs(r.ownDepErr))),
    };
  }
}
const summary = {
  generatedUtc: new Date().toISOString(), node: process.version, commit: R.commit,
  bodies: bodies.length, trajectories: rows.length, controlled: rows.filter((r) => r.controlled).length,
  orbitIdMismatches: solnMismatch,
  tolerance: 'half a unit of NHATS last printed digit (0.0005) + 1e-9; dv_total_minus_park 0.001 (two printed values)',
  agreement, declinationDiagnostic: decDiag,
  frameDependentPrograde: { trajectoriesWhereEclipticSolveDiffers: frameFlips.length, examples: frameFlips.slice(0, 5).map((r) => ({ des: r.des, kind: r.kind, ...r.frameCheck })) },
  outliersNonDeclination: outliers,
  position, ownPositionEffect: ownEffect,
  sampleByDepartureTag: Object.fromEntries(['pre-support', 'post-support', 'no-boundary'].map((t) => [t, { all: rows.filter((r) => r.depTag === t).length, departsIn2026to2040: rows.filter((r) => r.depTag === t && r.inWin).length }])),
};
fs.writeFileSync(path.join(here, 'w1-summary.json'), JSON.stringify(summary, null, 1) + '\n');
console.log(JSON.stringify({ agreement: Object.fromEntries(Object.entries(agreement).map(([k, v]) => [k, `${v.withinRounding}/${v.n} med ${v.relErr.median?.toExponential(2)} p95 ${v.relErr.p95?.toExponential(2)} max ${v.relErr.max?.toExponential(2)}`])),
  decDiag, frameFlips: frameFlips.length, outliers, orbitIdMismatches: solnMismatch, sampleByDepartureTag: summary.sampleByDepartureTag }, null, 1));

// W1 compute: one NHATS round trip through Aster's production lambertMultiRev (called directly, not via
// the grid kernel - a different harness from the prior nhats/ run, which went through computePorkchopGrid).
const DAY = 86400;
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const norm = (a) => Math.hypot(a[0], a[1], a[2]);

export function makeFrames(eps) {
  const c = Math.cos(eps), s = Math.sin(eps);
  return {
    eclToEq: (v) => [v[0], c * v[1] - s * v[2], s * v[1] + c * v[2]],
    eqToEcl: (v) => [v[0], c * v[1] + s * v[2], -s * v[1] + c * v[2]],
  };
}

const decDeg = (vEq) => (Math.asin(vEq[2] / norm(vEq)) * 180) / Math.PI;

// Solve one leg. Returns {v1, v2} of the single M=0 branch, or null.
function leg(A, r1, r2, tofDays) {
  const res = A.lam.lambertMultiRev(r1, r2, tofDays * DAY, A.muSun, 0, true);
  if (!res || res.branches.length !== 1) return null;
  const b = res.branches[0];
  return { v1: b.v1, v2: b.v2, converged: b.converged };
}

// st: {E0, A1, A2, E3} each {r, v} in the EQUATORIAL frame, km and km/s.
// Returns Aster's quantities, parking-orbit independent ones first.
export function roundTrip(A, st, traj, frames) {
  const out = leg(A, st.E0.r, st.A1.r, traj.dur_out);
  const ret = leg(A, st.A2.r, st.E3.r, traj.dur_ret);
  if (!out || !ret) return { ok: false, reason: !out ? 'outbound-no-solution' : 'return-no-solution' };
  const vinfDep = sub(out.v1, st.E0.v);
  const vinfArrNeo = sub(out.v2, st.A1.v);
  const vinfDepNeo = sub(ret.v1, st.A2.v);
  const vinfRet = sub(ret.v2, st.E3.v);
  const c3 = norm(vinfDep) ** 2;
  const vRet = norm(vinfRet);
  const entryNatural = A.entry.naturalEntrySpeedKmps(vRet);
  const ctrlB = A.entry.entryControlDvModelBKmps(vRet);
  // NHATS departs from 400 km; Aster from 200 km (LEO_PARKING_RADIUS_KM). Explicit conversion with Aster's mu, R_E.
  const rPark400 = A.earthRadiusKm + 400;
  const dvPark400 = Math.sqrt(c3 + (2 * A.muEarth) / rPark400) - Math.sqrt(A.muEarth / rPark400);
  const dvPark200 = Math.sqrt(c3 + (2 * A.muEarth) / A.dv.LEO_PARKING_RADIUS_KM) - Math.sqrt(A.muEarth / A.dv.LEO_PARKING_RADIUS_KM);
  const sumVinf = norm(vinfArrNeo) + norm(vinfDepNeo) + ctrlB;
  // ecliptic-frame solve of the same legs: does production's frame-dependent prograde rule pick a different branch?
  const ecl = (x) => frames.eqToEcl(x);
  const outE = leg(A, ecl(st.E0.r), ecl(st.A1.r), traj.dur_out);
  const retE = leg(A, ecl(st.A2.r), ecl(st.E3.r), traj.dur_ret);
  const eclC3 = outE ? norm(sub(outE.v1, ecl(st.E0.v))) ** 2 : null;
  const eclVret = retE ? norm(sub(retE.v2, ecl(st.E3.v))) : null;
  return {
    ok: true,
    c3, v_dep_earth: Math.sqrt(c3), dec_dep: decDeg(vinfDep),
    vrel_arr_neo: norm(vinfArrNeo), vrel_dep_neo: norm(vinfDepNeo),
    vinf_ret: vRet, dec_arr_vinf: decDeg(vinfRet), dec_arr_radiant: decDeg([-vinfRet[0], -vinfRet[1], -vinfRet[2]]),
    entry_natural: entryNatural, ctrl_b: ctrlB,
    vinfDepEq: vinfDep, vinfRetEq: vinfRet,
    dv_dep_park_400: dvPark400, dv_dep_park_200: dvPark200,
    dv_total_400: dvPark400 + sumVinf, dv_total_200: dvPark200 + sumVinf, sum_vinf_terms: sumVinf,
    frameCheck: {
      outRelDiffC3: eclC3 === null ? null : Math.abs(eclC3 - c3) / c3,
      retRelDiffVinf: eclVret === null ? null : Math.abs(eclVret - vRet) / vRet,
    },
  };
}

// Compare Aster vs NHATS printed values. Tolerance: half a unit of the last printed digit (3 decimals) + 1e-9.
export function compare(aster, traj) {
  const n = (k) => Number(traj[k]);
  const controlled = n('vrel_arr_earth') > 0;
  const rows = [];
  const add = (name, a, b, halfUnit = 0.0005) => {
    const absErr = Math.abs(a - b);
    rows.push({ name, aster: a, nhats: b, absErr, relErr: b !== 0 ? absErr / Math.abs(b) : null, withinRounding: absErr <= halfUnit + 1e-9 });
  };
  add('c3', aster.c3, n('c3'));
  add('v_dep_earth', aster.v_dep_earth, n('v_dep_earth'));
  add('dec_dep', aster.dec_dep, n('dec_dep'));
  add('vrel_arr_neo', aster.vrel_arr_neo, n('vrel_arr_neo'));
  add('vrel_dep_neo', aster.vrel_dep_neo, n('vrel_dep_neo'));
  if (!controlled) add('entry_speed_uncontrolled', aster.entry_natural, n('v_arr_earth'));
  add('ctrl_dv_modelB', aster.ctrl_b, n('vrel_arr_earth'));
  // dec_arr: which sign convention? record both; the classifier picks the one within rounding.
  add('dec_arr_vinf', aster.dec_arr_vinf, n('dec_arr'));
  add('dec_arr_radiant', aster.dec_arr_radiant, n('dec_arr'));
  add('dv_dep_park_400', aster.dv_dep_park_400, n('dv_dep_park'));
  add('dv_total_400', aster.dv_total_400, n('dv_total'));
  // parking-orbit-independent total: dv_total - dv_dep_park on both sides; NHATS side carries up to 2 rounding half-units.
  add('dv_total_minus_park', aster.sum_vinf_terms, n('dv_total') - n('dv_dep_park'), 0.001);
  return { controlled, rows };
}

// W1 runner: for each designation, NHATS detail -> Horizons (ecliptic, 500@10, TDB) for Earth and body at
// NHATS epochs (+ a yearly 2026-2040 grid for the body) -> Aster lambertMultiRev on Horizons positions ->
// compare to NHATS; and Aster's own Keplerian positions vs Horizons at the same epochs.
// Usage: node w1/run-bodies.mjs <outName> <des> [<des> ...]   |   node w1/run-bodies.mjs <outName> --file <json list>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAster, importV2 } from '../lib/aster.mjs';
import { initCaches, nhatsDetail, horizonsStates, calendarToJd0h } from './apis.mjs';
import { roundTrip, compare, makeFrames, sub, norm } from './compute.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const [outName, ...rest] = process.argv.slice(2);
const desList = rest[0] === '--file' ? JSON.parse(fs.readFileSync(rest[1], 'utf8')) : rest;
const outPath = path.join(here, `${outName}.json`);
const prior = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, 'utf8')) : { bodies: {} };

initCaches();
const A = await loadAster();
A.muSun = A.kep.GM_SUN_M3_S2 / 1e9;
A.muEarth = A.dv.EARTH_MU_KM3_PER_S2;
A.earthRadiusKm = (await importV2('core/constants/bodies.js')).BODY_CONSTANTS.earth.radiusM / 1000;
const frames = makeFrames(A.units.J2000_ECLIPTIC_OBLIQUITY_RAD);
const YEARLY = Array.from({ length: 15 }, (_, i) => calendarToJd0h(`${2026 + i}-07-01`));
const eq = (s) => ({ r: frames.eclToEq(s.r), v: frames.eclToEq(s.v) });

const save = () => {
  const side = `${outPath}.tmp`;
  fs.writeFileSync(side, JSON.stringify({ generatedUtc: new Date().toISOString(), node: process.version,
    commit: '1c51e93e45232affc0f7ad6ec76a2088c5fdc6cd', host: 'hudso laptop win32', ...prior, bodies: prior.bodies }, null, 1) + '\n');
  fs.renameSync(side, outPath);
};

for (const des of desList) {
  if (prior.bodies[des]?.done) continue;
  const rec = { des, done: false };
  try {
    const body = A.fixture.asteroids[`asteroid-${des}`];
    if (!body) throw new Error('not in Aster catalog');
    const tier = A.tiers.get(des) ?? null;
    const boundary = A.sup.supportBoundaryFor(tier);
    const verdict = A.guard.assessPropagation(body.elements);
    rec.tier = tier?.tier ?? null;
    rec.supportJd = boundary?.encounterJd ?? null;
    rec.supportLabel = boundary?.encounterDateLabel ?? null;
    rec.elementsEpochJd = body.elements.epochTdbSeconds / 86400 + 2451545.0;
    rec.propagationVerdict = verdict?.kind ?? verdict?.status ?? JSON.stringify(verdict).slice(0, 80);
    const { json: nh } = await nhatsDetail(des);
    rec.nhatsOrbitId = nh.orbit_id; rec.nhatsComputed = nh.computed;
    const trajs = [];
    for (const kind of ['min_dv_traj', 'min_dur_traj']) {
      const t = nh[kind]; if (!t) continue;
      const t0 = calendarToJd0h(t.launch);
      const t1 = t0 + t.dur_out, t2 = t1 + t.dur_at, t3 = t2 + t.dur_ret;
      if (t.dur_out + t.dur_at + t.dur_ret !== t.dur_total) throw new Error(`${kind}: durations do not sum`);
      trajs.push({ kind, t, t0, t1, t2, t3 });
    }
    // dedupe identical trajectories (same tid)
    const seen = new Set(); const uniqTrajs = trajs.filter((x) => (seen.has(x.t.tid) ? false : seen.add(x.t.tid)));
    const astJds = [...uniqTrajs.flatMap((x) => [x.t1, x.t2]), ...YEARLY];
    const earthJds = uniqTrajs.flatMap((x) => [x.t0, x.t3]);
    const H = await horizonsStates(des, astJds, 24);
    const HE = await horizonsStates('earth', earthJds, 12);
    rec.horizonsSoln = H.solns; rec.horizonsMeta = H.meta;
    const g = (map, jd) => map.states.get(jd.toFixed(6));
    // Aster's own position at a JD, returned in ECLIPTIC km for comparison with Horizons ecliptic.
    const asterPos = (jd) => {
      const p = A.kep.propagateKeplerianStateVectors(body.elements, A.units.jdTdbToSecondsSinceJ2000(jd));
      const r = [p.positionM.x / 1000, p.positionM.y / 1000, p.positionM.z / 1000];
      const v = [p.velocityMps.x / 1000, p.velocityMps.y / 1000, p.velocityMps.z / 1000];
      return { rEq: r, vEq: v, rEcl: frames.eqToEcl(r) };
    };
    rec.trajectories = [];
    for (const x of uniqTrajs) {
      const st = { E0: eq(g(HE, x.t0)), A1: eq(g(H, x.t1)), A2: eq(g(H, x.t2)), E3: eq(g(HE, x.t3)) };
      const aster = roundTrip(A, st, x.t, frames);
      const cmp = aster.ok ? compare(aster, x.t) : null;
      // Aster-position variant: Aster's Keplerian asteroid, Horizons Earth.
      const a1 = asterPos(x.t1), a2 = asterPos(x.t2);
      const stA = { ...st, A1: { r: a1.rEq, v: a1.vEq }, A2: { r: a2.rEq, v: a2.vEq } };
      const asterOwn = roundTrip(A, stA, x.t, frames);
      rec.trajectories.push({
        kind: x.kind, tid: x.t.tid, launch: x.t.launch, t0: x.t0, t1: x.t1, t2: x.t2, t3: x.t3, nhats: x.t,
        aster, compare: cmp, asterOwnPositions: asterOwn.ok ? {
          c3: asterOwn.c3, vrel_arr_neo: asterOwn.vrel_arr_neo, vrel_dep_neo: asterOwn.vrel_dep_neo, vinf_ret: asterOwn.vinf_ret,
          dv_total_400: asterOwn.dv_total_400,
        } : { ok: false, reason: asterOwn.reason },
      });
    }
    // position errors at every asteroid epoch
    rec.positionErrors = astJds.filter((v, i, a) => a.indexOf(v) === i).map((jd) => {
      const h = g(H, jd); const a = asterPos(jd);
      const errKm = norm(sub(a.rEcl, h.r));
      const tag = rec.tier !== 'L1' ? 'no-boundary' : (rec.supportJd !== null && jd >= rec.supportJd ? 'post-support' : 'pre-support');
      const role = uniqTrajs.some((x) => x.t1 === jd) ? 'nhats-arrival' : uniqTrajs.some((x) => x.t2 === jd) ? 'nhats-departure' : 'yearly';
      return { jd, role, tag, errKm, yearsFromElementEpoch: (jd - rec.elementsEpochJd) / 365.25, inWindow: jd >= 2461041.5 && jd < 2466520.5 };
    });
    rec.done = true;
  } catch (e) {
    rec.error = String(e?.message ?? e);
  }
  prior.bodies[des] = rec;
  save();
  const t0 = rec.trajectories?.[0];
  console.log(des, rec.error ?? `ok traj=${rec.trajectories.length} c3=${t0?.aster?.c3?.toFixed(5)}/${t0?.nhats?.c3} within=${t0?.compare?.rows.filter((r) => r.withinRounding).length}/${t0?.compare?.rows.length}`);
}
save();

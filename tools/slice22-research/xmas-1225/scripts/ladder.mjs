// ladder.mjs --repo <clone> --product <compiled src/v2/core> --run <run clone root> --out <folder> [--bodies a,b]
// WS6 steps 2 to 5. For each of the 20 truth bodies and each rung of the force ladder: integrate from the first
// truth record through every truth epoch, and measure the distance from JPL's own position at each epoch.
//   rung 1  Sun only
//   rung 2  + Mercury, Venus, Earth, Moon, Mars, Jupiter, Saturn, Uranus, Neptune (Earth and Moon separately)
//   rung 3  + the Sun's relativistic term
//   rung 4  + 13 large asteroids (positions integrated here from states stored in the repository; no new pull)
// Routes: primary GBS tolerance 1e-14; second routes GBS tolerance 1e-15 (tightened tenfold) and Dormand-Prince
// tolerance 1e-15 (a different integrator). (The first run used 1e-13 as primary; its files are kept.)
// Controls in the same run: known-good, rung 1 against the repository's analytic Kepler propagation; known-bad,
// rung 2 with the Sun's indirect term sign-flipped (the classic mistake of this formulation) must leave no NEA
// under 1e5 km, where rung 2 as built leaves most of them; closure forward-then-backward. Energy drift on rung 1
// is in tolerance-study.tsv.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs, JD0, SPD, jdToIso, dist, sig, hostFacts } from './lib.mjs';
import { prepare, runForward, closure, errorsAgainstTruth, maxDistance, ROUTES, PRIMARY, ASTEROIDS, ASTEROIDS_WITHOUT_A_STORED_STATE } from './lib-ladder.mjs';
const MAIN = ROUTES[PRIMARY];

const args = parseArgs(process.argv.slice(2)); const out = path.resolve(args.out); fs.mkdirSync(out, { recursive: true });
const ctx = await prepare(args); const { product, truth } = ctx;
const only = args.bodies ? new Set(args.bodies.split(',')) : null;
const bodies = truth.bodies.filter((b) => !only || only.has(b.key));
const RUNGS = [1, 2, 3, 4]; const RUNG_NAME = { 1: 'sun_only', 2: 'plus_planets_and_moon', 3: 'plus_solar_relativity', 4: 'plus_13_large_asteroids' };
const built = ctx.buildAsteroids();
console.log(`asteroid tables: ${built.bodies} bodies, ${built.forceCalls} force calls, ${built.ms.toFixed(0)} ms (one-time cost, not per body)`);

const rec0 = bodies[0].records; const N = rec0.length; const years = (i) => (rec0[i][0] - JD0) / 365.25;
const IDX = { y1: Math.round(365.25 / 7), y5: Math.round(5 * 365.25 / 7), end: N - 1 };
const { cartesianToElements } = await import(pathToFileURL(path.join(ctx.repo, 'tools/slice7-research/state-to-elements.mjs')).href);
const J2000 = 2451545.0; const jdToSec = (jd) => (jd - J2000) * SPD;

// warm-up, so that the first timed body is not the one that pays for compilation
for (const r of RUNGS) runForward(bodies[0], ctx.buildModel(r), MAIN, { timeOnly: true });

const perEpoch = [['body', 'band', 'jd_tdb', 'date', 'years_from_start', ...RUNGS.map((r) => `error_km_rung${r}_${RUNG_NAME[r]}`)].join('\t')];
const byBody = [['body', 'band', 'orbit_class', 'condition_code', 'rung', 'rung_name', 'max_km', 'max_at', 'km_at_1y', 'km_at_5y', 'km_at_last_sample_19.99y', 'second_route_gbs_tol_1e-15_max_km_apart', 'second_route_dopri5_tol_1e-15_max_km_apart', 'larger_route_gap_as_share_of_max_error', 'ms_forward_at_tol_1e-13', 'closure_km', 'closure_mm_per_s', 'ms_forward_median_of_3', 'ms_per_body_year', 'force_calls', 'steps', 'rejected_steps', 'smallest_step_s', 'floor_hits'].join('\t')];
const results = { host: hostFacts(), compiledFrom: product.compiledFrom, constants: null, sampleIndex: Object.fromEntries(Object.entries(IDX).map(([k, i]) => [k, { index: i, date: jdToIso(rec0[i][0]), years: sig(years(i), 6) }])), asteroidBuild: built, bodies: {}, controls: {} };
const spanYears = years(N - 1);
let knownGoodWorst = 0; let knownGoodBody = ''; let energyWorst = 0; const badRatios = [];
for (const b of bodies) {
  const R = { band: b.band, orbitClass: b.orbitClass, conditionCode: b.conditionCode, rungs: {} };
  const errs = {};
  for (const r of RUNGS) {
    const model = ctx.buildModel(r);
    const runs = [runForward(b, model, MAIN), runForward(b, model, MAIN, { timeOnly: true }), runForward(b, model, MAIN, { timeOnly: true })];
    const ms13 = [0, 1, 2].map(() => runForward(b, model, ROUTES.gbs13, { timeOnly: true }).ms).sort((x, y) => x - y)[1];
    const ms = runs.map((x) => x.ms).sort((x, y) => x - y)[1]; const p = runs[0];
    const e = errorsAgainstTruth(b, p.pos); errs[r] = e;
    let maxI = 0; for (let i = 0; i < N; i += 1) if (e[i] > e[maxI]) maxI = i;
    const g14 = maxDistance(p.pos, runForward(b, model, ROUTES.gbs15).pos); const d15 = maxDistance(p.pos, runForward(b, model, ROUTES.dp15).pos);
    const cl = closure(b, model, MAIN);
    const gap = Math.max(g14.km, d15.km);
    R.rungs[r] = { maxKm: e[maxI], maxAt: jdToIso(b.records[maxI][0]), y1: e[IDX.y1], y5: e[IDX.y5], end: e[IDX.end], gbs15Km: g14.km, dp15Km: d15.km, gapShare: gap / e[maxI], ms13, closureKm: cl.km, closureMmPerS: cl.mmPerS, ms, msPerBodyYear: ms / spanYears, forceCalls: p.forceCalls, steps: p.stats.steps, rejects: p.stats.rejects, hMin: p.stats.hMin, floorHits: p.stats.floorHits };
    byBody.push([b.key, b.band, b.orbitClass, b.conditionCode, r, RUNG_NAME[r], e[maxI].toFixed(3), R.rungs[r].maxAt, e[IDX.y1].toFixed(3), e[IDX.y5].toFixed(3), e[IDX.end].toFixed(3), g14.km.toExponential(3), d15.km.toExponential(3), (gap / e[maxI]).toExponential(2), ms13.toFixed(2), cl.km.toExponential(3), cl.mmPerS.toExponential(3), ms.toFixed(2), (ms / spanYears).toFixed(4), p.forceCalls, p.stats.steps, p.stats.rejects, p.stats.hMin.toFixed(0), p.stats.floorHits].join('\t'));
    if (r === 1) {
      // known-good: rung 1 against the repository's analytic Kepler propagation from the same first record
      const el = cartesianToElements({ position_km: b.records[0].slice(1, 4), velocity_km_per_s: b.records[0].slice(4, 7), epoch_tdb_jd: b.records[0][0] });
      const pe = { aM: el.a * 1000, e: el.e, iRad: el.i, omRad: el.om, wRad: el.w, maRad: el.ma, epochTdbSeconds: jdToSec(el.epoch_tdb_jd) };
      let worst = 0;
      for (let i = 0; i < N; i += 1) { const k = product.propagateKeplerianStateVectors(pe, jdToSec(b.records[i][0])); const d = Math.hypot(k.positionM.x / 1000 - p.pos[3 * i], k.positionM.y / 1000 - p.pos[3 * i + 1], k.positionM.z / 1000 - p.pos[3 * i + 2]); if (d > worst) worst = d; }
      R.rung1AgainstKeplerKm = worst; if (worst > knownGoodWorst) { knownGoodWorst = worst; knownGoodBody = b.key; }
    }
    if (r === 2) {
      // known-bad: the same rung with the Sun's own acceleration by the planets given the wrong sign
      const bad = ctx.buildModel(2); const fBadModel = { ...bad, perturbers: bad.perturbers.map((q) => ({ ...q })) };
      const pb = runForwardWrongIndirect(b, fBadModel);
      const eb = errorsAgainstTruth(b, pb); let mb = 0; for (let i = 0; i < N; i += 1) if (eb[i] > mb) mb = eb[i];
      R.knownBadWrongIndirectSignMaxKm = mb; badRatios.push({ body: b.key, band: b.band, wrongSignMaxKm: mb, rung2MaxKm: e[maxI], ratio: mb / e[maxI] });
    }
  }
  for (let i = 0; i < N; i += 1) perEpoch.push([b.key, b.band, b.records[i][0], jdToIso(b.records[i][0]), years(i).toFixed(4), ...RUNGS.map((r) => errs[r][i].toFixed(3))].join('\t'));
  results.bodies[b.key] = R; R.errs = Object.fromEntries(RUNGS.map((r) => [r, Array.from(errs[r], (v) => Number(v.toFixed(3)))]));
  console.log(`${b.key.padEnd(10)} ${b.band.padEnd(5)} max km: ${RUNGS.map((r) => `r${r} ${sig(R.rungs[r].maxKm, 3)}`).join('  ')} | route gap r4: gbs15 ${R.rungs[4].gbs15Km.toExponential(1)} dp15 ${R.rungs[4].dp15Km.toExponential(1)} | closure r4 ${R.rungs[4].closureKm.toExponential(1)} km | ${R.rungs[4].ms.toFixed(0)} ms`);
}

function runForwardWrongIndirect(body, model) {
  // A copy of the rung-2 force with the indirect term's sign flipped; written out here so that lib.mjs holds no wrong physics.
  const { gmSun, perturbers } = model; const rec = body.records; const P = new Float64Array(3);
  const e = perturbers.findIndex((q) => q.key === 'earth'); const E = new Float64Array(3);
  const f = (t, y, dy) => {
    const r = Math.hypot(y[0], y[1], y[2]); const k = -gmSun / (r * r * r); let ax = k * y[0]; let ay = k * y[1]; let az = k * y[2];
    interpNode(perturbers[e].tab, t, E);
    for (const q of perturbers) {
      interpNode(q.tab, t, P); if (q.center === 'earth') { P[0] += E[0]; P[1] += E[1]; P[2] += E[2]; }
      const dx = P[0] - y[0]; const dyv = P[1] - y[1]; const dz = P[2] - y[2]; const d3 = Math.hypot(dx, dyv, dz) ** 3; const p3 = Math.hypot(P[0], P[1], P[2]) ** 3;
      ax += q.gm * (dx / d3 + P[0] / p3); ay += q.gm * (dyv / d3 + P[1] / p3); az += q.gm * (dz / d3 + P[2] / p3);
    }
    dy[0] = y[3]; dy[1] = y[4]; dy[2] = y[5]; dy[3] = ax; dy[4] = ay; dy[5] = az;
  };
  const integ = MAIN.make(f); const y = Float64Array.from(rec[0].slice(1)); const pos = new Float64Array(3 * rec.length); pos.set(y.subarray(0, 3));
  for (let i = 1; i < rec.length; i += 1) { integ.advance((rec[i - 1][0] - JD0) * SPD, (rec[i][0] - JD0) * SPD, y, null); pos.set(y.subarray(0, 3), 3 * i); }
  return pos;
}
function interpNode(tab, t, outv) {   // two-node cubic Hermite, enough for the known-bad case
  const u = t / tab.stepSec; let i = Math.floor(u); if (i > tab.n - 2) i = tab.n - 2; const s = u - i; const s2 = s * s; const s3 = s2 * s; const h = tab.stepSec;
  const h00 = 2 * s3 - 3 * s2 + 1; const h10 = (s3 - 2 * s2 + s) * h; const h01 = -2 * s3 + 3 * s2; const h11 = (s3 - s2) * h; const a = 3 * i;
  for (let c = 0; c < 3; c += 1) outv[c] = h00 * tab.pos[a + c] + h10 * tab.vel[a + c] + h01 * tab.pos[a + 3 + c] + h11 * tab.vel[a + 3 + c];
}

// ---- counts, cost, controls
const counts = [['rung', 'rung_name', 'band', 'bodies', 'measure', 'under_1e5_km', 'under_1e4_km', 'under_1e3_km', 'p50_km', 'p95_km', 'largest_km'].join('\t')];
for (const r of RUNGS) for (const band of ['nea', 'comet']) for (const [measure, pick] of [['max over the window', (x) => x.maxKm], ['at 1 year', (x) => x.y1], ['at 5 years', (x) => x.y5], ['at the last sample (19.99 years)', (x) => x.end]]) {
  const v = bodies.filter((b) => b.band === band).map((b) => pick(results.bodies[b.key].rungs[r])); if (!v.length) continue; const d = dist(v.length, v);
  counts.push([r, RUNG_NAME[r], band, v.length, measure, v.filter((x) => x < 1e5).length, v.filter((x) => x < 1e4).length, v.filter((x) => x < 1e3).length, d.p50.toFixed(1), d.p95.toFixed(1), d.max.toFixed(1)].join('\t'));
}
const cost = [['rung', 'rung_name', 'bodies', 'ms_per_body_year_p50', 'ms_per_body_year_p95', 'ms_per_body_year_max', 'ms_per_body_year_mean', 'force_calls_per_body_mean', 'projected_hours_41906_bodies_20_years_one_core_from_the_mean', 'projected_hours_from_the_slowest_body', 'ms_per_body_year_mean_at_tol_1e-13'].join('\t')];
for (const r of RUNGS) {
  const v = bodies.map((b) => results.bodies[b.key].rungs[r].msPerBodyYear); const d = dist(v.length, v); const mean = v.reduce((a, x) => a + x, 0) / v.length;
  const calls = bodies.map((b) => results.bodies[b.key].rungs[r].forceCalls).reduce((a, x) => a + x, 0) / v.length;
  const mean13 = bodies.map((b) => results.bodies[b.key].rungs[r].ms13 / spanYears).reduce((a, x) => a + x, 0) / v.length;
  cost.push([r, RUNG_NAME[r], v.length, d.p50.toFixed(4), d.p95.toFixed(4), d.max.toFixed(4), mean.toFixed(4), Math.round(calls), (mean * 41906 * 20 / 3.6e6).toFixed(3), (d.max * 41906 * 20 / 3.6e6).toFixed(3), mean13.toFixed(4)].join('\t'));
}
const gapShares = bodies.flatMap((b) => RUNGS.map((r) => ({ body: b.key, rung: r, share: results.bodies[b.key].rungs[r].gapShare, km: Math.max(results.bodies[b.key].rungs[r].gbs15Km, results.bodies[b.key].rungs[r].dp15Km) })));
gapShares.sort((a, c) => c.share - a.share);
results.controls = {
  knownGood: { what: 'rung 1 (numerical) against the repository\'s analytic Kepler propagation from the same first record, every epoch', worstKm: knownGoodWorst, worstBody: knownGoodBody },
  knownBad: (() => { const nea = badRatios.filter((x) => x.band === 'nea'); const ratios = nea.map((x) => x.ratio).sort((x, y) => x - y);
    const underBad = nea.filter((x) => x.wrongSignMaxKm < 1e5).length; const underGood = nea.filter((x) => x.rung2MaxKm < 1e5).length;
    return { what: 'rung 2 with the sign of the Sun\'s own acceleration flipped; NEAs whose largest error stays under 1e5 km, against rung 2 as built', neaUnder1e5WrongSign: underBad, neaUnder1e5AsBuilt: underGood, medianRatioOfLargestErrors: ratios[Math.floor(ratios.length / 2)], smallestRatio: ratios[0], perBody: badRatios, caught: underBad === 0 && underGood > 0 }; })(),
  secondRoutes: { what: 'largest distance between the primary route and either second route, as a share of that body and rung\'s largest error against truth', worstShare: gapShares[0], worstFive: gapShares.slice(0, 5), cellsAtOrOverOnePercent: gapShares.filter((x) => x.share >= 0.01), allUnderOnePercent: gapShares[0].share < 0.01, largestGapKm: [...gapShares].sort((a, c) => c.km - a.km)[0] },
  closureWorstKm: Math.max(...bodies.flatMap((b) => RUNGS.map((r) => results.bodies[b.key].rungs[r].closureKm))),
  floorHits: bodies.flatMap((b) => RUNGS.map((r) => results.bodies[b.key].rungs[r].floorHits)).reduce((a, x) => a + x, 0),
};
results.routes = { primary: PRIMARY, labels: Object.fromEntries(Object.entries(ROUTES).map(([k, v]) => [k, v.label])) };
results.constants = { gmSunRepoKm3S2: product.gmSun, gmSunDe440Km3S2: ctx.gmDe440Sun, gmEarthRepoKm3S2: product.gmEarth, cKmS: product.c, gmFile: ctx.gmTable.file, perturbers: ctx.buildModel(4).perturbers.map((p) => ({ key: p.key, gmId: p.gmId, gmKm3S2: p.gm, center: p.center, stepDays: p.tab.stepDays })), asteroidsUsed: ASTEROIDS, asteroidsWithoutAStoredState: ASTEROIDS_WITHOUT_A_STORED_STATE };
const tag = args.tag ? `-${args.tag}` : '';
fs.writeFileSync(path.join(out, `errors-by-epoch${tag}.tsv`), perEpoch.join('\n') + '\n');
fs.writeFileSync(path.join(out, `summary-by-body${tag}.tsv`), byBody.join('\n') + '\n');
fs.writeFileSync(path.join(out, `counts${tag}.tsv`), counts.join('\n') + '\n');
fs.writeFileSync(path.join(out, `cost${tag}.tsv`), cost.join('\n') + '\n');
const slim = JSON.parse(JSON.stringify(results)); for (const k of Object.keys(slim.bodies)) delete slim.bodies[k].errs;
fs.writeFileSync(path.join(out, `ladder${tag}.json`), JSON.stringify(slim, null, 1));
fs.writeFileSync(path.join(out, `ladder-errors${tag}.json`), JSON.stringify(Object.fromEntries(Object.entries(results.bodies).map(([k, v]) => [k, v.errs]))));
const c = results.controls;
console.log(`known-good: rung 1 against Kepler, worst ${c.knownGood.worstKm.toExponential(2)} km (${c.knownGood.worstBody})`);
console.log(`known-bad: wrong sign of the indirect term: NEAs under 1e5 km ${c.knownBad.neaUnder1e5WrongSign} (as built ${c.knownBad.neaUnder1e5AsBuilt}); median ratio of largest errors ${c.knownBad.medianRatioOfLargestErrors.toFixed(0)}, smallest ${c.knownBad.smallestRatio.toFixed(1)} -> ${c.knownBad.caught ? 'caught' : 'NOT CAUGHT'}`);
console.log(`second routes: worst gap share ${c.secondRoutes.worstShare.share.toExponential(2)} (${c.secondRoutes.worstShare.body} rung ${c.secondRoutes.worstShare.rung}, ${c.secondRoutes.worstShare.km.toExponential(2)} km); cells at or over 1%: ${c.secondRoutes.cellsAtOrOverOnePercent.length} of ${gapShares.length}; largest gap ${c.secondRoutes.largestGapKm.km.toExponential(2)} km (${c.secondRoutes.largestGapKm.body} rung ${c.secondRoutes.largestGapKm.rung})`);
console.log(`closure worst ${c.closureWorstKm.toExponential(2)} km; step-floor hits ${c.floorHits}`);
console.log(counts.filter((l) => l.includes('max over the window') || l.startsWith('rung')).map((l) => l.split('\t').slice(0, 11).join(' | ')).join('\n'));
console.log(cost.map((l) => l.split('\t').join(' | ')).join('\n'));

// sensitivity.mjs --repo <clone> --product <compiled> --run <run clone root> --out <folder> --earth-j2 <value>
// WS6: what the remaining distance from JPL is made of. Each variant changes ONE thing of rung 4 (or of rung 3)
// and is run on all 20 bodies with the primary route. None of these is a rung of the dispatch's ladder; they are
// sensitivities, and every constant they use is listed in constants.tsv with its source.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, jdToIso, sig, hostFacts } from './lib.mjs';
import { prepare, runForward, errorsAgainstTruth, ROUTES, PRIMARY } from './lib-ladder.mjs';
const args = parseArgs(process.argv.slice(2)); const out = path.resolve(args.out);
const ctx = await prepare(args); const { product, truth } = ctx; ctx.buildAsteroids();
const j2Value = Number(args['earth-j2']); if (!(j2Value > 0)) throw new Error('--earth-j2 <value from the stored Horizons header> is required');
const earthJ2 = { j2: j2Value, radiusKm: product.earthRadiusKm, pole: [0, 0, 1] };   // pole taken as the ICRF z axis
const mergedMoon = (model) => {   // the Moon's mass placed at Earth's centre, instead of a separate body
  const moon = model.perturbers.find((p) => p.key === 'moon'); const perturbers = model.perturbers.filter((p) => p.key !== 'moon').map((p) => (p.key === 'earth' ? { ...p, gm: p.gm + moon.gm } : p));
  return { ...model, perturbers };
};
const without = (model, keys) => ({ ...model, perturbers: model.perturbers.filter((p) => !keys.includes(p.key)) });
const VARIANTS = [
  { key: 'rung4_as_built', what: 'rung 4 unchanged (reference)', model: () => ctx.buildModel(4) },
  { key: 'rung3_as_built', what: 'rung 3 unchanged (reference)', model: () => ctx.buildModel(3) },
  { key: 'sun_gm_de440', what: 'rung 4 with the Sun\'s GM of the stored DE440 kernel instead of the repository\'s constant', model: () => ctx.buildModel(4, { gmSun: 'de440' }) },
  { key: 'rung3_sun_gm_de440', what: 'rung 3 with the DE440 Sun GM (so the asteroids\' share can be read under that GM)', model: () => ctx.buildModel(3, { gmSun: 'de440' }) },
  { key: 'giants_planet_only_gm', what: 'rung 4 with planet-only GM for Mars, Jupiter, Saturn, Uranus, Neptune instead of the system GM (planet plus moons)', model: () => ctx.buildModel(4, { giants: 'planetOnly' }) },
  { key: 'perturbers_cubic_hermite', what: 'rung 4 with the product\'s two-node cubic Hermite interpolation of the stored perturber series instead of 8-node Lagrange', model: () => ctx.buildModel(4, { interp: 'hermite3' }) },
  { key: 'moon_merged_into_earth', what: 'rung 4 with the Moon\'s mass placed at Earth\'s centre instead of a separate Moon', model: () => mergedMoon(ctx.buildModel(4)) },
  { key: 'earth_j2', what: 'rung 4 plus Earth\'s oblateness (J2) acting on the body', model: () => ctx.buildModel(4, { earthJ2 }) },
  { key: 'sun_gm_de440_and_earth_j2', what: 'rung 4 with the DE440 Sun GM and Earth\'s J2', model: () => ctx.buildModel(4, { gmSun: 'de440', earthJ2 }) },
  { key: 'without_ceres_pallas_vesta', what: 'rung 4 without the three largest asteroids (their share of the asteroid rung)', model: () => without(ctx.buildModel(4), ['asteroid-1', 'asteroid-2', 'asteroid-4']) },
  { key: 'without_mercury', what: 'rung 4 without Mercury (the smallest planet of the nine)', model: () => without(ctx.buildModel(4), ['mercury']) },
];
const only = args.variants ? new Set(args.variants.split(',')) : null;
const rec0 = truth.bodies[0].records; const N = rec0.length; const IDX = { y1: Math.round(365.25 / 7), y5: Math.round(5 * 365.25 / 7), end: N - 1 };
const lines = [['variant', 'body', 'band', 'max_km', 'max_at', 'km_at_1y', 'km_at_5y', 'km_at_last_sample', 'max_km_through_2029-04-12', 'km_at_2029-04-19'].join('\t')];
const counts = [['variant', 'what', 'nea_under_1e5_km', 'nea_under_1e4_km', 'nea_under_1e3_km', 'nea_under_100_km', 'nea_under_10_km', 'nea_median_max_km', 'comets_under_1e3_km', 'apophis_max_km_through_2029-04-12', 'apophis_km_at_2029-04-19', 'apophis_max_km', 'ue34_max_km', 'hh_max_km', 'kp4_max_km'].join('\t')];
const iPre = rec0.findIndex((r) => r[0] === 2462238.5); const iPost = iPre + 1;   // 2029-04-12 and 2029-04-19
if (jdToIso(rec0[iPre][0]) !== '2029-04-12') throw new Error('index of 2029-04-12 not found');
const errsOut = {};
for (const v of VARIANTS) {
  if (only && !only.has(v.key)) continue;
  const model = v.model(); const per = {}; errsOut[v.key] = {};
  for (const b of truth.bodies) {
    const e = errorsAgainstTruth(b, runForward(b, model, ROUTES[PRIMARY]).pos); let maxI = 0; let pre = 0;
    for (let i = 0; i < N; i += 1) { if (e[i] > e[maxI]) maxI = i; if (i <= iPre && e[i] > pre) pre = e[i]; }
    per[b.key] = { band: b.band, max: e[maxI], pre, post: e[iPost] };
    if (['99942', '2012 UE34', '2025 HH', '2025 KP4', '433'].includes(b.key)) errsOut[v.key][b.key] = Array.from(e, (x) => Number(x.toFixed(3)));
    lines.push([v.key, b.key, b.band, e[maxI].toFixed(3), jdToIso(b.records[maxI][0]), e[IDX.y1].toFixed(3), e[IDX.y5].toFixed(3), e[IDX.end].toFixed(3), pre.toFixed(3), e[iPost].toFixed(3)].join('\t'));
  }
  const nea = Object.values(per).filter((x) => x.band === 'nea').map((x) => x.max).sort((a, c) => a - c); const com = Object.values(per).filter((x) => x.band === 'comet').map((x) => x.max);
  const under = (t) => nea.filter((x) => x < t).length;
  counts.push([v.key, v.what, under(1e5), under(1e4), under(1e3), under(100), under(10), nea[8].toFixed(2), com.filter((x) => x < 1e3).length, per['99942'].pre.toFixed(3), per['99942'].post.toFixed(1), per['99942'].max.toFixed(0), per['2012 UE34'].max.toFixed(0), per['2025 HH'].max.toFixed(0), per['2025 KP4'].max.toFixed(1)].join('\t'));
  console.log(`${v.key.padEnd(28)} NEAs under 1e5/1e4/1e3/100/10 km: ${under(1e5)}/${under(1e4)}/${under(1e3)}/${under(100)}/${under(10)}; median ${sig(nea[8], 3)} km; Apophis to 2029-04-12 ${sig(per['99942'].pre, 3)} km, one week after ${sig(per['99942'].post, 3)} km, max ${sig(per['99942'].max, 3)} km; UE34 ${sig(per['2012 UE34'].max, 3)}; HH ${sig(per['2025 HH'].max, 3)}; KP4 ${sig(per['2025 KP4'].max, 3)}`);
}
fs.writeFileSync(path.join(out, 'sensitivity-by-body.tsv'), lines.join('\n') + '\n');
fs.writeFileSync(path.join(out, 'sensitivity-counts.tsv'), counts.join('\n') + '\n');
fs.writeFileSync(path.join(out, 'sensitivity-errors-selected-bodies.json'), JSON.stringify(errsOut));
fs.writeFileSync(path.join(out, 'sensitivity.host.json'), JSON.stringify({ ...hostFacts(), compiledFrom: product.compiledFrom, earthJ2, route: ROUTES[PRIMARY].label }, null, 1));

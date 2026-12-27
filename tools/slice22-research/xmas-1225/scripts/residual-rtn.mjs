// residual-rtn.mjs --repo <clone> --product <compiled> --run <run clone root> --out <folder> --bodies a,b [--gm-sun de440]
// Splits the distance from JPL into radial, along-track and normal parts (frame from the truth's own position
// and velocity), for chosen bodies at rung 4, and prints the distance to Earth and to Venus at the same epochs.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, jdToIso, JD0, SPD, interpLagrange8 } from './lib.mjs';
import { prepare, runForward, ROUTES, PRIMARY } from './lib-ladder.mjs';
const args = parseArgs(process.argv.slice(2)); const ctx = await prepare(args); ctx.buildAsteroids();
const want = new Set((args.bodies || '99942').split(',')); const variant = args['gm-sun'] === 'de440' ? { gmSun: 'de440' } : {};
const lines = [['body', 'date', 'years_from_start', 'radial_km', 'along_track_km', 'normal_km', 'total_km', 'distance_to_earth_km', 'distance_to_venus_km', 'heliocentric_distance_km'].join('\t')];
const P = new Float64Array(3);
for (const b of ctx.truth.bodies.filter((x) => want.has(x.key))) {
  const run = runForward(b, ctx.buildModel(4, variant), ROUTES[PRIMARY]);
  for (let i = 0; i < b.records.length; i += 1) {
    const r = b.records[i].slice(1, 4); const v = b.records[i].slice(4, 7); const d = [run.pos[3 * i] - r[0], run.pos[3 * i + 1] - r[1], run.pos[3 * i + 2] - r[2]];
    const rn = Math.hypot(...r); const rh = r.map((x) => x / rn); const h = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]]; const hn = Math.hypot(...h); const nh = h.map((x) => x / hn);
    const th = [nh[1] * rh[2] - nh[2] * rh[1], nh[2] * rh[0] - nh[0] * rh[2], nh[0] * rh[1] - nh[1] * rh[0]]; const dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
    const t = (b.records[i][0] - JD0) * SPD; interpLagrange8(ctx.ws2.earth, t, P, 0); const de = Math.hypot(P[0] - r[0], P[1] - r[1], P[2] - r[2]); interpLagrange8(ctx.ws2.venus, t, P, 0); const dv = Math.hypot(P[0] - r[0], P[1] - r[1], P[2] - r[2]);
    lines.push([b.key, jdToIso(b.records[i][0]), ((b.records[i][0] - JD0) / 365.25).toFixed(4), dot(d, rh).toFixed(4), dot(d, th).toFixed(4), dot(d, nh).toFixed(4), Math.hypot(...d).toFixed(4), de.toFixed(0), dv.toFixed(0), rn.toFixed(0)].join('\t'));
  }
}
fs.writeFileSync(path.join(path.resolve(args.out), args.name || 'residual-rtn.tsv'), lines.join('\n') + '\n');

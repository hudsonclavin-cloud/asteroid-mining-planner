// nearest-planet.mjs --repo <clone> --product <compiled> --run <run clone root> --out <folder>
// For each truth body: the smallest distance to the Sun and to each of the nine perturbers, read at the truth's
// own 7-day samples (so a fast pass between two samples is under-read; JPL's close-approach list in the fixture
// is the authority for Earth, Moon, Venus, Mercury). Used to say which bodies pass near Jupiter or the Sun.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, jdToIso, JD0, SPD, interpLagrange8, PLANETS } from './lib.mjs';
import { prepare } from './lib-ladder.mjs';
const args = parseArgs(process.argv.slice(2)); const ctx = await prepare(args); const AU = 149597870.7;
const lines = [['body', 'band', 'nearest', 'smallest_distance_km_at_7_day_samples', 'smallest_distance_au', 'date'].join('\t')]; const P = new Float64Array(3); const E = new Float64Array(3);
for (const b of ctx.truth.bodies) {
  const best = new Map([['sun', [Infinity, 0]]]); for (const p of PLANETS) best.set(p.key, [Infinity, 0]);
  for (const r of b.records) {
    const t = (r[0] - JD0) * SPD; const d0 = Math.hypot(r[1], r[2], r[3]); if (d0 < best.get('sun')[0]) best.set('sun', [d0, r[0]]);
    for (const p of PLANETS) {
      interpLagrange8(ctx.ws2[p.key], t, P, 0); let x = P[0]; let y = P[1]; let z = P[2];
      if (p.center === 'earth') { interpLagrange8(ctx.ws2.earth, t, E, 0); x += E[0]; y += E[1]; z += E[2]; }
      const d = Math.hypot(x - r[1], y - r[2], z - r[3]); if (d < best.get(p.key)[0]) best.set(p.key, [d, r[0]]);
    }
  }
  for (const [k, [d, jd]] of best) lines.push([b.key, b.band, k, d.toFixed(0), (d / AU).toFixed(4), jdToIso(jd)].join('\t'));
}
fs.writeFileSync(path.join(path.resolve(args.out), 'nearest-approach-by-perturber.tsv'), lines.join('\n') + '\n');

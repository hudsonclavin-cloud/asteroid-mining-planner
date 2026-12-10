// Declination diagnostic: fit, per trajectory, the obliquity that would reproduce NHATS's printed dec,
// taking Aster's v-inf vector (equatorial, Aster's 84381.448" obliquity) back to the ecliptic.
import fs from 'node:fs';
import { quantile } from '../lib/aster.mjs';
const R = JSON.parse(fs.readFileSync(new URL('./results.json', import.meta.url), 'utf8'));
const E0 = (84381.448 / 3600) * Math.PI / 180;
const toEcl = (v) => [v[0], Math.cos(E0) * v[1] + Math.sin(E0) * v[2], -Math.sin(E0) * v[1] + Math.cos(E0) * v[2]];
const decWith = (ve, eps) => { const z = Math.sin(eps) * ve[1] + Math.cos(eps) * ve[2]; return Math.asin(z / Math.hypot(...ve)) * 180 / Math.PI; };
const fits = []; const resid = [];
for (const b of Object.values(R.bodies)) for (const t of b.trajectories) {
  for (const [vec, key] of [[t.aster.vinfDepEq, 'dec_dep'], [t.aster.vinfRetEq, 'dec_arr']]) {
    const ve = toEcl(vec); const target = Number(t.nhats[key]);
    const d0 = decWith(ve, E0);
    const slope = (decWith(ve, E0 + 1e-6) - decWith(ve, E0 - 1e-6)) / (2e-6 * 180 / Math.PI); // deg dec per deg eps
    resid.push({ key, d: d0 - target });
    if (Math.abs(slope) < 0.3) continue; // insensitive: skip
    // Newton on eps
    let eps = E0; for (let i = 0; i < 20; i++) { const f = decWith(ve, eps) - target; const s = (decWith(ve, eps + 1e-7) - decWith(ve, eps - 1e-7)) / 2e-7; eps -= f / s; }
    fits.push({ des: b.des, kind: t.kind, key, epsDeg: eps * 180 / Math.PI, slope, launch: t.launch });
  }
}
const s = fits.map((f) => f.epsDeg).sort((a, b) => a - b);
console.log('fits', s.length, 'p05', quantile(s, .05), 'p25', quantile(s, .25), 'median', quantile(s, .5), 'p75', quantile(s, .75), 'p95', quantile(s, .95));
console.log('Aster eps deg', E0 * 180 / Math.PI);
// does a single global eps reproduce within rounding? scan
let best = null;
for (let e = 23.43; e <= 23.45; e += 0.00001) {
  let within = 0, n = 0;
  for (const b of Object.values(R.bodies)) for (const t of b.trajectories) for (const [vec, key] of [[t.aster.vinfDepEq, 'dec_dep'], [t.aster.vinfRetEq, 'dec_arr']]) {
    n++; if (Math.abs(decWith(toEcl(vec), e * Math.PI / 180) - Number(t.nhats[key])) <= 0.0005 + 1e-9) within++;
  }
  if (!best || within > best.within) best = { eps: e, within, n };
}
console.log('best global eps', best);
fs.writeFileSync(new URL('./dec-obliquity.json', import.meta.url), JSON.stringify({ generatedUtc: new Date().toISOString(), node: process.version, asterEpsDeg: E0 * 180 / Math.PI, fitQuantiles: { n: s.length, p05: quantile(s, .05), p25: quantile(s, .25), median: quantile(s, .5), p75: quantile(s, .75), p95: quantile(s, .95) }, bestGlobalEps: best, fits }, null, 1) + '\n');

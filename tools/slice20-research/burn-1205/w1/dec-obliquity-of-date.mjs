// Hypothesis test: NHATS's dec_dep / dec_arr = declination of the v-inf vector after rotating J2000-ecliptic
// components to "equatorial" with the MEAN OBLIQUITY OF DATE (IAU 1980/Lieske: eps = 84381.448 - 46.8150 T
// - 0.00059 T^2 + 0.001813 T^3 arcsec, T Julian centuries TDB from J2000) at the event epoch
// (Earth departure for dec_dep, Earth arrival for dec_arr). Control: the J2000 obliquity at every epoch.
import fs from 'node:fs';
const R = JSON.parse(fs.readFileSync(new URL('./results.json', import.meta.url), 'utf8'));
const AS = Math.PI / 180 / 3600;
const E0 = 84381.448 * AS;
const epsOfDate = (jd) => { const T = (jd - 2451545.0) / 36525; return (84381.448 - 46.8150 * T - 0.00059 * T * T + 0.001813 * T ** 3) * AS; };
const toEcl = (v) => [v[0], Math.cos(E0) * v[1] + Math.sin(E0) * v[2], -Math.sin(E0) * v[1] + Math.cos(E0) * v[2]];
const decWith = (ve, eps) => Math.asin((Math.sin(eps) * ve[1] + Math.cos(eps) * ve[2]) / Math.hypot(...ve)) * 180 / Math.PI;
const res = { j2000: { within: 0, n: 0, maxAbs: 0 }, ofDate: { within: 0, n: 0, maxAbs: 0, misses: [] } };
for (const b of Object.values(R.bodies)) for (const t of b.trajectories) {
  for (const [vec, key, jd] of [[t.aster.vinfDepEq, 'dec_dep', t.t0], [t.aster.vinfRetEq, 'dec_arr', t.t3]]) {
    const ve = toEcl(vec); const target = Number(t.nhats[key]);
    for (const [name, eps] of [['j2000', E0], ['ofDate', epsOfDate(jd)]]) {
      const d = Math.abs(decWith(ve, eps) - target); const r = res[name];
      r.n++; r.maxAbs = Math.max(r.maxAbs, d); if (d <= 0.0005 + 1e-9) r.within++;
      else if (name === 'ofDate') r.misses.push({ des: b.des, kind: t.kind, key, launch: t.launch, absErrDeg: d, halfUnits: d / 0.0005 });
    }
  }
}
res.ofDate.misses.sort((a, b) => b.absErrDeg - a.absErrDeg);
console.log(JSON.stringify({ j2000: res.j2000, ofDate: { ...res.ofDate, misses: res.ofDate.misses.slice(0, 12) } }, null, 1));
fs.writeFileSync(new URL('./dec-obliquity-of-date.json', import.meta.url), JSON.stringify({ generatedUtc: new Date().toISOString(), node: process.version, model: 'mean obliquity of date, IAU1980 polynomial, at Earth departure (dec_dep) / Earth arrival (dec_arr)', ...res }, null, 1) + '\n');

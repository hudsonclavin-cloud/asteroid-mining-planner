// tolerance-study.mjs --repo <clone> --product <compiled> --out <folder>
// Sun-only: each integrator at several tolerances against the repository's analytic Kepler propagation from the
// first truth record, all 20 bodies, every truth epoch. Shows where truncation stops and rounding starts, and
// what each setting costs in force evaluations. Also: energy drift and forward-then-backward closure.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs, loadProduct, loadTruth, makeForce, makeGbs, makeDopri5, JD0, SPD, hostFacts } from './lib.mjs';
const args = parseArgs(process.argv.slice(2)); const repo = path.resolve(args.repo); const out = path.resolve(args.out);
const product = await loadProduct(args.product);
const { cartesianToElements } = await import(pathToFileURL(path.join(repo, 'tools/slice7-research/state-to-elements.mjs')).href);
const { bodies } = loadTruth(repo); const J2000 = 2451545.0; const jdToSec = (jd) => (jd - J2000) * SPD;
const elementsFromRecord = (rec) => { const el = cartesianToElements({ position_km: [rec[1], rec[2], rec[3]], velocity_km_per_s: [rec[4], rec[5], rec[6]], epoch_tdb_jd: rec[0] }); return { aM: el.a * 1000, e: el.e, iRad: el.i, omRad: el.om, wRad: el.w, maRad: el.ma, epochTdbSeconds: jdToSec(el.epoch_tdb_jd), _e: el.e, _aKm: el.a }; };
const energy = (y, gm) => 0.5 * (y[3] * y[3] + y[4] * y[4] + y[5] * y[5]) - gm / Math.hypot(y[0], y[1], y[2]);
const settings = [];
for (const tol of (args.gbs || '1e-11,1e-12,1e-13,1e-14,1e-15').split(',').map(Number)) for (const kTarget of (args.k || '7').split(',').map(Number)) settings.push({ name: `gbs tol ${tol} k ${kTarget}`, make: (f) => makeGbs(f, { tol, kTarget }) });
for (const tol of (args.dopri || '1e-12,1e-13,1e-14,1e-15').split(',').map(Number)) settings.push({ name: `dopri5 tol ${tol}`, make: (f) => makeDopri5(f, { tol }) });
const lines = [['setting', 'body', 'band', 'eccentricity', 'max_km_against_kepler', 'end_km_against_kepler', 'max_relative_energy_drift', 'closure_km', 'closure_mm_per_s', 'force_calls_forward', 'steps', 'rejects', 'smallest_step_s', 'floor_hits', 'ms_forward'].join('\t')];
const t0s = (bodies[0].records[0][0] - JD0) * SPD;
for (const s of settings) {
  let worst = 0; let worstBody = ''; let calls = 0; let ms = 0; let worstE = 0; let worstC = 0;
  for (const b of bodies) {
    const rec = b.records; const el = elementsFromRecord(rec[0]);
    const f = makeForce({ gmSun: product.gmSun, perturbers: [], relativity: false, c: product.c });
    const integ = s.make(f); const y = Float64Array.from(rec[0].slice(1)); const comp = new Float64Array(6);
    const e0 = energy(y, product.gmSun); let maxK = 0; let maxE = 0; let endK = 0;
    const t1 = process.hrtime.bigint();
    for (let i = 1; i < rec.length; i += 1) {
      integ.advance(t0s + (i - 1) * 7 * SPD, t0s + i * 7 * SPD, y, comp);
      const p = product.propagateKeplerianStateVectors(el, jdToSec(rec[i][0]));
      const d = Math.hypot(p.positionM.x / 1000 - y[0], p.positionM.y / 1000 - y[1], p.positionM.z / 1000 - y[2]);
      if (d > maxK) maxK = d; endK = d; const de = Math.abs(energy(y, product.gmSun) / e0 - 1); if (de > maxE) maxE = de;
    }
    const msF = Number(process.hrtime.bigint() - t1) / 1e6; const callsF = f.calls(); const st = { ...integ.stats };
    for (let i = rec.length - 1; i >= 1; i -= 1) integ.advance(t0s + i * 7 * SPD, t0s + (i - 1) * 7 * SPD, y, comp);
    const cl = Math.hypot(y[0] - rec[0][1], y[1] - rec[0][2], y[2] - rec[0][3]); const clv = Math.hypot(y[3] - rec[0][4], y[4] - rec[0][5], y[5] - rec[0][6]) * 1e6;
    lines.push([s.name, b.key, b.band, el._e.toFixed(4), maxK.toExponential(3), endK.toExponential(3), maxE.toExponential(2), cl.toExponential(3), clv.toExponential(3), callsF, st.steps, st.rejects, st.hMin.toFixed(1), st.floorHits ?? 0, msF.toFixed(2)].join('\t'));
    if (maxK > worst) { worst = maxK; worstBody = b.key; } calls += callsF; ms += msF; worstE = Math.max(worstE, maxE); worstC = Math.max(worstC, cl);
  }
  console.log(`${s.name.padEnd(22)} worst against Kepler ${worst.toExponential(2)} km (${worstBody}); worst energy drift ${worstE.toExponential(1)}; worst closure ${worstC.toExponential(1)} km; force calls per body ${Math.round(calls / bodies.length)}; ${(ms / bodies.length).toFixed(1)} ms per body`);
}
fs.writeFileSync(path.join(out, args.name || 'tolerance-study.tsv'), lines.join('\n') + '\n');
fs.writeFileSync(path.join(out, (args.name || 'tolerance-study.tsv').replace('.tsv', '.host.json')), JSON.stringify({ ...hostFacts(), compiledFrom: product.compiledFrom }, null, 1));

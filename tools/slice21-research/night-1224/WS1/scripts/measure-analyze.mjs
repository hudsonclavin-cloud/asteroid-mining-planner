// WS1 steps 3-4: held-out interpolation error with Aster's own interpolator.
// interpolateBodyState is imported from src/v2/core/interpolators/hermite.ts compiled by tsc with the
// flags of tests/v2-core-hermite.test.mjs into the store (not reimplemented). Truth = the 1 h pull.
// For step k hours: nodes = 1 h samples 0, k, 2k, ...; every other 1 h sample strictly inside the
// last node is held out and compared with the Hermite value from its two bracketing nodes
// (positions and velocities). Error = |r_interp - r_truth| in km.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BODIES, parseSamples, readJson, ephemSources, WS1_ROOT } from './fetcher.mjs';
// S21-NIGHT-A copy: raw read from WS1_ROOT/raw/*.txt.gz; hermite build from BUILD_CORE (env); outputs under WS1_ROOT.
const here = path.dirname(fileURLToPath(import.meta.url));
const BUILD = process.env.BUILD_CORE;
const { interpolateBodyState } = await import(pathToFileURL(path.join(BUILD, 'core', 'interpolators', 'hermite.js')).href);
const WINDOWS = [2027, 2043, 2059];
const STEPS = [['1h', 1], ['3h', 3], ['6h', 6], ['12h', 12], ['1d', 24], ['2d', 48], ['4d', 96], ['8d', 192], ['16d', 384], ['32d', 768]];
const J2000 = 2451545.0;
const out = [['body', 'window', 'step', 'step_h', 'nodes', 'heldout', 'worst_km', 'p99_km', 'worst_at_jd', 'note'].join('\t')];
const sources = {};
const result = {};
for (const b of BODIES) for (const y of WINDOWS) {
  const j = readJson(`m1h_${b.name}_${y}`);
  sources[`${b.name}_${y}`] = ephemSources(j.result);
  const s = parseSamples(j.result);
  // time from the index (exact), checked against the printed JD
  const jd0 = s[0][0];
  let maxJdDev = 0;
  const st = s.map((r, i) => {
    maxJdDev = Math.max(maxJdDev, Math.abs(r[0] - (jd0 + i / 24)));
    return { positionM: { x: r[1] * 1000, y: r[2] * 1000, z: r[3] * 1000 }, velocityMps: { x: r[4] * 1000, y: r[5] * 1000, z: r[6] * 1000 }, frame: 'x', tdbSeconds: (jd0 - J2000) * 86400 + i * 3600 };
  });
  if (maxJdDev > 1e-8) throw new Error(`${b.name} ${y}: printed JD deviates from uniform 1 h by ${maxJdDev} d`);
  for (const [label, k] of STEPS) {
    const lastNode = Math.floor((s.length - 1) / k) * k;
    const errs = [];
    let worst = 0, worstJd = null;
    for (let i = 0; i < lastNode; i++) {
      if (i % k === 0) continue;
      const a = Math.floor(i / k) * k;
      const p = interpolateBodyState(st[a], st[a + k], st[i].tdbSeconds);
      const dx = p.positionM.x - st[i].positionM.x, dy = p.positionM.y - st[i].positionM.y, dz = p.positionM.z - st[i].positionM.z;
      const e = Math.hypot(dx, dy, dz) / 1000;
      errs.push(e);
      if (e > worst) { worst = e; worstJd = s[i][0]; }
    }
    errs.sort((a, b) => a - b);
    const p99 = errs.length ? errs[Math.min(errs.length - 1, Math.ceil(0.99 * errs.length) - 1)] : NaN;
    const note = k === 1 ? 'no held-out points (truth = nodes)' : (k % 2 === 1 ? 'interval midpoint not on the 1 h grid; nearest held-out u=1/3,2/3' : '');
    out.push([b.name, y, label, k, lastNode / k + 1, errs.length, errs.length ? worst.toPrecision(6) : 'NA', errs.length ? p99.toPrecision(6) : 'NA', worstJd ?? 'NA', note].join('\t'));
    (result[b.name] ??= {})[label] ??= {};
    result[b.name][label][y] = { worst: errs.length ? worst : null, p99: errs.length ? p99 : null };
  }
}
fs.writeFileSync(path.join(WS1_ROOT, 'errors.tsv'), out.join('\n') + '\n');
fs.writeFileSync(path.join(WS1_ROOT, 'measure-result.json'), JSON.stringify({ result, sources }, null, 1));
// Step 4: the coarsest step with worst <= 0.5 km in all three windows.
const synth = { mercury: 0.47, moon: 0.67, venus: 1.53, earth: 1.78, mars: 3.27 };
const steps = [['body', 'chosen_step', 'chosen_step_h', 'worst_km_2027', 'worst_km_2043', 'worst_km_2059', 'next_coarser', 'next_coarser_worst_km_max', 'synthesis_1km_step_d', 'pass_1d', 'ephem_target_source', 'ephem_center_source'].join('\t')];
for (const b of BODIES) {
  let chosen = null, chosenIdx = -1;
  for (let i = 1; i < STEPS.length; i++) {
    const r = result[b.name][STEPS[i][0]];
    if (WINDOWS.every((y) => r[y].worst !== null && r[y].worst <= 0.5)) { chosen = STEPS[i]; chosenIdx = i; }
  }
  const c = chosen ? result[b.name][chosen[0]] : null;
  const nx = STEPS[chosenIdx + 1];
  const nxMax = nx ? Math.max(...WINDOWS.map((y) => result[b.name][nx[0]][y].worst)) : null;
  const pass1d = WINDOWS.every((y) => result[b.name]['1d'][y].worst <= 0.5);
  const src = sources[`${b.name}_2027`];
  steps.push([b.name, chosen ? chosen[0] : 'none<=3h', chosen ? chosen[1] : 'NA', ...WINDOWS.map((y) => (c ? c[y].worst.toPrecision(4) : 'NA')), nx ? nx[0] : 'NA', nxMax !== null ? nxMax.toPrecision(4) : 'NA', synth[b.name] ?? '', pass1d ? 'yes' : 'NO', src.target, src.center].join('\t'));
}
fs.writeFileSync(path.join(WS1_ROOT, 'steps.candidate.tsv'), steps.join('\n') + '\n');
console.log(steps.join('\n'));
// Note: the monotonicity of the chosen rule is checked by eye in errors.tsv (a coarser step can't pass where a finer fails).

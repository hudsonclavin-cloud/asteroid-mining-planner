// nongrav-fit.mjs --repo <clone> --product <compiled> --run <run clone root> --out <folder> --earth-j2 <value>
// A diagnostic, NOT a rung: what is missing for Apophis. Two numbers (a radial and an along-track acceleration,
// both falling as 1/r^2) are fitted to JPL's trajectory on the samples BEFORE the 2029 encounter only
// (2026-01-01 to 2029-04-12). The test is out of sample: does the trajectory AFTER the encounter then follow?
// The fitted numbers are this run's, from a fit to the truth; they are not JPL's published parameters.
// Controls, same run. Known-good: the same fit on two bodies that need no such term (433, 2010 KD) must return
// numbers far smaller than Apophis's. Known-bad: the fitted along-track number with its sign flipped must be
// far from JPL both before and after the encounter. (A first known-bad, a fit to shuffled samples, returned
// numbers so large that the orbit ran away and the integration did not end; it was stopped by hand and replaced.)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs, jdToIso, sig, hostFacts } from './lib.mjs';
import { prepare, runForward, errorsAgainstTruth, ROUTES, PRIMARY } from './lib-ladder.mjs';
const args = parseArgs(process.argv.slice(2)); const out = path.resolve(args.out);
const ctx = await prepare(args); ctx.buildAsteroids();
const { AU_KM } = await import(pathToFileURL(path.join(ctx.repo, 'tools/slice7-research/keplerian-propagate.mjs')).href);   // the repository's own value
const DAY = 86400; const toAuD2 = (kmS2) => kmS2 * DAY * DAY / AU_KM;
const j2 = { j2: Number(args['earth-j2']), radiusKm: ctx.product.earthRadiusKm, pole: [0, 0, 1] };
const rec0 = ctx.truth.bodies[0].records; const N = rec0.length; const iPre = rec0.findIndex((r) => r[0] === 2462238.5);
function fit(body, variant, lastIndex, truthRecords) {
  const base = (a1, a2) => ({ ...ctx.buildModel(4, variant), nongrav: { a1, a2, r0Km: AU_KM } });
  const resid = (a1, a2) => { const p = runForward(body, base(a1, a2), ROUTES[PRIMARY]).pos; const v = new Float64Array(3 * (lastIndex + 1)); for (let i = 0; i <= lastIndex; i += 1) for (let c = 0; c < 3; c += 1) v[3 * i + c] = p[3 * i + c] - truthRecords[i][1 + c]; return v; };
  let a1 = 0; let a2 = 0; const step = 1e-16;
  for (let it = 0; it < 3; it += 1) {
    const r = resid(a1, a2); const r1 = resid(a1 + step, a2); const r2 = resid(a1, a2 + step);
    let s11 = 0; let s12 = 0; let s22 = 0; let g1 = 0; let g2 = 0;
    for (let i = 0; i < r.length; i += 1) { const d1 = (r1[i] - r[i]) / step; const d2 = (r2[i] - r[i]) / step; s11 += d1 * d1; s12 += d1 * d2; s22 += d2 * d2; g1 += d1 * r[i]; g2 += d2 * r[i]; }
    const det = s11 * s22 - s12 * s12; a1 -= (s22 * g1 - s12 * g2) / det; a2 -= (s11 * g2 - s12 * g1) / det;
  }
  return { a1, a2, model: base(a1, a2) };
}
const lines = [['body', 'model', 'fitted_on', 'a1_radial_km_s2', 'a2_along_track_km_s2', 'a1_au_d2', 'a2_au_d2', 'max_km_through_2029-04-12', 'km_at_2029-04-19', 'km_at_2030-04-18', 'max_km_whole_window', 'km_at_last_sample'].join('\t')];
const iPost = iPre + 1; const i2030 = rec0.findIndex((r) => jdToIso(r[0]) === '2030-04-18');
const summary = { host: hostFacts(), compiledFrom: ctx.product.compiledFrom, route: ROUTES[PRIMARY].label, fitWindow: `${jdToIso(rec0[0][0])} to ${jdToIso(rec0[iPre][0])} (${iPre + 1} samples)`, law: '(1 au / r)^2 times [a1 radial + a2 along-track]', results: [] };
function report(body, name, fittedOn, model, a1, a2) {
  const e = errorsAgainstTruth(body, runForward(body, model, ROUTES[PRIMARY]).pos); let pre = 0; let mx = 0; for (let i = 0; i < N; i += 1) { if (i <= iPre && e[i] > pre) pre = e[i]; if (e[i] > mx) mx = e[i]; }
  lines.push([body.key, name, fittedOn, a1.toExponential(4), a2.toExponential(4), toAuD2(a1).toExponential(4), toAuD2(a2).toExponential(4), pre.toFixed(4), e[iPost].toFixed(3), e[i2030].toFixed(3), mx.toFixed(3), e[N - 1].toFixed(3)].join('\t'));
  summary.results.push({ body: body.key, name, fittedOn, a1KmS2: a1, a2KmS2: a2, a1AuD2: toAuD2(a1), a2AuD2: toAuD2(a2), maxPreKm: pre, weekAfterKm: e[iPost], y2030Km: e[i2030], maxKm: mx, endKm: e[N - 1] });
  console.log(`${body.key.padEnd(9)} ${name.padEnd(46)} a1 ${toAuD2(a1).toExponential(2)} a2 ${toAuD2(a2).toExponential(2)} au/d^2 | to 2029-04-12 ${sig(pre, 3)} km | week after ${sig(e[iPost], 3)} | 2030-04 ${sig(e[i2030], 3)} | max ${sig(mx, 3)} | end ${sig(e[N - 1], 3)}`);
  return e;
}
const apophis = ctx.truth.bodies.find((b) => b.key === '99942');
for (const [name, variant] of [['repository Sun GM', {}], ['DE440 Sun GM', { gmSun: 'de440' }], ['DE440 Sun GM and Earth J2', { gmSun: 'de440', earthJ2: j2 }], ['repository Sun GM and Earth J2', { earthJ2: j2 }]]) {
  report(apophis, `${name}, no extra term`, 'nothing', ctx.buildModel(4, variant), 0, 0);
  const f = fit(apophis, variant, iPre, apophis.records);
  report(apophis, `${name}, two fitted numbers`, 'samples before the encounter', f.model, f.a1, f.a2);
}
// controls
for (const key of ['433', '2010 KD']) {
  const b = ctx.truth.bodies.find((x) => x.key === key); report(b, 'DE440 Sun GM, no extra term (control body)', 'nothing', ctx.buildModel(4, { gmSun: 'de440' }), 0, 0);
  const f = fit(b, { gmSun: 'de440' }, iPre, b.records); report(b, 'DE440 Sun GM, two fitted numbers (control body)', 'samples before 2029-04-12', f.model, f.a1, f.a2);
}
{ // known-bad: the fitted along-track number with the opposite sign
  const variant = { gmSun: 'de440', earthJ2: j2 }; const f = fit(apophis, variant, iPre, apophis.records);
  report(apophis, 'DE440 Sun GM and Earth J2, fitted a2 with its sign flipped (known-bad)', 'samples before the encounter, then a2 negated', { ...ctx.buildModel(4, variant), nongrav: { a1: f.a1, a2: -f.a2, r0Km: AU_KM } }, f.a1, -f.a2);
}
fs.writeFileSync(path.join(out, 'nongrav-fit.tsv'), lines.join('\n') + '\n');
fs.writeFileSync(path.join(out, 'nongrav-fit.json'), JSON.stringify(summary, null, 1));

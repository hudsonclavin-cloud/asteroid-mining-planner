#!/usr/bin/env node
/**
 * WS2-R12 (B1-F04): relative error of hyp2f1b against an independent evaluation.
 *
 * The comment at src/v2/core/lambert/lambert-multi-rev.ts:10 says "Dispatch 37.5 measured hyp2f1b relative
 * error <= 1e-9 through x^2 = 0.95". No artifact for that exists. This script measures it.
 *
 * hyp2f1b(s) = 2F1(3, 1; 5/2; s). Its argument in production is S1 = (1 - lambda - x*eta)/2 with
 * eta = y - lambda*x and y = sqrt(1 - lambda^2 (1 - x^2)) (src/v2/core/lambert/tof.ts:66-69), reached only when
 * M = 0 and sqrt(0.6) < x < sqrt(1.4). It is never reached for M >= 1. So the error is reported against BOTH:
 *   (1) S1, the real argument: a dense sweep over [-0.2, 0.9] (production probe: [-0.0863, 0.1073]);
 *   (2) x^2, through production's tof_equation branch: a sweep of lambda in [-1, 1] and x^2 in (0.6, 1.4), the
 *       S1 each pair produces, and the worst relative error of hyp2f1b(S1) by x^2 band.
 *
 * Independent evaluator: the Euler integral 2F1(3,1;5/2;s) = 3 * int_0^1 u^2 (1 - s + s u^2)^-3 du
 * (smooth integrand), by composite Simpson with N = 4000 and N = 16000 intervals. The difference between the two
 * is recorded as the evaluator's own error bound; no production code is used for the reference.
 *
 * Build first (hyp2f1b only):
 *   node node_modules/typescript/bin/tsc --outDir .tmp-tests/hyp2f1b-measure --rootDir src/v2 --module NodeNext \
 *     --target ES2020 --moduleResolution NodeNext --isolatedModules true src/v2/core/lambert/hyp2f1b.ts
 * Run from the repo root:
 *   node tools/slice21-research/carried/measure-hyp2f1b-error.mjs
 * Output: tools/slice21-research/carried/hyp2f1b-error.json
 * Reads no network and no committed data.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..', '..');
const BUILD = path.join(REPO, '.tmp-tests', 'hyp2f1b-measure');
const OUT = path.join(REPO, 'tools', 'slice21-research', 'carried', 'hyp2f1b-error.json');
const { hyp2f1b } = await import(pathToFileURL(path.join(BUILD, 'core', 'lambert', 'hyp2f1b.js')).href);

const euler = (s, n) => 3 * simpsonRaw(s, n);
function simpsonRaw(s, n) {
  const f = (u) => u * u * (1 - s + s * u * u) ** -3;
  const h = 1 / n;
  let acc = f(0) + f(1);
  for (let i = 1; i < n; i++) acc += f(i * h) * (i % 2 === 1 ? 4 : 2);
  return (acc * h) / 3;
}
const rel = (a, b) => Math.abs(a - b) / Math.abs(b);

// (1) dense sweep over S1.
const S1_LO = -0.2;
const S1_HI = 0.9;
const S1_STEPS = 11000;
const bands = [[-0.2, -0.0863], [-0.0863, 0], [0, 0.1073], [0.1073, 0.4], [0.4, 0.5], [0.5, 0.9]];
const s1Bands = bands.map(([lo, hi]) => ({ lo, hi, worstRel: 0, worstAt: null, evaluatorBound: 0, n: 0 }));
let evaluatorBoundMax = 0;
for (let i = 0; i <= S1_STEPS; i++) {
  const s = S1_LO + ((S1_HI - S1_LO) * i) / S1_STEPS;
  const a = euler(s, 4000);
  const b = euler(s, 16000);
  const e = rel(hyp2f1b(s), b);
  const ev = rel(a, b);
  evaluatorBoundMax = Math.max(evaluatorBoundMax, ev);
  for (const band of s1Bands) {
    if (s >= band.lo && (s < band.hi || (band.hi === 0.9 && s <= band.hi))) {
      band.n += 1;
      if (e > band.worstRel) { band.worstRel = e; band.worstAt = s; }
      band.evaluatorBound = Math.max(band.evaluatorBound, ev);
    }
  }
}

// (2) through production's branch: lambda in [-1, 1], x^2 in (0.6, 1.4).
const xsqBands = [[0.6, 0.8], [0.8, 0.9], [0.9, 0.95], [0.95, 1.0], [1.0, 1.2], [1.2, 1.4]].map(([lo, hi]) => ({
  lo, hi, pairs: 0, s1Min: Infinity, s1Max: -Infinity, worstRel: 0, worstAt: null,
}));
const LAMBDA_STEPS = 400;
const XSQ_STEPS = 800;
for (let i = 0; i <= LAMBDA_STEPS; i++) {
  const lam = -1 + (2 * i) / LAMBDA_STEPS;
  for (let j = 1; j < XSQ_STEPS; j++) {
    const xsq = 0.6 + (0.8 * j) / XSQ_STEPS;
    const x = Math.sqrt(xsq);
    const y = Math.sqrt(1 - lam * lam * (1 - x * x));
    const eta = y - lam * x;
    const s1 = (1 - lam - x * eta) * 0.5;
    if (!(s1 < 0.999)) continue;
    const band = xsqBands.find((b) => xsq >= b.lo && xsq < b.hi);
    if (!band) continue;
    const e = rel(hyp2f1b(s1), euler(s1, 4000));
    band.pairs += 1;
    band.s1Min = Math.min(band.s1Min, s1);
    band.s1Max = Math.max(band.s1Max, s1);
    if (e > band.worstRel) { band.worstRel = e; band.worstAt = { lambda: lam, xSquared: xsq, s1 }; }
  }
}
const throughXsq95 = xsqBands.filter((b) => b.hi <= 0.95).reduce((m, b) => Math.max(m, b.worstRel), 0);

const out = {
  generatedAtUtc: new Date().toISOString(),
  purpose: 'Relative error of hyp2f1b against an independent Euler-integral evaluation; the measurement the comment at lambert-multi-rev.ts:10 cites without an artifact (WS2-R12 / B1-F04).',
  host: { node: process.version, platform: `${os.type()} ${os.release()} ${os.arch()}`, hostname: os.hostname() },
  command: 'node tools/slice21-research/carried/measure-hyp2f1b-error.mjs',
  reference: { method: '2F1(3,1;5/2;s) = 3 * int_0^1 u^2 (1 - s + s u^2)^-3 du, composite Simpson', n: [4000, 16000], evaluatorBoundRelMax: evaluatorBoundMax },
  argumentS1: { sweep: { lo: S1_LO, hi: S1_HI, steps: S1_STEPS }, bands: s1Bands },
  argumentXSquared: {
    sweep: { lambdaSteps: LAMBDA_STEPS, xSquaredSteps: XSQ_STEPS, xSquaredRange: [0.6, 1.4] },
    note: 'Production reaches hyp2f1b only for M = 0 and sqrt(0.6) < x < sqrt(1.4) (tof.ts:66). Never for M >= 1, which is where the 0.90 cap in lambert-multi-rev.ts applies.',
    bands: xsqBands.map((b) => ({ ...b, s1Min: Number.isFinite(b.s1Min) ? b.s1Min : null, s1Max: Number.isFinite(b.s1Max) ? b.s1Max : null })),
    worstRelThroughXSquared095: throughXsq95,
  },
};
fs.writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`, 'utf8');
console.log(`evaluator bound (N=4000 vs 16000), rel max : ${evaluatorBoundMax.toExponential(3)}`);
for (const b of s1Bands) console.log(`S1 [${b.lo}, ${b.hi}) worst rel ${b.worstRel.toExponential(3)} at ${b.worstAt}`);
for (const b of out.argumentXSquared.bands) console.log(`x^2 [${b.lo}, ${b.hi}) pairs ${b.pairs} S1 [${b.s1Min}, ${b.s1Max}] worst rel ${b.worstRel.toExponential(3)}`);
console.log(`worst rel through x^2 = 0.95: ${throughXsq95.toExponential(3)}`);
console.log(`written ${path.relative(REPO, OUT)}`);

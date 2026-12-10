// W4 comparison: independent poliastro izzo (python-side.json) vs Aster (aster-side.json) vs XR3's committed rows.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mulberry32, quantile } from '../lib/aster.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const AS = JSON.parse(fs.readFileSync(path.join(here, 'aster-side.json'), 'utf8'));
const PY = JSON.parse(fs.readFileSync(path.join(here, 'python-side.json'), 'utf8'));
const pyBy = new Map(PY.bodies.map((b) => [b.bin, b]));
const joined = AS.bodies.filter((b) => b.status === 'ok').map((b) => ({ ...b, py: pyBy.get(b.bin) })).filter((b) => b.py);

const median = (xs) => quantile(xs.slice().sort((a, b) => a - b), 0.5);
function claim(list, getM0, getM1, getWins) {
  const n = list.length; const winners = list.filter(getWins);
  const gains = winners.map((b) => getM0(b) - getM1(b));
  return { n, m1Wins: winners.length, fraction: winners.length / n, medianGainKmS: gains.length ? median(gains) : null };
}
function bootstrap(list, getM0, getM1, getWins, B = 10000, seed = 20261205) {
  const rand = mulberry32(seed); const fr = []; const mg = [];
  for (let k = 0; k < B; k++) {
    const s = Array.from({ length: list.length }, () => list[Math.floor(rand() * list.length)]);
    const c = claim(s, getM0, getM1, getWins); fr.push(c.fraction); if (c.medianGainKmS !== null) mg.push(c.medianGainKmS);
  }
  fr.sort((a, b) => a - b); mg.sort((a, b) => a - b);
  return { B, seed, fraction95: [quantile(fr, 0.025), quantile(fr, 0.975)], medianGain95: [quantile(mg, 0.025), quantile(mg, 0.975)] };
}
const py = { m0: (b) => b.py.minM0, m1: (b) => b.py.minM1, w: (b) => b.py.m1Wins === 1 };
const pyU = { m0: (b) => b.py.minM0Unflagged, m1: (b) => b.py.minM1Unflagged, w: (b) => b.py.m1WinsUnflagged === 1 };
const xr = { m0: (b) => b.xr3.computedM0KmS, m1: (b) => b.xr3.minM1KmS, w: (b) => b.xr3.m1Wins === 1 };
const xrU = { w: (b) => b.xr3.m1WinsUnflagged === 1 };

const result = {
  generatedUtc: new Date().toISOString(), node: process.version, pythonMeta: PY.meta,
  claimSource: 'tools/slice20-research/longrun2/xr3-m1-returns/REPORT.md (PRIMARY: 20,455 of 39,993 bodies, 51.1%; median gain 0.402 km/s); SLICE_20_FOUNDING.md 9.4 item 5',
  definition: 'Per body: compare-path best practical window (731x100, M=0, 2026-01-01..2040-01-01); return grid t_d in [t_a+8, t_a+730.5] d (723), TOF 182.5-1826.25 d (100); Earth arrivals after the fixture end refused; minimum asteroid-departure |v_inf| over converged cells at M=0 and at M=1 (both branches); M=1 wins if strictly lower; gain = min M0 - min M1 over winners.',
  sample: { n: joined.length, seed: AS.seed, from: `${AS.population.xr3RowsOk} XR3 rows with status ok` },
  original: { global: { fraction: 20455 / 39993, medianGainKmS: 0.402 }, sameBodiesFromXr3Rows: claim(joined, xr.m0, xr.m1, xr.w) },
  independent: { allConverged: { ...claim(joined, py.m0, py.m1, py.w), bootstrap: bootstrap(joined, py.m0, py.m1, py.w) },
    unflaggedOnly: { ...claim(joined, pyU.m0, pyU.m1, pyU.w), xr3SameBodies: joined.filter(xrU.w).length } },
  asterReconstructionControl: { m0Equal6dp: joined.filter((b) => b.control.m0Equal6dp).length, m1Equal6dp: joined.filter((b) => b.control.m1Equal6dp).length, refusedEqual: joined.filter((b) => b.control.refusedEqual).length },
};
// per-body disagreements: independent vs Aster (full precision)
const dM0 = joined.map((b) => (b.py.minM0 !== null && b.aster.minM0 !== null ? Math.abs(b.py.minM0 - b.aster.minM0) : null)).filter((x) => x !== null).sort((a, b) => a - b);
const dM1 = joined.map((b) => (b.py.minM1 !== null && b.aster.minM1 !== null ? Math.abs(b.py.minM1 - b.aster.minM1) : null)).filter((x) => x !== null).sort((a, b) => a - b);
result.perBody = {
  absDiffMinM0KmS: { n: dM0.length, median: quantile(dM0, 0.5), max: dM0.at(-1) },
  absDiffMinM1KmS: { n: dM1.length, median: quantile(dM1, 0.5), max: dM1.at(-1) },
  existenceMismatch: joined.filter((b) => (b.py.minM0 === null) !== (b.aster.minM0 === null) || (b.py.minM1 === null) !== (b.aster.minM1 === null)).map((b) => b.des),
  m1WinsDisagreeWithAster: joined.filter((b) => b.py.m1Wins !== b.aster.m1Wins).map((b) => ({ des: b.des, py: b.py, aster: b.aster })),
  m1WinsDisagreeWithXr3: joined.filter((b) => b.py.m1Wins !== b.xr3.m1Wins).map((b) => b.des),
  unflaggedWinsDisagreeWithXr3: joined.filter((b) => b.py.m1WinsUnflagged !== b.xr3.m1WinsUnflagged).map((b) => ({ des: b.des, py: b.py.m1WinsUnflagged, xr3: b.xr3.m1WinsUnflagged })),
  largeDiffs: joined.filter((b) => (b.py.minM0 !== null && Math.abs(b.py.minM0 - b.aster.minM0) > 1e-9) || (b.py.minM1 !== null && b.aster.minM1 !== null && Math.abs(b.py.minM1 - b.aster.minM1) > 1e-9))
    .map((b) => ({ des: b.des, pyM0: b.py.minM0, asM0: b.aster.minM0, pyM1: b.py.minM1, asM1: b.aster.minM1 })),
  pythonFailures: { m0Failed: PY.bodies.reduce((s, b) => s + b.counts.m0Failed, 0), m1Failed: PY.bodies.reduce((s, b) => s + b.counts.m1Failed, 0) },
};
fs.writeFileSync(path.join(here, 'w4-summary.json'), JSON.stringify(result, null, 1) + '\n');
const csv = ['des,bin,arrivalJd,xr3_minM0,xr3_minM1,xr3_m1Wins,aster_minM0,aster_minM1,aster_m1Wins,py_minM0,py_minM1,py_m1Wins,py_minM0Unflagged,py_minM1Unflagged,py_m1WinsUnflagged,xr3_m1WinsUnflagged,refused,py_m1Failed'];
for (const b of joined) csv.push([JSON.stringify(b.des), b.bin, b.arrivalJd, b.xr3.computedM0KmS, b.xr3.minM1KmS, b.xr3.m1Wins, b.aster.minM0, b.aster.minM1, b.aster.m1Wins,
  b.py.minM0, b.py.minM1, b.py.m1Wins, b.py.minM0Unflagged, b.py.minM1Unflagged, b.py.m1WinsUnflagged, b.xr3.m1WinsUnflagged, b.aster.refused, b.py.counts.m1Failed].join(','));
fs.writeFileSync(path.join(here, 'w4-per-body.csv'), csv.join('\n') + '\n');
console.log(JSON.stringify({ sample: result.sample, original: result.original, independent: result.independent, perBody: { ...result.perBody, m1WinsDisagreeWithAster: result.perBody.m1WinsDisagreeWithAster.length, largeDiffs: result.perBody.largeDiffs.slice(0, 5) } }, null, 1));

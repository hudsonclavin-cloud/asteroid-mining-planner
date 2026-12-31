// node lookup-cost.mjs <compiled product folder> [--out file.json]
// Audit-map measurements that need no browser:
//   a. the product's two lookups (linear scan in core/interpolators/hermite, bisection in porkchop/earth-index)
//      return the same state for the same time (2,000 random times per series);
//   b. what one lookup costs as the series grows from today's 151 nodes to 12,784 (1 d, 2026-2060) and 51,133
//      (6 h, 2026-2060);
//   c. node times are exact: every node's TDB seconds is an integer and the spacing is exactly the step.
// Known-good and known-bad in the same run: the equality check must pass on the real pair and must FAIL when one
// side is evaluated 1 s later.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BODIES, STEP_HOURS, STORE } from './fetcher.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const compiled = path.resolve(process.argv[2]);
const outFile = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null;
const { ingestHorizonsTarget } = await import(pathToFileURL(path.join(compiled, 'boundary', 'horizons.js')).href);
const { interpolateBodyStateSeries } = await import(pathToFileURL(path.join(compiled, 'core', 'interpolators', 'hermite.js')).href);
const { interpolateIndexedBodyStateSeries } = await import(pathToFileURL(path.join(compiled, 'porkchop', 'earth-index.js')).href);
const statesOf = (name) => { const g = JSON.parse(fs.readFileSync(path.join(STORE, 'ws2work', 'grid', `${name}.json`), 'utf8')); return ingestHorizonsTarget(name, { targetId: g.targetId, records: g.records, origin: g.origin, frame: 'ICRF/J2000' }).map((s) => s.state); };
let seed = 20261226; const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const same = (a, b) => Object.is(a.positionM.x, b.positionM.x) && Object.is(a.positionM.y, b.positionM.y) && Object.is(a.positionM.z, b.positionM.z) && Object.is(a.velocityMps.x, b.velocityMps.x) && Object.is(a.velocityMps.y, b.velocityMps.y) && Object.is(a.velocityMps.z, b.velocityMps.z) && a.tdbSeconds === b.tdbSeconds && a.frame === b.frame;
const quant = (v) => { const s = v.slice().sort((a, b) => a - b); const q = (p) => s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; return { count: s.length, p50: q(0.5), p95: q(0.95), max: s[s.length - 1] }; };

const earth = statesOf('earth'); const mercury = statesOf('mercury');
const today = earth.filter((s) => s.tdbSeconds >= (2461389.5 - 2451545) * 86400 && s.tdbSeconds <= (2461539.5 - 2451545) * 86400);
const series = [
  { label: 'earth, 151 nodes (today\'s 150-day rolling span)', body: 'earth', states: today },
  { label: 'earth, 12,784 nodes (1 d, 2026-2060)', body: 'earth', states: earth },
  { label: 'mercury, 51,133 nodes (6 h, 2026-2060)', body: 'mercury', states: mercury },
];
const result = { node: process.version, compiledFrom: JSON.parse(fs.readFileSync(path.join(compiled, 'COMPILED-FROM.json'), 'utf8')), lookups: [], nodeTimes: [] };
const rows = [['series', 'nodes', 'lookups', 'identical_states', 'known_bad_detected', 'linear_us_p50', 'linear_us_p95', 'linear_us_max', 'bisection_us_p50', 'bisection_us_p95', 'bisection_us_max', 'linear_ms_per_frame_of_21_lookups_p50'].join('\t')];
for (const s of series) {
  const first = s.states[0].tdbSeconds; const last = s.states[s.states.length - 1].tdbSeconds;
  const times = Array.from({ length: 2000 }, () => first + random() * (last - first));
  let identical = 0; let badDetected = 0; const linear = []; const indexed = [];
  for (const t of times) {
    let a; let b;
    // Each lookup is timed over 5 repetitions to rise above the clock's resolution.
    let t0 = performance.now(); for (let k = 0; k < 5; k += 1) a = interpolateBodyStateSeries(s.body, s.states, t); linear.push((performance.now() - t0) * 200);
    t0 = performance.now(); for (let k = 0; k < 5; k += 1) b = interpolateIndexedBodyStateSeries(s.body, s.states, t); indexed.push((performance.now() - t0) * 200);
    if (same(a, b)) identical += 1;
    if (t + 1 <= last && !same(a, interpolateIndexedBodyStateSeries(s.body, s.states, t + 1))) badDetected += 1;
  }
  const ql = quant(linear); const qi = quant(indexed);
  result.lookups.push({ series: s.label, nodes: s.states.length, lookups: times.length, identical, knownBadDetected: badDetected, linearMicroseconds: ql, bisectionMicroseconds: qi });
  rows.push([s.label, s.states.length, times.length, identical, badDetected, ql.p50.toFixed(2), ql.p95.toFixed(2), ql.max.toFixed(1), qi.p50.toFixed(2), qi.p95.toFixed(2), qi.max.toFixed(1), (ql.p50 * 21 / 1000).toFixed(3)].join('\t'));
}
for (const body of BODIES) {
  const states = statesOf(body.name); const step = STEP_HOURS[body.name] * 3600;
  let integers = 0; let exactSpacing = 0;
  for (let i = 0; i < states.length; i += 1) { if (Number.isInteger(states[i].tdbSeconds)) integers += 1; if (i > 0 && states[i].tdbSeconds - states[i - 1].tdbSeconds === step) exactSpacing += 1; }
  result.nodeTimes.push({ body: body.name, nodes: states.length, integerTdbSeconds: integers, exactSpacing, expectedSpacings: states.length - 1 });
}
fs.writeFileSync(path.join(here, '..', 'lookup-cost.tsv'), rows.join('\n') + '\n');
if (outFile) fs.writeFileSync(outFile, JSON.stringify(result, null, 1));
for (const r of rows) console.log(r.replace(/\t/g, '  '));
console.log('node times exact for every body:', result.nodeTimes.every((n) => n.integerTdbSeconds === n.nodes && n.exactSpacing === n.expectedSpacings));
const ok = result.lookups.every((l) => l.identical === l.lookups && l.knownBadDetected > 0);
console.log(`controls: every real pair identical = ${result.lookups.every((l) => l.identical === l.lookups)}; known-bad (1 s later) detected = ${result.lookups.every((l) => l.knownBadDetected > 0)}`);
process.exitCode = ok ? 0 : 2;

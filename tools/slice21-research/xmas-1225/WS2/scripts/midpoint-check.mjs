// node midpoint-check.mjs <compiled product folder> [--out <file.json>] [--committed <WS2/data folder>]
// With --committed the grid and the midpoint truth are read from the files committed under WS2/data (no store, no
// JPL); the tables are then compared with the committed ones instead of being rewritten.
// WS2 step 1: the held-out interpolation error of the stored grid, by a route that shares neither the samples nor
// the measuring code of the earlier runs.
//   truth    Horizons states at every interval MIDPOINT of the stored grid (half a step off the grid), pulled
//            separately in CSV layout and read by parseCsvVectors;
//   product  the stored grid goes through the product's own loader (boundary/horizons ingestHorizonsTarget: km to
//            m, JD to TDB seconds) and the product's own lookup (porkchop/earth-index
//            interpolateIndexedBodyStateSeries: bisection, then the cubic Hermite of core/interpolators/hermite),
//            both IMPORTED from a tsc build of src/v2, not restated here;
//   compare  |r_interpolated - r_truth| per midpoint.
// Controls in the same run: known-good (node epochs asked in CSV layout must equal the grid digit for digit and
// interpolate with zero error) and known-bad (a grid with every second node removed must fail 0.5 km).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BODIES, STEP_HOURS, STORE, readRaw, parseCsvVectors } from './fetcher.mjs';
import { midpointPlan } from './pull-all.mjs';
import { CONTROL } from './pull-control.mjs';
import { SPANS, f64DeltaShuffled } from './chunk-lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const compiled = path.resolve(argv[0]);
const outFile = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : null;
const committed = argv.includes('--committed') ? path.resolve(argv[argv.indexOf('--committed') + 1]) : null;
const { ingestHorizonsTarget, convertHorizonsRecord } = await import(pathToFileURL(path.join(compiled, 'boundary', 'horizons.js')).href);
const { interpolateIndexedBodyStateSeries } = await import(pathToFileURL(path.join(compiled, 'porkchop', 'earth-index.js')).href);
const FRAME = 'ICRF/J2000';
const EARLIER_WINDOW_YEARS = new Set([2027, 2043, 2059]); // the three one-year windows of the 2026-12-19 measurement

const quant = (values) => {
  const v = values.slice().sort((a, b) => a - b);
  const q = (p) => v[Math.min(v.length - 1, Math.max(0, Math.ceil(p * v.length) - 1))];
  return { count: v.length, p50: q(0.5), p95: q(0.95), max: v[v.length - 1] };
};
const errKm = (a, b) => Math.hypot(a.positionM.x - b.positionM.x, a.positionM.y - b.positionM.y, a.positionM.z - b.positionM.z) / 1000;
const errMmS = (a, b) => Math.hypot(a.velocityMps.x - b.velocityMps.x, a.velocityMps.y - b.velocityMps.y, a.velocityMps.z - b.velocityMps.z) * 1000;
// Calendar date of a TDB Julian date, to the minute (TDB read as a plain clock; no leap seconds involved).
const whenOf = (jd) => new Date(Math.round((jd - 2440587.5) * 86400000)).toISOString().slice(0, 16).replace('T', ' ');
const yearOf = (jd) => Number(whenOf(jd).slice(0, 4));
function loadGrid(name) {
  if (!committed) return JSON.parse(fs.readFileSync(path.join(STORE, 'ws2work', 'grid', `${name}.json`), 'utf8'));
  const body = BODIES.find((b) => b.name === name);
  const records = [];
  for (const span of SPANS) {
    const part = f64DeltaShuffled.decode(fs.readFileSync(path.join(committed, 'grid-chunks', `${name}-${span.key}.bin`)));
    if (records.length > 0) part.shift(); // neighbouring chunks share one node
    for (const r of part) records.push(r);
  }
  return { name, targetId: body.command, center: body.center, origin: body.origin, stepHours: STEP_HOURS[name], records };
}
// Midpoint truth rows as [jdTdb, x, y, z, vx, vy, vz] in km and km/s.
function midpointRecords(name) {
  if (committed) return f64DeltaShuffled.decode(fs.readFileSync(path.join(committed, 'midpoint-truth', `${name}.bin`)));
  const rows = [];
  for (const req of midpointPlan().filter((r) => r.body.name === name)) for (const row of parseCsvVectors(readRaw(req.id, 'txt'))) rows.push([row.jdTdb, ...row.km, ...row.kmPerS]);
  return rows;
}
const statesOf = (grid) => ingestHorizonsTarget(grid.name, { targetId: grid.targetId, records: grid.records, origin: grid.origin, frame: FRAME }).map((s) => s.state);

const result = { node: process.version, compiledFrom: JSON.parse(fs.readFileSync(path.join(compiled, 'COMPILED-FROM.json'), 'utf8')), bodies: {}, controls: {} };
const table = [['body', 'step_h', 'midpoints', 'p50_km', 'p95_km', 'max_km', 'over_0.5_km', 'over_1_km', 'max_at_tdb', 'exactly_half_step', 'midpoints_outside_2027_2043_2059', 'max_km_outside', 'over_0.5_km_outside', 'vel_p95_mm_s', 'vel_max_mm_s', 'passes_0.5_km', 'earlier_headline', 'agrees'].join('\t')];
const decades = [['body', 'years', 'midpoints', 'p95_km', 'max_km', 'over_0.5_km'].join('\t')];
const span = (y) => (y < 2030 ? '2026-2029' : y < 2040 ? '2030-2039' : y < 2050 ? '2040-2049' : '2050-2060');
const years = [['body', 'year', 'midpoints', 'max_km', 'vel_max_mm_s'].join('\t')];
// Hardest geometry: the tenth of the midpoints nearest the centre body (Mercury at perihelion, the Moon at perigee)
// against the tenth farthest from it.
const geometry = [['body', 'group', 'midpoints', 'distance_min_km', 'distance_max_km', 'p50_km', 'p95_km', 'max_km', 'over_0.5_km'].join('\t')];
for (const body of BODIES) {
  const grid = loadGrid(body.name);
  const states = statesOf(grid);
  const stepSeconds = STEP_HOURS[body.name] * 3600;
  const errors = []; const velocity = []; const outside = []; const byDecade = new Map(); const byYear = new Map(); const distances = []; let half = 0; let worst = { km: -1, at: '' };
  {
    for (const record of midpointRecords(body.name)) {
      const truth = convertHorizonsRecord(body.name, record, { targetId: grid.targetId, origin: grid.origin, frame: FRAME }).state;
      const got = interpolateIndexedBodyStateSeries(body.name, states, truth.tdbSeconds);
      const km = errKm(got, truth); const mmS = errMmS(got, truth);
      errors.push(km); velocity.push(mmS); distances.push([Math.hypot(truth.positionM.x, truth.positionM.y, truth.positionM.z) / 1000, km]);
      if (Math.abs(((truth.tdbSeconds - states[0].tdbSeconds) / stepSeconds) % 1 - 0.5) < 1e-9) half += 1;
      const year = yearOf(record[0]);
      if (!EARLIER_WINDOW_YEARS.has(year)) outside.push(km);
      const key = span(year); if (!byDecade.has(key)) byDecade.set(key, []); byDecade.get(key).push(km);
      const y = byYear.get(year) ?? { n: 0, km: 0, mmS: 0 }; y.n += 1; y.km = Math.max(y.km, km); y.mmS = Math.max(y.mmS, mmS); byYear.set(year, y);
      if (km > worst.km) worst = { km, at: whenOf(record[0]) };
    }
  }
  const q = quant(errors); const qv = quant(velocity); const qo = quant(outside);
  const over = (list, limit) => list.filter((v) => v > limit).length;
  const passes = over(errors, 0.5) === 0;
  result.bodies[body.name] = { stepHours: STEP_HOURS[body.name], km: q, over05: over(errors, 0.5), over1: over(errors, 1), worstAt: worst.at, exactlyHalfStep: half, outsideEarlierWindows: { ...qo, over05: over(outside, 0.5) }, velocityMmS: qv, passes };
  table.push([body.name, STEP_HOURS[body.name], q.count, q.p50.toExponential(3), q.p95.toExponential(3), q.max.toExponential(3), over(errors, 0.5), over(errors, 1), worst.at, half, qo.count, qo.max.toExponential(3), over(outside, 0.5), qv.p95.toExponential(3), qv.max.toExponential(3), passes ? 'yes' : 'NO', 'pass (10 of 10 reported)', passes ? 'yes' : 'NO'].join('\t'));
  distances.sort((a, b) => a[0] - b[0]); const tenth = Math.floor(distances.length / 10);
  for (const [label, part] of [['nearest tenth to the centre body', distances.slice(0, tenth)], ['farthest tenth', distances.slice(-tenth)]]) {
    const g = quant(part.map((d) => d[1]));
    geometry.push([body.name, label, part.length, part[0][0].toFixed(0), part[part.length - 1][0].toFixed(0), g.p50.toExponential(3), g.p95.toExponential(3), g.max.toExponential(3), part.filter((d) => d[1] > 0.5).length].join('\t'));
  }
  for (const [year, y] of [...byYear.entries()].sort((a, b) => a[0] - b[0])) years.push([body.name, year, y.n, y.km.toExponential(3), y.mmS.toExponential(3)].join('\t'));
  for (const [key, list] of [...byDecade.entries()].sort()) { const d = quant(list); decades.push([body.name, key, d.count, d.p95.toExponential(3), d.max.toExponential(3), over(list, 0.5)].join('\t')); }
}

// Known-good control: Earth 2030 at node epochs, CSV route against the stored grid (needs the raw response).
if (committed) result.controls.knownGood = { what: 'not run with --committed: it needs the raw control response in the store', clean: null };
else {
  const grid = loadGrid(CONTROL.body); const states = statesOf(grid);
  const byJd = new Map(grid.records.map((r) => [r[0], r]));
  let rows = 0; let identical = 0; let maxKm = 0;
  for (const row of parseCsvVectors(readRaw(CONTROL.id, 'txt'))) {
    rows += 1;
    const stored = byJd.get(row.jdTdb); const mine = [row.jdTdb, ...row.km, ...row.kmPerS];
    if (stored && stored.every((v, i) => Object.is(v, mine[i]))) identical += 1;
    const truth = convertHorizonsRecord(CONTROL.body, mine, { targetId: grid.targetId, origin: grid.origin, frame: FRAME }).state;
    maxKm = Math.max(maxKm, errKm(interpolateIndexedBodyStateSeries(CONTROL.body, states, truth.tdbSeconds), truth));
  }
  result.controls.knownGood = { what: 'Earth 2030, 366 node epochs asked in CSV layout', rows, recordsIdenticalToGrid: identical, maxErrorKm: maxKm, clean: rows === CONTROL.rows && identical === rows && maxKm === 0 };
}
// Known-bad controls: every second node removed (twice the LOCK-5 step); the removed nodes are the truth.
result.controls.knownBad = {};
for (const name of ['mercury', 'moon']) {
  const states = statesOf(loadGrid(name));
  const kept = states.filter((_, i) => i % 2 === 0);
  const errors = [];
  for (let i = 1; i < states.length - 1; i += 2) errors.push(errKm(interpolateIndexedBodyStateSeries(name, kept, states[i].tdbSeconds), states[i]));
  const q = quant(errors);
  result.controls.knownBad[name] = { what: `${name} at ${2 * STEP_HOURS[name]} h (every second node removed)`, ...q, over05: errors.filter((v) => v > 0.5).length, caught: errors.some((v) => v > 0.5) };
}
// Refusal outside the data (the product code must throw, not clamp).
{
  const states = statesOf(loadGrid('earth'));
  let refusedAfter = false; let refusedBefore = false;
  try { interpolateIndexedBodyStateSeries('earth', states, states[states.length - 1].tdbSeconds + 1); } catch { refusedAfter = true; }
  try { interpolateIndexedBodyStateSeries('earth', states, states[0].tdbSeconds - 1); } catch { refusedBefore = true; }
  result.controls.refusesOutsideData = { oneSecondAfterLastNode: refusedAfter, oneSecondBeforeFirstNode: refusedBefore };
}
const tableText = table.join('\n') + '\n'; const spanText = decades.join('\n') + '\n'; const yearText = years.join('\n') + '\n'; const geometryText = geometry.join('\n') + '\n';
if (committed) {
  const sameTable = fs.readFileSync(path.join(here, '..', 'midpoint-errors.tsv'), 'utf8') === tableText;
  const sameSpans = fs.readFileSync(path.join(here, '..', 'midpoint-errors-by-span.tsv'), 'utf8') === spanText && fs.readFileSync(path.join(here, '..', 'midpoint-errors-by-year.tsv'), 'utf8') === yearText && fs.readFileSync(path.join(here, '..', 'midpoint-errors-geometry.tsv'), 'utf8') === geometryText;
  result.offline = { sameTable, sameSpans };
  console.log(`from the committed data: midpoint-errors.tsv reproduced byte for byte = ${sameTable}; midpoint-errors-by-span.tsv, -by-year.tsv and -geometry.tsv = ${sameSpans}`);
} else {
  fs.writeFileSync(path.join(here, '..', 'midpoint-errors.tsv'), tableText);
  fs.writeFileSync(path.join(here, '..', 'midpoint-errors-by-span.tsv'), spanText);
  fs.writeFileSync(path.join(here, '..', 'midpoint-errors-by-year.tsv'), yearText);
  fs.writeFileSync(path.join(here, '..', 'midpoint-errors-geometry.tsv'), geometryText);
}
if (outFile) fs.writeFileSync(outFile, JSON.stringify(result, null, 1));
for (const line of table) console.log(line.split('\t').slice(0, 13).join('  '));
console.log('controls:', JSON.stringify(result.controls));
const controlsOk = (committed ? result.offline.sameTable && result.offline.sameSpans : result.controls.knownGood.clean) && Object.values(result.controls.knownBad).every((c) => c.caught);
console.log(`controls: known-good clean = ${result.controls.knownGood.clean}; known-bad caught = ${Object.values(result.controls.knownBad).every((c) => c.caught)}`);
process.exitCode = controlsOk ? 0 : 2;

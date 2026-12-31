// node offmid-check.mjs pull                                    10 JPL requests (one per body), through the run's fetcher
// node offmid-check.mjs check <compiled product folder> [--out file.json] [--committed <WS2/data folder>]
//
// Why: the midpoint census (midpoint-check.mjs) measures POSITION error where a cubic Hermite's position error
// peaks (the middle of an interval). Its VELOCITY error is smallest there: the leading error term of the
// derivative is zero at the midpoint and largest at u = (3 - sqrt 3)/6 = 0.2113 of the interval. A census at
// midpoints only therefore understates velocity error, and it assumes rather than shows that the midpoint is where
// position error peaks. This check asks Horizons for one year per body (the year of that body's worst midpoint) at
// 0.2111 of each interval and measures both.
//   expected if the error is the plain fourth-derivative term: position error here = 16 u^2 (1-u)^2 = 0.4437 of
//   the neighbouring midpoint error; velocity error here = 3.08 x (midpoint position error) / step.
// Controls in the same run: known-good (velocity error at the nodes themselves is exactly 0) and known-bad (with
// every second node removed, the velocity error at the removed nodes' neighbours must grow about 8 times).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BODIES, STEP_HOURS, STORE, readRaw, parseCsvVectors, horizonsCsvUrl, fetchJpl, ledgerCount, TripwireA } from './fetcher.mjs';
import { okIds } from './pull-all.mjs';
import { SPANS, f64DeltaShuffled } from './chunk-lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const OFFMID_MANIFEST = path.join(here, '..', 'offmid-manifest.tsv');
const OFFSET = { 24: '05:04', 12: '02:32', 6: '01:16' }; // 0.2111 of the step, to the minute
const stepLabel = (h) => (h % 24 === 0 ? `${h / 24}d` : `${h}h`);
const days = (a, b) => (Date.UTC(...b) - Date.UTC(...a)) / 86400000;
const worstYear = () => Object.fromEntries(fs.readFileSync(path.join(here, '..', 'midpoint-errors.tsv'), 'utf8').trim().split('\n').slice(1).map((l) => { const c = l.split('\t'); return [c[0], Number(c[8].slice(0, 4))]; }));
export function offmidPlan() {
  const years = worstYear();
  return BODIES.map((body) => {
    const h = STEP_HOURS[body.name]; const y = years[body.name];
    const d = y === 2060 ? days([2060, 0, 1], [2060, 11, 31]) : days([y, 0, 1], [y + 1, 0, 1]);
    return { id: `offmid_${body.name}_${y}_${stepLabel(h)}`, body, year: y, start: `${y}-01-01 ${OFFSET[h]}`, stop: y === 2060 ? '2060-12-31' : `${y + 1}-01-01`, step: stepLabel(h), rows: d * (24 / h) };
  });
}

const mode = process.argv[1] === fileURLToPath(import.meta.url) ? process.argv[2] : 'imported';
if (mode === 'imported') { /* only offmidPlan is wanted */ } else if (mode === 'pull') {
  try {
    const done = okIds(OFFMID_MANIFEST);
    for (const r of offmidPlan()) {
      if (done.has(r.id)) continue;
      await fetchJpl({ id: r.id, url: horizonsCsvUrl(r.body, r.start, r.stop, r.step), kind: 'txt', manifestPath: OFFMID_MANIFEST, purpose: 'ws2-offmid',
        validate: (text) => { const n = parseCsvVectors(text).length; return n === r.rows ? null : `rows ${n} != ${r.rows}`; } });
      console.log(new Date().toISOString(), 'ok', r.id, 'ledger', ledgerCount());
    }
  } catch (error) { if (error instanceof TripwireA) { console.error('TRIPWIRE A:', error.message); process.exitCode = 3; } else throw error; }
} else if (mode === 'check') {
  const argv = process.argv.slice(3);
  const compiled = path.resolve(argv[0]);
  const outFile = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : null;
  const committed = argv.includes('--committed') ? path.resolve(argv[argv.indexOf('--committed') + 1]) : null;
  const { ingestHorizonsTarget, convertHorizonsRecord } = await import(pathToFileURL(path.join(compiled, 'boundary', 'horizons.js')).href);
  const { interpolateIndexedBodyStateSeries } = await import(pathToFileURL(path.join(compiled, 'porkchop', 'earth-index.js')).href);
  const FRAME = 'ICRF/J2000';
  const quant = (values) => { const v = values.slice().sort((a, b) => a - b); const q = (p) => v[Math.min(v.length - 1, Math.max(0, Math.ceil(p * v.length) - 1))]; return { count: v.length, p50: q(0.5), p95: q(0.95), max: v[v.length - 1] }; };
  const posKm = (a, b) => Math.hypot(a.positionM.x - b.positionM.x, a.positionM.y - b.positionM.y, a.positionM.z - b.positionM.z) / 1000;
  const velMmS = (a, b) => Math.hypot(a.velocityMps.x - b.velocityMps.x, a.velocityMps.y - b.velocityMps.y, a.velocityMps.z - b.velocityMps.z) * 1000;
  const decodeAll = (folder, name) => { const records = []; for (const span of SPANS) { const part = f64DeltaShuffled.decode(fs.readFileSync(path.join(committed, folder, `${name}-${span.key}.bin`))); if (records.length > 0) part.shift(); for (const r of part) records.push(r); } return records; };
  const gridOf = (body) => (committed ? { targetId: body.command, origin: body.origin, records: decodeAll('grid-chunks', body.name) } : JSON.parse(fs.readFileSync(path.join(STORE, 'ws2work', 'grid', `${body.name}.json`), 'utf8')));
  const rows = [['body', 'step_h', 'year', 'points_at_0.211_of_step', 'pos_p95_km', 'pos_max_km', 'midpoint_pos_max_km_same_year', 'ratio_pos_max', 'ratio_expected', 'vel_p50_mm_s', 'vel_p95_mm_s', 'vel_max_mm_s', 'vel_max_predicted_mm_s', 'vel_at_midpoints_max_mm_s_same_year', 'known_good_vel_at_nodes_mm_s', 'known_bad_vel_ratio_at_double_step'].join('\t')];
  const result = { node: process.version, compiledFrom: JSON.parse(fs.readFileSync(path.join(compiled, 'COMPILED-FROM.json'), 'utf8')), bodies: {} };
  let controlsOk = true;
  for (const r of offmidPlan()) {
    const name = r.body.name; const h = STEP_HOURS[name]; const stepSeconds = h * 3600;
    const grid = gridOf(r.body);
    const options = { targetId: grid.targetId, origin: grid.origin, frame: FRAME };
    const states = ingestHorizonsTarget(name, { ...options, records: grid.records }).map((s) => s.state);
    const truthRecords = committed ? f64DeltaShuffled.decode(fs.readFileSync(path.join(committed, 'offmid-truth', `${name}.bin`)))
      : parseCsvVectors(readRaw(r.id, 'txt')).map((row) => [row.jdTdb, ...row.km, ...row.kmPerS]);
    const pos = []; const vel = []; const fractions = [];
    // The requested epochs are whole minutes TDB. Horizons prints the epoch as a Julian date to 1e-9 d (86 microseconds,
    // 2.6 m of Earth's motion), so the epoch is taken as the whole second nearest the printed one, which is the epoch
    // that was asked for; a printed epoch further than 1 ms from a whole second stops the check.
    const epochOf = (record) => { const raw = convertHorizonsRecord(name, record, options).state; const t = Math.round(raw.tdbSeconds); if (Math.abs(t - raw.tdbSeconds) > 1e-3) throw new Error(`${name}: epoch ${record[0]} is not a whole second`); return { truth: raw, t }; };
    for (const record of truthRecords) {
      const { truth, t } = epochOf(record);
      const got = interpolateIndexedBodyStateSeries(name, states, t);
      pos.push(posKm(got, truth)); vel.push(velMmS(got, truth));
      fractions.push((((t - states[0].tdbSeconds) / stepSeconds) % 1 + 1) % 1);
    }
    // The same year's midpoints, from the nodes alone: drop every second node and the dropped node is a midpoint
    // of the doubled step. That is the known-bad control. For the same-step midpoint error use the census table.
    const first = truthRecords[0][0]; const last = truthRecords[truthRecords.length - 1][0];
    const inYear = (s) => s.tdbSeconds >= (first - 2451545) * 86400 - stepSeconds && s.tdbSeconds <= (last - 2451545) * 86400 + stepSeconds;
    const kept = states.filter((_, i) => i % 2 === 0);
    const coarse = [];
    for (const record of truthRecords) { const { truth, t } = epochOf(record); coarse.push(velMmS(interpolateIndexedBodyStateSeries(name, kept, t), truth)); }
    let atNodes = 0; for (const s of states) if (inYear(s)) atNodes = Math.max(atNodes, velMmS(interpolateIndexedBodyStateSeries(name, states, s.tdbSeconds), s));
    const census = fs.readFileSync(path.join(here, '..', 'midpoint-errors-by-year.tsv'), 'utf8').trim().split('\n').map((l) => l.split('\t')).find((c) => c[0] === name && Number(c[1]) === r.year);
    const midMaxKm = Number(census[3]); const midVelMax = Number(census[4]);
    const qp = quant(pos); const qv = quant(vel); const qc = quant(coarse);
    const u = fractions[0]; const expectedRatio = 16 * u * u * (1 - u) * (1 - u);
    const predictedVel = Math.abs(2 * u * (u - 1) * (2 * u - 1)) / (1 / 16) * (midMaxKm * 1e6) / stepSeconds; // mm/s
    const badRatio = qc.p50 / qv.p50;
    if (atNodes !== 0 || !(badRatio > 3)) controlsOk = false;
    result.bodies[name] = { year: r.year, fraction: u, position: qp, velocity: qv, midpointMaxKmSameYear: midMaxKm, ratio: qp.max / midMaxKm, expectedRatio, predictedVelMaxMmS: predictedVel, velAtMidpointsMaxMmS: midVelMax, knownGoodVelAtNodesMmS: atNodes, knownBadVelRatio: badRatio };
    rows.push([name, h, r.year, qp.count, qp.p95.toExponential(3), qp.max.toExponential(3), midMaxKm.toExponential(3), (qp.max / midMaxKm).toFixed(3), expectedRatio.toFixed(3), qv.p50.toExponential(3), qv.p95.toExponential(3), qv.max.toExponential(3), predictedVel.toExponential(3), midVelMax.toExponential(3), atNodes, badRatio.toFixed(2)].join('\t'));
  }
  const text = rows.join('\n') + '\n';
  if (committed) { const same = fs.readFileSync(path.join(here, '..', 'offmid-errors.tsv'), 'utf8') === text; console.log(`from the committed data: offmid-errors.tsv reproduced byte for byte = ${same}`); if (!same) controlsOk = false; }
  else fs.writeFileSync(path.join(here, '..', 'offmid-errors.tsv'), text);
  if (outFile) fs.writeFileSync(outFile, JSON.stringify(result, null, 1));
  for (const row of rows) console.log(row.replace(/\t/g, '  '));
  console.log(`controls: known-good (0 at nodes) and known-bad (doubling the step multiplies velocity error by more than 3) = ${controlsOk}`);
  process.exitCode = controlsOk ? 0 : 2;
} else { console.error('usage: offmid-check.mjs pull | check <compiled product folder>'); process.exitCode = 1; }

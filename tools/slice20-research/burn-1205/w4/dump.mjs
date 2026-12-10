// W4 Node side. For a seeded sample of XR3's bodies (status ok), reconstruct XR3's primary window with the
// PRODUCTION compare path (XR3's COMPARE params, copied verbatim from
// tools/slice20-research/longrun2/xr3-m1-returns/run-shard-m1.mjs), build the DEC-20-2 return grid
// (723 x 100), and:
//  (1) dump the exact positions Aster uses to binary files in scratch (asteroid r,v at each return departure;
//      Earth r at each arrival, NaN where refused by DEC-20-3) for the independent Python solver;
//  (2) compute Aster's own minima with production lambertMultiRev (all converged branches, XR3 semantics),
//      as the reconstruction control against XR3's committed computedM0KmS / minM1KmS.
// Usage: node w4/dump.mjs [--n 240]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { importV2, loadAster, mulberry32, repoRoot, scratch } from '../lib/aster.mjs';

console.debug = () => {};
const here = path.dirname(fileURLToPath(import.meta.url));
const N = Number(process.argv[process.argv.indexOf('--n') + 1] || 240);
const SEED = 20261205;
const binDir = path.join(scratch, 'w4-bin');
fs.mkdirSync(binDir, { recursive: true });

// ---- XR3 rows --------------------------------------------------------------------------------------
const xr3Dir = path.join(repoRoot, 'tools/slice20-research/longrun2/xr3-m1-returns');
const rows = [];
let columns;
for (let s = 0; s < 4; s++) {
  const j = JSON.parse(fs.readFileSync(path.join(xr3Dir, `xr3-m1-${s}of4.json`), 'utf8'));
  columns = j.columns;
  for (const r of j.rows) rows.push(Object.fromEntries(columns.map((c, i) => [c, r[i]])));
}
const okRows = rows.filter((r) => r.status === 'ok').sort((a, b) => (a.des < b.des ? -1 : a.des > b.des ? 1 : 0));
const rand = mulberry32(SEED);
const idx = okRows.map((_, i) => i);
for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
const sample = idx.slice(0, N).map((i) => okRows[i]);

// ---- production modules ----------------------------------------------------------------------------
const A = await loadAster();
const { computeCompareData } = await importV2('porkchop/compare-data.js');
const { LAUNCH_VEHICLES, SPACECRAFT_STATIONKEEPING_MPS, deterministicMarginMps } = await importV2('porkchop/launch-vehicles.js');
const { interpolateBodyStateSeries, interpolateBodyState } = await importV2('core/interpolators/hermite.js');
const { ingestSlice2Fixture } = await importV2('boundary/horizons.js');
const { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } = A.units;
const MU = A.kep.GM_SUN_M3_S2 / 1e9;
const earthSeries = ingestSlice2Fixture(JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/v2/data/horizons-inner-solar-system-2026-2040.json'), 'utf8'))).earth.map((s) => s.state);
const absoluteKm2S2 = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests/fixtures/v2/lambert-screen-cache.json'), 'utf8')).metadata.feasibleC3MaxKm2S2;

// own bisection Earth lookup over production interpolateBodyState; gated against production below
const times = Float64Array.from(earthSeries.map((s) => s.tdbSeconds));
const firstS = times[0], lastS = times[times.length - 1];
function earthAt(t) {
  let lo = 0, hi = times.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >>> 1; if (times[mid] <= t) lo = mid; else hi = mid; }
  if (times[lo] === t) return earthSeries[lo];
  if (times[hi] === t) return earthSeries[hi];
  return interpolateBodyState(earthSeries[lo], earthSeries[hi], t);
}
{
  const r = mulberry32(SEED + 1); const eps = [firstS, lastS];
  for (let k = 0; k < 2000; k++) eps.push(firstS + r() * (lastS - firstS));
  for (const t of eps) {
    const a = interpolateBodyStateSeries('earth', earthSeries, t), b = earthAt(t);
    for (const k of ['x', 'y', 'z']) if (a.positionM[k] !== b.positionM[k] || a.velocityMps[k] !== b.velocityMps[k]) throw new Error(`Earth lookup gate failed at ${t}`);
  }
}

// XR3's COMPARE constants (verbatim) and its utcMidnightToJdTdb
const COMPARE = { departureStartUtc: '2026-01-01', departureEndUtc: '2040-01-01', nDep: 731, nTof: 100, tofMinDays: 182.5, tofMaxDays: 1826.25, M: 0, thresholdMode: 'relative', deltaKm2S2: 5, bMinCells: 2, referenceRendezvousMps: 1000 };
const RETURN = { stayMinDays: 8, stayMaxDays: 730.5, nDep: 723, nTof: 100, tofMinDays: 182.5, tofMaxDays: 1826.25 };
const utc0 = (d) => J2000_TDB_JULIAN_DATE + (Date.parse(`${d}T00:00:00Z`) / 1000 - 946_728_000 + 69.184) / SECONDS_PER_DAY;
const params = {
  depStartJdTdb: utc0(COMPARE.departureStartUtc), depEndJdTdb: utc0(COMPARE.departureEndUtc), nDep: COMPARE.nDep, nTof: COMPARE.nTof,
  tofMinDays: COMPARE.tofMinDays, tofMaxDays: COMPARE.tofMaxDays, M: 0, thresholdMode: COMPARE.thresholdMode, deltaKm2S2: COMPARE.deltaKm2S2,
  absoluteKm2S2, bMinCells: COMPARE.bMinCells,
  earthSpanJdTdb: { firstSample: J2000_TDB_JULIAN_DATE + firstS / SECONDS_PER_DAY, lastSample: J2000_TDB_JULIAN_DATE + lastS / SECONDS_PER_DAY },
  vehicle: LAUNCH_VEHICLES[0],
  dvBudget: { rendezvousMps: COMPARE.referenceRendezvousMps, stationkeepingMps: SPACECRAFT_STATIONKEEPING_MPS, marginMps: deterministicMarginMps(COMPARE.referenceRendezvousMps) },
};
const deps = {
  getEarthStateAtTdbSeconds: (t) => interpolateBodyStateSeries('earth', earthSeries, t),
  propagateTargetStateAtTdbSeconds: (el, t) => A.kep.propagateKeplerianStateVectors(el, t),
};
const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) / (n - 1)) * i);
const tofs = linspace(RETURN.tofMinDays, RETURN.tofMaxDays, RETURN.nTof);
const depCellDays = (params.depEndJdTdb - params.depStartJdTdb) / (COMPARE.nDep - 1);
const tofCellDays = (COMPARE.tofMaxDays - COMPARE.tofMinDays) / (COMPARE.nTof - 1);
const r6 = (x) => (x === null || x === undefined ? null : Math.round(x * 1e6) / 1e6);

const outPath = path.join(here, 'aster-side.json');
const out = { generatedUtc: new Date().toISOString(), node: process.version, commit: '1c51e93e45232affc0f7ad6ec76a2088c5fdc6cd', seed: SEED,
  population: { xr3RowsOk: okRows.length }, compare: COMPARE, returnGrid: RETURN, absoluteKm2S2, earthLookupGate: 'pass (2,002 epochs, exact)', bodies: [] };
for (const [k, row] of sample.entries()) {
  const body = A.fixture.asteroids[`asteroid-${row.des}`];
  const rec = { k, des: row.des, xr3: { computedM0KmS: row.computedM0KmS, minM1KmS: row.minM1KmS, bestKmS: row.bestKmS, m1Wins: row.m1Wins, bestUnflaggedKmS: row.bestUnflaggedKmS, m1WinsUnflagged: row.m1WinsUnflagged, retRefused: row.retRefused } };
  const [res] = computeCompareData([{ bodyId: body.bodyId, bodyElements: body.elements }], params, deps);
  const best = res.ok ? res.segmentation.bestPractical : null;
  if (!best) { rec.status = 'no-window-now'; out.bodies.push(rec); continue; }
  const di = Math.round((best.argmin.depJd - params.depStartJdTdb) / depCellDays), ti = Math.round((best.argmin.tofDays - COMPARE.tofMinDays) / tofCellDays);
  const cell = res.grid.cells[di * COMPARE.nTof + ti];
  const arrivalJd = cell.depJD + cell.tofDays;
  const deps2 = linspace(arrivalJd + RETURN.stayMinDays, arrivalJd + RETURN.stayMaxDays, RETURN.nDep);
  const astR = new Float64Array(RETURN.nDep * 3), astV = new Float64Array(RETURN.nDep * 3), earthR = new Float64Array(RETURN.nDep * RETURN.nTof * 3);
  let min0 = Infinity, min1 = Infinity, refused = 0, conv0 = 0, cells1 = 0;
  for (let i = 0; i < RETURN.nDep; i++) {
    const depS = (deps2[i] - J2000_TDB_JULIAN_DATE) * SECONDS_PER_DAY;
    const st = A.kep.propagateKeplerianStateVectors(body.elements, depS);
    const r1 = [st.positionM.x / 1000, st.positionM.y / 1000, st.positionM.z / 1000];
    const va = [st.velocityMps.x / 1000, st.velocityMps.y / 1000, st.velocityMps.z / 1000];
    astR.set(r1, i * 3); astV.set(va, i * 3);
    for (let j = 0; j < RETURN.nTof; j++) {
      const o = (i * RETURN.nTof + j) * 3;
      const arrS = depS + tofs[j] * SECONDS_PER_DAY;
      if (arrS > lastS) { earthR[o] = earthR[o + 1] = earthR[o + 2] = NaN; refused++; continue; }
      const e = earthAt(arrS);
      const r2 = [e.positionM.x / 1000, e.positionM.y / 1000, e.positionM.z / 1000];
      earthR.set(r2, o);
      const tofS = tofs[j] * SECONDS_PER_DAY;
      for (const M of [0, 1]) {
        const sol = A.lam.lambertMultiRev(r1, r2, tofS, MU, M, true);
        if (!sol) continue;
        let any = false;
        for (const b of sol.branches) {
          if (!b.converged) continue; any = true;
          const v = Math.hypot(b.v1[0] - va[0], b.v1[1] - va[1], b.v1[2] - va[2]);
          if (M === 0 && v < min0) min0 = v; if (M === 1 && v < min1) min1 = v;
        }
        if (any) { if (M === 0) conv0++; else cells1++; }
      }
    }
  }
  const file = path.join(binDir, `${String(k).padStart(4, '0')}.bin`);
  const header = Buffer.from(JSON.stringify({ des: row.des, nDep: RETURN.nDep, nTof: RETURN.nTof, depJd: deps2, tofDays: tofs, mu: MU }));
  const hl = Buffer.alloc(4); hl.writeUInt32LE(header.length);
  fs.writeFileSync(file, Buffer.concat([hl, header, Buffer.from(astR.buffer), Buffer.from(astV.buffer), Buffer.from(earthR.buffer)]));
  rec.status = 'ok'; rec.arrivalJd = arrivalJd; rec.bin = path.basename(file);
  rec.aster = { minM0: Number.isFinite(min0) ? min0 : null, minM1: Number.isFinite(min1) ? min1 : null, refused, convergedM0Cells: conv0, cellsWithConvergedM1: cells1 };
  rec.aster.m1Wins = rec.aster.minM1 !== null && (rec.aster.minM0 === null || rec.aster.minM1 < rec.aster.minM0) ? 1 : 0;
  rec.control = { m0Equal6dp: r6(rec.aster.minM0) === row.computedM0KmS, m1Equal6dp: r6(rec.aster.minM1) === row.minM1KmS, refusedEqual: refused === row.retRefused, m1WinsEqual: rec.aster.m1Wins === row.m1Wins };
  out.bodies.push(rec);
  if (k % 20 === 0) { fs.writeFileSync(outPath, JSON.stringify(out, null, 1) + '\n'); console.log(k, row.des, JSON.stringify(rec.control)); }
}
fs.writeFileSync(outPath, JSON.stringify(out, null, 1) + '\n');
const ok = out.bodies.filter((b) => b.status === 'ok');
console.log('done', ok.length, 'm0Equal', ok.filter((b) => b.control.m0Equal6dp).length, 'm1Equal', ok.filter((b) => b.control.m1Equal6dp).length,
  'refusedEqual', ok.filter((b) => b.control.refusedEqual).length, 'm1WinsEqual', ok.filter((b) => b.control.m1WinsEqual).length);

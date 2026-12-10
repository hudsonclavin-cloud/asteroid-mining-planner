#!/usr/bin/env node
// S20-NIGHT-W4-2026-12-09-A, Worker 4: independent re-derivation of the return leg. STEP 1 OF 2 (Node side).
//
// LEADS-grade. Nothing here is imported by production code. It compiles the PRODUCTION modules to scratch (never
// committed) with the repo's own tsc, then for each sampled L1 body:
//   1. takes the porkchop page's best outbound cell (default state: family "both", filter ON, 200 x 100 grid, the
//      composite grid's minimum selected-branch C3), exactly as the page reads it;
//   2. builds the paired-return window from that cell's arrival (DEC-20-2: stay 8 d .. 730.5 d, TOF 182.5 .. 1826.25 d,
//      200 x 100) through the production pairedReturnGridParams;
//   3. dumps Aster's OWN asteroid state at every departure epoch and Aster's OWN Earth state at every arrival epoch
//      of that grid (NaN for cells Aster refuses as earth-span), as raw Float64 for step 2 (Python) to re-solve;
//   4. dumps, for every cell and every branch of both families, what Aster's kernel produced
//      (converged, asteroid-departure v-inf, Earth-arrival v-inf, arrival C3, through-sun flag);
//   5. records Aster's own selection (filter ON and OFF) and the panel's counts (countReturnCells).
// Step 2 (rederive.py) solves every cell independently and compares.
//
// Usage: node dump.mjs [--n 100] [--scratch DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  makeIndexedEarthLookup, makeUtcMidnightToJdTdb, seededShuffle, writeJsonAtomic,
} from '../../longrun/lib/common.mjs';

console.debug = () => {}; // lambertMultiRev logs one line per M = 1 no-solution cell

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..', '..');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : fallback;
};
const N_BODIES = Number(arg('n', '100'));
const scratch = arg('scratch', path.join(os.tmpdir(), 'w4-night'));
const buildDir = path.join(scratch, 'build');
const dumpDir = path.join(scratch, 'dump');
fs.mkdirSync(dumpDir, { recursive: true });
const SEED = 20261209;
const COPY_VERSION = 'S20-NIGHT-W4-2026-12-09-A';

const ENTRIES = [
  'boundary/horizons.ts', 'boundary/slice9-nea-catalog.ts', 'boundary/tier-assignments.ts',
  'core/units.ts', 'core/interpolators/hermite.ts', 'core/propagators/keplerian.ts',
  'core/lambert/lambert-multi-rev.ts',
  'porkchop/grid-compute.ts', 'porkchop/propagation-guard.ts', 'porkchop/support-boundary.ts',
  'porkchop/supported-filter.ts', 'porkchop/paired-return-view.ts', 'porkchop/return-selection.ts',
  'porkchop/return-cell-counts.ts', 'porkchop/composite-grid.ts', 'porkchop/grid-span.ts',
  'porkchop/earth-index.ts',
];
const sha256 = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const git = (...a) => spawnSync('git', a, { cwd: repoRoot, encoding: 'utf8' }).stdout.trim();

function build() {
  const stampPath = path.join(buildDir, 'build-stamp.json');
  const want = Object.fromEntries(ENTRIES.map((e) => [e, sha256(path.join(repoRoot, 'src', 'v2', e))]));
  if (fs.existsSync(stampPath)) {
    const s = JSON.parse(fs.readFileSync(stampPath, 'utf8'));
    if (s.tscStatus === 0 && JSON.stringify(s.sourceSha256) === JSON.stringify(want) && s.node === process.version) return s;
  }
  fs.rmSync(buildDir, { recursive: true, force: true });
  fs.mkdirSync(buildDir, { recursive: true });
  fs.writeFileSync(path.join(buildDir, 'package.json'), '{"type":"module"}\n');
  const tsc = spawnSync(process.execPath, [
    path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'), '--pretty', 'false', '--outDir', buildDir,
    '--rootDir', path.join(repoRoot, 'src', 'v2'), '--module', 'NodeNext', '--target', 'ES2020',
    '--moduleResolution', 'NodeNext', '--isolatedModules', 'true', '--skipLibCheck', 'true',
    ...ENTRIES.map((e) => path.join(repoRoot, 'src', 'v2', e)),
  ], { cwd: repoRoot, encoding: 'utf8' });
  const stamp = {
    node: process.version, tscStatus: tsc.status,
    tscOutput: `${tsc.stdout ?? ''}${tsc.stderr ?? ''}`.trim().split('\n').slice(0, 30),
    sourceSha256: want,
    gitHead: git('rev-parse', 'HEAD'),
    srcV2Tree: git('rev-parse', 'HEAD:src/v2'),
    srcDirty: git('status', '--porcelain', '--', 'src/').length > 0,
  };
  fs.writeFileSync(stampPath, `${JSON.stringify(stamp, null, 2)}\n`);
  return stamp;
}
const buildStamp = build();
if (buildStamp.tscStatus !== 0) { console.error('tsc errors', buildStamp.tscOutput.join('\n')); process.exit(2); }
const importV2 = (rel) => import(pathToFileURL(path.join(buildDir, rel)).href);

const { ingestSlice2Fixture } = await importV2('boundary/horizons.js');
const { ingestSlice9Fixture } = await importV2('boundary/slice9-nea-catalog.js');
const { computePorkchopGrid, computeReturnPorkchopGrid } = await importV2('porkchop/grid-compute.js');
const { assessPropagation } = await importV2('porkchop/propagation-guard.js');
const { supportBoundaryFor } = await importV2('porkchop/support-boundary.js');
const { selectPairedReturn, filterCellsForReadouts } = await importV2('porkchop/supported-filter.js');
const { derivePairedReturn } = await importV2('porkchop/paired-return-view.js');
const { pairedReturnGridParams, RETURN_STAY_MIN_DAYS, RETURN_STAY_MAX_DAYS } = await importV2('porkchop/return-selection.js');
const { countReturnCells } = await importV2('porkchop/return-cell-counts.js');
const { compositeGrids, minSelectedC3 } = await importV2('porkchop/composite-grid.js');
const { propagateKeplerianStateVectors, GM_SUN_M3_S2 } = await importV2('core/propagators/keplerian.js');
const { interpolateBodyState } = await importV2('core/interpolators/hermite.js');
const { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } = await importV2('core/units.js');
const { PORKCHOP_DEPARTURE_START_UTC, PORKCHOP_DEPARTURE_END_UTC } = await importV2('porkchop/grid-span.js');
const { interpolateIndexedBodyStateSeries } = await importV2('porkchop/earth-index.js');

const utcMidnightToJdTdb = makeUtcMidnightToJdTdb(J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY);

// ---- data, as the pages load it (the worker's lookup is interpolateIndexedBodyStateSeries over the whole series) ----
const earthFixture = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/v2/data/horizons-inner-solar-system-2026-2040.json'), 'utf8'));
const earthSeries = ingestSlice2Fixture(earthFixture).earth.map((s) => s.state);
const earthLastS = earthSeries[earthSeries.length - 1].tdbSeconds; // what the controller/worker pass as earthMaxTdbSeconds
const catalog = ingestSlice9Fixture(JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests/fixtures/v2/nea-catalog-slice9.json'), 'utf8')));
const bodies = Object.values(catalog.asteroids);
const tiers = new Map(Object.entries(JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs/tier-sizing-per-body.json'), 'utf8')).records));

const PAIRED = { nDep: 200, nTof: 100 };
const PORKCHOP_GRID = {
  depStartJD: utcMidnightToJdTdb(PORKCHOP_DEPARTURE_START_UTC), depEndJD: utcMidnightToJdTdb(PORKCHOP_DEPARTURE_END_UTC),
  tofMinDays: 182.5, tofMaxDays: 1826.25, nDep: 200, nTof: 100,
};
// The worker's provider, verbatim: indexed lookup over the whole series, no clamping.
const DEPS = {
  getEarthStateAtTdbSeconds: (t) => interpolateIndexedBodyStateSeries('earth', earthSeries, t),
  propagateTargetStateAtTdbSeconds: (elements, t) => propagateKeplerianStateVectors(elements, t),
  nowMs: () => performance.now(),
};

// ---- the sample: sorted designations, seeded shuffle (the W2 method), L1 only; replacements are drawn in order ----
const isL1 = (des) => supportBoundaryFor(tiers.get(des)) !== undefined;
const shuffled = seededShuffle(bodies.map((b) => b.designation).sort(), SEED);
const l1Order = shuffled.filter(isL1);
const byDes = new Map(bodies.map((b) => [b.designation, b]));

const statePath = path.join(here, 'STATE.json');
const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : { copyVersion: COPY_VERSION, startedUtc: new Date().toISOString() };
state.dump = state.dump ?? { done: {}, skipped: {} };
state.sample = { seed: SEED, method: 'sorted designations -> seededShuffle(mulberry32) -> L1 filter -> first N with a solvable best outbound cell', l1Total: l1Order.length, wanted: N_BODIES };
state.build = { node: buildStamp.node, gitHead: buildStamp.gitHead, srcV2Tree: buildStamp.srcV2Tree, srcDirty: buildStamp.srcDirty, entries: ENTRIES.length };
let lastFlush = 0;
const flush = (force = false) => {
  const now = Date.now();
  if (!force && now - lastFlush < 60_000) return;
  lastFlush = now;
  state.updatedUtc = new Date(now).toISOString();
  writeJsonAtomic(statePath, state, true);
};

const ast = new Float64Array(PAIRED.nDep * 6);
const NB = 3; // branch slots: M=0 single, M=1 left, M=1 right
const FIELDS = 5; // converged(1/0, -1 absent), vInfDep, vInfE, arrivalC3, throughSun(1/0)

function packFamily(grid, family, out, slotOffset) {
  const nCells = grid.cells.length;
  for (let c = 0; c < nCells; c += 1) {
    const cell = grid.cells[c];
    for (let s = 0; s < (family === 0 ? 1 : 2); s += 1) {
      const base = ((slotOffset + s) * nCells + c) * FIELDS;
      out[base] = -1; out[base + 1] = NaN; out[base + 2] = NaN; out[base + 3] = NaN; out[base + 4] = 0;
    }
    for (const b of cell.branches) {
      const s = family === 0 ? 0 : (b.branch === 'left' ? 0 : 1);
      const base = ((slotOffset + s) * nCells + c) * FIELDS;
      out[base] = b.converged ? 1 : 0;
      out[base + 1] = b.vInfAsteroidDepartureKmps;
      out[base + 2] = b.vInfEKmps;
      out[base + 3] = b.arrivalC3;
      out[base + 4] = b.refusalReason === 'through-sun' ? 1 : 0;
    }
  }
}

function describeSel(sel, grids) {
  const d = derivePairedReturn(sel, grids, {});
  const rec = { kind: sel.kind };
  for (const k of ['hiddenCount', 'earthSpanRefusedCount', 'throughSunCount', 'message']) if (sel[k] !== undefined) rec[k] = sel[k];
  if (sel.kind === 'selected') {
    const b = d.branch;
    rec.gridIndex = sel.gridIndex; rec.cellIndex = sel.cellIndex; rec.branchIndex = sel.branchIndex;
    rec.depIdx = Math.floor(sel.cellIndex / PAIRED.nTof); rec.tofIdx = sel.cellIndex % PAIRED.nTof;
    rec.M = b.M; rec.branch = b.branch; rec.vInfDepKmps = b.vInfAsteroidDepartureKmps; rec.vInfEKmps = b.vInfEKmps;
    rec.arrivalC3 = b.arrivalC3; rec.depJd = d.cell.depJD; rec.tofDays = d.cell.tofDays;
    rec.departureAfterSupport = b.departureAfterSupport;
  }
  return rec;
}

const sampleNames = [];
let produced = 0;
for (const des of l1Order) {
  if (produced >= N_BODIES) break;
  const body = byDes.get(des);
  const tag = String(des).replace(/[^A-Za-z0-9]+/g, '_');
  const metaPath = path.join(dumpDir, `${tag}.json`);
  if (fs.existsSync(metaPath) && fs.existsSync(path.join(dumpDir, `${tag}.f64`))) {
    produced += 1; sampleNames.push(des); state.dump.done[des] = true; continue;
  }
  const tier = tiers.get(des);
  const boundary = supportBoundaryFor(tier);
  const meta = { des, bodyId: body.bodyId, tier: tier.tier, encounterJd: boundary.encounterJd, encounterBody: boundary.encounterBody };
  const guard = assessPropagation(body.elements);
  if (guard.propagatable === false) { state.dump.skipped[des] = 'not-propagatable'; continue; }
  // 1. best outbound cell, as the page reads it (default state)
  const g0 = computePorkchopGrid(body.elements, PORKCHOP_GRID, 0, DEPS);
  const g1 = computePorkchopGrid(body.elements, PORKCHOP_GRID, 1, DEPS);
  const comp = compositeGrids(g0.cells, g1.cells).cells;
  const readout = filterCellsForReadouts(comp, boundary, true);
  const min = minSelectedC3(readout.cells);
  if (min === null) { state.dump.skipped[des] = 'no-solvable-outbound-cell'; continue; }
  const mb = min.cell.branches[min.cell.selectedBranch];
  meta.outbound = {
    depJd: min.cell.depJD, tofDays: min.cell.tofDays, M: min.cell.M, c3: mb.c3, vInfArrKmps: mb.vInfArr,
    arrivalJd: min.cell.depJD + min.cell.tofDays, branch: mb.branch,
  };
  // 2. paired-return window, via production
  const arrivalTdbS = (meta.outbound.arrivalJd - J2000_TDB_JULIAN_DATE) * SECONDS_PER_DAY;
  const w = pairedReturnGridParams(arrivalTdbS, { nDep: PAIRED.nDep, nTof: PAIRED.nTof });
  const gp = {
    depStartJD: w.depStartJD, depEndJD: w.depEndJD, tofMinDays: w.tofMinDays, tofMaxDays: w.tofMaxDays,
    nDep: w.nDep, nTof: w.nTof, supportBoundary: boundary,
  };
  const bodyMetadata = { tier: tier.tier };
  const m0 = computeReturnPorkchopGrid(body.elements, gp, 0, DEPS, earthLastS, bodyMetadata);
  const m1 = computeReturnPorkchopGrid(body.elements, gp, 1, DEPS, earthLastS, bodyMetadata);
  const nCells = PAIRED.nDep * PAIRED.nTof;
  if (m0.cells.length !== nCells || m1.cells.length !== nCells) throw new Error('grid size');
  // 3. Aster's own inputs: asteroid at each departure epoch, Earth at each arrival epoch (km, km/s)
  const depTdb = new Float64Array(PAIRED.nDep);
  const tofDays = new Float64Array(PAIRED.nTof);
  const depJd = new Float64Array(PAIRED.nDep);
  const arrTdb = new Float64Array(nCells);
  const earth = new Float64Array(nCells * 6).fill(NaN);
  const earthRefused = new Uint8Array(nCells);
  ast.fill(NaN);
  for (let i = 0; i < PAIRED.nDep; i += 1) {
    const cell0 = m0.cells[i * PAIRED.nTof];
    depTdb[i] = cell0.asteroidDepartureTdbSeconds; depJd[i] = cell0.depJD;
    const st = propagateKeplerianStateVectors(body.elements, depTdb[i]);
    ast.set([st.positionM.x / 1000, st.positionM.y / 1000, st.positionM.z / 1000, st.velocityMps.x / 1000, st.velocityMps.y / 1000, st.velocityMps.z / 1000], i * 6);
    for (let j = 0; j < PAIRED.nTof; j += 1) {
      const idx = i * PAIRED.nTof + j;
      const c = m0.cells[idx];
      if (c.depJD !== cell0.depJD) throw new Error('layout: dep-major expected');
      if (i === 0) tofDays[j] = c.tofDays;
      arrTdb[idx] = c.earthArrivalTdbSeconds;
      if (c.status === 'earth-span') { earthRefused[idx] = 1; continue; }
      const es = DEPS.getEarthStateAtTdbSeconds(c.earthArrivalTdbSeconds);
      earth.set([es.positionM.x / 1000, es.positionM.y / 1000, es.positionM.z / 1000, es.velocityMps.x / 1000, es.velocityMps.y / 1000, es.velocityMps.z / 1000], idx * 6);
    }
  }
  // 4. Aster's per-branch outputs
  const asterOut = new Float64Array(NB * nCells * FIELDS);
  packFamily(m0, 0, asterOut, 0);
  packFamily(m1, 1, asterOut, 1);
  // 5. Aster's selection (filter ON and OFF) and the panel's counts
  const grids = [m0, m1];
  meta.aster = {
    filterOn: describeSel(selectPairedReturn(grids, true), grids),
    filterOff: describeSel(selectPairedReturn(grids, false), grids),
    counts: countReturnCells(grids, boundary),
    earthSpanRefusedCountByFamily: [m0.earthSpanRefusedCount, m1.earthSpanRefusedCount],
    statusCounts: [m0, m1].map((g) => g.cells.reduce((acc, c) => { acc[c.status] = (acc[c.status] ?? 0) + 1; return acc; }, {})),
  };
  meta.grid = {
    nDep: PAIRED.nDep, nTof: PAIRED.nTof, stayMinDays: RETURN_STAY_MIN_DAYS, stayMaxDays: RETURN_STAY_MAX_DAYS,
    depStartJD: w.depStartJD, depEndJD: w.depEndJD, tofMinDays: w.tofMinDays, tofMaxDays: w.tofMaxDays,
    earthMaxTdbSeconds: earthLastS, muKm3S2: GM_SUN_M3_S2 / 1e9, jdOffset: J2000_TDB_JULIAN_DATE,
  };
  // binary layout (Float64, little endian): depTdb[nDep] depJd[nDep] tofDays[nTof] ast[nDep*6] arrTdb[nCells] earth[nCells*6] aster[NB*nCells*FIELDS]
  const parts = [depTdb, depJd, tofDays, ast, arrTdb, earth, asterOut];
  const buf = Buffer.concat(parts.map((p) => Buffer.from(p.buffer, p.byteOffset, p.byteLength)));
  meta.binary = { file: `${tag}.f64`, bytes: buf.length, sha256: createHash('sha256').update(buf).digest('hex'), layout: ['depTdb[nDep]', 'depJd[nDep]', 'tofDays[nTof]', 'ast[nDep*6]', 'arrTdb[nCells]', 'earth[nCells*6]', `aster[3 slots * nCells * ${FIELDS}]`], fields: ['converged(1/0/-1 absent)', 'vInfDepKmps', 'vInfEKmps', 'arrivalC3', 'throughSun'] };
  fs.writeFileSync(path.join(dumpDir, `${tag}.f64`), buf);
  fs.writeFileSync(metaPath, `${JSON.stringify(meta, null, 1)}\n`);
  produced += 1; sampleNames.push(des); state.dump.done[des] = true;
  flush();
  if (produced % 10 === 0) console.log(`dumped ${produced}/${N_BODIES}  (${des})`);
}
state.dump.sampleNames = sampleNames;
state.dump.producedCount = produced;
flush(true);
fs.writeFileSync(path.join(dumpDir, 'sample.json'), `${JSON.stringify({ seed: SEED, names: sampleNames, skipped: state.dump.skipped, l1Total: l1Order.length, node: process.version, build: state.build }, null, 1)}\n`);
console.log(`done: ${produced} bodies, skipped ${Object.keys(state.dump.skipped).length}`);

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const [buildDirArg, outputPathArg, builtCommit] = process.argv.slice(2);
if (!buildDirArg || !outputPathArg || !builtCommit) throw new Error('usage: node build-return-cells.mjs <build-dir> <cells-json> <built-commit>');
const buildDir = path.resolve(buildDirArg);
const outputPath = path.resolve(outputPathArg);
const harnessSha256 = createHash('sha256').update(fs.readFileSync(new URL(import.meta.url))).digest('hex');
const imp = (rel) => import(pathToFileURL(path.join(buildDir, rel)).href);
const [horizons, catalog, units, keplerian, earthIndex, gridCompute, entrySpeed] = await Promise.all([
  imp('boundary/horizons.js'),
  imp('boundary/slice9-nea-catalog.js'),
  imp('core/units.js'),
  imp('core/propagators/keplerian.js'),
  imp('porkchop/earth-index.js'),
  imp('porkchop/grid-compute.js'),
  imp('porkchop/entry-speed.js'),
]);
const repoRoot = path.resolve(import.meta.dirname, '../../..');
const earthFixture = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/v2/data/horizons-inner-solar-system-2026-2040.json'), 'utf8'));
const catalogFixture = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests/fixtures/v2/nea-catalog-slice9.json'), 'utf8'));
const tiersFixture = JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs/tier-sizing-per-body.json'), 'utf8'));
const priorSummary = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tools/slice20-research/overnight/on2-oracle/summary.json'), 'utf8'));
const earthSeries = horizons.ingestSlice2Fixture(earthFixture).earth.map((sample) => sample.state);
const bodyMap = catalog.ingestSlice9Fixture(catalogFixture).asteroids;
const bodyByDesignation = new Map(Object.values(bodyMap).map((body) => [body.designation, body]));
const tierByBody = tiersFixture.records ?? {};
const bodies = priorSummary.selection.bodies.map(({ designation, tier }) => {
  const body = bodyByDesignation.get(designation);
  if (!body) throw new Error(`body missing from current catalog: ${designation}`);
  return { body, tier };
});
if (bodies.length !== 100) throw new Error(`expected 100 bodies from run 1 selection, got ${bodies.length}`);

const { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } = units;
const { computeReturnPorkchopGrid } = gridCompute;
const { interpolateIndexedBodyStateSeries } = earthIndex;
const depStartJD = priorSummary.grid.depStartJd;
const depEndJD = priorSummary.grid.depEndJd;
const tofMinDays = priorSummary.grid.tofMinDays;
const tofMaxDays = priorSummary.grid.tofMaxDays;
const nDep = priorSummary.grid.depCount;
const nTof = priorSummary.grid.tofCount;
const gridParams = { depStartJD, depEndJD, tofMinDays, tofMaxDays, nDep, nTof };
const earthLastSeconds = earthSeries.at(-1).tdbSeconds;
const jdSeconds = (jd) => (jd - J2000_TDB_JULIAN_DATE) * SECONDS_PER_DAY;
const stateVecKm = (state) => [state.positionM.x / 1000, state.positionM.y / 1000, state.positionM.z / 1000];
const stateVecKmps = (state) => [state.velocityMps.x / 1000, state.velocityMps.y / 1000, state.velocityMps.z / 1000];
const earthAt = (tdbSeconds) => interpolateIndexedBodyStateSeries('earth', earthSeries, tdbSeconds);
const deps = {
  getEarthStateAtTdbSeconds: earthAt,
  propagateTargetStateAtTdbSeconds: (bodyElements, tdbSeconds) =>
    keplerian.propagateKeplerianStateVectors(bodyElements, tdbSeconds),
};
const depGrid = Array.from({ length: nDep }, (_, index) => depStartJD + (depEndJD - depStartJD) * index / (nDep - 1));
const tofGrid = Array.from({ length: nTof }, (_, index) => tofMinDays + (tofMaxDays - tofMinDays) * index / (nTof - 1));
const cells = [];
const stats = {
  bodies: bodies.length,
  cells: 0,
  refusedEarth: 0,
  asteroidPropagationRefused: 0,
  asterNull: 0,
  asterBranches: { M0: 0, M1: 0, M2: 0 },
  returnStatuses: { ok: 0, stall: 0, no_solution: 0, 'earth-span': 0 },
  metadataMismatch: 0,
  provenanceMissing: 0,
};
const expectedMetadata = {
  units: { velocities: 'km/s', vInf: 'km/s', C3: 'km^2/s^2', epochs: 'TDB seconds' },
  vectorFrame: 'FRAME_HELIO_J2000_ICRF',
};
const oldConsoleDebug = console.debug;
console.debug = () => {};
for (const [bodyIndex, selection] of bodies.entries()) {
  const { body, tier } = selection;
  const depStates = depGrid.map((depJD) => {
    const tdbSeconds = jdSeconds(depJD);
    try {
      const state = keplerian.propagateKeplerianStateVectors(body.elements, tdbSeconds);
      return { state, error: null };
    } catch (error) {
      return { state: null, error: `${error.name}: ${error.message}` };
    }
  });
  for (const M of [0, 1, 2]) {
    let result = null;
    let gridError = null;
    try {
      result = computeReturnPorkchopGrid(
        body.elements,
        gridParams,
        M,
        deps,
        earthLastSeconds,
        { elementProvenance: 'tests/fixtures/v2/nea-catalog-slice9.json', tier: tier ?? tierByBody[body.designation]?.tier },
      );
    } catch (error) {
      gridError = `${error.name}: ${error.message}`;
    }
    if (result && JSON.stringify(result.metadata) !== JSON.stringify(expectedMetadata)) stats.metadataMismatch += 1;
    if (result) {
      for (const cell of result.cells) {
        if (cell.branches.some((branch) => branch.elementProvenance === null || branch.tier === null || branch.notSupplied.length !== 0)) stats.provenanceMissing += 1;
      }
    }
    for (let depIndex = 0; depIndex < nDep; depIndex += 1) {
      const depJD = depGrid[depIndex];
      const depSeconds = jdSeconds(depJD);
      const depState = depStates[depIndex];
      for (let tofIndex = 0; tofIndex < nTof; tofIndex += 1) {
        const tofDays = tofGrid[tofIndex];
        const cellIndex = depIndex * nTof + tofIndex;
        const arrivalSeconds = depSeconds + tofDays * SECONDS_PER_DAY;
        const id = `${body.designation}|${depIndex}|${tofIndex}|M${M}`;
        const base = {
          id,
          designation: body.designation,
          tier,
          depIndex,
          tofIndex,
          depJd: depJD,
          tofDays,
          arrivalSeconds,
          r1: depState.state ? stateVecKm(depState.state) : null,
          vAsteroid: depState.state ? stateVecKmps(depState.state) : null,
        };
        stats.cells += 1;
        if (gridError || depState.error) {
          cells.push({ ...base, M, status: 'asteroid_propagation_refused', asteroidError: gridError ?? depState.error });
          stats.asteroidPropagationRefused += 1;
          continue;
        }
        const cell = result.cells[cellIndex];
        stats.returnStatuses[cell.status] += 1;
        if (cell.status === 'earth-span') {
          cells.push({ ...base, M, status: 'refused_earth' });
          stats.refusedEarth += 1;
          continue;
        }
        const earthState = earthAt(arrivalSeconds);
        const compact = {
          ...base,
          M,
          status: cell.status === 'no_solution' ? 'aster_null' : 'aster_result',
          r2: stateVecKm(earthState),
          vEarth: stateVecKmps(earthState),
          asterBranches: cell.branches.map((branch) => ({
            branch: branch.branch,
            converged: branch.converged,
            v1: branch.v1,
            v2: branch.v2,
            refusalReason: branch.refusalReason,
          })),
        };
        if (cell.status === 'no_solution') stats.asterNull += 1;
        for (const branch of compact.asterBranches) if (branch.converged) stats.asterBranches[`M${M}`] += 1;
        cells.push(compact);
      }
    }
  }
  console.log(`kernel return body ${bodyIndex + 1}/${bodies.length}: ${body.designation}`);
}
console.debug = oldConsoleDebug;
const payload = {
  schema: 'aster-s20-front-b-oracle-2-cells/1',
  generatedAtUtc: new Date().toISOString(),
  builtCommit,
  provenance: {
    commit: builtCommit,
    host: os.hostname(),
    node: process.version,
    python: '3.12.10',
    poliastro: '0.17.0',
    numpy: '1.26.4',
    harnessSha256,
  },
  method: 'computeReturnPorkchopGrid through the worker dependency path: indexed Earth lookup, production Keplerian propagation, Sun-arc assessment, and return selection.',
  muSunKm3S2: 132712440018,
  grid: { depStartJd: depStartJD, depEndJd: depEndJD, depCount: nDep, tofMinDays, tofMaxDays, tofCount: nTof, earthLastSeconds },
  selection: { source: 'tools/slice20-research/overnight/on2-oracle/summary.json', seed: priorSummary.selection.seed, count: bodies.length, bodies: bodies.map(({ body, tier }) => ({ designation: body.designation, bodyId: body.bodyId, tier })) },
  stats,
  kernelMetadata: expectedMetadata,
  entrySpeedModule: { import: 'porkchop/entry-speed.js', NHATS_ENTRY_VINF_LIMIT_KMPS: entrySpeed.NHATS_ENTRY_VINF_LIMIT_KMPS },
  cells,
};
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(payload), 'utf8');
console.log(JSON.stringify({ outputPath, ...stats, records: cells.length }, null, 2));

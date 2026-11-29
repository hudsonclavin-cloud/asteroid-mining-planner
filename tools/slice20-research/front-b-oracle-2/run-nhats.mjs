import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { loadCatalogBodies } from '../nhats/lib/aster.mjs';
import { statesFor } from '../nhats/n2-agreement/agreement.mjs';
import { trajEpochs } from '../nhats/n2-agreement/fetch-states.mjs';

const [buildDirArg, outputPathArg] = process.argv.slice(2);
if (!buildDirArg || !outputPathArg) throw new Error('usage: node run-nhats.mjs <build-dir> <output-json>');
const buildDir = path.resolve(buildDirArg);
const outputPath = path.resolve(outputPathArg);
const repoRoot = path.resolve(import.meta.dirname, '../../..');
const harnessSha256 = createHash('sha256').update(fs.readFileSync(new URL(import.meta.url))).digest('hex');
const gitCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repoRoot, encoding: 'utf8' }).trim();
const imp = (rel) => import(pathToFileURL(path.join(buildDir, rel)).href);
const [{ computePorkchopGrid, computeReturnPorkchopGrid }, entrySpeed, units] = await Promise.all([
  imp('porkchop/grid-compute.js'),
  imp('porkchop/entry-speed.js'),
  imp('core/units.js'),
]);
const sample = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tools/slice20-research/nhats/n1-sample/n1-sample.json'), 'utf8'));
const bodies = await loadCatalogBodies();
const bodyByDesignation = new Map(bodies.map((body) => [body.designation, body]));
const { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } = units;
const toTdbSeconds = (jd) => (jd - J2000_TDB_JULIAN_DATE) * SECONDS_PER_DAY;
const toCanonical = (state, tdbSeconds) => ({
  frame: 'FRAME_HELIO_J2000_ICRF',
  tdbSeconds,
  positionM: { x: state.r[0] * 1000, y: state.r[1] * 1000, z: state.r[2] * 1000 },
  velocityMps: { x: state.v[0] * 1000, y: state.v[1] * 1000, z: state.v[2] * 1000 },
});
const grid = (depJD, tofDays) => ({ depStartJD: depJD, depEndJD: depJD, tofMinDays: tofDays, tofMaxDays: tofDays, nDep: 1, nTof: 1 });
const decimals = (text) => String(text).includes('.') ? String(text).split('.')[1].length : 0;
const close = (actual, text) => {
  const expected = Number(text);
  const halfUnit = 0.5 * 10 ** -decimals(text);
  return { text, expected, actual, absDiff: Math.abs(actual - expected), halfUnit, withinPrintedPrecision: Math.abs(actual - expected) <= halfUnit + 1e-12 };
};

const rows = [];
for (const bodySample of sample.bodies) {
  const body = bodyByDesignation.get(bodySample.des);
  if (!body) throw new Error(`missing catalog body: ${bodySample.des}`);
  for (const kind of ['min_dv_traj', 'min_dur_traj']) {
    const trajectory = bodySample.nhats[kind];
    if (!trajectory) throw new Error(`missing committed NHATS trajectory: ${bodySample.des} ${kind}`);
    const epochs = trajEpochs(trajectory).tdb0h;
    const states = statesFor(bodySample.des, epochs);
    const outDepSeconds = toTdbSeconds(epochs.L);
    const outArrSeconds = outDepSeconds + Number(trajectory.dur_out) * SECONDS_PER_DAY;
    const retDepSeconds = toTdbSeconds(epochs.D);
    const retArrSeconds = retDepSeconds + Number(trajectory.dur_ret) * SECONDS_PER_DAY;
    const endpointDeps = {
      getEarthStateAtTdbSeconds: (tdbSeconds) => {
        if (Math.abs(tdbSeconds - outDepSeconds) < 1e-3) return toCanonical(states.eL, tdbSeconds);
        if (Math.abs(tdbSeconds - retArrSeconds) < 1e-3) return toCanonical(states.eR, tdbSeconds);
        throw new Error(`unexpected Earth epoch ${tdbSeconds} for ${bodySample.des} ${kind}`);
      },
      propagateTargetStateAtTdbSeconds: (_elements, tdbSeconds) => {
        if (Math.abs(tdbSeconds - outArrSeconds) < 1e-3) return toCanonical(states.aA, tdbSeconds);
        if (Math.abs(tdbSeconds - retDepSeconds) < 1e-3) return toCanonical(states.aD, tdbSeconds);
        throw new Error(`unexpected asteroid epoch ${tdbSeconds} for ${bodySample.des} ${kind}`);
      },
    };
    const outboundResult = computePorkchopGrid(body.elements, grid(epochs.L, Number(trajectory.dur_out)), 0, endpointDeps);
    const returnResult = computeReturnPorkchopGrid(
      body.elements,
      grid(epochs.D, Number(trajectory.dur_ret)),
      0,
      endpointDeps,
      retArrSeconds,
      { elementProvenance: 'tools/slice20-research/nhats/n1-sample/n1-sample.json', tier: bodySample.tier },
    );
    const outboundCell = outboundResult.cells[0];
    const returnCell = returnResult.cells[0];
    const outbound = outboundCell.branches[outboundCell.selectedBranch ?? 0];
    const returned = returnCell.branches[returnCell.selectedBranch ?? 0];
    if (!outbound?.converged || !returned?.converged) throw new Error(`M0 did not converge: ${bodySample.des} ${kind}`);
    const entrySpeedKmps = entrySpeed.naturalEntrySpeedKmps(returned.vInfEKmps);
    const modelBDvKmps = entrySpeed.entryControlDvModelBKmps(returned.vInfEKmps);
    const controlled = Number(trajectory.vrel_arr_earth) > 0;
    const comparisons = {
      c3: close(outbound.c3, trajectory.c3),
      v_dep_earth: close(outbound.vInfDep, trajectory.v_dep_earth),
      vrel_arr_neo: close(outbound.vInfArr, trajectory.vrel_arr_neo),
      vrel_dep_neo: close(returned.vInfAsteroidDepartureKmps, trajectory.vrel_dep_neo),
      ...(controlled
        ? { modelB_entry_control: close(modelBDvKmps, trajectory.vrel_arr_earth) }
        : { v_arr_earth: close(entrySpeedKmps, trajectory.v_arr_earth) }),
    };
    const allPrinted = Object.values(comparisons).every((comparison) => comparison.withinPrintedPrecision);
    rows.push({
      designation: bodySample.des,
      tier: bodySample.tier,
      kind,
      controlled,
      launch: trajectory.launch,
      durations: { out: trajectory.dur_out, stay: trajectory.dur_at, ret: trajectory.dur_ret },
      endpointMapping: { outbound: 'Earth at L -> asteroid at A', return: 'asteroid at D -> Earth at R' },
      outbound: { M: 0, branch: outbound.branch, c3: outbound.c3, vInfDep: outbound.vInfDep, vInfArr: outbound.vInfArr },
      return: { M: 0, branch: returned.branch, vInfAsteroidDeparture: returned.vInfAsteroidDepartureKmps, vInfE: returned.vInfEKmps, vInfEVector: returned.vInfE },
      entry: { naturalEntrySpeedKmps: entrySpeedKmps, modelBDvKmps, publishedEntryControlled: controlled },
      published: { c3: trajectory.c3, v_dep_earth: trajectory.v_dep_earth, vrel_arr_neo: trajectory.vrel_arr_neo, vrel_dep_neo: trajectory.vrel_dep_neo, v_arr_earth: trajectory.v_arr_earth, vrel_arr_earth: trajectory.vrel_arr_earth },
      comparisons,
      allPrinted,
      provenanceFieldsPresent: returned.elementProvenance !== null && returned.tier !== null && returned.notSupplied.length === 0,
      resultMetadata: returnResult.metadata,
    });
  }
}
const misses = rows.filter((row) => !row.allPrinted);
const output = {
  schema: 'aster-s20-front-b-nhats-kernel/1',
  generatedAtUtc: new Date().toISOString(),
  provenance: {
    commit: gitCommit,
    host: os.hostname(),
    node: process.version,
    python: '3.12.10',
    poliastro: '0.17.0',
    numpy: '1.26.4',
    harnessSha256,
  },
  method: 'All committed min_dv_traj and min_dur_traj rows through computePorkchopGrid and computeReturnPorkchopGrid at M=0; return elementProvenance/tier supplied; entry-speed values imported from porkchop/entry-speed.js.',
  trajectories: { compared: rows.length, expected: sample.bodies.length * 2, uncontrolled: rows.filter((row) => !row.controlled).length, controlled: rows.filter((row) => row.controlled).length },
  printedPrecision: { pass: rows.length === sample.bodies.length * 2 && misses.length === 0, n: rows.filter((row) => row.allPrinted).length, N: rows.length },
  misses: misses.map((row) => ({ designation: row.designation, kind: row.kind, comparisons: row.comparisons })),
  ruledBennuOutlier: misses.filter((row) => row.designation === '101955'),
  provenanceFieldsPresent: rows.every((row) => row.provenanceFieldsPresent),
  rows,
};
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ trajectories: output.trajectories, printedPrecision: output.printedPrecision, misses: output.misses.length, ruledBennuOutlier: output.ruledBennuOutlier.length, provenanceFieldsPresent: output.provenanceFieldsPresent }, null, 2));
if (!output.printedPrecision.pass) process.exitCode = 1;

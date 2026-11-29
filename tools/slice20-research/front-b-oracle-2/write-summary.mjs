import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const [kernelSummaryPathArg, cellsPathArg, oraclePathArg, causePathArg, nhatsPathArg, datasetDirArg, outputPathArg, commit] = process.argv.slice(2);
if ([kernelSummaryPathArg, cellsPathArg, oraclePathArg, causePathArg, nhatsPathArg, datasetDirArg, outputPathArg, commit].some((value) => !value)) throw new Error('usage: node write-summary.mjs <kernel-summary> <cells> <oracle> <cause> <nhats> <dataset-dir> <output> <commit>');
const repoRoot = path.resolve(import.meta.dirname, '../../..');
const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, 'utf8'));
const sha256 = (filePath) => createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
const kernelSummary = readJson(kernelSummaryPathArg);
const cells = readJson(cellsPathArg);
const oracle = readJson(oraclePathArg);
const cause = readJson(causePathArg);
const nhats = readJson(nhatsPathArg);
const harnessSha256 = createHash('sha256').update(fs.readFileSync(new URL(import.meta.url))).digest('hex');
const sourceFiles = Object.fromEntries(fs.readdirSync(datasetDirArg).filter((name) => /^dataset\.part\d+of\d+\.jsonl\.gz$/.test(name)).sort().map((name) => [name, sha256(path.join(datasetDirArg, name))]));
const provenance = {
  commit,
  host: os.hostname(),
  node: process.version,
  python: '3.12.10',
  poliastro: '0.17.0',
  numpy: '1.26.4',
  harnessSha256,
};
const output = {
  schema: 'aster-s20-front-b-oracle-2-summary/1',
  generatedAtUtc: new Date().toISOString(),
  provenance,
  method: 'The Aster side calls computeReturnPorkchopGrid through the indexed Earth lookup, production Keplerian propagation, Sun-arc assessment, and return selection; the independent side uses poliastro izzo and Vallado.',
  builtCommit: commit,
  grid: kernelSummary.grid,
  selection: { count: kernelSummary.selection.count, seed: kernelSummary.selection.seed, source: kernelSummary.selection.source },
  cells: kernelSummary.cellStats,
  kernelMetadata: { metadataMismatch: kernelSummary.cellStats.metadataMismatch, provenanceMissing: kernelSummary.cellStats.provenanceMissing },
  existenceDisagreements: kernelSummary.existenceDisagreements.length,
  vectorStats: kernelSummary.vectorStats,
  maxDvInfArrByM: kernelSummary.maxDvInfArrByM,
  vallado: kernelSummary.valladoM0,
  valladoCause: {
    population: cause.population,
    converged: cause.converged,
    'withinAster1e-9KmS': cause['withinAster1e-9KmS'],
    notConverged: cause.notConverged,
    maxDvInfArrKmS: cause.maxDvInfArrKmS,
  },
  closureByMGe0_1Au: Object.fromEntries(Object.entries(kernelSummary.closure).map(([m, value]) => [m, value.bins.ge0_1Au])),
  oracle: kernelSummary.oracle,
  nhats: {
    compared: nhats.trajectories.compared,
    expected: nhats.trajectories.expected,
    printedPrecisionPass: nhats.printedPrecision.pass,
    printedPrecisionN: nhats.printedPrecision.n,
    printedPrecisionNTotal: nhats.printedPrecision.N,
    misses: nhats.misses,
    ruledBennuOutlier: nhats.ruledBennuOutlier,
    provenanceFieldsPresent: nhats.provenanceFieldsPresent,
  },
  artifacts: {
    cells: { path: cellsPathArg, sha256: sha256(cellsPathArg), records: cells.cells.length, harnessSha256: cells.provenance.harnessSha256 },
    oracle: { path: oraclePathArg, sha256: sha256(oraclePathArg), records: oracle.results.length, driver: 'tools/slice20-research/overnight/on2-oracle/oracle_driver.py' },
    cause: { path: causePathArg, sha256: sha256(causePathArg), harnessSha256: cause.provenance.harnessSha256 },
    nhats: { path: nhatsPathArg, sha256: sha256(nhatsPathArg), harnessSha256: nhats.provenance.harnessSha256 },
    datasetParts: sourceFiles,
  },
  sourceHarnesses: {
    buildKernel: { path: 'tools/slice20-research/front-b-oracle-2/build-kernel.mjs', sha256: sha256(path.join(repoRoot, 'tools/slice20-research/front-b-oracle-2/build-kernel.mjs')) },
    buildReturnCells: { path: 'tools/slice20-research/front-b-oracle-2/build-return-cells.mjs', sha256: sha256(path.join(repoRoot, 'tools/slice20-research/front-b-oracle-2/build-return-cells.mjs')) },
    causeVallado: { path: 'tools/slice20-research/front-b-oracle-2/cause-vallado.py', sha256: sha256(path.join(repoRoot, 'tools/slice20-research/front-b-oracle-2/cause-vallado.py')) },
    runNhats: { path: 'tools/slice20-research/front-b-oracle-2/run-nhats.mjs', sha256: sha256(path.join(repoRoot, 'tools/slice20-research/front-b-oracle-2/run-nhats.mjs')) },
    splitDataset: { path: 'tools/slice20-research/front-b-oracle-2/split-dataset.mjs', sha256: sha256(path.join(repoRoot, 'tools/slice20-research/front-b-oracle-2/split-dataset.mjs')) },
  },
};
fs.writeFileSync(path.resolve(outputPathArg), `${JSON.stringify(output, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ output: path.resolve(outputPathArg), datasetParts: Object.keys(sourceFiles).length, existenceDisagreements: output.existenceDisagreements, nhats: output.nhats }, null, 2));

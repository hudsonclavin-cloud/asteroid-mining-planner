// S20 Front C, Step 8: regression probe, "filter off vs base".
//
// Compiles the BASE tree (a git worktree of the base commit, created in the OS temp dir and deleted
// afterwards) and THIS tree, runs computeCompareData for the compare fixture bodies with the filter OFF
// on both, and the FK3 outbound showcase grids (M = 0 and M = 1, the porkchop page's GRID_PARAMS), and
// diffs them field by field. Expected differences, and only these (T3 / T4):
//   (i)  'stall' -> 'through-sun' status tokens in grid cells, ONLY where at least one branch is converged
//        and every converged branch carries refusalReason 'through-sun';
//   (ii) the new fields this run adds (top-level `support` and, when requested, `pairedReturn` on a compare result).
// Any other difference is a STOP. Only counts are committed.
//
//   node tools/slice20-research/front-c/regression/probe.mjs [baseCommit] [outDir]
// Run from a clean, committed tree (this directory's own files excepted).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..', '..');
const baseCommit = process.argv[2] ?? '1c51e93e45232affc0f7ad6ec76a2088c5fdc6cd';
const outRoot = process.argv[3] ?? path.join(os.tmpdir(), 'aster-front-c-regression');
const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8' });

const dirty = git(repoRoot, 'status', '--porcelain', '--untracked-files=all').stdout
  .split('\n').filter((l) => l !== '' && !l.slice(3).startsWith('tools/slice20-research/front-c/')).join('\n');
if (dirty !== '') { console.error('refusing to run: tree not clean and committed:\n' + dirty); process.exit(2); }
const headCommit = git(repoRoot, 'rev-parse', 'HEAD').stdout.trim();

fs.rmSync(outRoot, { recursive: true, force: true });
fs.mkdirSync(outRoot, { recursive: true });
const baseTree = path.join(outRoot, 'base-tree');
const add = git(repoRoot, 'worktree', 'add', '--detach', baseTree, baseCommit);
if (add.status !== 0) throw new Error('worktree add failed: ' + add.stderr);

const FILES = ['porkchop/compare-data.ts', 'porkchop/grid-compute.ts', 'porkchop/support-boundary.ts', 'porkchop/earth-index.ts',
  'core/propagators/keplerian.ts', 'boundary/horizons.ts', 'boundary/slice9-nea-catalog.ts', 'app/solar-system/slice9-runtime-asteroids.ts',
  'porkchop/grid-span.ts'];
function compile(root, name) {
  const out = path.join(outRoot, name);
  fs.mkdirSync(out, { recursive: true });
  const r = spawnSync(process.execPath, [path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'), '--pretty', 'false', '--outDir', out,
    '--rootDir', path.join(root, 'src', 'v2'), '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext',
    '--isolatedModules', 'true', '--skipLibCheck', 'true', ...FILES.map((f) => path.join(root, 'src', 'v2', f))], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`tsc ${name}: ${r.stdout}${r.stderr}`);
  return out;
}
const loadAll = async (dir) => Object.assign({}, ...(await Promise.all(FILES.map((f) => import(pathToFileURL(path.join(dir, f.replace(/\.ts$/, '.js'))).href)))));

let summary;
try {
  const base = await loadAll(compile(baseTree, 'base'));
  const next = await loadAll(compile(repoRoot, 'next'));

  const catalog = next.ingestSlice9Fixture(JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests/fixtures/v2/nea-catalog-slice9.json'), 'utf8')));
  const bodies = new Map(Object.values(catalog.asteroids).map((b) => next.normalizeSlice9BodyForRuntime(b)).map((b) => [b.designation, b]));
  const tiers = JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs/tier-sizing-per-body.json'), 'utf8')).records;
  const series = next.ingestSlice2Fixture(JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/v2/data/horizons-inner-solar-system-2026-2040.json'), 'utf8'))).earth.map((s) => s.state);
  const deps = {
    getEarthStateAtTdbSeconds: (s) => next.interpolateIndexedBodyStateSeries('earth', series, s),
    propagateTargetStateAtTdbSeconds: (el, s) => next.propagateKeplerianStateVectors(el, s),
  };
  const J2000 = 2451545;
  const jdTdb = (utc) => J2000 + (Date.parse(`${utc}T00:00:00Z`) / 1000 - 946_728_000 + 69.184) / 86400;
  const spanSource = fs.readFileSync(path.join(repoRoot, 'src/v2/porkchop/grid-span.ts'), 'utf8');
  const startUtc = /PORKCHOP_DEPARTURE_START_UTC = '([^']+)'/.exec(spanSource)[1];
  const endUtc = /PORKCHOP_DEPARTURE_END_UTC = '([^']+)'/.exec(spanSource)[1];
  const compareSource = fs.readFileSync(path.join(repoRoot, 'src/v2/app/compare/main.ts'), 'utf8');
  const num = (re) => Number(re.exec(compareSource)[1]);
  const compareParams = {
    depStartJdTdb: jdTdb(startUtc), depEndJdTdb: jdTdb(endUtc), nDep: num(/const N_DEP = (\d+);/), nTof: num(/const N_TOF = (\d+);/),
    tofMinDays: num(/const TOF_MIN_DAYS = ([\d.]+);/), tofMaxDays: num(/const TOF_MAX_DAYS = ([\d.]+);/), M: 0,
    thresholdMode: 'relative', deltaKm2S2: num(/const DELTA_KM2S2 = ([\d.]+);/), absoluteKm2S2: JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests/fixtures/v2/lambert-screen-cache.json'), 'utf8')).metadata.feasibleC3MaxKm2S2,
    bMinCells: num(/const B_MIN_CELLS = (\d+);/),
    earthSpanJdTdb: { firstSample: series[0].tdbSeconds / 86400 + J2000, lastSample: series[series.length - 1].tdbSeconds / 86400 + J2000 },
    vehicle: { name: 'probe', config: 'probe', site: 'probe', fairingM: 5, curve: [{ c3: 0, payloadKg: 10000 }, { c3: 60, payloadKg: 1000 }], source: 'probe', asOf: '2026' },
    dvBudget: { rendezvousMps: 1000, stationkeepingMps: 150, marginMps: 100 },
  };
  const FIXTURE_BODIES = ['99942', '101955', '2020 FK3', '433', '1566'];
  const log = console.log;
  console.log = () => {};

  const acc = { cellsCompared: 0, statusChangedLegal: 0, illegalStatus: [], otherDiffs: [], newFields: new Set(), resultsCompared: 0 };
  const legalFlip = (a, b) => a.status === 'stall' && b.status === 'through-sun' && b.branches.some((x) => x.converged)
    && b.branches.filter((x) => x.converged).every((x) => x.refusalReason === 'through-sun');

  function diffValue(a, b, where) {
    if (a === b || (typeof a === 'number' && typeof b === 'number' && Object.is(a, b))) return;
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
      acc.otherDiffs.push(`${where}: ${JSON.stringify(a)} -> ${JSON.stringify(b)}`);
      return;
    }
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!(key in a)) { acc.otherDiffs.push(`${where}.${key}: added`); continue; }
      if (!(key in b)) { acc.otherDiffs.push(`${where}.${key}: removed`); continue; }
      diffValue(a[key], b[key], `${where}.${key}`);
    }
  }
  function diffCells(label, aCells, bCells) {
    if (aCells.length !== bCells.length) { acc.otherDiffs.push(`${label}: cell count`); return; }
    for (let i = 0; i < aCells.length; i += 1) {
      acc.cellsCompared += 1;
      const a = aCells[i];
      const b = bCells[i];
      if (a.status !== b.status) {
        if (legalFlip(a, b)) acc.statusChangedLegal += 1;
        else acc.illegalStatus.push(`${label}[${i}]: ${a.status} -> ${b.status}`);
      }
      const { status: _as, ...restA } = a;
      const { status: _bs, ...restB } = b;
      diffValue(restA, restB, `${label}[${i}]`);
    }
  }

  const input = (withBoundary) => FIXTURE_BODIES.map((d) => {
    const boundary = withBoundary ? next.supportBoundaryFor(tiers[d]) : undefined;
    return { bodyId: d, bodyElements: bodies.get(d).elements, ...(boundary ? { supportBoundary: boundary } : {}) };
  });
  const baseResults = base.computeCompareData(input(false), compareParams, deps);
  const variants = {
    'filter off (explicit), boundary supplied': next.computeCompareData(input(true), { ...compareParams, hideUnsupported: false }, deps),
    'filter absent, boundary supplied': next.computeCompareData(input(true), compareParams, deps),
    'filter off, no boundary': next.computeCompareData(input(false), { ...compareParams, hideUnsupported: false }, deps),
  };
  for (const [name, results] of Object.entries(variants)) {
    for (let i = 0; i < results.length; i += 1) {
      acc.resultsCompared += 1;
      const a = baseResults[i];
      const b = results[i];
      for (const key of Object.keys(b)) if (!(key in a)) acc.newFields.add(key);
      if (a.ok !== b.ok) { acc.otherDiffs.push(`${name}/${a.bodyId}: ok flag`); continue; }
      if (!a.ok) { diffValue(a, b, `${name}/${a.bodyId}`); continue; }
      const { grid: ga, support: _s1, pairedReturn: _p1, ...restA } = a;
      const { grid: gb, support: _s2, pairedReturn: _p2, ...restB } = b;
      diffCells(`${name}/${a.bodyId}/grid`, ga.cells, gb.cells);
      diffValue({ ...restA, computeMs: undefined }, { ...restB, computeMs: undefined }, `${name}/${a.bodyId}`);
    }
  }

  // FK3 outbound showcase: the porkchop page's GRID_PARAMS, M = 0 and M = 1.
  const fk3 = bodies.get('2020 FK3').elements;
  const gridParams = { depStartJD: jdTdb(startUtc), depEndJD: jdTdb(endUtc), tofMinDays: 182.5, tofMaxDays: 1826.25, nDep: 200, nTof: 100 };
  const fk3Status = {};
  for (const M of [0, 1]) {
    const a = base.computePorkchopGrid(fk3, gridParams, M, deps).cells;
    const b = next.computePorkchopGrid(fk3, gridParams, M, deps).cells;
    const before = acc.statusChangedLegal;
    diffCells(`FK3 outbound M=${M}`, a, b);
    fk3Status[`M=${M}`] = acc.statusChangedLegal - before;
  }
  console.log = log;

  summary = {
    baseCommit, headCommit, host: os.hostname(), os: `${os.type()} ${os.release()} ${os.arch()}`, node: process.version,
    compareBodies: FIXTURE_BODIES, compareVariants: Object.keys(variants),
    compareResultsCompared: acc.resultsCompared, cellsCompared: acc.cellsCompared,
    statusChangedStallToThroughSun: acc.statusChangedLegal, fk3OutboundStatusChanged: fk3Status,
    illegalStatusChanges: acc.illegalStatus.length, otherFieldDifferences: acc.otherDiffs.length,
    newTopLevelFields: [...acc.newFields].sort(),
    firstDifferences: [...acc.illegalStatus, ...acc.otherDiffs].slice(0, 20),
    verdict: acc.illegalStatus.length === 0 && acc.otherDiffs.length === 0 ? 'PASS: identical except T4 (i) and (ii)' : 'FAIL: T3/T4 STOP',
  };
} finally {
  git(repoRoot, 'worktree', 'remove', '--force', baseTree);
}
fs.writeFileSync(path.join(here, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
fs.writeFileSync(path.join(here, 'REPORT.md'), `# Front C regression probe: filter off vs base (counts only)

${summary.verdict}

Base ${summary.baseCommit}; this tree ${summary.headCommit}; ${summary.host}; ${summary.os}; Node ${summary.node}.

- Compare bodies (real kernel, relative threshold, compare page defaults read from source): ${summary.compareBodies.join(', ')}.
- Variants run against the base result: ${summary.compareVariants.join('; ')}. Results compared: ${summary.compareResultsCompared}.
- Grid cells compared (compare variants plus FK3 outbound M=0 and M=1): ${summary.cellsCompared}.
- Status changes stall -> through-sun (all legal: at least one converged branch, every converged branch through-sun): ${summary.statusChangedStallToThroughSun}; FK3 outbound ${JSON.stringify(summary.fk3OutboundStatusChanged)}.
- Illegal status changes: ${summary.illegalStatusChanges}. Other field differences: ${summary.otherFieldDifferences}.
- New top-level fields on a compare result: ${summary.newTopLevelFields.join(', ') || 'none'}.
`);
console.log(JSON.stringify(summary, null, 2));
process.exit(summary.verdict.startsWith('PASS') ? 0 : 1);

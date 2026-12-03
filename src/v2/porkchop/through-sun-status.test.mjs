import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// S20 Front C, Step 4 (SLICE_20 SS9.11 item 9a, DEC-20-14): a cell with no
// selected branch reports 'through-sun' when at least one branch converged and
// every converged branch is refused through the Sun; otherwise 'stall'.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-through-sun-status');
const secondsPerDay = 86_400;
const mu = 1.32712440018e11;

let modulesPromise = null;
function loadModules() {
  if (!modulesPromise) {
    fs.rmSync(tempOutDir, { recursive: true, force: true });
    fs.mkdirSync(tempOutDir, { recursive: true });
    const result = spawnSync(
      process.execPath,
      [
        path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
        '--pretty', 'false',
        '--outDir', tempOutDir,
        '--rootDir', path.join(repoRoot, 'src', 'v2'),
        '--module', 'NodeNext',
        '--target', 'ES2020',
        '--moduleResolution', 'NodeNext',
        '--isolatedModules', 'true',
        path.join(repoRoot, 'src', 'v2', 'porkchop', 'grid-compute.ts'),
        path.join(repoRoot, 'src', 'v2', 'porkchop', 'colormap.ts'),
        path.join(repoRoot, 'src', 'v2', 'porkchop', 'composite-grid.ts'),
      ],
      { cwd: repoRoot, encoding: 'utf8' },
    );
    assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');
    const load = (rel) => import(pathToFileURL(path.join(tempOutDir, rel)).href);
    modulesPromise = Promise.all([
      load('porkchop/grid-compute.js'), load('porkchop/colormap.js'), load('porkchop/composite-grid.js'),
    ]).then(([g, c, k]) => ({ ...g, ...c, ...k }));
  }
  return modulesPromise;
}

function lowPerihelionEllipseState(trueAnomalyRad) {
  const perihelionKm = 100_000;
  const aphelionKm = 10_000_000;
  const e = (aphelionKm - perihelionKm) / (aphelionKm + perihelionKm);
  const p = perihelionKm * (1 + e);
  const r = p / (1 + e * Math.cos(trueAnomalyRad));
  const k = Math.sqrt(mu / p);
  return {
    positionKm: [r * Math.cos(trueAnomalyRad), r * Math.sin(trueAnomalyRad), 0],
    velocityKmps: [-k * Math.sin(trueAnomalyRad), k * (e + Math.cos(trueAnomalyRad)), 0],
  };
}

const atApoapsis = lowPerihelionEllipseState(Math.PI);
const afterPerihelion = lowPerihelionEllipseState(Math.PI / 2);
const circularKmps = [0, Math.sqrt(mu / 10_000_000), 0];
const FLAGGED = { converged: true, v1: atApoapsis.velocityKmps, v2: [0, 0, 0] };
const unconverged = (branch) => ({ branch, converged: false, x: 0, v1: [1, 0, 0], v2: [0, 0, 0] });
const earthAt = (km) => (tdbSeconds) => ({
  frame: 'FRAME_HELIO_J2000_ICRF', tdbSeconds,
  positionM: { x: km[0] * 1000, y: km[1] * 1000, z: 0 }, velocityMps: { x: 0, y: 0, z: 0 },
});
const bodyAt = (km, kmps) => (_elements, tdbSeconds) => ({
  frame: 'FRAME_HELIO_J2000_ICRF', tdbSeconds,
  positionM: { x: km[0] * 1000, y: km[1] * 1000, z: 0 },
  velocityMps: { x: kmps[0] * 1000, y: kmps[1] * 1000, z: 0 },
});
const oneCellParams = {
  depStartJD: 2451545, depEndJD: 2451545, tofMinDays: 200, tofMaxDays: 200, nDep: 1, nTof: 1,
};

function outboundCell(modules, branches, M = 1) {
  const result = modules.computePorkchopGrid({}, oneCellParams, M, {
    getEarthStateAtTdbSeconds: earthAt([1e7, 0]),
    propagateTargetStateAtTdbSeconds: bodyAt(afterPerihelion.positionKm, [0, 0]),
    solveLambert: () => ({ M, branches }),
  });
  return result.cells[0];
}

function returnCell(modules, branches, M = 1) {
  const result = modules.computeReturnPorkchopGrid(
    {}, oneCellParams, M,
    {
      getEarthStateAtTdbSeconds: earthAt(afterPerihelion.positionKm),
      propagateTargetStateAtTdbSeconds: bodyAt(atApoapsis.positionKm, atApoapsis.velocityKmps),
      solveLambert: () => ({ M, branches }),
    },
    1_000_000 * secondsPerDay,
  );
  return result.cells[0];
}

// Mutants killed: status always 'stall'; and the weakening of "every converged
// branch is flagged" to "some converged branch is flagged".
test('statusWithoutSelection: every converged branch flagged -> through-sun, mixed or none -> stall', async () => {
  const m = await loadModules();
  const flagged = { converged: true, refusalReason: 'through-sun' };
  const clean = { converged: true };
  const dead = { converged: false };
  assert.equal(m.statusWithoutSelection([flagged, flagged]), 'through-sun');
  assert.equal(m.statusWithoutSelection([flagged, dead]), 'through-sun', 'a non-converged branch does not veto');
  assert.equal(m.statusWithoutSelection([flagged, clean]), 'stall', 'some-but-not-every must stay stall');
  assert.equal(m.statusWithoutSelection([dead, dead]), 'stall');
  assert.equal(m.statusWithoutSelection([]), 'stall');
});

test('outbound kernel: all converged branches through-sun -> through-sun', async () => {
  const m = await loadModules();
  const cell = outboundCell(m, [{ branch: 'left', ...FLAGGED, x: -0.2 }, { branch: 'right', ...FLAGGED, x: 0.2 }]);
  assert.equal(cell.status, 'through-sun');
  assert.equal(cell.selectedBranch, null);
  assert.ok(cell.branches.every((b) => b.converged && b.refusalReason === 'through-sun'));
});

test('outbound kernel: one flagged + one clean -> ok with the clean branch selected', async () => {
  const m = await loadModules();
  const cell = outboundCell(m, [
    { branch: 'left', ...FLAGGED, x: -0.2 },
    { branch: 'right', converged: true, x: 0.2, v1: circularKmps, v2: [0, 0, 0] },
  ]);
  assert.equal(cell.status, 'ok');
  assert.equal(cell.selectedBranch, 1);
});

test('outbound kernel: none converged -> stall; one flagged + one unconverged -> through-sun', async () => {
  const m = await loadModules();
  assert.equal(outboundCell(m, [unconverged('left'), unconverged('right')]).status, 'stall');
  assert.equal(outboundCell(m, [{ branch: 'left', ...FLAGGED, x: -0.2 }, unconverged('right')]).status, 'through-sun');
});

test('return kernel: all converged branches through-sun -> through-sun', async () => {
  const m = await loadModules();
  const cell = returnCell(m, [{ branch: 'left', ...FLAGGED, x: -0.2 }, { branch: 'right', ...FLAGGED, x: 0.2 }]);
  assert.equal(cell.status, 'through-sun');
  assert.equal(cell.selectedBranch, null);
  assert.ok(cell.branches.every((b) => b.converged && b.refusalReason === 'through-sun'));
});

test('return kernel: one flagged + one clean -> ok with the clean branch selected', async () => {
  const m = await loadModules();
  const cell = returnCell(m, [
    { branch: 'left', ...FLAGGED, x: -0.2 },
    { branch: 'right', converged: true, x: 0.2, v1: circularKmps, v2: [0, 0, 0] },
  ]);
  assert.equal(cell.status, 'ok');
  assert.equal(cell.selectedBranch, 1);
});

test('return kernel: none converged -> stall', async () => {
  const m = await loadModules();
  assert.equal(returnCell(m, [unconverged('left'), unconverged('right')]).status, 'stall');
});

// Mutant killed: colormap or composite-grid treating 'through-sun' differently
// from 'stall' (no visual change; same composite priority).
test('through-sun takes the stall colour and the stall composite priority', async () => {
  const m = await loadModules();
  assert.deepEqual(m.colorForPorkchopCell('through-sun', null), m.STALL_RGB);
  const cell = (status, M) => ({ depJD: 1, tofDays: 1, status, M, selectedBranch: null, branches: [] });
  const merged = m.compositeGrids([cell('no_solution', 0)], [cell('through-sun', 1)]);
  assert.equal(merged.cells[0].status, 'through-sun', 'through-sun is preserved over no_solution');
  assert.equal(merged.counts.neitherStall, 1);
  const first = m.compositeGrids([cell('through-sun', 0)], [cell('stall', 1)]);
  assert.equal(first.cells[0].M, 0, 'M=0 stall-like cell keeps its priority');
});

// F-1 fix tests (S20-FRONT-C-FIX-2026-12-03-A): segmentWithSupportFilter's
// hidden-window-count accounting. The pre-fix mechanism counted a window as
// "hidden" only when its OWN argmin cell was unsupported. It missed a third
// case — confirmed against real catalog bodies 8566, 2016 QM44, 2016 RT17,
// 2021 XL6, 2023 GQ2 (see the dispatch's final report) — where the argmin cell
// is itself supported, but masking away the REST of its unfiltered component
// leaves a remnant too narrow to meet bMinCells, so the window silently
// disappears from both the hidden count and the rendered result. These tests
// exercise the real production function (segmentWithSupportFilter) against
// small synthetic PorkchopCell grids, not a reimplementation.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-supported-filter');

function compileModule() {
  fs.rmSync(tempOutDir, { recursive: true, force: true });
  fs.mkdirSync(tempOutDir, { recursive: true });
  const result = runTsc([
    '--pretty', 'false',
    '--outDir', tempOutDir,
    '--rootDir', path.join(repoRoot, 'src', 'v2'),
    '--module', 'NodeNext',
    '--target', 'ES2020',
    '--moduleResolution', 'NodeNext',
    '--isolatedModules', 'true',
    path.join(repoRoot, 'src', 'v2', 'porkchop', 'supported-filter.ts'),
  ]);
  assert.equal(result.status, 0, `tsc compilation failed\n${result.stderr || result.stdout}`);
}

let mod = null;
async function loadModule() {
  if (mod === null) {
    compileModule();
    mod = await import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'supported-filter.js')).href);
  }
  return mod;
}

const GEOMETRY = { nDep: 4, nTof: 1, depStartJd: 0, depCellDays: 1, tofMinDays: 0, tofCellDays: 1 };
const SEGMENT_PARAMS = { thresholdMode: 'absolute', absoluteKm2S2: 25, connectivity: 8, bMinCells: 2 };

/** grid-compute layout (depIdx * nTof + tofIdx); nTof = 1 here, so index === depIdx. */
function cell(depIdx, c3) {
  return c3 === null
    ? { depJD: depIdx, tofDays: 0, status: 'no_solution', M: 0, branches: [], selectedBranch: null }
    : {
        depJD: depIdx,
        tofDays: 0,
        status: 'ok',
        M: 0,
        branches: [{ c3, converged: true, dlaDeg: 0, v1: [0, 0, 0], v2: [0, 0, 0], branch: 'single' }],
        selectedBranch: 0,
      };
}

// Boundary: a cell is unsupported when depJD + tofDays >= encounterJd. depJD === depIdx
// here (tofDays 0), so encounterJd 1.5 makes depIdx 0-1 supported and depIdx 2-3 unsupported.
const BOUNDARY = { encounterJd: 1.5, encounterDateLabel: 'TEST', encounterBody: 'TEST' };

test('F-1 fix: a window whose argmin cell is supported, but whose only OTHER member is masked away, leaving a breadth-1 remnant, is counted hidden and filtered finds no practical window (the 8566-class case)', async () => {
  const { segmentWithSupportFilter } = await loadModule();
  // depIdx1 (supported, c3 1.0, the argmin) + depIdx2 (unsupported, c3 1.2) form one
  // unfiltered practical component (breadth 2 >= bMinCells 2). depIdx0/3 are holes so
  // nothing else can join or interfere.
  const cells = [cell(0, null), cell(1, 1.0), cell(2, 1.2), cell(3, null)];
  const outcome = segmentWithSupportFilter(cells, GEOMETRY, SEGMENT_PARAMS, BOUNDARY, true);
  assert.equal(outcome.unfiltered.practical.length, 1, 'one unfiltered practical window exists');
  assert.equal(outcome.unfiltered.practical[0].argmin.depJd, 1, 'its argmin is the supported cell');
  assert.equal(outcome.filtered.practical.length, 0, 'masking leaves only a breadth-1 remnant: not practical');
  assert.equal(outcome.hiddenWindowCount, 1, 'the fix counts this window as hidden even though its argmin was supported');
  assert.equal(outcome.noSupportedWindow, true);
});

test('F-1 unaffected: a window whose own argmin cell is unsupported is still counted hidden (original mechanism, unchanged)', async () => {
  const { segmentWithSupportFilter } = await loadModule();
  // depIdx1 (unsupported, c3 1.0, the argmin) + depIdx2 (supported, c3 1.2).
  const cells = [cell(0, null), cell(1, 1.0), cell(2, 1.2), cell(3, null)];
  const boundary = { encounterJd: 1.1, encounterDateLabel: 'TEST', encounterBody: 'TEST' }; // depIdx 1+ unsupported
  const outcome = segmentWithSupportFilter(cells, GEOMETRY, SEGMENT_PARAMS, boundary, true);
  assert.equal(outcome.unfiltered.practical.length, 1);
  assert.equal(outcome.unfiltered.practical[0].argmin.depJd, 1, 'argmin is the now-unsupported cell');
  assert.equal(outcome.hiddenWindowCount, 1);
});

test('F-1 no over-correction: a window that survives masking fully intact is NOT counted hidden, and remains the rendered result', async () => {
  const { segmentWithSupportFilter } = await loadModule();
  // depIdx0+1 both supported (boundary at 1.5 only excludes depIdx >= 1.5, but here we
  // move the boundary past the whole grid so nothing is masked at all).
  const cells = [cell(0, 1.0), cell(1, 1.2), cell(2, null), cell(3, null)];
  const boundary = { encounterJd: 99, encounterDateLabel: 'TEST', encounterBody: 'TEST' };
  const outcome = segmentWithSupportFilter(cells, GEOMETRY, SEGMENT_PARAMS, boundary, true);
  assert.equal(outcome.unfiltered.practical.length, 1);
  assert.equal(outcome.filtered.practical.length, 1, 'the component survives masking unchanged (nothing was masked)');
  assert.equal(outcome.hiddenWindowCount, 0, 'nothing is actually hidden');
  assert.equal(outcome.noSupportedWindow, false);
  assert.equal(outcome.filtered.bestPractical.c3, 1.0);
});

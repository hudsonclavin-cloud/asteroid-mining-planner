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

// ---------------------------------------------------------------------------
// G-1 fix (S20_FRONT_C_FIX_ROUND2_2026-12-03, Step 1): the hidden-count loop
// used to test EXACT ARGMIN IDENTITY against `filtered.practical` ("is this
// cell that component's own argmin?") instead of MEMBERSHIP ("does this cell
// appear anywhere in that component?"). Masking can raise the live minimum
// (supported cells only), which raises the relative-mode threshold, which can
// merge two unfiltered windows into one masked component whose argmin is a
// DIFFERENT cell than either original argmin — a supported argmin cell that
// lost none of its own membership was still reported hidden by the identity
// check. Round 1's tests (above) were all `thresholdMode: 'absolute'`, which
// cannot exercise this: an absolute threshold never moves when the live
// minimum changes. These tests use `thresholdMode: 'relative'` — the compare
// page's actual default (app/compare/main.ts) — per G-6/the round-2 dispatch.
const RELATIVE_PARAMS_DELTA2 = { thresholdMode: 'relative', deltaKm2S2: 2, connectivity: 8, bMinCells: 2 };
const RELATIVE_PARAMS_DEFAULT = { thresholdMode: 'relative', connectivity: 8, bMinCells: 2 };

test('G-1 fix: relative-mode merge — a supported argmin that keeps all its own members is NOT hidden, even when masking merges it into a component whose argmin moved elsewhere', async () => {
  const { segmentWithSupportFilter } = await loadModule();
  // 9-cell 1D grid (nTof=1, depJD === depIdx, tofDays 0):
  //   0: hole
  //   1: c3=2.0  supported  <- window A argmin
  //   2: c3=2.1  supported  <- window A member
  //   3: c3=3.0  supported  <- BRIDGE: non-member pre-mask (3.0 > T_old=2.5),
  //                            member post-mask (3.0 <= T_new=4.0)
  //   4: c3=2.2  supported  <- window B argmin
  //   5: c3=2.3  supported  <- window B member
  //   6: hole (isolates idx7 so it never joins A/B pre-mask)
  //   7: c3=0.5  UNSUPPORTED (masked away) <- global live min, drives T_old down
  //   8: hole
  // Unfiltered live min = 0.5 (idx7) -> T_old = 0.5 + 2 = 2.5: idx3 (3.0) is
  // NOT a member, so A = {1,2} and B = {4,5} are two separate practical
  // windows (idx7 is an isolated singleton, not practical, irrelevant here).
  // Masking removes idx7 -> masked live min = 2.0 (idx1) -> T_new = 2.0 + 2 =
  // 4.0: idx3 (3.0) NOW qualifies, bridging {1,2,3,4,5} into ONE component
  // whose argmin is idx1 (c3 2.0, still the lowest) — NOT idx4. Window B's
  // argmin cell (idx4) is supported and still a member of a practical
  // component; it must not be reported hidden just because that component's
  // own argmin is no longer idx4.
  const nDep = 9;
  const geometry = { nDep, nTof: 1, depStartJd: 0, depCellDays: 1, tofMinDays: 0, tofCellDays: 1 };
  const cells = [
    cell(0, null),
    cell(1, 2.0),
    cell(2, 2.1),
    cell(3, 3.0),
    cell(4, 2.2),
    cell(5, 2.3),
    cell(6, null),
    cell(7, 0.5),
    cell(8, null),
  ];
  const boundary = { encounterJd: 6.5, encounterDateLabel: 'TEST', encounterBody: 'TEST' }; // only idx7(+8) unsupported
  const outcome = segmentWithSupportFilter(cells, geometry, RELATIVE_PARAMS_DELTA2, boundary, true);

  // Sanity on the setup itself, so a future refactor that breaks the fixture
  // (rather than the fix) fails loudly here instead of silently passing below.
  assert.equal(outcome.unfiltered.practical.length, 2, 'unfiltered: two separate practical windows (A, B)');
  assert.equal(outcome.unfiltered.practical[0].argmin.depJd, 1, 'window A argmin is idx1');
  assert.equal(outcome.unfiltered.practical[1].argmin.depJd, 4, 'window B argmin is idx4');
  assert.equal(outcome.filtered.practical.length, 1, 'masked: A and B merged into one component via the bridge');
  assert.equal(outcome.filtered.practical[0].argmin.depJd, 1, 'the merged component\'s argmin is idx1, NOT idx4 — this is the mechanism');
  assert.equal(outcome.filtered.practical[0].breadthCells, 5, 'merged component spans idx1..idx5');

  // The actual fix assertion: window B's argmin (idx4) is supported, still a
  // member of the merged practical component — NOT hidden.
  assert.equal(outcome.hiddenWindowCount, 0, 'G-1: neither window lost membership; nothing is actually hidden');
});

test('G-1 regression (relative mode, genuine case unaffected): argmin supported but its only other member masked away, remnant sub-B_min, IS reported hidden', async () => {
  const { segmentWithSupportFilter } = await loadModule();
  // Same shape as the absolute-mode F-1 test above, but thresholdMode: relative,
  // to satisfy the G-6 requirement that every new/modified test for this
  // function runs in relative mode, not just absolute.
  const cells = [cell(0, null), cell(1, 1.0), cell(2, 1.2), cell(3, null)];
  const boundary = { encounterJd: 1.5, encounterDateLabel: 'TEST', encounterBody: 'TEST' }; // idx2+ unsupported
  const outcome = segmentWithSupportFilter(cells, GEOMETRY, RELATIVE_PARAMS_DEFAULT, boundary, true);
  assert.equal(outcome.unfiltered.practical.length, 1, 'one unfiltered practical window (idx1+idx2)');
  assert.equal(outcome.unfiltered.practical[0].argmin.depJd, 1, 'argmin is the supported cell');
  assert.equal(outcome.filtered.practical.length, 0, 'masking leaves only a breadth-1 remnant: not practical');
  assert.equal(outcome.hiddenWindowCount, 1, 'genuinely hidden: the supported argmin lost its only other member');
  assert.equal(outcome.noSupportedWindow, true);
});

// ---------------------------------------------------------------------------
// H-3 fix (S20_FRONT_C_FIX_ROUND3_2026-12-04, Step 2): hiddenWindowCount used to be
// computed against `filtered.practical`, which was literally `unfiltered.practical`
// (the SAME array, same object) whenever `hideUnsupported` was false — the UI
// filter-OFF state never actually ran the masked segmentation, so the membership
// check degenerated to "is this cell a member of the list it's already in?", always
// true. That silently fell back to the cruder "argmin itself unsupported" check for
// any genuine sub-B_min-after-mask hidden window, producing a DIFFERENT count than
// the filter-ON path for the identical underlying grid (the audit's toggle mismatch,
// re-derived here with the same breadth-1-remnant shape as the F-1/G-1 tests above).
// The fix computes the masked segmentation unconditionally, so both the on-path and
// the off-path hidden-count loop read from the exact same `maskedSegmentation` object
// — one shared definition, not two kept in sync by hand.
test('H-3 fix: hidden-window count is identical with the filter on or off (same grid, same boundary)', async () => {
  const { segmentWithSupportFilter } = await loadModule();
  // Same breadth-1-remnant shape as the F-1 test: idx1 (supported, argmin) + idx2
  // (unsupported) form the only unfiltered practical window; masking idx2 away leaves
  // a breadth-1 remnant below bMinCells, so the window must be hidden under either
  // filter state for the count to mean the same thing both times.
  const cells = [cell(0, null), cell(1, 1.0), cell(2, 1.2), cell(3, null)];
  const boundary = { encounterJd: 1.5, encounterDateLabel: 'TEST', encounterBody: 'TEST' }; // idx2+ unsupported
  const on = segmentWithSupportFilter(cells, GEOMETRY, SEGMENT_PARAMS, boundary, true);
  const off = segmentWithSupportFilter(cells, GEOMETRY, SEGMENT_PARAMS, boundary, false);
  assert.equal(on.hiddenWindowCount, 1, 'filter-on: genuinely hidden (sanity, matches the F-1 test above)');
  assert.equal(off.hiddenWindowCount, on.hiddenWindowCount, 'filter-off must report the SAME count as filter-on for the same grid');
  assert.equal(off.filterApplied, false, 'sanity: the off case really is filter-off');
  // Toggle on -> off -> on again: stable across repeated toggles, not just one flip.
  const onAgain = segmentWithSupportFilter(cells, GEOMETRY, SEGMENT_PARAMS, boundary, true);
  assert.equal(onAgain.hiddenWindowCount, on.hiddenWindowCount);
  // Also true in relative-threshold mode (the compare page's actual default).
  const onRel = segmentWithSupportFilter(cells, GEOMETRY, RELATIVE_PARAMS_DEFAULT, boundary, true);
  const offRel = segmentWithSupportFilter(cells, GEOMETRY, RELATIVE_PARAMS_DEFAULT, boundary, false);
  assert.equal(offRel.hiddenWindowCount, onRel.hiddenWindowCount, 'stable across the toggle in relative mode too');
});

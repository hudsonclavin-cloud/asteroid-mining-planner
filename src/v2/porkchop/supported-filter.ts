// Supported-windows filter core (DEC-20-6; SLICE_20 SS9.11 items 3, 4, 5, 9).
//
// Mechanism "mask, then segment": with the filter on, a cell that arrives at or
// after the support date becomes a hole BEFORE segmentation, so the live
// minimum, the relative threshold, the best practical window, the window
// counts and everything downstream come from supported cells only. The hidden
// count is measured on the UNFILTERED pass.
//
// Hidden-count accounting (G-1 fix, 2026-12-03 addendum: SS9.11): an unfiltered
// practical window's argmin cell, if itself supported, is checked for MEMBERSHIP
// in any post-mask practical component — NOT for being that component's argmin.
// Masking can raise the live minimum (supported cells only), which shifts the
// relative threshold, which can merge two unfiltered windows into one masked
// component whose argmin is a different cell than either original argmin; a
// supported argmin cell that lost none of its own membership must not be
// reported hidden just because the merged component's argmin moved.
//
// Pure module: no app/ or view imports. The outbound edge is NOT re-implemented
// here; it is isArrivalAfterEncounter (support-boundary.ts), the same predicate
// the return leg's isReturnDepartureAfterSupport mirrors.

import type { PorkchopCell, PorkchopReturnCell, PorkchopReturnBranch } from './grid-compute.js';
import { toSegmentGrid } from './segment-grid.js';
import {
  classifyComponents,
  compareByMinC3,
  liveGridMin,
  resolveThreshold,
  segmentWindows,
} from './segment-windows.js';
import type {
  SegmentGrid,
  SegmentParams,
  SegmentWindowsResult,
  WindowArgmin,
  WindowComponent,
} from './segment-windows.js';
import { isArrivalAfterEncounter } from './support-boundary.js';
import type { SupportBoundary } from './support-boundary.js';

/** The minimum a cell must expose to be masked: its OWN epochs, never re-derived. */
export interface FilterableCell {
  readonly depJD: number;
  readonly tofDays: number;
  readonly status: string;
  readonly selectedBranch: number | null;
}

export interface SegmentGeometry {
  readonly nDep: number;
  readonly nTof: number;
  readonly depStartJd: number;
  readonly depCellDays: number;
  readonly tofMinDays: number;
  readonly tofCellDays: number;
}

export interface SupportFilteredSegmentation {
  /** The result in effect: the masked segmentation when the filter applies, else the unfiltered one (same object). */
  readonly filtered: SegmentWindowsResult;
  readonly unfiltered: SegmentWindowsResult;
  /**
   * Counted windows: practical windows of the UNFILTERED pass whose argmin cell is in no
   * practical window of the masked pass, either because it arrives at or after the
   * encounter or because too little of its window is left. 0 with no boundary.
   */
  readonly hiddenWindowCount: number;
  /**
   * T of C-1 (S20-FRONT-C-TAIL-2026-12-06-A): how many windows qualify without the filter,
   * the length of the UNFILTERED segmentation's `practical` list. `hiddenWindowCount` is a
   * count over that same list, so it never exceeds this. Reported only; it feeds no
   * selection or threshold.
   */
  readonly unfilteredPracticalWindowCount: number;
  /** True when a boundary exists AND the filter is on. */
  readonly filterApplied: boolean;
  /** Filter on AND no supported practical window AND at least one window hidden. */
  readonly noSupportedWindow: boolean;
  /**
   * B-1 fix (2026-12-03 addendum): filter on AND every converged cell in the grid is
   * unsupported — not merely "no practical window survives masking" (that is
   * `noSupportedWindow`, which requires at least one unfiltered practical window to
   * report as hidden), but literally zero supported converged cells at all, so
   * `supportedLiveMin` is null and the masked threshold would otherwise resolve to
   * Infinity. Distinct from `noSupportedWindow`: a body can have `hiddenWindowCount`
   * 0 here because there was never a practical (or any) unfiltered window to begin
   * with, which is exactly the case `noSupportedWindow`'s `hiddenWindowCount >= 1`
   * guard does not catch.
   */
  readonly allUnsupportedNoWindow: boolean;
  /** Live minimum over supported converged cells; null when none. Equals unfilteredLiveMin with no boundary. */
  readonly supportedLiveMin: number | null;
  readonly unfilteredLiveMin: number | null;
}

function finiteOrNull(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}

/** Segment-layout index of every cell that arrives at or after the encounter (cells are in grid-compute layout). */
function unsupportedSegmentIndices(
  cells: readonly FilterableCell[],
  geometry: SegmentGeometry,
  boundary: SupportBoundary,
): Uint8Array {
  const { nDep, nTof } = geometry;
  const mask = new Uint8Array(nDep * nTof);
  for (let depIdx = 0; depIdx < nDep; depIdx += 1) {
    for (let tofIdx = 0; tofIdx < nTof; tofIdx += 1) {
      if (isArrivalAfterEncounter(cells[depIdx * nTof + tofIdx], boundary)) {
        mask[depIdx + nDep * tofIdx] = 1;
      }
    }
  }
  return mask;
}

function indexOfArgmin(argmin: WindowArgmin, geometry: SegmentGeometry): { depIdx: number; tofIdx: number } {
  const depIdx = geometry.depCellDays === 0 ? 0 : Math.round((argmin.depJd - geometry.depStartJd) / geometry.depCellDays);
  const tofIdx = geometry.tofCellDays === 0 ? 0 : Math.round((argmin.tofDays - geometry.tofMinDays) / geometry.tofCellDays);
  return { depIdx, tofIdx };
}

/** Does the window's argmin cell arrive at or after the encounter? Uses the cell's own epochs. */
function argminIsUnsupported(
  argmin: WindowArgmin,
  cells: readonly FilterableCell[],
  geometry: SegmentGeometry,
  boundary: SupportBoundary,
): boolean {
  const { depIdx, tofIdx } = indexOfArgmin(argmin, geometry);
  return isArrivalAfterEncounter(cells[depIdx * geometry.nTof + tofIdx], boundary);
}

export function segmentWithSupportFilter(
  cells: readonly PorkchopCell[],
  geometry: SegmentGeometry,
  segmentParams: SegmentParams,
  boundary: SupportBoundary | undefined,
  hideUnsupported: boolean,
): SupportFilteredSegmentation {
  const grid = toSegmentGrid(cells, geometry);
  const unfiltered = segmentWindows(grid, segmentParams);
  const unfilteredLiveMin = finiteOrNull(liveGridMin(grid.cells));

  if (boundary === undefined) {
    return {
      filtered: unfiltered,
      unfiltered,
      hiddenWindowCount: 0,
      unfilteredPracticalWindowCount: unfiltered.practical.length,
      filterApplied: false,
      noSupportedWindow: false,
      allUnsupportedNoWindow: false,
      supportedLiveMin: unfilteredLiveMin,
      unfilteredLiveMin,
    };
  }

  // Mask: an excluded cell becomes { c3: null, converged: false } BEFORE segmentation.
  // Computed before the hiddenWindowCount loop below (moved up from its original
  // position after that loop) because the loop's second case (2026-12-03 addendum,
  // F-1 fix) needs `filtered.components` to tell a window whose argmin cell is
  // itself supported, but whose breadth shrank below bMinCells once the rest of its
  // component was masked away, from one that survived masking intact.
  const mask = unsupportedSegmentIndices(cells, geometry, boundary);
  const maskedGrid: SegmentGrid = {
    ...grid,
    cells: grid.cells.map((cell, index) => (mask[index] === 1 ? { c3: null, converged: false } : cell)),
  };
  const supportedLiveMin = finiteOrNull(liveGridMin(maskedGrid.cells));
  const filterApplied = hideUnsupported;
  // H-3 fix (2026-12-04 addendum, round 3): the masked segmentation is computed
  // UNCONDITIONALLY, regardless of filterApplied/hideUnsupported. Previously
  // `filtered` was `unfiltered` itself when the UI filter was off, which made the
  // membership check below vacuous (a window's argmin cell trivially "is a member
  // of unfiltered.practical" since that's the exact same list) — collapsing the
  // hidden-count mechanism to the old, cruder "argmin itself unsupported" check
  // only in that state. That let toggling the filter change the reported count for
  // the identical underlying grid (the H-3 on/off mismatch; re-derived example:
  // body 8566 reporting 2 windows hidden with the filter on but 1 with it off).
  // `maskedSegmentation` is the ONE shared definition both the on-path (`filtered`,
  // what's actually rendered) and the hidden-count loop use — not two definitions
  // kept in sync by hand.
  const maskedSegmentation = segmentWindows(maskedGrid, segmentParams);
  const filtered = filterApplied ? maskedSegmentation : unfiltered;

  // F-1 fix (2026-12-03 addendum): a window is "hidden" when EITHER its argmin cell
  // is itself unsupported (original case), OR its argmin cell is supported but the
  // masked re-segmentation no longer carries it as a practical window — i.e. masking
  // away the rest of its unfiltered component left a remnant too narrow to meet
  // bMinCells (DEC-17-3/DEC-17-8 B_min stays exactly as-is: a breadth-1 remnant is
  // still correctly excluded from `practical`; it is the HIDDEN-COUNT accounting that
  // was blind to this case, undercounting by exactly one such window per body in the
  // audit's five F-1 samples).
  //
  // G-1 fix (2026-12-03 addendum): "survives as practical" is MEMBERSHIP, not argmin
  // identity. A still-supported argmin cell keeps its own c3 unchanged by masking, but
  // it does not follow that it remains the ARGMIN of whatever masked component it ends
  // up in — masking can raise the live minimum and merge two unfiltered windows into one
  // masked component with a different (lower-c3) argmin. The exact-identity check G-1's
  // audit found reported such a window hidden even though its argmin cell is present,
  // still supported, and still part of a practical component — a false positive. The
  // correct test is: does the cell at this argmin's own epochs appear as a MEMBER of any
  // component in `maskedSegmentation.practical` — regardless of whether it is that
  // component's own argmin? This is computed against `maskedSegmentation` directly (H-3
  // fix), not `filtered`, so the result is identical whether the UI filter is on or off.
  let hiddenWindowCount = 0;
  for (const window of unfiltered.practical) {
    if (argminIsUnsupported(window.argmin, cells, geometry, boundary)) {
      hiddenWindowCount += 1;
      continue;
    }
    const survivesAsPractical = maskedSegmentation.practical.some((component) =>
      (component.members ?? []).some(
        (cell) => cell.depJd === window.argmin.depJd && cell.tofDays === window.argmin.tofDays,
      ),
    );
    if (!survivesAsPractical) {
      hiddenWindowCount += 1;
    }
  }

  return {
    filtered,
    unfiltered,
    hiddenWindowCount,
    unfilteredPracticalWindowCount: unfiltered.practical.length,
    filterApplied,
    noSupportedWindow: filterApplied && filtered.bestPractical === null && hiddenWindowCount >= 1,
    // B-1 fix (2026-12-03 addendum): zero supported converged cells at all — distinct
    // from, and not implied by, noSupportedWindow (see the field's own doc comment).
    allUnsupportedNoWindow: filterApplied && supportedLiveMin === null,
    supportedLiveMin,
    unfilteredLiveMin,
  };
}

// --- The two evidence-only methods (SLICE_20 SS9.11 item 3). Unused by any UI. ---

/** Method B: segment unfiltered, then drop windows whose argmin arrives at or after the encounter. */
export function bestWindowDropUnsupportedBest(
  cells: readonly PorkchopCell[],
  geometry: SegmentGeometry,
  segmentParams: SegmentParams,
  boundary: SupportBoundary,
): { c3: number; argmin: WindowArgmin } | null {
  const unfiltered = segmentWindows(toSegmentGrid(cells, geometry), segmentParams);
  const kept = unfiltered.practical.filter((window) => !argminIsUnsupported(window.argmin, cells, geometry, boundary));
  const best = [...kept].sort(compareByMinC3)[0];
  return best === undefined ? null : { c3: best.minC3, argmin: best.argmin };
}

export interface LabelledWindow extends WindowComponent {
  /** At least one member cell arrives at or after the encounter. */
  readonly touchesUnsupported: boolean;
}

function isoDateOfJd(jd: number): string {
  return new Date((jd - 2440587.5) * 86_400_000).toISOString().slice(0, 10);
}

const NEIGHBORS_8: ReadonlyArray<readonly [number, number]> = [
  [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
];

/**
 * Own conn8 labelling (segment-windows.ts does not expose members). Membership
 * is the UNFILTERED rule: converged, finite c3, c3 <= live minimum + delta
 * (or the absolute threshold). `unsupportedMask` is in segment layout.
 */
export function labelWindowsWithSupport(
  grid: SegmentGrid,
  segmentParams: SegmentParams,
  unsupportedMask: Uint8Array,
): LabelledWindow[] {
  const { nDep, nTof, cells } = grid;
  const threshold = resolveThreshold(liveGridMin(cells), segmentParams).valueKm2S2;
  const member = new Uint8Array(cells.length);
  for (let i = 0; i < cells.length; i += 1) {
    const cell = cells[i];
    if (cell.converged && cell.c3 !== null && Number.isFinite(cell.c3) && cell.c3 <= threshold) member[i] = 1;
  }
  const visited = new Uint8Array(cells.length);
  const windows: LabelledWindow[] = [];
  for (let seed = 0; seed < cells.length; seed += 1) {
    if (member[seed] === 0 || visited[seed] === 1) continue;
    visited[seed] = 1;
    const stack = [seed];
    let minC3 = Infinity;
    let argDep = -1;
    let argTof = -1;
    let minDep = Infinity;
    let maxDep = -Infinity;
    let minTof = Infinity;
    let maxTof = -Infinity;
    let cellCount = 0;
    let touches = false;
    while (stack.length > 0) {
      const idx = stack.pop() as number;
      const depIdx = idx % nDep;
      const tofIdx = (idx - depIdx) / nDep;
      cellCount += 1;
      if (unsupportedMask[idx] === 1) touches = true;
      const c3 = cells[idx].c3 as number;
      if (c3 < minC3 || (c3 === minC3 && (depIdx < argDep || (depIdx === argDep && tofIdx < argTof)))) {
        minC3 = c3;
        argDep = depIdx;
        argTof = tofIdx;
      }
      if (depIdx < minDep) minDep = depIdx;
      if (depIdx > maxDep) maxDep = depIdx;
      if (tofIdx < minTof) minTof = tofIdx;
      if (tofIdx > maxTof) maxTof = tofIdx;
      for (const [dDep, dTof] of NEIGHBORS_8) {
        const nd = depIdx + dDep;
        const nt = tofIdx + dTof;
        if (nd < 0 || nd >= nDep || nt < 0 || nt >= nTof) continue;
        const nIdx = nd + nDep * nt;
        if (member[nIdx] === 1 && visited[nIdx] === 0) {
          visited[nIdx] = 1;
          stack.push(nIdx);
        }
      }
    }
    const breadthCells = maxDep - minDep + 1;
    const depJd = grid.depStartJd + argDep * grid.depCellDays;
    windows.push({
      minC3,
      argmin: { depJd, dateIso: isoDateOfJd(depJd), tofDays: grid.tofMinDays + argTof * grid.tofCellDays },
      breadthCells,
      breadthDays: (breadthCells - 1) * grid.depCellDays,
      cellCount,
      tofSpanDays: (maxTof - minTof) * grid.tofCellDays,
      touchesUnsupported: touches,
    });
  }
  windows.sort(compareByMinC3);
  return windows;
}

/** Method C: segment unfiltered, drop any window with at least one member cell arriving at or after the encounter. */
export function bestWindowDropTouching(
  cells: readonly PorkchopCell[],
  geometry: SegmentGeometry,
  segmentParams: SegmentParams,
  boundary: SupportBoundary,
): { c3: number; argmin: WindowArgmin } | null {
  const grid = toSegmentGrid(cells, geometry);
  const mask = unsupportedSegmentIndices(cells, geometry, boundary);
  const kept = labelWindowsWithSupport(grid, segmentParams, mask).filter((window) => !window.touchesUnsupported);
  return classifyComponents(kept, segmentParams.bMinCells ?? 2).bestPractical;
}

// --- Porkchop page: the filter applies to the ranked readouts (SS9.11 item 5). ---

export interface ReadoutFilterResult<C extends FilterableCell> {
  readonly cells: readonly C[];
  /** Solvable cells (status 'ok' with a selected branch) that arrive at or after the encounter. Reported with the filter off too. */
  readonly hiddenSolvableCellCount: number;
  /**
   * G-2 fix (S20_FRONT_C_FIX_ROUND2_2026-12-03): literally true C-6 — filter on AND
   * NO cell in the grid arrives before the encounter, regardless of status or
   * solvability. Replaces the old single `noSupportedCell` boolean, which keyed off
   * `hiddenSolvableCellCount` (a SOLVABLE-cell-only count) and so could be false even
   * when every cell in the grid — solvable or not — arrived at/after the encounter,
   * as long as nothing in the grid was solvable at all (re-derived case: body 1620,
   * M=1, production porkchop grid: 4 cells arrive before the encounter, but all 4 are
   * Lambert-non-convergent; `noSupportedCell` under the old definition would have been
   * driven entirely by the OTHER 19,996 post-encounter cells, not by whether a
   * pre-encounter cell exists).
   */
  readonly noPreDateCell: boolean;
  /**
   * G-2 fix: filter on AND at least one cell arrives before the encounter (so
   * `noPreDateCell` is false) AND none of those pre-date cells (or any other cell)
   * is a solved, supported cell. Distinct from `noPreDateCell`: this is "cells arrive
   * before the date, but nothing before it solved" — a different claim, with its own
   * copy string (C-13), from "no cell arrives before the date" (C-6).
   */
  readonly noPreDateSolution: boolean;
}

function isSolvable(cell: FilterableCell): boolean {
  return cell.status === 'ok' && cell.selectedBranch !== null;
}

export function filterCellsForReadouts<C extends FilterableCell>(
  cells: readonly C[],
  boundary: SupportBoundary | undefined,
  hideUnsupported: boolean,
): ReadoutFilterResult<C> {
  if (boundary === undefined) {
    return { cells, hiddenSolvableCellCount: 0, noPreDateCell: false, noPreDateSolution: false };
  }
  let hidden = 0;
  let supportedSolvable = 0;
  // G-2 fix: over EVERY cell, not just solvable ones — isArrivalAfterEncounter is a
  // pure arrival-epoch predicate; whether a cell solved is a separate question (see
  // noPreDateSolution below).
  let anyPreDateCell = false;
  for (const cell of cells) {
    if (!isArrivalAfterEncounter(cell, boundary)) anyPreDateCell = true;
    if (!isSolvable(cell)) continue;
    if (isArrivalAfterEncounter(cell, boundary)) hidden += 1;
    else supportedSolvable += 1;
  }
  if (!hideUnsupported) {
    return { cells, hiddenSolvableCellCount: hidden, noPreDateCell: false, noPreDateSolution: false };
  }
  return {
    cells: cells.filter((cell) => !isArrivalAfterEncounter(cell, boundary)),
    hiddenSolvableCellCount: hidden,
    noPreDateCell: !anyPreDateCell,
    noPreDateSolution: anyPreDateCell && supportedSolvable === 0,
  };
}

// --- Return leg: pure paired-return selection (DEC-20-2, DEC-20-5, SS9.11 item 4). ---

export interface PairedReturnGridLike {
  readonly cells: readonly Pick<PorkchopReturnCell, 'status' | 'tofDays' | 'branches'>[];
  readonly earthSpanRefusedCount: number;
}

export type PairedReturnSelection =
  | {
      readonly kind: 'selected';
      readonly gridIndex: number;
      readonly cellIndex: number;
      readonly branchIndex: number;
      readonly hiddenCount: number;
      readonly earthSpanRefusedCount: number;
      readonly throughSunCount: number;
    }
  | { readonly kind: 'no-supported'; readonly hiddenCount: number; readonly earthSpanRefusedCount: number }
  | { readonly kind: 'all-earth-span'; readonly earthSpanRefusedCount: number }
  | { readonly kind: 'none-converged'; readonly earthSpanRefusedCount: number }
  | { readonly kind: 'not-propagatable'; readonly message: string };

type ReturnBranchLike = Pick<
  PorkchopReturnBranch,
  'converged' | 'refusalReason' | 'vInfAsteroidDepartureKmps' | 'M' | 'asteroidDepartureTdbSeconds' | 'departureAfterSupport'
>;

function isSelectable(branch: ReturnBranchLike): boolean {
  return branch.converged && branch.refusalReason === undefined;
}

/**
 * Objective: minimum asteroid-departure |v_inf| over every selectable branch of
 * every cell of every grid. Ties: lower M, then earlier asteroid departure, then
 * shorter TOF. With the filter on, a branch whose departureAfterSupport is true
 * is not selectable; a cell counts ONCE in hiddenCount when it had at least one
 * otherwise-selectable branch and every such branch was hidden. hiddenCount is
 * reported with the filter off too (the number the filter would hide).
 */
export function selectPairedReturn(
  grids: readonly PairedReturnGridLike[],
  hideUnsupported: boolean,
): PairedReturnSelection {
  let earthSpanRefusedCount = 0;
  let totalCells = 0;
  let earthSpanCells = 0;
  let throughSunCount = 0;
  let hiddenCount = 0;
  let best: {
    gridIndex: number;
    cellIndex: number;
    branchIndex: number;
    speed: number;
    M: number;
    departure: number;
    tof: number;
  } | null = null;

  for (const [gridIndex, grid] of grids.entries()) {
    earthSpanRefusedCount += grid.earthSpanRefusedCount;
    for (const [cellIndex, cell] of grid.cells.entries()) {
      totalCells += 1;
      if (cell.status === 'earth-span') earthSpanCells += 1;
      if (cell.status === 'through-sun') throughSunCount += 1;
      let otherwiseSelectable = 0;
      let afterSupportInCell = 0;
      for (const [branchIndex, branch] of cell.branches.entries()) {
        if (!isSelectable(branch)) continue;
        otherwiseSelectable += 1;
        if (branch.departureAfterSupport === true) {
          afterSupportInCell += 1;
          if (hideUnsupported) continue;
        }
        const candidate = {
          gridIndex,
          cellIndex,
          branchIndex,
          speed: branch.vInfAsteroidDepartureKmps,
          M: branch.M,
          departure: branch.asteroidDepartureTdbSeconds,
          tof: cell.tofDays,
        };
        if (
          best === null ||
          candidate.speed < best.speed ||
          (candidate.speed === best.speed &&
            (candidate.M < best.M ||
              (candidate.M === best.M &&
                (candidate.departure < best.departure ||
                  (candidate.departure === best.departure && candidate.tof < best.tof)))))
        ) {
          best = candidate;
        }
      }
      if (otherwiseSelectable >= 1 && afterSupportInCell === otherwiseSelectable) hiddenCount += 1;
    }
  }

  if (best !== null) {
    return {
      kind: 'selected',
      gridIndex: best.gridIndex,
      cellIndex: best.cellIndex,
      branchIndex: best.branchIndex,
      hiddenCount,
      earthSpanRefusedCount,
      throughSunCount,
    };
  }
  if (hideUnsupported && hiddenCount >= 1) {
    return { kind: 'no-supported', hiddenCount, earthSpanRefusedCount };
  }
  if (totalCells > 0 && earthSpanCells === totalCells) {
    return { kind: 'all-earth-span', earthSpanRefusedCount };
  }
  return { kind: 'none-converged', earthSpanRefusedCount };
}

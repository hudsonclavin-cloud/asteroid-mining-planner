// The Return leg panel's counts (SLICE_20 SS9.17 items 1 and 2): D-18, D-19 or D-20, D-21.
// Pure: no app/ or view imports.
//
// A return CELL is one (departure date, flight time) point of the return grid, whatever the
// family (SS9.17 item 2): the M=0 and M=1 grids share their points, so a point refused or
// hidden in both families is one cell, never two, and no cell count exceeds nDep x nTof.
// selectPairedReturn (supported-filter.ts) sums its counts over the grids it is given; that is
// right for compare's one grid and stays unchanged. Given one grid, countReturnCells equals its
// earthSpanRefusedCount and hiddenCount (tested).
//
//   earthSpanCells: points whose cell is refused 'earth-span' (it arrives after the Earth data)
//     in either family. The epochs are the point's, so both families agree.
//   hiddenCells: points with at least one selectable branch (converged, not refused) over both
//     families, every one of which departs at or after the encounter (the kernel's own
//     departureAfterSupport flag, set from the support boundary). A point's branches share its
//     departure, so "every" and "any" agree. Independent of the filter setting: D-19 (filter
//     on) and D-20 (filter off) show the same n. 0 with no boundary.
//   refusedThroughSunTransfers: D-21 counts refused TRANSFERS, not cells (SS9.17 item 1):
//     converged branches whose refusal reason is 'through-sun', over both families
//     (DEC-20-14 refuses per branch).

import type { PorkchopReturnBranch, PorkchopReturnCell } from './grid-compute.js';
import type { SupportBoundary } from './support-boundary.js';

type ReturnCountBranchLike = Pick<PorkchopReturnBranch, 'converged' | 'refusalReason' | 'departureAfterSupport'>;

export interface ReturnCountGridLike {
  readonly cells: readonly (Pick<PorkchopReturnCell, 'depJD' | 'tofDays' | 'status'> & {
    readonly branches: readonly ReturnCountBranchLike[];
  })[];
}

export interface ReturnCellCounts {
  /** D-18's n: distinct return cells refused because they arrive after the Earth data. */
  readonly earthSpanCells: number;
  /** D-19's and D-20's n: distinct return cells the filter hides (filter-independent). */
  readonly hiddenCells: number;
  /** D-21's n: converged return branches refused 'through-sun', over every grid given. */
  readonly refusedThroughSunTransfers: number;
}

interface PointTally {
  earthSpan: boolean;
  selectable: number;
  afterSupport: number;
}

export function countReturnCells(
  grids: readonly ReturnCountGridLike[],
  boundary: SupportBoundary | undefined,
): ReturnCellCounts {
  const points = new Map<string, PointTally>();
  let refusedThroughSunTransfers = 0;
  for (const grid of grids) {
    for (const cell of grid.cells) {
      const key = `${cell.depJD}|${cell.tofDays}`;
      let tally = points.get(key);
      if (tally === undefined) {
        tally = { earthSpan: false, selectable: 0, afterSupport: 0 };
        points.set(key, tally);
      }
      if (cell.status === 'earth-span') tally.earthSpan = true;
      for (const branch of cell.branches) {
        if (!branch.converged) continue;
        if (branch.refusalReason === 'through-sun') refusedThroughSunTransfers += 1;
        if (branch.refusalReason !== undefined) continue;
        tally.selectable += 1;
        if (branch.departureAfterSupport === true) tally.afterSupport += 1;
      }
    }
  }
  let earthSpanCells = 0;
  let hiddenCells = 0;
  for (const tally of points.values()) {
    if (tally.earthSpan) earthSpanCells += 1;
    if (boundary !== undefined && tally.selectable >= 1 && tally.afterSupport === tally.selectable) hiddenCells += 1;
  }
  return { earthSpanCells, hiddenCells, refusedThroughSunTransfers };
}

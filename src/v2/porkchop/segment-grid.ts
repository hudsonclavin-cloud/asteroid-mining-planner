// D-01 index-order lock (moved verbatim from compare-data.ts; behaviour unchanged).

import type { PorkchopCell } from './grid-compute.js';
import type { SegmentGrid, SegmentGridCell } from './segment-windows.js';

/**
 * D-01 — INDEX-ORDER LOCK.
 *
 * The two layouts are TRANSPOSES of each other, and the transpose is invisible
 * to segmentWindows' own validator because it checks only
 * `cells.length === nDep * nTof`, and at the DEC-17-2 locked resolution
 * 731 * 100 === 100 * 731.
 *
 *   grid-compute.ts:175-221  departure loop OUTER, TOF loop INNER, single
 *                            sequential cellIndex  =>  index = depIdx * nTof + tofIdx
 *                            (TOF varies fastest; confirmed by its consumers at
 *                            porkchop-view.ts:265 and :629)
 *   segment-windows.ts:33    "departure varies fastest: index = depIdx + nDep * tofIdx"
 *
 * Both are row-major, but of transposed matrices — grid-compute is row-major
 * over [dep][tof], segment-windows is row-major over [tof][dep]. Feeding one
 * to the other element-wise leaves minC3 and cellCount CORRECT (both invariant
 * under any relabelling that preserves the member set) while silently
 * corrupting breadthCells, breadthDays, tofSpanDays and argmin.dateIso — i.e.
 * everything Slice 17 exists to produce. A spot-check of the global minimum
 * would pass.
 *
 * This function performs the remap explicitly. tests/v2-compare-data.test.mjs
 * locks it with an ASYMMETRIC grid (nDep !== nTof) whose single component spans
 * departure columns only; under a transpose that test reports breadthCells 1
 * instead of 4 and fails.
 */
export function toSegmentGrid(
  cells: readonly PorkchopCell[],
  geometry: {
    readonly nDep: number;
    readonly nTof: number;
    readonly depStartJd: number;
    readonly depCellDays: number;
    readonly tofMinDays: number;
    readonly tofCellDays: number;
  },
): SegmentGrid {
  const { nDep, nTof } = geometry;
  if (cells.length !== nDep * nTof) {
    throw new Error(
      `grid shape mismatch: nDep ${nDep} × nTof ${nTof} != cells.length ${cells.length}`,
    );
  }
  const out = new Array<SegmentGridCell>(nDep * nTof);
  for (let depIdx = 0; depIdx < nDep; depIdx += 1) {
    for (let tofIdx = 0; tofIdx < nTof; tofIdx += 1) {
      // read grid-compute layout            write segment-windows layout
      out[depIdx + nDep * tofIdx] = toSegmentCell(cells[depIdx * nTof + tofIdx]);
    }
  }
  return {
    nDep,
    nTof,
    depStartJd: geometry.depStartJd,
    depCellDays: geometry.depCellDays,
    tofMinDays: geometry.tofMinDays,
    tofCellDays: geometry.tofCellDays,
    cells: out,
  };
}

/** A cell is a hole unless it solved AND has a selected branch. Non-finite c3
 * is left as-is: segmentWindows applies its own finiteness rule (DEC-17-1). */
function toSegmentCell(cell: PorkchopCell | undefined): SegmentGridCell {
  if (!cell || cell.status !== 'ok' || cell.selectedBranch === null) {
    return { c3: null, converged: false };
  }
  const branch = cell.branches[cell.selectedBranch];
  if (!branch) {
    return { c3: null, converged: false };
  }
  return { c3: branch.c3, converged: branch.converged };
}

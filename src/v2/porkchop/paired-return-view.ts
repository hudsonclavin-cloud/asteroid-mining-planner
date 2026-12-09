// One shared derivation of the DEC-20-1 paired-return record (S20 Front D, step 1).
//
// Compare (M = 0 only, one grid) and the porkchop page (M = 0 and M = 1, two grids)
// both turn a selectPairedReturn verdict into the same record: the selected cell, the
// selected branch, the entry-speed screen and the model-B entry-control delta-v. This
// module is that one conversion. Pure: no app/ or view imports.

import type { PorkchopReturnBranch, PorkchopReturnCell } from './grid-compute.js';
import { entryControlDvModelBKmps, screenEntrySpeed, type EntrySpeedScreen } from './entry-speed.js';
import type { PairedReturnSelection } from './supported-filter.js';

/** The part of a return grid the derivation reads. The kernel result and the worker message both satisfy it. */
export interface PairedReturnGridCells {
  readonly cells: readonly PorkchopReturnCell[];
}

export interface PairedReturnCellRecord {
  readonly depJD: number;
  readonly tofDays: number;
  readonly asteroidDepartureTdbSeconds: number;
  readonly earthArrivalTdbSeconds: number;
}

export interface PairedReturnEntryRecord {
  readonly screen: EntrySpeedScreen;
  readonly controlDvModelBKmps: number;
}

export interface PairedReturnDerivation<G> {
  readonly selection: PairedReturnSelection;
  /** The selected cell, or null when nothing was selected. */
  readonly cell: PairedReturnCellRecord | null;
  /** The selected branch (every DEC-20-1 field), or null when nothing was selected. */
  readonly branch: PorkchopReturnBranch | null;
  readonly entry: PairedReturnEntryRecord | null;
  /** The caller's grid description, passed through untouched. */
  readonly grid: G;
}

/**
 * `grids` is indexed exactly as it was when `selection` was made (selection.gridIndex
 * names the grid, then cellIndex and branchIndex name the cell and branch): compare
 * passes [m0], the porkchop page [m0, m1].
 */
export function derivePairedReturn<G>(
  selection: PairedReturnSelection,
  grids: readonly PairedReturnGridCells[],
  gridMeta: G,
): PairedReturnDerivation<G> {
  if (selection.kind !== 'selected') {
    return { selection, cell: null, branch: null, entry: null, grid: gridMeta };
  }
  const cell = grids[selection.gridIndex].cells[selection.cellIndex];
  const branch = cell.branches[selection.branchIndex];
  return {
    selection,
    cell: {
      depJD: cell.depJD,
      tofDays: cell.tofDays,
      asteroidDepartureTdbSeconds: cell.asteroidDepartureTdbSeconds,
      earthArrivalTdbSeconds: cell.earthArrivalTdbSeconds,
    },
    branch,
    entry: {
      screen: screenEntrySpeed(branch.vInfEKmps),
      controlDvModelBKmps: entryControlDvModelBKmps(branch.vInfEKmps),
    },
    grid: gridMeta,
  };
}

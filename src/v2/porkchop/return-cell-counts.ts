// The Return leg panel's counts (SLICE_20 SS9.17 items 1 and 2). Pure: no app/ or view imports.
//
// D-21 counts refused return TRANSFERS: converged branches whose refusal reason is
// 'through-sun', over both families (DEC-20-14 refuses per branch, not per cell).

import type { PorkchopReturnBranch } from './grid-compute.js';

type ThroughSunBranchLike = Pick<PorkchopReturnBranch, 'converged' | 'refusalReason'>;

export interface ReturnCountGridLike {
  readonly cells: readonly { readonly branches: readonly ThroughSunBranchLike[] }[];
}

/** D-21's n: converged return branches refused 'through-sun', summed over the grids given (both families on the panel). */
export function countRefusedThroughSunTransfers(grids: readonly ReturnCountGridLike[]): number {
  let count = 0;
  for (const grid of grids) {
    for (const cell of grid.cells) {
      for (const branch of cell.branches) {
        if (branch.converged && branch.refusalReason === 'through-sun') count += 1;
      }
    }
  }
  return count;
}

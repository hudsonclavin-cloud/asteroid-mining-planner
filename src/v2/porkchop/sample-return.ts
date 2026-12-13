// The planner's sample-return burns for the pinned cell (S20 Front E2; SLICE_20_FOUNDING.md
// \u00A79.21 E-R1 to E-R8). Pure module: no app/ or view imports.
//
// Everything here reads the paired return the Return leg panel renders, under the same
// filter setting, so the total and the panel cannot name different returns (E-R2).

import { pinnedCellKey, type PairedReturnGridMeta, type PairedReturnPin, type PairedReturnState } from './paired-return-controller.js';
import type { PairedReturnDerivation } from './paired-return-view.js';

export interface PairedBurns {
  /** The paired return's asteroid-departure v-infinity, km/s. */
  readonly departureKmps: number;
  /** Model-B entry-control delta-v, km/s; 0 when the natural entry speed is within the profile. */
  readonly entryControlKmps: number;
  /** For E-2: the return's departure epoch (TDB seconds since J2000) and revolution count. */
  readonly departureTdbSeconds: number;
  readonly M: number;
}

export type SampleReturn =
  | { readonly kind: 'computing' }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'selected'; readonly burns: PairedBurns }
  | { readonly kind: 'no-supported' }
  | { readonly kind: 'all-earth-span'; readonly earthMaxTdbSeconds: number }
  | { readonly kind: 'none-converged' }
  | { readonly kind: 'not-propagatable'; readonly message: string };

/** The burns of a derivation's selected return, or null when nothing was selected. */
export function pairedBurns(derivation: PairedReturnDerivation<unknown>): PairedBurns | null {
  const { cell, branch, entry } = derivation;
  if (cell === null || branch === null || entry === null) {
    return null;
  }
  return {
    departureKmps: branch.vInfAsteroidDepartureKmps,
    entryControlKmps: entry.controlDvModelBKmps,
    departureTdbSeconds: cell.asteroidDepartureTdbSeconds,
    M: branch.M,
  };
}

/**
 * The pinned cell's sample-return state. `derivation` is resolvePairedReturn of `state` under
 * the page's filter. The controller is told of a new pin in an effect, after the render that
 * shows it: until then `state` still describes the previous cell, whose burns must not price
 * this one.
 */
export function readSampleReturn(
  pin: PairedReturnPin,
  state: PairedReturnState,
  derivation: PairedReturnDerivation<PairedReturnGridMeta> | null,
): SampleReturn {
  if (state.kind === 'empty' || pinnedCellKey(state.pin) !== pinnedCellKey(pin)) {
    return { kind: 'computing' };
  }
  if (state.kind === 'error') {
    return { kind: 'error', message: state.message };
  }
  if (state.kind !== 'computed' || derivation === null) {
    return { kind: 'computing' };
  }
  const burns = pairedBurns(derivation);
  if (burns !== null) {
    return { kind: 'selected', burns };
  }
  const { selection } = derivation;
  switch (selection.kind) {
    case 'no-supported':
      return { kind: 'no-supported' };
    case 'all-earth-span':
      return { kind: 'all-earth-span', earthMaxTdbSeconds: derivation.grid.earthMaxTdbSeconds };
    case 'none-converged':
      return { kind: 'none-converged' };
    case 'not-propagatable':
      return { kind: 'not-propagatable', message: selection.message };
    case 'selected':
      // Unreachable: a selected return has burns.
      return { kind: 'computing' };
  }
}

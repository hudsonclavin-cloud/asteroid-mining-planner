// The porkchop page's paired return for the pinned cell (S20 Front D, step 2).
//
// Pure module: no app/ or view imports, so it runs under node against a fake client.
// Nothing here renders anything; the page keeps the result in state and D2 reads it.
//
// Two things the page cannot get from a bare compute call:
//   - The client allows ONE compute in flight (porkchop-client.ts) and throws on a second.
//     Pinning A then B quickly would therefore throw for B. The controller serialises its
//     own computes on a promise chain and skips any pin that was already superseded when
//     its turn comes.
//   - A late result for an older pin must never overwrite a newer one. Every pin takes a
//     generation number; a result is emitted only while its generation is still current.

import type { PorkchopReturnBodyMetadata } from './grid-compute.js';
import { computeDualReturnFamilyGrids, type DualReturnFamilyGrids } from './dual-m-compute.js';
import type { PorkchopClient } from './porkchop-client.js';
import { derivePairedReturn, type PairedReturnDerivation } from './paired-return-view.js';
import { RETURN_STAY_MAX_DAYS, RETURN_STAY_MIN_DAYS, pairedReturnGridParams } from './return-selection.js';
import { selectPairedReturn, type PairedReturnSelection } from './supported-filter.js';
import type { SupportBoundary } from './support-boundary.js';
import type { AsteroidOrbitalElements } from '../core/constants/asteroids.js';
import { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } from '../core/units.js';

/** The part of the pinned-cell readout the paired return needs. PorkchopPinnedReadout satisfies it. */
export interface PairedReturnPin {
  readonly status: string;
  readonly depJD: number;
  readonly tofDays: number;
  readonly M: number;
  readonly selectedBranchIndex: number | null;
  readonly selectedBranchLabel: string | null;
}

/** DEC-20-2 / SS9.11 item 8: the porkchop page searches both families on a 200 x 100 grid. */
export const PAIRED_RETURN_N_DEP = 200;
export const PAIRED_RETURN_N_TOF = 100;
export const PAIRED_RETURN_FAMILIES = [0, 1] as const;

export interface PairedReturnGridMeta {
  readonly families: readonly [0, 1];
  readonly nDep: number;
  readonly nTof: number;
  readonly depStartJD: number;
  readonly depEndJD: number;
  readonly tofMinDays: number;
  readonly tofMaxDays: number;
  readonly stayMinDays: number;
  readonly stayMaxDays: number;
  readonly earthMaxTdbSeconds: number;
  /** Kernel time of both families, summed from the two worker messages. */
  readonly computeMs: number;
}

export type PairedReturnState =
  /** No cell is pinned. */
  | { readonly kind: 'empty' }
  /** The pinned cell has no converged selected outbound branch (D-3). */
  | { readonly kind: 'no-outbound'; readonly pin: PairedReturnPin }
  | { readonly kind: 'computing'; readonly pin: PairedReturnPin }
  | {
      readonly kind: 'computed';
      readonly pin: PairedReturnPin;
      /** Pinned cell's arrival epoch, JD (TDB): depJD + tofDays. */
      readonly arrivalJD: number;
      /** Both families' raw return grids, kept for the JSON export. Selection is re-run from these, never the kernel. */
      readonly grids: DualReturnFamilyGrids;
      readonly gridMeta: PairedReturnGridMeta;
    }
  | { readonly kind: 'error'; readonly pin: PairedReturnPin; readonly message: string };

export type ComputedPairedReturnState = Extract<PairedReturnState, { kind: 'computed' }>;

/**
 * The selection under the current filter setting, from the stored grids. Re-running it on
 * a filter toggle costs no kernel call. A propagation refusal (a value from the worker,
 * never a throw) is the not-propagatable kind; the kernel's empty grids carry no cells.
 */
export function resolvePairedReturn(
  state: ComputedPairedReturnState,
  filterOn: boolean,
): PairedReturnDerivation<PairedReturnGridMeta> {
  const grids = [state.grids.m0, state.grids.m1];
  const refusal = state.grids.m0.propagationRefusal ?? state.grids.m1.propagationRefusal;
  const selection: PairedReturnSelection =
    refusal === undefined
      ? selectPairedReturn(grids, filterOn)
      : { kind: 'not-propagatable', message: refusal.message };
  return derivePairedReturn(selection, grids, state.gridMeta);
}

/** Two pins are the same pin when they name the same outbound cell and branch (a launch-site change rebuilds the readout but not the cell). */
export function pinnedCellKey(pin: PairedReturnPin): string {
  return `${pin.depJD}|${pin.tofDays}|${pin.M}|${pin.selectedBranchIndex}|${pin.selectedBranchLabel}`;
}

function hasConvergedOutbound(pin: PairedReturnPin): boolean {
  return pin.status === 'ok' && pin.selectedBranchIndex !== null;
}

export interface PairedReturnControllerOptions {
  readonly client: Pick<PorkchopClient, 'computeReturnGrid'>;
  readonly bodyId: string;
  readonly bodyElements: AsteroidOrbitalElements;
  /** supportBoundaryFor(tier): L1 bodies only. */
  readonly supportBoundary?: SupportBoundary | undefined;
  readonly bodyMetadata?: PorkchopReturnBodyMetadata | undefined;
  /** The Earth series' last sample, TDB seconds since J2000 (the worker reads the same sample for the kernel). */
  readonly earthMaxTdbSeconds: number;
  readonly onState: (state: PairedReturnState) => void;
}

export interface PairedReturnController {
  /** Report the page's pinned cell (null = unpinned). Re-reporting the same cell is a no-op. */
  pin(pin: PairedReturnPin | null): void;
  /** Stop emitting. In-flight work finishes in the worker but its result is dropped. */
  dispose(): void;
}

export function createPairedReturnController(options: PairedReturnControllerOptions): PairedReturnController {
  let generation = 0;
  let currentKey: string | null = null;
  let disposed = false;
  let chain: Promise<void> = Promise.resolve();

  const emit = (mine: number, state: PairedReturnState): void => {
    if (disposed || mine !== generation) {
      return;
    }
    options.onState(state);
  };

  return {
    pin(pin) {
      if (disposed) {
        return;
      }
      const key = pin === null ? null : pinnedCellKey(pin);
      if (key === currentKey) {
        return;
      }
      currentKey = key;
      generation += 1;
      const mine = generation;
      if (pin === null) {
        emit(mine, { kind: 'empty' });
        return;
      }
      if (!hasConvergedOutbound(pin)) {
        emit(mine, { kind: 'no-outbound', pin });
        return;
      }
      emit(mine, { kind: 'computing', pin });
      chain = chain.then(async () => {
        if (disposed || mine !== generation) {
          return; // superseded before its turn: never started
        }
        try {
          const arrivalJD = pin.depJD + pin.tofDays;
          const arrivalTdbSeconds = (arrivalJD - J2000_TDB_JULIAN_DATE) * SECONDS_PER_DAY;
          const window = pairedReturnGridParams(arrivalTdbSeconds, {
            nDep: PAIRED_RETURN_N_DEP,
            nTof: PAIRED_RETURN_N_TOF,
          });
          const grids = await computeDualReturnFamilyGrids(options.client, {
            bodyId: options.bodyId,
            bodyElements: options.bodyElements,
            gridParams: {
              depStartJD: window.depStartJD,
              depEndJD: window.depEndJD,
              tofMinDays: window.tofMinDays,
              tofMaxDays: window.tofMaxDays,
              nDep: window.nDep,
              nTof: window.nTof,
              ...(options.supportBoundary === undefined ? {} : { supportBoundary: options.supportBoundary }),
            },
            ...(options.bodyMetadata === undefined ? {} : { bodyMetadata: options.bodyMetadata }),
          });
          emit(mine, {
            kind: 'computed',
            pin,
            arrivalJD,
            grids,
            gridMeta: {
              families: PAIRED_RETURN_FAMILIES,
              nDep: window.nDep,
              nTof: window.nTof,
              depStartJD: window.depStartJD,
              depEndJD: window.depEndJD,
              tofMinDays: window.tofMinDays,
              tofMaxDays: window.tofMaxDays,
              stayMinDays: RETURN_STAY_MIN_DAYS,
              stayMaxDays: RETURN_STAY_MAX_DAYS,
              earthMaxTdbSeconds: options.earthMaxTdbSeconds,
              computeMs: grids.m0.compute_ms + grids.m1.compute_ms,
            },
          });
        } catch (error) {
          if (mine === generation) {
            currentKey = null; // let the same cell be pinned again to retry
          }
          emit(mine, { kind: 'error', pin, message: error instanceof Error ? error.message : String(error) });
        }
      });
    },
    dispose() {
      disposed = true;
    },
  };
}

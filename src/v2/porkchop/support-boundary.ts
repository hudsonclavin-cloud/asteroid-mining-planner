// L1 support boundary (Slice 18 close-out, Item 6 — W4/W5; DEC-18-7).
//
// An L1 body's screening is supported only up to the close approach that
// makes its tier material. Every porkchop cell has an arrival epoch,
// depJD + tofDays (both TDB Julian dates), and the committed tier artifact
// carries the encounter epoch (encounter.jd, CAD's TDB Julian date), so the
// partition needs NO new data: a cell is unsupported when its arrival is at or
// after the encounter. Unsupported cells are de-emphasised, never suppressed —
// "not assessed" and "no opportunity" are different claims.
//
// Pure module: no app/ or view imports.

import type { TierAssignment } from '../boundary/tier-assignments.js';
import { formatDisclosureDate } from './tier-disclosure.js';

export interface SupportBoundary {
  /** Encounter epoch, Julian date (TDB). */
  readonly encounterJd: number;
  /** 'YYYY-MM-DD' for the readouts. */
  readonly encounterDateLabel: string;
  readonly encounterBody: string;
}

export interface ArrivalCell {
  readonly depJD: number;
  readonly tofDays: number;
}

/** The boundary for an L1 body, or undefined for any other tier (or a record without an encounter). */
export function supportBoundaryFor(tier: TierAssignment | null | undefined): SupportBoundary | undefined {
  if (tier === null || tier === undefined || tier.tier !== 'L1' || tier.encounter === undefined) {
    return undefined;
  }
  if (!Number.isFinite(tier.encounter.jd)) {
    return undefined;
  }
  return {
    encounterJd: tier.encounter.jd,
    encounterDateLabel: formatDisclosureDate(tier.encounter.cd) ?? tier.encounter.cd,
    encounterBody: tier.encounter.body,
  };
}

export function arrivalJd(cell: ArrivalCell): number {
  return cell.depJD + cell.tofDays;
}

/** Unsupported ⇔ arrival at or after the encounter. */
export function isArrivalAfterEncounter(cell: ArrivalCell, boundary: SupportBoundary): boolean {
  return arrivalJd(cell) >= boundary.encounterJd;
}

/** TOF (days) at which a departure on `depJD` arrives exactly at the encounter — the boundary curve. */
export function boundaryTofDaysAtDeparture(depJD: number, boundary: SupportBoundary): number {
  return boundary.encounterJd - depJD;
}

/** Verbatim per the close-out dispatch, except "at or after" for "after" (S20 Front C round 6). */
export function unsupportedCellMessage(boundary: SupportBoundary): string {
  return (
    `Arrival is at or after this object's ${boundary.encounterDateLabel} encounter. ` +
    'This cell is computed from an orbit that encounter invalidates.'
  );
}

export interface BoundaryCurvePoint {
  readonly depIndex: number;
  /** Fractional TOF index, 0 at the grid's shortest flight time. */
  readonly tofIndex: number;
}

/** The grid facts the curve and the caption read. */
export interface BoundaryGridParams {
  readonly nDep: number;
  readonly nTof: number;
  readonly tofMinDays: number;
  readonly tofMaxDays: number;
}

/**
 * The stretches of the dashed boundary curve that leave a stroke: runs of two or more
 * consecutive departure columns in which the boundary's flight time is inside the grid's
 * TOF range. A single in-range column draws nothing, so it is not a run. `cells` are in
 * grid-compute layout (departure-major, nTof cells per column). The canvas draws these
 * runs and the caption asks whether there are any, so the two cannot disagree.
 */
export function boundaryCurveRuns(
  cells: readonly ArrivalCell[],
  grid: BoundaryGridParams,
  boundary: SupportBoundary,
): readonly (readonly BoundaryCurvePoint[])[] {
  const tofCellDays = grid.nTof > 1 ? (grid.tofMaxDays - grid.tofMinDays) / (grid.nTof - 1) : 1;
  const runs: BoundaryCurvePoint[][] = [];
  let run: BoundaryCurvePoint[] = [];
  const close = (): void => {
    if (run.length >= 2) {
      runs.push(run);
    }
    run = [];
  };
  for (let depIndex = 0; depIndex < grid.nDep; depIndex += 1) {
    const column = cells[depIndex * grid.nTof];
    const tofIndex = (boundaryTofDaysAtDeparture(column.depJD, boundary) - grid.tofMinDays) / tofCellDays;
    if (tofIndex < 0 || tofIndex > grid.nTof - 1) {
      close();
      continue;
    }
    run.push({ depIndex, tofIndex });
  }
  close();
  return runs;
}

export type BoundaryCaptionKind = 'curve' | 'darkened' | 'none';

/** What the heatmap shows for this boundary: a drawn curve, darkened cells only, or neither. */
export function boundaryCaptionKind(
  cells: readonly ArrivalCell[],
  grid: BoundaryGridParams,
  boundary: SupportBoundary,
): BoundaryCaptionKind {
  if (boundaryCurveRuns(cells, grid, boundary).length > 0) {
    return 'curve';
  }
  return cells.some((cell) => isArrivalAfterEncounter(cell, boundary)) ? 'darkened' : 'none';
}

export interface SupportPartition {
  readonly supported: number;
  readonly unsupported: number;
}

export function partitionCells(cells: readonly ArrivalCell[], boundary: SupportBoundary): SupportPartition {
  let unsupported = 0;
  for (const cell of cells) {
    if (isArrivalAfterEncounter(cell, boundary)) {
      unsupported += 1;
    }
  }
  return { supported: cells.length - unsupported, unsupported };
}

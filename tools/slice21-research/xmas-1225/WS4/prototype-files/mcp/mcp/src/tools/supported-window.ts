// MCP 0.3.0 (S21-R9, LOCK-13): two added fields beside every cached "lowest C3", and nothing changed.
//
//   supportedWindow       S21 R-5 / LOCK-10: the best window the orbit supports, as the regenerated screening cache
//                         stores it, with whether it sits on the grid's edge.
//   minC3DateResolution   S21 R-3 / LOCK-9: the departure step of the grid the minimum was read from, and half of
//                         it: the date of a grid minimum is known only to half a step.
//
// Three outcomes are kept apart for the supported window: the cache was made before it stored one (not_computed),
// the cache says no cell is supported (none), and a window.

import type { LambertScreenResult } from '../../../src/v2/boundary/lambert-screen-cache.js';
import { quantity } from '../envelope/index.js';

type Quantity = ReturnType<typeof quantity>;

export type SupportedWindowState = 'window' | 'none' | 'not_computed';

export interface SupportedWindowField {
  readonly state: SupportedWindowState;
  readonly minC3: Quantity | null;
  readonly minC3Date: string | null;
  readonly minC3TofDays: Quantity | null;
  /** LOCK-10: true when the window is in the first or last departure column or flight-time row of the grid. */
  readonly atGridEdge: boolean | null;
}

export interface DateResolutionField {
  readonly departureStepDays: Quantity;
  readonly halfStepDays: Quantity;
}

const EMPTY = { minC3: null, minC3Date: null, minC3TofDays: null, atGridEdge: null } as const;

export function supportedWindowField(screen: LambertScreenResult): SupportedWindowField {
  const parts = [screen.supportedMinC3, screen.supportedMinC3Date, screen.supportedMinC3TofDays, screen.supportedMinC3AtGridEdge];
  if (parts.every((part) => part === undefined)) {
    return { state: 'not_computed', ...EMPTY };
  }
  if (parts.every((part) => part === null)) {
    return { state: 'none', ...EMPTY };
  }
  const { supportedMinC3, supportedMinC3Date, supportedMinC3TofDays, supportedMinC3AtGridEdge } = screen;
  if (
    typeof supportedMinC3 !== 'number' ||
    typeof supportedMinC3Date !== 'string' ||
    typeof supportedMinC3TofDays !== 'number' ||
    typeof supportedMinC3AtGridEdge !== 'boolean'
  ) {
    throw new Error(`Screen cache row ${screen.designation} has an incomplete supported window`);
  }
  return {
    state: 'window',
    minC3: quantity(supportedMinC3, 'km^2/s^2', { confidence: 'derived', sourceIds: ['screen-cache-boundary'] }),
    minC3Date: supportedMinC3Date,
    minC3TofDays: quantity(supportedMinC3TofDays, 'days', { confidence: 'derived', sourceIds: ['screen-cache-boundary'] }),
    atGridEdge: supportedMinC3AtGridEdge
  };
}

/** Null when the grid has no step: one departure column, or a step that is not a positive finite number. */
export function dateResolutionField(departureStepDays: number, sourceId: string): DateResolutionField | null {
  if (!Number.isFinite(departureStepDays) || departureStepDays <= 0) {
    return null;
  }
  return {
    departureStepDays: quantity(departureStepDays, 'days', { confidence: 'derived', sourceIds: [sourceId] }),
    halfStepDays: quantity(departureStepDays / 2, 'days', { confidence: 'derived', sourceIds: [sourceId] })
  };
}

/** The departure step of a requested grid: its span over its columns less one; NaN for one column. */
export function requestedDepartureStepDays(departureStartUtc: string, departureEndUtc: string, nDep: number): number {
  return nDep > 1 ? (Date.parse(departureEndUtc) - Date.parse(departureStartUtc)) / 86_400_000 / (nDep - 1) : Number.NaN;
}

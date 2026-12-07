// A3 compare data layer (S-S17-A3-2026-08-08-A).
//
// Pure module: no imports from app/ or view code. Given up to 5 selected
// bodies, orchestrates the EXISTING serial grid-compute path (DEC-17-6: serial,
// no workers — parallel measured slower at this scale; perf retired at
// 1431.52 ms for N=5) and the AUDITED segmentWindows module (G-A2 closed at
// fecbcbb, 0 HIGH), producing per-body {grid, segmentation, deliveredMass}.
//
// This module ORCHESTRATES; it does not reimplement compute or segmentation.
//
// The four entry conditions the G-A2 audit made binding (SLICE_17_FOUNDING.md
// §8, 2026-08-08 gate-closure record) are implemented here:
//   D-01  index-order lock — see toSegmentGrid() below.
//   D-02  departure epoch comes from span.requested.start, never
//         span.fixtureBounds.first; see CompareDataParams.depStartJdTdb.
//   D-03  absoluteKm2S2 is INJECTED from the DEC-17-5(a) runtime read of
//         metadata.feasibleC3MaxKm2S2; this module never defaults it.
//   D-04  each result echoes liveMin, Δ, the injected absolute, and the grid
//         geometry so A4's provenance copy and the AMENDMENT A2 breadth copy
//         rule read from the computation, never from literals.
// DEC-17-10 bounds validation refuses out-of-span departure windows as a
// VALUE, never a throw and never a clamp.

import { computePorkchopGrid, computeReturnPorkchopGrid } from './grid-compute.js';
import type {
  PorkchopCell,
  PorkchopEphemerisDependencies,
  PorkchopReturnBodyMetadata,
  PorkchopReturnBranch,
} from './grid-compute.js';
import {
  RETURN_STAY_MAX_DAYS,
  RETURN_STAY_MIN_DAYS,
  pairedReturnGridParams,
} from './return-selection.js';
import { entryControlDvModelBKmps, screenEntrySpeed, type EntrySpeedScreen } from './entry-speed.js';
import { selectPairedReturn, segmentWithSupportFilter, type PairedReturnSelection } from './supported-filter.js';
import type { SupportBoundary } from './support-boundary.js';
import { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } from '../core/units.js';
import { assessPropagation } from './propagation-guard.js';
import type { SegmentWindowsResult } from './segment-windows.js';
import { toSegmentGrid } from './segment-grid.js';
import { deliveredMassKg, payloadAtC3, spacecraftDvTotalMps } from './launch-vehicles.js';
import type {
  DeliveredMassResult,
  LaunchVehicle,
  MissionMode,
  PayloadAtC3Result,
  SpacecraftDvBudget,
} from './launch-vehicles.js';
import type { AsteroidOrbitalElements } from '../core/constants/asteroids.js';
import { isNearZeroC3Degenerate } from '../core/constants/near-zero-c3.js';

/** DEC-17-6 compare multi-select cap. Mirrors COMPARE_BODIES_CAP in
 * compare-url.ts and SELECTED_BODY_SET_CAP in app/ui-store/store.ts. */
export const COMPARE_BODY_CAP = 5;

export interface CompareBodyInput {
  readonly bodyId: string;
  readonly bodyElements: AsteroidOrbitalElements;
  /** L1 support boundary (supportBoundaryFor(tier)); absent for every other tier. */
  readonly supportBoundary?: SupportBoundary;
  /** Provenance echoed onto the paired return's branch fields; absent fields are reported as not supplied. */
  readonly bodyMetadata?: PorkchopReturnBodyMetadata;
}

export interface CompareDataParams {
  /**
   * D-02 — departure epoch anchor. MUST be the artifact's
   * `span.requested.start.jdTdb` (2461041.500800741 = 2026-01-01T00:00:00Z),
   * NEVER `span.fixtureBounds.first.jdTdb` (2461041.5).
   *
   * The two differ by 69.184 s and are one field apart in the same artifact.
   * segmentWindows' jdToIsoDate (segment-windows.ts:94-96) formats a TDB
   * Julian date as if it were UTC, dropping that offset. Over the DEC-17-2
   * locked grid the requested.start anchor yields 0 flipped dates of 731
   * columns (closest approach column 243, 118.356 s before midnight, a
   * 49.172 s margin); the fixtureBounds.first anchor flips columns 0 and 730
   * immediately. Verified by re-derivation in the G-A2 audit
   * (tools/s17-ga12-audit-2026-08-07/ORCHESTRATOR_VERIFICATION.md, U-2).
   */
  readonly depStartJdTdb: number;
  readonly depEndJdTdb: number;
  readonly nDep: number;
  readonly nTof: number;
  readonly tofMinDays: number;
  readonly tofMaxDays: number;
  readonly M: number;
  readonly thresholdMode: 'relative' | 'absolute';
  /** Δ above the live grid minimum; 5 km²/s² per DEC-17-8. Injected, not defaulted. */
  readonly deltaKm2S2: number;
  /**
   * D-03 — the disclosed feasibility boundary, read at runtime from
   * LambertScreenCacheMetadata.feasibleC3MaxKm2S2 (DEC-17-5 rider (a)).
   * Required, so the segment-windows DEFAULT_ABSOLUTE_KM2S2 literal — which
   * that module's own header says must never ship — can never be reached
   * through this layer.
   */
  readonly absoluteKm2S2: number;
  /** Ranking qualifier B_min in departure cells; 2 per DEC-17-8. Injected. */
  readonly bMinCells: number;
  /**
   * DEC-17-10 — Earth ephemeris fixture bounds, READ at runtime from the
   * loaded series, never hardcoded. Only the DEPARTURE window is validated:
   * computePorkchopGrid reads the Earth series solely at departure
   * (grid-compute.ts:177) and propagates the target analytically from orbital
   * elements at arrival (grid-compute.ts:186), touching no fixture. Arrival
   * epochs legitimately exceed the last sample.
   */
  readonly earthSpanJdTdb: {
    readonly firstSample: number;
    readonly lastSample: number;
  };
  readonly vehicle: LaunchVehicle;
  readonly dvBudget: SpacecraftDvBudget;
  readonly missionMode?: MissionMode;
  /**
   * DEC-20-6 / SLICE_20 SS9.11 item 3. true = mask cells arriving at or after a
   * body's support date BEFORE segmentation (mask, then segment). Absent or
   * false = the pre-Front-C behaviour, field for field.
   */
  readonly hideUnsupported?: boolean;
  /**
   * SS9.11 item 4: compute the paired return (M = 0 only, DEC-20-2) at each ok
   * body's best practical window. Absent = not computed. earthMaxTdbSeconds is
   * the Earth series' last sample (TDB seconds since J2000), passed to the
   * kernel as its own argument; when absent it is derived from earthSpanJdTdb.
   */
  readonly pairedReturn?: {
    readonly nDep: number;
    readonly nTof: number;
    readonly earthMaxTdbSeconds?: number;
  };
}

/** D-04 — provenance echo. Every field is read from the computation that
 * produced the numbers, so A4 never prints a literal. `liveMin` is required
 * by BOTH the DEC-17-5 relative-threshold provenance line and the AMENDMENT A2
 * breadth copy rule; grid geometry alone is insufficient. */
export interface CompareEcho {
  /** Live grid minimum C3 over converged finite cells; null when none exists. */
  readonly liveMin: number | null;
  readonly liveMinNearZeroC3Degenerate: boolean;
  readonly bestPracticalNearZeroC3Degenerate: boolean;
  readonly deltaKm2S2: number;
  readonly absoluteKm2S2: number;
  /** Full spacecraft budget carried by the computation, including margin. */
  readonly dvBudgetMps: number;
  readonly nDep: number;
  readonly nTof: number;
  /** (depEnd - depStart) / (nDep - 1) — the A2 sampling interval. */
  readonly depCellDays: number;
}

/** The Step 5 support fields, without the large arrays. */
export interface CompareSupport {
  readonly boundary: SupportBoundary | undefined;
  readonly filterApplied: boolean;
  readonly hiddenWindowCount: number;
  /** T of C-1: windows that qualify without the filter (unfiltered `practical` length). See supported-filter.ts. */
  readonly unfilteredPracticalWindowCount: number;
  readonly noSupportedWindow: boolean;
  /** B-1 fix (2026-12-03 addendum): zero supported converged cells at all. See supported-filter.ts. */
  readonly allUnsupportedNoWindow: boolean;
  readonly supportedLiveMin: number | null;
  readonly unfilteredLiveMin: number | null;
}

export interface ComparePairedReturnGrid {
  /** Compare computes M = 0 only (DEC-20-2); the M = 1 family is not computed here (SS9.4 item 5 disclosure). */
  readonly M: 0;
  readonly m1NotComputed: true;
  readonly nDep: number;
  readonly nTof: number;
  readonly depStartJD: number;
  readonly depEndJD: number;
  readonly tofMinDays: number;
  readonly tofMaxDays: number;
  readonly stayMinDays: number;
  readonly stayMaxDays: number;
  readonly earthMaxTdbSeconds: number;
  readonly computeMs: number;
}

export type ComparePairedReturn =
  | { readonly kind: 'no-outbound-window' }
  | {
      readonly kind: 'computed';
      readonly selection: PairedReturnSelection;
      /** The selected cell and branch (every DEC-20-1 field), or null when nothing was selected. */
      readonly cell: {
        readonly depJD: number;
        readonly tofDays: number;
        readonly asteroidDepartureTdbSeconds: number;
        readonly earthArrivalTdbSeconds: number;
      } | null;
      readonly branch: PorkchopReturnBranch | null;
      readonly entry: {
        readonly screen: EntrySpeedScreen;
        readonly controlDvModelBKmps: number;
      } | null;
      readonly grid: ComparePairedReturnGrid;
    };

export interface CompareBodyOk {
  readonly ok: true;
  readonly bodyId: string;
  readonly grid: {
    readonly cells: readonly PorkchopCell[];
    readonly computeMs: number;
  };
  readonly segmentation: SegmentWindowsResult;
  /** Delivered mass at bestPractical.c3; null on NO-PRACTICAL-WINDOW — never a
   * fabricated number for a body with no practical window. */
  readonly deliveredMass: DeliveredMassResult | null;
  /** Launch payload at bestPractical.c3, from the same committed curve lookup. */
  readonly payloadAtC3: PayloadAtC3Result | null;
  readonly echo: CompareEcho;
  readonly support: CompareSupport;
  /** Absent when params.pairedReturn is absent. */
  readonly pairedReturn?: ComparePairedReturn;
}

export type CompareRefusalReason =
  | 'out-of-bounds'
  | 'no-convergence'
  | 'cap-exceeded'
  /** S18 Item 1: the propagator's precondition rejects these elements
   * (hyperbolic / invalid orbit). `detail` carries the verbatim user-facing
   * sentence from propagation-guard.ts. */
  | 'not-propagatable';

export interface CompareBodyRefusal {
  readonly ok: false;
  readonly bodyId: string;
  readonly reason: CompareRefusalReason;
  /** Human-readable specifics. A4 renders PER REASON; this is supporting
   * detail, not the rendered message. */
  readonly detail: string;
}

export type CompareBodyResult = CompareBodyOk | CompareBodyRefusal;

// D-01 index-order lock lives in segment-grid.ts (moved so the support filter can
// share it without an import cycle); re-exported here so existing imports hold.
export { toSegmentGrid };

/** Cell widths use the (N-1) convention — AMENDMENT A2, and the same convention
 * grid-compute's buildLinspace uses (grid-compute.ts:72). */
function cellWidth(start: number, end: number, count: number): number {
  return count <= 1 ? 0 : (end - start) / (count - 1);
}

/**
 * Serial, cap-enforced compare data layer. Input order is preserved in the
 * output, and computation is strictly sequential (DEC-17-6) — the result is
 * deterministic for a given input.
 *
 * Bodies beyond COMPARE_BODY_CAP are refused individually with
 * 'cap-exceeded' rather than throwing, so a caller bug degrades to a
 * renderable refusal instead of losing the work already done on the first 5.
 */
export function computeCompareData(
  bodies: readonly CompareBodyInput[],
  params: CompareDataParams,
  deps: PorkchopEphemerisDependencies,
): readonly CompareBodyResult[] {
  const depCellDays = cellWidth(params.depStartJdTdb, params.depEndJdTdb, params.nDep);
  const tofCellDays = cellWidth(params.tofMinDays, params.tofMaxDays, params.nTof);
  const results: CompareBodyResult[] = [];

  for (const [index, body] of bodies.entries()) {
    if (index >= COMPARE_BODY_CAP) {
      results.push({
        ok: false,
        bodyId: body.bodyId,
        reason: 'cap-exceeded',
        detail:
          `compare is capped at ${COMPARE_BODY_CAP} bodies (DEC-17-6); ` +
          `'${body.bodyId}' is selection ${index + 1} of ${bodies.length}`,
      });
      continue;
    }

    // DEC-17-10: validate the DEPARTURE window against the runtime-read Earth
    // series bounds and refuse. Validation, not clamping.
    if (
      params.depStartJdTdb < params.earthSpanJdTdb.firstSample ||
      params.depEndJdTdb > params.earthSpanJdTdb.lastSample
    ) {
      results.push({
        ok: false,
        bodyId: body.bodyId,
        reason: 'out-of-bounds',
        detail:
          `requested departure window JD TDB ${params.depStartJdTdb}–${params.depEndJdTdb} ` +
          `falls outside the Earth ephemeris span ` +
          `${params.earthSpanJdTdb.firstSample}–${params.earthSpanJdTdb.lastSample}`,
      });
      continue;
    }

    // S18 Item 1: the propagator THROWS RangeError on a non-elliptical orbit
    // (keplerian.ts validateKeplerianElements), and that throw used to take
    // the whole compare down with it. Refuse this body as a value instead;
    // the row is never omitted.
    const propagation = assessPropagation(body.bodyElements);
    if (propagation.propagatable === false) {
      results.push({
        ok: false,
        bodyId: body.bodyId,
        reason: 'not-propagatable',
        detail: propagation.message,
      });
      continue;
    }

    const gridResult = computePorkchopGrid(
      body.bodyElements,
      {
        depStartJD: params.depStartJdTdb,
        depEndJD: params.depEndJdTdb,
        tofMinDays: params.tofMinDays,
        tofMaxDays: params.tofMaxDays,
        nDep: params.nDep,
        nTof: params.nTof,
      },
      params.M,
      deps,
    );

    // Mask, then segment (DEC-20-6, SS9.11 item 3). With no boundary, or with
    // the filter off, `filtered` IS the unfiltered pass: the pre-Front-C
    // behaviour, field for field.
    const outcome = segmentWithSupportFilter(
      gridResult.cells,
      {
        nDep: params.nDep,
        nTof: params.nTof,
        depStartJd: params.depStartJdTdb,
        depCellDays,
        tofMinDays: params.tofMinDays,
        tofCellDays,
      },
      {
        thresholdMode: params.thresholdMode,
        deltaKm2S2: params.deltaKm2S2,
        absoluteKm2S2: params.absoluteKm2S2,
        connectivity: 8,
        bMinCells: params.bMinCells,
      },
      body.supportBoundary,
      params.hideUnsupported === true,
    );

    // D-04: liveMin is measured directly rather than back-derived as
    // (threshold - Δ). The forward identity liveMin + Δ === threshold is
    // float-exact on the fixture bodies, but the inverse is not guaranteed to
    // round-trip, and this value is displayed.
    //
    // The 'no-convergence' refusal stays tied to the UNFILTERED live minimum: a
    // body whose converged cells are all unsupported is not 'no-convergence'; it
    // is noSupportedWindow. The echoed liveMin is the one the threshold was
    // actually anchored on (the supported minimum while the filter is applied).
    if (outcome.unfilteredLiveMin === null) {
      results.push({
        ok: false,
        bodyId: body.bodyId,
        reason: 'no-convergence',
        detail:
          `no converged cell with a finite C3 in the ${params.nDep}×${params.nTof} grid; ` +
          `no live minimum exists, so no threshold can be resolved`,
      });
      continue;
    }
    const liveMin = outcome.filterApplied ? outcome.supportedLiveMin : outcome.unfilteredLiveMin;
    const segmentation = outcome.filtered;

    const bestC3 = segmentation.bestPractical?.c3 ?? null;
    const payloadAtBestC3: PayloadAtC3Result | null =
      bestC3 === null ? null : payloadAtC3(params.vehicle, bestC3);
    const dvBudgetMps = spacecraftDvTotalMps(params.dvBudget, params.missionMode ?? 'one-way');
    const deliveredMass: DeliveredMassResult | null =
      bestC3 === null
        ? null
        : deliveredMassKg(
            params.vehicle,
            bestC3,
            params.dvBudget,
            params.missionMode ?? 'one-way',
          );

    results.push({
      ok: true,
      bodyId: body.bodyId,
      grid: { cells: gridResult.cells, computeMs: gridResult.compute_ms },
      segmentation,
      deliveredMass,
      payloadAtC3: payloadAtBestC3,
      echo: {
        liveMin,
        liveMinNearZeroC3Degenerate: liveMin !== null && isNearZeroC3Degenerate(liveMin),
        bestPracticalNearZeroC3Degenerate:
          segmentation.bestPractical !== null &&
          isNearZeroC3Degenerate(segmentation.bestPractical.c3),
        deltaKm2S2: params.deltaKm2S2,
        absoluteKm2S2: params.absoluteKm2S2,
        dvBudgetMps,
        nDep: params.nDep,
        nTof: params.nTof,
        depCellDays,
      },
      support: {
        boundary: body.supportBoundary,
        filterApplied: outcome.filterApplied,
        hiddenWindowCount: outcome.hiddenWindowCount,
        unfilteredPracticalWindowCount: outcome.unfilteredPracticalWindowCount,
        noSupportedWindow: outcome.noSupportedWindow,
        allUnsupportedNoWindow: outcome.allUnsupportedNoWindow,
        supportedLiveMin: outcome.supportedLiveMin,
        unfilteredLiveMin: outcome.unfilteredLiveMin,
      },
      ...(params.pairedReturn === undefined
        ? {}
        : { pairedReturn: computePairedReturn(body, segmentation, params, deps) }),
    });
  }

  return results;
}

/**
 * SS9.11 item 4: the paired return at a body's best practical window (after the
 * filter), M = 0 only (DEC-20-2), selected by DEC-20-2's objective under the
 * same filter. The body already passed the propagation guard above, so this
 * reuses that verdict rather than computing a second one. The 20,000 return
 * cells are deliberately not stored.
 */
function computePairedReturn(
  body: CompareBodyInput,
  segmentation: SegmentWindowsResult,
  params: CompareDataParams,
  deps: PorkchopEphemerisDependencies,
): ComparePairedReturn {
  const requested = params.pairedReturn;
  const best = segmentation.bestPractical;
  if (requested === undefined || best === null) {
    return { kind: 'no-outbound-window' };
  }
  const arrivalJd = best.argmin.depJd + best.argmin.tofDays;
  const arrivalTdbSeconds = (arrivalJd - J2000_TDB_JULIAN_DATE) * SECONDS_PER_DAY;
  const earthMaxTdbSeconds =
    requested.earthMaxTdbSeconds ??
    (params.earthSpanJdTdb.lastSample - J2000_TDB_JULIAN_DATE) * SECONDS_PER_DAY;
  // The Earth maximum is passed to the kernel as its own argument; the spread of
  // earthMaxTdbSeconds inside pairedReturnGridParams is not relied on (it names a
  // field PorkchopReturnGridParams does not have).
  const window = pairedReturnGridParams(arrivalTdbSeconds, { nDep: requested.nDep, nTof: requested.nTof });
  const gridParams = {
    depStartJD: window.depStartJD,
    depEndJD: window.depEndJD,
    tofMinDays: window.tofMinDays,
    tofMaxDays: window.tofMaxDays,
    nDep: window.nDep,
    nTof: window.nTof,
    ...(body.supportBoundary === undefined ? {} : { supportBoundary: body.supportBoundary }),
  };
  const returnGrid = computeReturnPorkchopGrid(
    body.bodyElements,
    gridParams,
    0,
    deps,
    earthMaxTdbSeconds,
    body.bodyMetadata,
  );
  const selection = selectPairedReturn([returnGrid], params.hideUnsupported === true);
  const grid: ComparePairedReturnGrid = {
    M: 0,
    m1NotComputed: true,
    nDep: window.nDep,
    nTof: window.nTof,
    depStartJD: window.depStartJD,
    depEndJD: window.depEndJD,
    tofMinDays: window.tofMinDays,
    tofMaxDays: window.tofMaxDays,
    stayMinDays: RETURN_STAY_MIN_DAYS,
    stayMaxDays: RETURN_STAY_MAX_DAYS,
    earthMaxTdbSeconds,
    computeMs: returnGrid.compute_ms,
  };
  if (selection.kind !== 'selected') {
    return { kind: 'computed', selection, cell: null, branch: null, entry: null, grid };
  }
  const cell = returnGrid.cells[selection.cellIndex];
  const branch = cell.branches[selection.branchIndex];
  return {
    kind: 'computed',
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
    grid,
  };
}

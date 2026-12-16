// A4 compare page — /v2/compare/ (S-S17-A4-2026-08-09-A).
//
// RENDERING LAYER ONLY. This page computes nothing: it calls
// computeCompareData() (src/v2/porkchop/compare-data.ts, committed 873e7ef)
// and displays the per-body results honestly. If a number is needed that the
// contract does not expose, the answer is to extend the contract, not to
// compute it here.
//
// Two inherited facts that must not be rediscovered:
//
//  1. AXIS ORDER IS ALREADY HANDLED. grid-compute is TOF-fastest
//     (index = depIdx * nTof + tofIdx); segmentWindows is departure-fastest
//     (index = depIdx + nDep * tofIdx). They are transposes, and
//     compare-data.ts:toSegmentGrid() performs the remap. The thumbnail below
//     reads result.grid.cells, which is the RAW grid-compute layout, and uses
//     that layout's own indexing. It never touches segmentation indices.
//
//  2. SHARED SCALE IS FREE, AND MUST NOT BE BROKEN. colorForPorkchopCell has
//     fixed global bounds (C3_COLOR_MIN 1 / C3_COLOR_MAX 1000, log viridis)
//     and takes no domain argument, so every thumbnail shares one C3 scale by
//     construction. Dep/TOF extents are shared because one CompareDataParams
//     drives every body. Do NOT introduce per-thumbnail autoscaling — that is
//     the only way to make the comparison lie.
//
// Copy rules in force: INV-026 (every displayed number derives from the
// computation, never a literal), INV-025 (no bare internal identifiers in
// user-facing copy), SLICE_17_FOUNDING.md §8 AMENDMENT A2 (a breadth day-span
// is NEVER displayed alone — always with the cell count and the sampling
// interval, day values at 3 significant figures).

import { h, render, type ComponentChildren } from 'preact';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { ingestSlice2Fixture, type HorizonsFixture } from '../../boundary/horizons.js';
import {
  C3_GRID_SAMPLING_DISCLOSURE,
  formatJdC3GridLabel,
  formatRequestedC3GridLabel,
  requestedC3GridFromArgs,
} from '../../boundary/c3-grid.js';
import { loadLambertScreenCacheAsync } from '../../boundary/lambert-screen-cache.js';
import {
  ASTEROID_DEFAULT_ALBEDO,
  deriveAsteroidDiameterKmFromAbsoluteMagnitude,
} from '../../core/constants/asteroids.js';
import { interpolateBodyStateSeries } from '../../core/interpolators/hermite.js';
import { propagateKeplerianStateVectors } from '../../core/propagators/keplerian.js';
import { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } from '../../core/units.js';
import type { CanonicalState } from '../../core/types.js';
import { colorForPorkchopCell } from '../../porkchop/colormap.js';
import {
  computeCompareData,
  type CompareBodyInput,
  type CompareBodyOk,
  type CompareBodyRefusal,
  type CompareBodyResult,
  type CompareEcho,
  type ComparePairedReturn,
  type ComparePairedReturnGrid,
} from '../../porkchop/compare-data.js';
import {
  RETURN_BURN_HEADER,
  RETURN_BURN_HEADER_NOTE,
  RETURN_BURN_NONE_CONVERGED,
  RETURN_BURN_NOT_PROPAGATABLE,
  RETURN_BURN_NO_SUPPORTED,
  returnBurnAllEarthSpanText,
  returnBurnCellText,
  vInfNotComputedText,
} from '../../porkchop/return-leg-copy.js';
import { formatJdTdb, formatJdTdbIsoDate, formatTdbSecondsIsoMinute } from '../../porkchop/format-jd.js';
import { RL3_COMPARE_MASS_HEADER } from '../../porkchop/relabel-copy.js';
import { VInfValue, formatVInfKmps } from '../design/components/VInfValue.js';
import {
  COMPARE_BODIES_CAP,
  parseCompareBodies,
  parseHideUnsupported,
  withHideUnsupported,
} from '../../porkchop/compare-url.js';
import {
  allUnsupportedNoWindowNotice,
  arrivesAfterEncounterNote,
  HIDE_UNSUPPORTED_CHECKBOX_LABEL,
  HIDE_UNSUPPORTED_WINDOWS_LABEL,
  hiddenWindowsNotice,
  lowestSupportedC3Line,
  NO_THRESHOLD_TOKEN,
  NO_WINDOW_WITH_FILTER_MASS_NOTE,
  noSupportedWindowNotice,
  SHOW_UNSUPPORTED_WINDOWS_LABEL,
  shownUnsupportedWindowsNotice,
  type FilterNotice,
} from '../../porkchop/supported-filter-copy.js';
import { filterCellsForReadouts } from '../../porkchop/supported-filter.js';
import { C3Value, type GridDescriptor } from '../design/components/C3Value.js';
import { NearZeroC3Badge } from '../design/components/NearZeroC3Badge.js';
import {
  nearZeroC3HiddenNotice,
  NEAR_ZERO_C3_MASS_CAVEAT,
} from '../../porkchop/near-zero-c3.js';
import type { PorkchopCell } from '../../porkchop/grid-compute.js';
import {
  DETERMINISTIC_MARGIN_FRACTION,
  deterministicMarginMps,
  isBeyondCurve,
  isInvalidInput,
  isNonFiniteC3,
  LAUNCH_VEHICLES,
  SPACECRAFT_STATIONKEEPING_MPS,
  spacecraftDvTotalMps,
  type DeliveredMassResult,
  type LaunchVehicle,
} from '../../porkchop/launch-vehicles.js';
import type { WindowComponent } from '../../porkchop/segment-windows.js';
import { setSelectedBodySet } from '../ui-store/store.js';
import { loadSlice9NeaCatalogFixture } from '../solar-system/loader.js';
import { loadTierAssignments, type TierAssignment } from '../../boundary/tier-assignments.js';
import { resolveSlice9CatalogBody } from '../../boundary/resolve-catalog-body.js';
import { fullTierDisclosure, legendLineFor, shortTierLabel } from '../../porkchop/tier-disclosure.js';
import {
  arrivalJd,
  isArrivalAfterEncounter,
  supportBoundaryFor,
  type SupportBoundary,
} from '../../porkchop/support-boundary.js';
import {
  checkEligibility,
  eligibilityStatusLines,
  notAValidTargetReason,
  type Eligibility,
} from '../../porkchop/eligibility.js';
import {
  compareStatusLine,
  EL6_NOT_CERTIFIED_CHIP,
  EL7_NOT_CERTIFIED_CHIP_TITLE,
  EL8_DOMINANCE_LEGEND_ADDITION,
  el5Estimate,
  HIDE_ESTIMATE_CONTROL,
  SHOW_ESTIMATE_CONTROL,
} from '../../porkchop/eligibility-copy.js';
import { installGlobalFocusStyle } from '../design/global-style.js';
import { PORKCHOP_DEPARTURE_END_UTC } from '../../porkchop/grid-span.js';

installGlobalFocusStyle();

const HORIZONS_FIXTURE_URL = new URL(
  '../../data/horizons-inner-solar-system-2026-2040.json',
  import.meta.url,
);

/** UTC calendar midnight -> JD (TDB). Derived, never a literal: this is the
 * D-02-required `span.requested.start` anchor. Feeding the fixture's first
 * SAMPLE instead (69.184 s earlier) shifts departure dates by a day at the
 * span edges. */
function utcMidnightToJdTdb(utcDate: string): number {
  const utcMillis = Date.parse(`${utcDate}T00:00:00Z`);
  if (!Number.isFinite(utcMillis)) {
    throw new Error(`Invalid UTC date '${utcDate}'`);
  }
  const unixToJ2000Seconds = 946_728_000;
  const tdbMinusUtcSeconds = 69.184;
  const tdbSecondsSinceJ2000 =
    utcMillis / 1000 - unixToJ2000Seconds + tdbMinusUtcSeconds;
  return J2000_TDB_JULIAN_DATE + tdbSecondsSinceJ2000 / SECONDS_PER_DAY;
}

function tdbSecondsToJd(tdbSeconds: number): number {
  return J2000_TDB_JULIAN_DATE + tdbSeconds / SECONDS_PER_DAY;
}

const DEPARTURE_WINDOW_START_UTC = '2026-01-01';
const DEPARTURE_WINDOW_END_UTC = PORKCHOP_DEPARTURE_END_UTC;

/** Locked compare resolution. */
const N_DEP = 731;
const N_TOF = 100;
const TOF_MIN_DAYS = 182.5;
const TOF_MAX_DAYS = 1826.25;
const DELTA_KM2S2 = 5;
const B_MIN_CELLS = 2;
/** Paired-return grid for compare: parity with the porkchop outbound grid (SS9.11 item 8). */
const PAIRED_RETURN_N_DEP = 200;
const PAIRED_RETURN_N_TOF = 100;
const COMPARE_GRID = requestedC3GridFromArgs({
  departureStartUtc: DEPARTURE_WINDOW_START_UTC,
  departureEndUtc: DEPARTURE_WINDOW_END_UTC,
  tofMinDays: TOF_MIN_DAYS,
  tofMaxDays: TOF_MAX_DAYS,
  nDep: N_DEP,
  nTof: N_TOF,
  M: 0,
});
const COMPARE_C3_GRID_DESCRIPTOR: GridDescriptor = {
  spanStartUtc: COMPARE_GRID.departureStartUtc,
  spanEndUtc: COMPARE_GRID.departureEndUtc,
  nDep: COMPARE_GRID.nDep,
  nTof: COMPARE_GRID.nTof,
  departureStepLabel: `${(Date.parse(COMPARE_GRID.departureEndUtc) - Date.parse(COMPARE_GRID.departureStartUtc)) / 86_400_000 / (COMPARE_GRID.nDep - 1)} d`,
  tofStepLabel: `${(COMPARE_GRID.tofMaxDays - COMPARE_GRID.tofMinDays) / (COMPARE_GRID.nTof - 1)} d`,
};

/**
 * FIXED REFERENCE rendezvous budget. Rendezvous ΔV is physically per-body — it
 * follows from the arrival v-infinity of each body's own best window — but the
 * data contract takes ONE budget for the whole comparison and the best-window
 * summary does not carry v-infinity. Rather than silently apply one body's ΔV
 * to all five, the page computes every mass against this stated reference
 * budget and says so on the surface. Per-body budgets are a contract change.
 */
const REFERENCE_RENDEZVOUS_MPS = 1000;
const REFERENCE_DV_BUDGET = {
  rendezvousMps: REFERENCE_RENDEZVOUS_MPS,
  stationkeepingMps: SPACECRAFT_STATIONKEEPING_MPS,
  marginMps: deterministicMarginMps(REFERENCE_RENDEZVOUS_MPS),
} as const;
const REFERENCE_DV_TOTAL_KMPS = spacecraftDvTotalMps(REFERENCE_DV_BUDGET, 'one-way') / 1000;

interface PageData {
  readonly results: readonly CompareBodyResult[];
  readonly labels: ReadonlyMap<string, string>;
  /** A4c catalog facts (H, conditionCode) per bodyId. */
  readonly facts: ReadonlyMap<string, BodyFacts>;
  readonly tiers: ReadonlyMap<string, TierAssignment>;
  readonly vehicleName: string;
  readonly vehicle: LaunchVehicle;
  readonly ephemerisSpan: { readonly firstJd: number; readonly lastJd: number };
  readonly totalComputeMs: number;
  readonly timingAvailable: boolean;
  /**
   * The filter setting `results` were computed with. Rows render this one, so they never
   * pair a newly flipped setting with the previous result while a recompute is pending.
   */
  readonly hideUnsupported: boolean;
}

// ---------------------------------------------------------------------------
// Formatting — all inputs come from the computation
// ---------------------------------------------------------------------------

/** Day values at 3 significant figures (AMENDMENT A2). */
function formatDays(days: number): string {
  return days.toPrecision(3);
}

const C3_UNITS = 'km²/s²';

/** formatC3 emits a bare number at the shared 3-sig-fig precision; energies in
 * running prose need their unit or the sentence is ambiguous. Non-finite and
 * null pass through unadorned — "— km²/s²" reads as a broken value. */
function formatC3WithUnits(c3: number | null): string {
  return C3Value({
    value: c3,
    unit: Number.isFinite(c3) && c3 !== null ? C3_UNITS : '',
    grid: COMPARE_C3_GRID_DESCRIPTOR,
    refusal: '—',
    includeGrid: false,
  });
}

/**
 * AMENDMENT A2 breadth copy rule, verbatim shape: a day-span is NEVER shown
 * alone. `samplingDays` MUST come from echo.depCellDays — it is NOT recoverable
 * from the component, because breadthDays / (breadthCells - 1) divides by zero
 * for every single-cell window, and single-cell windows are the common case.
 */
function formatBreadth(component: WindowComponent, samplingDays: number): string {
  const departures = component.breadthCells === 1 ? 'departure' : 'departures';
  return (
    `${formatDays(component.breadthDays)} d window — ` +
    `${component.breadthCells} ${departures} in this window, ` +
    `${formatDays(samplingDays)} d sampling`
  );
}

function formatMassKg(massKg: number): string {
  // A confident "0 kg" overstates precision when exp() underflows; the porkchop
  // page floors the same way.
  if (massKg < 0.5) {
    return '< 1 kg';
  }
  return `${Math.round(massKg).toLocaleString('en-US')} kg`;
}

// ---------------------------------------------------------------------------
// A4c — DEC-17-4 context/quality columns (S-S17-BATCH2-2026-08-12-A)
//
// Every constant below is sourced, not remembered:
//  - Diameter relation D(km) = (1329/sqrt(pV)) * 10^(-H/5): computed by
//    deriveAsteroidDiameterKmFromAbsoluteMagnitude — the SAME core function
//    that generated the catalog's estimatedRadiusM at build time
//    (tools/slice9-ingestion/derived-fields.mjs). The generator holds its own
//    literal 0.14, so the display derivation can drift from the data if either
//    side changes; this page discloses its assumption explicitly. Relation + K = 1329 km verified with primary
//    citations in tools/slice17-research/literature/V6_H_TO_DIAMETER_VERIFIED.md
//    (Fowler & Chillemi 1992; Pravec & Harris 2007 give K = 1329 ± 10 km).
//  - Albedo medians: C-complex 0.053, S-complex 0.166 (Mainzer et al. 2011,
//    ApJ 741, 90 — which explicitly endorses this use); NEA default
//    0.14 ± 0.02 (Stuart & Binzel 2004) = ASTEROID_DEFAULT_ALBEDO, the value
//    the catalog radii were built with (verified in A4c-1 recon).
//  - DEC-17-4 (:171-180): size ships AS A RANGE — a single diameter without
//    the albedo uncertainty factor (≈1.77 C-vs-S, ≈2.93 across X) is an
//    overclaim.
//  - U bands and warning: tools/slice17-research/literature/
//    V7_CONDITION_CODE_VERIFIED.md (MPC UValue page; JPL SBMD API v1.2).
// ---------------------------------------------------------------------------

/** Mainzer et al. 2011 taxonomy-median albedos bounding the displayed range
 * (V6 items 3/3b). Higher albedo -> smaller diameter for the same H. */
export const ALBEDO_C_COMPLEX = 0.053;
export const ALBEDO_S_COMPLEX = 0.166;
export const ALBEDO_LOW_REFLECTIVITY = 0.07;
export const ALBEDO_HIGH_REFLECTIVITY = 0.60;
export const COMPARE_DEFAULT_ALBEDO = ASTEROID_DEFAULT_ALBEDO;

/** D is proportional to p^(-1/2), so this factor is derived from the page's
 * reflectivity constants instead of being a displayed magic number. */
export function diameterFactor(fromAlbedo: number, toAlbedo: number): number {
  return Math.sqrt(fromAlbedo / toAlbedo);
}

function formatDiameterFactor(factor: number): string {
  return `≈${factor.toFixed(1)}×`;
}

function formatDiameterKm(diameterKm: number): string {
  if (diameterKm < 1) {
    return `${Number((diameterKm * 1000).toPrecision(3))} m`;
  }
  return `${Number(diameterKm.toPrecision(3))} km`;
}

interface SizeCell {
  readonly headline: string;
  readonly notes: readonly string[];
  readonly known: boolean;
}

/** DEC-17-4 SIZE RANGE. The range spans the C-to-S albedo medians; the NEA
 * default 0.14 — the assumption already baked into the 3D view's marker
 * radii — is disclosed as a point within it, per the OQ-17-9 disposition. */
export function describeSize(H: number | null): SizeCell {
  if (H === null) {
    return {
      headline: 'no H on file',
      notes: ['size cannot be estimated without an absolute magnitude'],
      known: false,
    };
  }
  // Brighter (higher) albedo reflects more light per unit area, so the same H
  // implies a SMALLER body: S-complex bounds the small end, C-complex the large.
  const smallKm = deriveAsteroidDiameterKmFromAbsoluteMagnitude(H, ALBEDO_S_COMPLEX);
  const largeKm = deriveAsteroidDiameterKmFromAbsoluteMagnitude(H, ALBEDO_C_COMPLEX);
  const defaultKm = deriveAsteroidDiameterKmFromAbsoluteMagnitude(H, COMPARE_DEFAULT_ALBEDO);
  return {
    headline: `${formatDiameterKm(smallKm)} – ${formatDiameterKm(largeKm)}`,
    notes: [
      `estimated from brightness (H ${H}) across dark-to-bright surface reflectivities (0.053–0.166) — an assumption, not a measurement`,
      `at the survey-average reflectivity ${COMPARE_DEFAULT_ALBEDO} assumed elsewhere in this tool: ≈ ${formatDiameterKm(defaultKm)}; a high-reflectivity surface (${ALBEDO_HIGH_REFLECTIVITY}) could shrink this ${formatDiameterFactor(diameterFactor(ALBEDO_HIGH_REFLECTIVITY, COMPARE_DEFAULT_ALBEDO))}; a low-reflectivity surface (${ALBEDO_LOW_REFLECTIVITY}) could enlarge it ${formatDiameterFactor(diameterFactor(COMPARE_DEFAULT_ALBEDO, ALBEDO_LOW_REFLECTIVITY))}`,
    ],
    known: true,
  };
}

/** V7 band table, verbatim values: in-orbit longitude runoff, arcsec/decade,
 * indexed by U. MPC "Uncertainty Parameter U" page. */
const U_RUNOFF_BANDS: readonly string[] = [
  '< 1.0', '< 4.4', '< 19.6', '< 86.5', '< 382',
  '< 1692', '< 7488', '< 33121', '< 146502', '> 146502',
];

interface QualityCell {
  readonly headline: string;
  readonly label: string;
  readonly notes: readonly string[];
  readonly tone: 'good' | 'mid' | 'poor' | 'unknown';
}

/** DEC-17-4 quality column: raw U + qualitative label + the MPC caveat.
 * The >=7 tier anchors on JPL's PUBLISHED threshold; the lower boundaries are
 * ours and say so on the surface (DEC-17-4:190-192). Null renders "unknown". */
function describeOrbitQuality(conditionCode: number | null): QualityCell {
  const mpcCaveat =
    'MPC: "The U value should not be used as a predictor for the uncertainty in the future motion of NEAs."';
  if (conditionCode === null || !Number.isInteger(conditionCode) || conditionCode < 0 || conditionCode > 9) {
    return {
      headline: 'unknown',
      label: 'no orbit-quality code on file',
      notes: [mpcCaveat],
      tone: 'unknown',
    };
  }
  const band = `${U_RUNOFF_BANDS[conditionCode]} arcsec of in-orbit drift per decade (MPC uncertainty scale 0–9)`;
  if (conditionCode >= 7) {
    return {
      headline: `U = ${conditionCode}`,
      label: 'orbit solution is highly uncertain — JPL’s published threshold (code ≥ 7)',
      notes: [band, mpcCaveat],
      tone: 'poor',
    };
  }
  if (conditionCode <= 2) {
    return {
      headline: `U = ${conditionCode}`,
      label: 'tightly determined orbit — our banding, not an official tier',
      notes: [band, mpcCaveat],
      tone: 'good',
    };
  }
  return {
    headline: `U = ${conditionCode}`,
    label: 'moderately determined orbit — our banding, not an official tier',
    notes: [band, mpcCaveat],
    tone: 'mid',
  };
}

/** Catalog facts the two A4c columns render; carried per body alongside the
 * compute results (INV-026: read from the loaded catalog, never re-typed). */
interface BodyFacts {
  readonly H: number | null;
  readonly conditionCode: number | null;
}

interface MassCell {
  readonly text: string;
  readonly tone: 'value' | 'negative' | 'error';
  readonly note: string | null;
}

/**
 * Delivered-mass rendering across every reachable outcome.
 *
 * `null` occurs if and only if there is no practical window: compare-data
 * assigns it only in that branch, and deliveredMassKg itself never returns
 * null — it reports failure through the beyond-curve / invalid-input
 * sentinels. So a null mass is the no-window row's mass cell, while a SENTINEL
 * is a genuinely different state: the window is real and good, and only the
 * mass could not be produced. Those must not look alike, or a reviewer reads a
 * vehicle limitation as a bad window.
 *
 * `noSupportedWindow` is the row's C-2 state, the same value that raises the C-2
 * notice: the window is missing only because the filter is on, so the note says that
 * instead of denying the body has one.
 */
function describeMass(
  mass: DeliveredMassResult | null,
  vehicleName: string,
  noSupportedWindow: boolean,
): MassCell {
  if (mass === null) {
    return {
      text: '—',
      tone: 'negative',
      note: noSupportedWindow ? NO_WINDOW_WITH_FILTER_MASS_NOTE : 'no practical window',
    };
  }
  if (isBeyondCurve(mass)) {
    return {
      text: 'beyond curve',
      tone: 'negative',
      note: `departure energy is past the published performance curve for ${vehicleName}; the window itself is unaffected`,
    };
  }
  if (isInvalidInput(mass)) {
    return {
      text: 'unavailable',
      tone: 'error',
      note: 'delivered mass could not be computed from the configured ΔV budget',
    };
  }
  if (isNonFiniteC3(mass)) {
    return {
      text: 'unavailable',
      tone: 'error',
      note: 'No delivered-mass estimate: C3 was not computed for this cell.',
    };
  }
  return { text: formatMassKg(mass), tone: 'value', note: null };
}

// ---------------------------------------------------------------------------
// Porkchop thumbnail — lazy, shared scale, raw grid-compute layout
// ---------------------------------------------------------------------------

function drawThumbnail(canvas: HTMLCanvasElement, cells: readonly PorkchopCell[]): void {
  const context = canvas.getContext('2d');
  if (!context) {
    return;
  }
  const offscreen = document.createElement('canvas');
  offscreen.width = N_DEP;
  offscreen.height = N_TOF;
  const offscreenContext = offscreen.getContext('2d');
  if (!offscreenContext) {
    return;
  }
  const image = offscreenContext.createImageData(N_DEP, N_TOF);

  for (let depIdx = 0; depIdx < N_DEP; depIdx += 1) {
    for (let tofIdx = 0; tofIdx < N_TOF; tofIdx += 1) {
      // grid-compute layout: TOF varies fastest.
      const cell = cells[depIdx * N_TOF + tofIdx];
      const branch = cell && cell.selectedBranch !== null
        ? cell.branches[cell.selectedBranch]
        : undefined;
      const rgb = colorForPorkchopCell(cell?.status ?? 'no_solution', branch?.c3 ?? null);
      // Low TOF at the bottom, matching the dedicated porkchop view.
      const rowFromTop = N_TOF - 1 - tofIdx;
      const base = (rowFromTop * N_DEP + depIdx) * 4;
      image.data[base] = rgb[0];
      image.data[base + 1] = rgb[1];
      image.data[base + 2] = rgb[2];
      image.data[base + 3] = 255;
    }
  }

  offscreenContext.putImageData(image, 0, 0);
  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(offscreen, 0, 0, canvas.width, canvas.height);
}

function PorkchopThumbnail(props: { readonly cells: readonly PorkchopCell[] }) {
  return h('canvas', {
    width: 731,
    height: 100,
    style: 'width:100%;max-width:731px;height:120px;display:block;image-rendering:pixelated;border:1px solid rgba(255,255,255,0.12);border-radius:4px;',
    ref: (canvas: HTMLCanvasElement | null) => {
      if (canvas) {
        drawThumbnail(canvas, props.cells);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

const CELL_STYLE = 'padding:10px 12px;border-bottom:1px solid rgba(255,255,255,0.08);vertical-align:top;font-size:13px;';
const NOTE_STYLE = 'display:block;margin-top:4px;font-size:11px;color:#94a3b8;line-height:1.5;';

function refusalCopy(reason: string, detail: string): { title: string; body: string } {
  if (reason === 'out-of-bounds') {
    return {
      title: 'outside ephemeris coverage',
      body: `The requested departure window is not fully covered by the loaded Earth ephemeris, so no grid was computed. ${detail}`,
    };
  }
  if (reason === 'no-convergence') {
    // Deliberately different in kind from the no-practical-window row above:
    // there is no floor here, so there is nothing to loosen toward.
    return {
      title: 'No viable transfer in span',
      body: `No departure in the window produced a converged transfer, so there is no departure-energy floor to report. ${detail}`,
    };
  }
  if (reason === 'not-propagatable') {
    // S18 Item 1: `detail` IS the user-facing sentence (verbatim from
    // propagation-guard.ts, eccentricity included). Nothing here paraphrases it.
    return { title: 'cannot propagate', body: detail };
  }
  return {
    title: 'not compared',
    body: `This body was not included in the comparison. ${detail}`,
  };
}

/**
 * A convergent body with no practical window is NOT the same answer as a body
 * with no viable transfer, and the two must never render as matching empty
 * cells: one says "loosen something", the other says "impossible". This row
 * names the floor that was found and, crucially, WHICH constraint is actually
 * binding — because those are two different levers:
 *
 *   - no components at all  -> the THRESHOLD is binding. Loosening it admits
 *     windows.
 *   - components exist but none is wide enough -> the BREADTH qualifier is
 *     binding. Loosening the threshold does nothing; the opportunities are
 *     real but too narrow to qualify.
 *
 * 163693 is the second case, not the first: at Δ=5 it has five windows under
 * the threshold and every one of them is a single departure. Telling a
 * reviewer "no window at or below T" there would be false — there are five —
 * and would point them at the one lever that cannot help.
 *
 * `maskedBy` is set only while the filter is on and hides at least one solved cell. The
 * segmentation and the floor then describe the cells arriving before that encounter, not
 * the whole grid, so the text says so and names no binding constraint: a window the
 * filter removed may be the reason, and neither lever alone is then the answer.
 */
function describeNoPracticalWindow(
  segmentation: CompareBodyOk['segmentation'],
  echo: CompareEcho,
  bMinCells: number,
  maskedBy?: SupportBoundary,
): { headline: string; note: string } {
  // B-1 fix (2026-12-03 addendum): never feed a non-finite number into
  // formatC3WithUnits — `?? Number.NaN` defeated its own `value === null` refusal
  // path (NaN !== null), which is how "NaN"/"Infinity" reached the screen. `echo.liveMin`
  // is passed through as-is (it is already `number | null`); the threshold is coerced
  // to null when non-finite, letting formatC3WithUnits's existing null handling render
  // the honest "—" in both cases. This function should no longer be reachable at all
  // when every converged cell is unsupported (see allUnsupportedNoWindow upstream in
  // renderOkRow), but the guard stays here too as the hard backstop the dispatch asked for.
  const thresholdText = formatC3WithUnits(
    Number.isFinite(segmentation.threshold.valueKm2S2) ? segmentation.threshold.valueKm2S2 : null,
  );
  const floorText = formatC3WithUnits(echo.liveMin);
  const among = maskedBy === undefined
    ? null
    : `among cells arriving before the ${maskedBy.encounterDateLabel} ${maskedBy.encounterBody} encounter`;

  if (segmentation.components.length === 0) {
    return among === null
      ? {
          headline: `No window at or below ${thresholdText}`,
          note:
            `Best departure energy found anywhere in the grid: ${floorText}. ` +
            `The threshold is the binding constraint here.`,
        }
      : {
          headline: `No window at or below ${thresholdText} ${among}`,
          note:
            `Best departure energy among those cells: ${floorText}. ` +
            `Later arrivals are excluded by the filter.`,
        };
  }

  const widestCells = segmentation.components.reduce(
    (widest, component) => Math.max(widest, component.breadthCells),
    0,
  );
  const count = segmentation.components.length;
  const narrow =
    `is too narrow to qualify — the widest spans ` +
    `${widestCells} departure${widestCells === 1 ? '' : 's'}, and ${bMinCells} are required. `;
  return {
    headline: count === 1 ? '1 window found, it is not wide enough' : `${count} windows found, none wide enough`,
    note: among === null
      ? `Every window at or below ${thresholdText} ${narrow}` +
        `Best departure energy ${floorText}. The breadth qualifier is binding, not the threshold.`
      : `Every window at or below ${thresholdText} ${among} ${narrow}` +
        `Best departure energy among those cells: ${floorText}.`,
  };
}

/** Explicit predicate rather than `!result.ok`: this project compiles with
 * `strict: false`, under which truthiness narrowing to the false-discriminant
 * member of a union is unreliable. */
function isRefusal(result: CompareBodyResult): result is CompareBodyRefusal {
  return result.ok === false;
}

// ---------------------------------------------------------------------------
// Dominance badge (DEC-17-3) — S-S17-FRONTB-BATCH-2026-08-11-A
// ---------------------------------------------------------------------------

type DominanceVerdict = 'dominated' | 'nondominated' | 'insufficient-data' | 'not-certified';

interface DominanceMetrics {
  readonly bodyId: string;
  readonly practicalC3: number;
  readonly maxBreadthCells: number;
  readonly deliveredMassKg: number;
}

/**
 * DEC-17-3 per-row dominance badge: dominated / nondominated /
 * insufficient-data, at N<=5, over the DEC's three metrics — best practical
 * window C3 (lower better), max window breadth cells (higher better),
 * delivered mass at the selected vehicle (higher better). NO composite score:
 * this is a Pareto comparison, and a tie on all three dominates in neither
 * direction. The DEC's own terms are used as the badge labels; the badge
 * legend in the method block translates them.
 *
 * A row that cannot supply all three metrics — a refusal, a
 * no-practical-window body, or a sentinel (non-numeric) delivered mass —
 * takes the DEC's third state, insufficient-data, which is an honest
 * "not compared", never a losing badge. A row whose best window is ineligible
 * (S20 Front E1, \u00a79.22 item 6.6 and \u00a79.23 E1-02) has all three measurements and
 * is out of the comparison for another reason, so it takes its own state, not-certified. Note: OQ-17-3 (metric-set
 * finalization) is OPEN at this HEAD; the set implemented is DEC-17-3's own
 * currently-named three.
 */
function computeDominance(
  results: readonly CompareBodyResult[],
  tiers?: ReadonlyMap<string, TierAssignment>,
): ReadonlyMap<string, DominanceVerdict> {
  const participants: DominanceMetrics[] = [];
  const verdicts = new Map<string, DominanceVerdict>();
  for (const result of results) {
    // S20 Front E1 (\u00a79.22 item 6.6): an ineligible best window leaves the Pareto ranking,
    // and says so (\u00a79.23 EL-6): it is not "insufficient data".
    if (bestWindowEligibility(result, tiers?.get(result.bodyId))?.eligible === false) {
      verdicts.set(result.bodyId, 'not-certified');
      continue;
    }
    if (
      !isRefusal(result) &&
      result.segmentation.bestPractical !== null &&
      typeof result.deliveredMass === 'number'
    ) {
      participants.push({
        bodyId: result.bodyId,
        practicalC3: result.segmentation.bestPractical.c3,
        maxBreadthCells: result.segmentation.components.reduce(
          (widest, component) => Math.max(widest, component.breadthCells),
          0,
        ),
        deliveredMassKg: result.deliveredMass,
      });
    } else {
      verdicts.set(result.bodyId, 'insufficient-data');
    }
  }
  for (const row of participants) {
    const dominated = participants.some(
      (other) =>
        other !== row &&
        other.practicalC3 <= row.practicalC3 &&
        other.maxBreadthCells >= row.maxBreadthCells &&
        other.deliveredMassKg >= row.deliveredMassKg &&
        (other.practicalC3 < row.practicalC3 ||
          other.maxBreadthCells > row.maxBreadthCells ||
          other.deliveredMassKg > row.deliveredMassKg),
    );
    verdicts.set(row.bodyId, dominated ? 'dominated' : 'nondominated');
  }
  return verdicts;
}

/**
 * S20 Front E1: the one eligibility check (\u00a79.22 item 6) for a row's best practical window.
 * Compare has no site selector, so the pairing part is 'n/a'; its one vehicle supplies the
 * launch-curve part. Null when the row has no best window.
 */
function bestWindowEligibility(
  result: CompareBodyResult,
  tier: TierAssignment | undefined,
  vehicle?: LaunchVehicle,
): Eligibility | null {
  if (isRefusal(result) || result.segmentation.bestPractical === null) {
    return null;
  }
  const best = result.segmentation.bestPractical;
  return checkEligibility({
    tier,
    cell: { status: 'ok', depJD: best.argmin.depJd, tofDays: best.argmin.tofDays },
    ...(vehicle !== undefined && result.deliveredMass !== null
      ? { launch: { vehicle, result: result.deliveredMass } }
      : {}),
  });
}

/** The E-9 control's state for one row: whether its estimate is shown, and the toggle. */
interface CompareEstimateView {
  readonly shown: boolean;
  readonly onToggle: () => void;
}

/**
 * S20 Front E1 (\u00a79.22 items 6.3, 6.5 and 6.6): the delivered-mass cell of a row whose best
 * window fails the check on orbit support. "\u2014", the status line, and the E-9 control
 * revealing EL-5; an L0 body gets EL-4 and neither a mass nor a control.
 */
function renderWithheldMassCell(
  lines: readonly string[],
  deliveredMass: DeliveredMassResult | null,
  notAValidTarget: string | null,
  estimate: CompareEstimateView | undefined,
) {
  const mass = notAValidTarget === null && typeof deliveredMass === 'number' ? deliveredMass : null;
  return h('td', { style: CELL_STYLE, 'data-eligibility': 'withheld' }, [
    h('span', { style: 'color:#cbd5e1;' }, '\u2014'),
    ...(notAValidTarget !== null ? [notAValidTarget] : lines.map(compareStatusLine)).map((line) =>
      h('span', { key: line, style: NOTE_STYLE + 'color:#fbbf24;' }, line),
    ),
    mass === null || estimate === undefined
      ? null
      : h('span', { style: NOTE_STYLE }, [
          h(
            'button',
            {
              type: 'button',
              'data-eligibility': 'estimate-control',
              style: 'background:none;border:none;padding:0;color:#7dd3fc;text-decoration:underline;cursor:pointer;font:inherit;',
              onClick: estimate.onToggle,
            },
            estimate.shown ? HIDE_ESTIMATE_CONTROL : SHOW_ESTIMATE_CONTROL,
          ),
          estimate.shown
            ? h('span', { 'data-eligibility': 'estimate', style: 'display:block;margin-top:2px;' }, el5Estimate(formatMassKg(mass)))
            : null,
        ]),
  ]);
}

const DOMINANCE_TITLE =
  'Compared on three measurements: best practical window energy (lower is better), ' +
  'widest window in departure columns (higher is better), reference mass at fixed \u0394V (higher is better). ' +
  'A row is dominated when another selected body is at least as good on all three and ' +
  'strictly better on at least one.';

function renderDominanceChip(verdict: DominanceVerdict | undefined) {
  if (verdict === undefined) {
    return null;
  }
  const base =
    'display:inline-block;width:fit-content;margin-top:6px;padding:2px 8px;border-radius:999px;font-size:10px;letter-spacing:0.04em;';
  if (verdict === 'nondominated') {
    return h(
      'span',
      { style: base + 'border:1px solid rgba(125,211,252,0.5);color:#7dd3fc;', title: DOMINANCE_TITLE },
      'nondominated',
    );
  }
  if (verdict === 'dominated') {
    return h(
      'span',
      { style: base + 'border:1px solid rgba(148,163,184,0.4);color:#94a3b8;', title: DOMINANCE_TITLE },
      'dominated',
    );
  }
  if (verdict === 'not-certified') {
    return h(
      'span',
      {
        style: base + 'border:1px solid rgba(251,191,36,0.45);color:#fbbf24;',
        'data-eligibility': 'not-certified',
        title: EL7_NOT_CERTIFIED_CHIP_TITLE,
      },
      EL6_NOT_CERTIFIED_CHIP,
    );
  }
  return h(
    'span',
    {
      style: base + 'border:1px solid rgba(148,163,184,0.25);color:#64748b;font-style:italic;',
      title:
        'This row does not carry all three ranked measurements (no practical window, no reference mass, or no computed grid), so it is not compared. Not a losing badge.',
    },
    'insufficient data',
  );
}

function renderRefusalRow(
  result: CompareBodyRefusal,
  label: string,
  dominance: DominanceVerdict | undefined,
  facts: BodyFacts | undefined,
  tier: TierAssignment | undefined,
) {
  const copy = refusalCopy(result.reason, result.detail);
  return h('tr', { key: result.bodyId, style: 'background:rgba(148,163,184,0.05);' }, [
    h('td', { style: CELL_STYLE }, [
      h('strong', null, label),
      renderDominanceChip(dominance),
    ]),
    renderTierCell(tier),
    // The refusal message spans the five COMPUTE columns; the two A4c fact
    // columns still render — size and orbit quality are catalog facts, valid
    // for a body whose grid was refused.
    h('td', { style: CELL_STYLE, colSpan: 5 }, [
      h('span', { style: 'color:#cbd5e1;' }, copy.title),
      // S20 Front E1: an L0 body is refused by name with EL-4 (its own sentence, prefixed).
      h('span', { style: NOTE_STYLE }, notAValidTargetReason(tier) ?? copy.body),
    ]),
    ...renderFactCells(facts),
    // S20 Front D2: a refused body has no outbound window, so no paired return.
    renderReturnBurnCell(undefined, undefined),
  ]);
}

// ---------------------------------------------------------------------------
// Return burn column (S20 Front D2, SS9.14 item 9: D-26 .. D-32)
// ---------------------------------------------------------------------------

const RETURN_BURN_ABSENT = '\u2014';

/** The return grid's descriptor (span and steps), on COMPARE_C3_GRID_DESCRIPTOR's pattern. */
function returnBurnGridDescriptor(grid: ComparePairedReturnGrid): GridDescriptor {
  const isoDate = (jd: number) => new Date((jd - 2_440_587.5) * 86_400_000).toISOString().slice(0, 10);
  return {
    spanStartUtc: isoDate(grid.depStartJD),
    spanEndUtc: isoDate(grid.depEndJD),
    nDep: grid.nDep,
    nTof: grid.nTof,
    departureStepLabel: `${(grid.depEndJD - grid.depStartJD) / (grid.nDep - 1)} d`,
    tofStepLabel: `${(grid.tofMaxDays - grid.tofMinDays) / (grid.nTof - 1)} d`,
  };
}

/**
 * The body's paired return (M = 0, DEC-20-2) as one cell: D-27 when a return is selected,
 * D-29 .. D-32 for each refusal kind, a dash when there is no outbound window to pair with.
 * The number is the asteroid-departure v-infinity at three significant figures (SS9.14 item 5);
 * VInfValue's full string (epoch and grid) is the cell's title. D-27's {dep} is compare's ISO
 * date, YYYY-MM-DD, like the outbound "departs" in the same row (SS9.17 item 5.4). A null or
 * non-finite value shows "{quantity} not computed ({return grid label})" as text and title
 * (SS9.17 item 5.3): VInfValue's own grid text reads "requested grid" for any known grid.
 */
function renderReturnBurnCell(pairedReturn: ComparePairedReturn | undefined, filter: CompareFilterView | undefined) {
  const dash = () => h('td', { style: CELL_STYLE }, h('span', { style: 'color:#94a3b8;' }, RETURN_BURN_ABSENT));
  if (pairedReturn === undefined || pairedReturn.kind === 'no-outbound-window') {
    return dash();
  }
  const { selection } = pairedReturn;
  switch (selection.kind) {
    case 'selected': {
      const { cell, branch } = pairedReturn;
      if (cell === null || branch === null) {
        return dash();
      }
      const departureJd = tdbSecondsToJd(cell.asteroidDepartureTdbSeconds);
      const departure = formatJdTdb(departureJd);
      const value = branch.vInfAsteroidDepartureKmps;
      const refusal = vInfNotComputedText('Asteroid-departure v\u221E', formatJdC3GridLabel(pairedReturn.grid));
      const formatted = formatVInfKmps(value, 'sig3');
      if (formatted === null) {
        return h('td', { style: CELL_STYLE, title: refusal }, h('span', null, refusal));
      }
      const full = VInfValue({
        value,
        unit: 'km/s',
        epochLabel: departure,
        grid: returnBurnGridDescriptor(pairedReturn.grid),
        refusal,
        precision: 'sig3',
      });
      return h('td', { style: CELL_STYLE, title: full },
        h('span', null, returnBurnCellText(formatted, formatJdTdbIsoDate(departureJd))));
    }
    case 'no-supported':
      return h('td', { style: CELL_STYLE },
        filter === undefined
          ? h('span', { style: 'color:#cbd5e1;' }, `${RETURN_BURN_NO_SUPPORTED.text}${RETURN_BURN_NO_SUPPORTED.control}`)
          : renderFilterNotice(RETURN_BURN_NO_SUPPORTED, filter.onToggle));
    case 'all-earth-span':
      // SS9.19 item 1: {earthEnd} is the last Earth sample the return kernel was given.
      return h('td', { style: CELL_STYLE }, h('span', { style: 'color:#cbd5e1;' },
        returnBurnAllEarthSpanText(formatTdbSecondsIsoMinute(pairedReturn.grid.earthMaxTdbSeconds))));
    case 'none-converged':
      return h('td', { style: CELL_STYLE }, h('span', { style: 'color:#cbd5e1;' }, RETURN_BURN_NONE_CONVERGED));
    case 'not-propagatable':
      return h('td', { style: CELL_STYLE }, h('span', { style: 'color:#cbd5e1;' }, RETURN_BURN_NOT_PROPAGATABLE));
  }
}

/** The table's column headers. Return burn is appended last (existing tests index cells by position); its D-28 note is below the table (renderCompareTable). */
function compareTableHeaders() {
  return [
    'Target',
    'Fidelity tier',
    'Best practical window',
    'Distinct windows',
    'Widest window',
    RL3_COMPARE_MASS_HEADER,
    'Threshold',
    // A4c (DEC-17-4 context/quality): estimated size + orbit quality.
    'Size (from brightness)',
    'Orbit quality',
    RETURN_BURN_HEADER,
  ];
}

/**
 * The comparison table in its own sideways-scrolling container, so a narrow window does not
 * widen the page, and D-28 once below it (SLICE_20_FOUNDING.md \u00a79.20 items 5.1 and 5.2).
 * The note is outside the container: it wraps to the page instead of scrolling with the table.
 */
function renderCompareTable(headers: ReturnType<typeof compareTableHeaders>, rows: ComponentChildren, busy: boolean) {
  return [
    h(
      'div',
      { key: 'compare-table-scroll', 'data-compare': 'table-scroll', style: 'max-width:100%;overflow-x:auto;' },
      h('table', { style: 'width:100%;border-collapse:collapse;' + (busy ? 'opacity:0.45;pointer-events:none;' : '') }, [
        h('thead', null, h('tr', null, headers.map((header) =>
          h('th', {
            style: 'text-align:left;padding:8px 12px;border-bottom:1px solid rgba(255,255,255,0.2);font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#94a3b8;font-weight:600;',
          }, header)))),
        h('tbody', null, rows),
      ]),
    ),
    h(
      'div',
      { key: 'compare-return-burn-note', 'data-compare': 'return-burn-note', style: 'margin-top:8px;font-size:11px;color:#94a3b8;line-height:1.5;' },
      RETURN_BURN_HEADER_NOTE,
    ),
  ];
}

/** A4c size + orbit-quality cells, shared by ok and refusal rows — they are
 * catalog facts, not compute outputs, so a refused body still shows them. */
function renderFactCells(facts: BodyFacts | undefined) {
  const size = describeSize(facts?.H ?? null);
  const quality = describeOrbitQuality(facts?.conditionCode ?? null);
  const qualityColor =
    quality.tone === 'poor' ? '#fca5a5'
    : quality.tone === 'good' ? '#a7f3d0'
    : quality.tone === 'mid' ? '#eef2ff'
    : '#94a3b8';
  return [
    h('td', { style: CELL_STYLE }, [
      h('span', { style: size.known ? undefined : 'color:#94a3b8;' }, size.headline),
      ...size.notes.map((note) => h('span', { style: NOTE_STYLE }, note)),
    ]),
    h('td', { style: CELL_STYLE }, [
      h('span', { style: `color:${qualityColor};` }, quality.headline),
      h('span', { style: NOTE_STYLE }, quality.label),
      ...quality.notes.map((note) => h('span', { style: NOTE_STYLE }, note)),
    ]),
  ];
}

function renderTierCell(tier: TierAssignment | undefined) {
  const value = tier?.tier ?? '—';
  const color = tier?.tier === 'L0' ? '#fca5a5' : tier?.tier === 'L1' ? '#fcd34d' : '#93c5fd';
  // S18 Item 5: short label visible, the full disclosure sentence on hover —
  // never the slug (INV-025). Legend line if a value is missing from the artifact.
  const full = tier === undefined ? undefined : fullTierDisclosure(tier) ?? legendLineFor(tier.tier);
  return h('td', { style: CELL_STYLE, title: full }, [
    h('span', { style: `color:${color};font-weight:600;` }, value),
    tier ? h('span', { style: NOTE_STYLE }, shortTierLabel(tier)) : null,
  ]);
}

function formatArrivalDate(depJd: number, tofDays: number): string {
  const arrival = arrivalJd({ depJD: depJd, tofDays });
  return new Date((arrival - 2_440_587.5) * 86_400_000).toISOString().slice(0, 10);
}

function payloadCurveProvenance(vehicle: LaunchVehicle, c3: number, payloadKg: number): string | null {
  const exact = vehicle.curve.find((anchor) => anchor.c3 === c3);
  if (exact !== undefined) {
    return (
      `launch payload at C3 ${formatC3WithUnits(exact.c3)}: ${formatMassKg(payloadKg)}, ` +
      `exact anchor at ${exact.payloadKg.toLocaleString('en-US')} kg (official-published curve)`
    );
  }
  for (let index = 0; index < vehicle.curve.length - 1; index += 1) {
    const left = vehicle.curve[index];
    const right = vehicle.curve[index + 1];
    if (left !== undefined && right !== undefined && left.c3 < c3 && c3 < right.c3) {
      return (
        `launch payload at C3 ${formatC3WithUnits(c3)}: ${formatMassKg(payloadKg)}, ` +
        'interpolated between ' +
        `C3 ${formatC3WithUnits(left.c3)} at ${left.payloadKg.toLocaleString('en-US')} kg and ` +
        `C3 ${formatC3WithUnits(right.c3)} at ${right.payloadKg.toLocaleString('en-US')} kg ` +
        '(official-published curve)'
      );
    }
  }
  return null;
}

/**
 * The supported-windows filter as the row sees it (DEC-20-6). Absent = the row
 * renders without any filter notice (the pre-Front-C view); the page always
 * passes it. `hideUnsupported` is the page's filter state (default ON), and
 * `onToggle` flips it.
 */
interface CompareFilterView {
  readonly hideUnsupported: boolean;
  readonly onToggle: () => void;
}

const FILTER_CONTROL_STYLE =
  'display:inline;margin:0 0 0 2px;padding:0;border:0;background:transparent;color:#7dd3fc;font:inherit;text-decoration:underline;cursor:pointer;';

/** One approved notice sentence followed by its real <button> control (accessible name = visible text). */
function renderFilterNotice(notice: FilterNotice, onToggle: () => void) {
  return h('span', { style: NOTE_STYLE }, [
    notice.text,
    h('button', { type: 'button', onClick: onToggle, style: FILTER_CONTROL_STYLE }, notice.control),
  ]);
}

/** True when the filter, turned on, removes at least one solved cell of this grid. */
function filterRemovesSolvedCells(cells: CompareBodyOk['grid']['cells'], boundary: SupportBoundary): boolean {
  return filterCellsForReadouts(cells, boundary, true).hiddenSolvableCellCount >= 1;
}

function renderOkRow(
  result: CompareBodyOk,
  label: string,
  vehicleName: string,
  expanded: boolean,
  onToggle: () => void,
  dominance: DominanceVerdict | undefined,
  facts: BodyFacts | undefined,
  tier: TierAssignment | undefined,
  hideNearZeroC3: boolean,
  nearZeroC3HiddenCount: number,
  vehicle?: LaunchVehicle,
  filter?: CompareFilterView,
  estimate?: CompareEstimateView,
) {
  const { segmentation, echo } = result;
  // S20 Front E1: the best window's eligibility; a failing orbit withholds the mass cell.
  const notAValidTarget = notAValidTargetReason(tier);
  const eligibilityLines = (() => {
    const eligibility = bestWindowEligibility(result, tier, vehicle);
    return eligibility === null ? [] : eligibilityStatusLines(eligibility);
  })();
  const massWithheld = notAValidTarget !== null || eligibilityLines.length > 0;
  const best = segmentation.bestPractical;
  const supportBoundary = supportBoundaryFor(tier);
  // Filter notices exist only for a body with a support boundary (L1 with an encounter).
  const filterView = filter !== undefined && supportBoundary !== undefined ? filter : undefined;
  const hiddenWindows = filterView === undefined ? 0 : result.support.hiddenWindowCount;
  // The C-2 state, decided once: the C-2 notice and the mass note (C-17) both read it.
  const noSupportedWindow = filterView?.hideUnsupported === true && result.support.noSupportedWindow;
  const hiddenNotice =
    filterView !== undefined && supportBoundary !== undefined && filterView.hideUnsupported && !noSupportedWindow && hiddenWindows >= 1
      ? renderFilterNotice(
          hiddenWindowsNotice(
            hiddenWindows,
            result.support.unfilteredPracticalWindowCount,
            supportBoundary.encounterDateLabel,
            supportBoundary.encounterBody,
          ),
          filterView.onToggle,
        )
      : null;
  const shownNotice =
    filterView !== undefined && supportBoundary !== undefined && !filterView.hideUnsupported && hiddenWindows >= 1
      ? renderFilterNotice(
          shownUnsupportedWindowsNotice(hiddenWindows, supportBoundary.encounterDateLabel, supportBoundary.encounterBody),
          filterView.onToggle,
        )
      : null;
  const noSupportedNotice =
    filterView !== undefined && noSupportedWindow && supportBoundary !== undefined
      ? renderFilterNotice(
          noSupportedWindowNotice(hiddenWindows, supportBoundary.encounterDateLabel, supportBoundary.encounterBody),
          filterView.onToggle,
        )
      : null;
  // B-1 fix (2026-12-03 addendum): every converged cell is unsupported, but
  // hiddenWindowCount is 0 (there was never an unfiltered practical window to count as
  // hidden) — noSupportedWindow's `hiddenWindowCount >= 1` guard does not cover this
  // case, which previously fell through to describeNoPracticalWindow's NaN/Infinity path.
  const allUnsupportedNoWindow =
    filterView?.hideUnsupported === true && !noSupportedWindow && result.support.allUnsupportedNoWindow;
  const allUnsupportedNotice =
    filterView !== undefined && allUnsupportedNoWindow && supportBoundary !== undefined
      ? renderFilterNotice(
          allUnsupportedNoWindowNotice(supportBoundary.encounterDateLabel, supportBoundary.encounterBody),
          filterView.onToggle,
        )
      : null;
  const arrivalAfterSupport =
    best !== null &&
    supportBoundary !== undefined &&
    isArrivalAfterEncounter(
      { depJD: best.argmin.depJd, tofDays: best.argmin.tofDays },
      supportBoundary,
    );
  const mass = describeMass(result.deliveredMass, vehicleName, noSupportedWindow);
  const massColor =
    mass.tone === 'value' ? '#eef2ff' : mass.tone === 'error' ? '#fca5a5' : '#cbd5e1';
  const hasMassDetails =
    typeof result.deliveredMass === 'number' &&
    best !== null &&
    vehicle !== undefined &&
    typeof result.payloadAtC3 === 'number';
  const massSummary = hasMassDetails
    ? `${mass.text} delivered after ${(result.echo.dvBudgetMps / 1000).toPrecision(3)} km/s \u0394V budget`
    : mass.text;
  const nearZeroMassCaveat = result.echo.bestPracticalNearZeroC3Degenerate && !hideNearZeroC3
    ? h('span', { style: NOTE_STYLE }, NEAR_ZERO_C3_MASS_CAVEAT, NearZeroC3Badge({ flagged: true }))
    : null;

  // Widest window by departure breadth — the A2 triple renders it.
  const widest = segmentation.components.reduce<WindowComponent | null>(
    (widestSoFar, component) =>
      widestSoFar === null || component.breadthCells > widestSoFar.breadthCells
        ? component
        : widestSoFar,
    null,
  );

  const compareGridLabel = formatRequestedC3GridLabel(COMPARE_GRID);
  // C-4 replaces the "global minimum" line ONLY while the filter is on and hides at least one cell.
  const filterHidesCells =
    filterView !== undefined &&
    filterView.hideUnsupported &&
    supportBoundary !== undefined &&
    filterRemovesSolvedCells(result.grid.cells, supportBoundary);
  const supportedLiveMin = filterView === undefined ? null : result.support.supportedLiveMin;
  // With no supported cell there is no floor to quote (liveMin is null): no line, never a non-finite number.
  // B-1 fix (2026-12-03 addendum): gate on allUnsupportedNoWindow too, same reasoning as
  // the threshold-cell renderer above — noSupportedWindow alone misses the
  // hiddenWindowCount === 0 case — and drop the `?? Number.NaN` (see describeNoPracticalWindow's
  // own comment for why that pattern defeats formatC3WithUnits's null handling).
  const globalMinLine = noSupportedWindow || allUnsupportedNoWindow
    ? null
    : echo.liveMinNearZeroC3Degenerate && hideNearZeroC3
    ? h('span', { style: NOTE_STYLE }, nearZeroC3HiddenNotice(nearZeroC3HiddenCount))
    : filterHidesCells && supportBoundary !== undefined
      ? supportedLiveMin === null
        ? null
        : h(
            'span',
            { style: NOTE_STYLE },
            lowestSupportedC3Line(
              formatC3WithUnits(supportedLiveMin),
              compareGridLabel,
              supportBoundary.encounterDateLabel,
              supportBoundary.encounterBody,
            ),
            NearZeroC3Badge({ flagged: echo.liveMinNearZeroC3Degenerate }),
          )
      : h(
          'span',
          { style: NOTE_STYLE },
          `global minimum ${formatC3WithUnits(echo.liveMin)} (${compareGridLabel})`,
          NearZeroC3Badge({ flagged: echo.liveMinNearZeroC3Degenerate }),
        );

  // G-5 fix (S20_FRONT_C_FIX_ROUND2_2026-12-03): a PERSISTENT per-row toggle, in the
  // same idiom as the "show/hide porkchop" button above (always rendered, labeled by
  // current state, never a one-shot control that disappears). The notices below
  // (hiddenNotice/shownNotice/noSupportedNotice/allUnsupportedNotice) each carry their
  // own "turn off the filter"/"turn on the filter" control, but EVERY one of them is
  // conditional on this body's own hiddenWindowCount or noSupportedWindow/
  // allUnsupportedNoWindow state — a body with hiddenWindowCount === 0 renders NONE of
  // them in EITHER filter state (audit G-5), leaving no UI path back to "on" once a
  // user has turned the filter off. This control always exists whenever the body has a
  // support boundary at all, independent of what any notice above does.
  const persistentFilterToggle =
    filterView === undefined
      ? null
      : h(
          'button',
          {
            type: 'button',
            onClick: filterView.onToggle,
            style: 'display:block;margin-top:6px;font-size:11px;padding:4px 8px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:transparent;color:#cbd5e1;cursor:pointer;',
          },
          filterView.hideUnsupported ? SHOW_UNSUPPORTED_WINDOWS_LABEL : HIDE_UNSUPPORTED_WINDOWS_LABEL,
        );

  return h('tr', { key: result.bodyId }, [
    h('td', { style: CELL_STYLE }, [
      h('strong', null, label),
      renderDominanceChip(dominance),
      h(
        'button',
        {
          onClick: onToggle,
          style: 'display:block;margin-top:8px;font-size:11px;padding:4px 8px;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:transparent;color:#cbd5e1;cursor:pointer;',
        },
        expanded ? 'hide porkchop' : 'show porkchop',
      ),
      persistentFilterToggle,
    ]),
    renderTierCell(tier),

    // Best practical window — or the honest negative, which names its own
    // binding constraint (see describeNoPracticalWindow).
    h('td', { style: CELL_STYLE }, best === null
      ? noSupportedNotice !== null
        // C-2 stands IN PLACE of the best window: never an empty cell.
        ? [noSupportedNotice, globalMinLine]
        : allUnsupportedNotice !== null
          // C-11 stands IN PLACE of the best window too (B-1 fix, 2026-12-03 addendum):
          // never describeNoPracticalWindow's NaN/Infinity path when nothing is supported.
          ? [allUnsupportedNotice]
        : (() => {
            const copy = describeNoPracticalWindow(
              segmentation,
              echo,
              B_MIN_CELLS,
              filterHidesCells ? supportBoundary : undefined,
            );
            return [
              h('span', { style: 'color:#cbd5e1;' }, copy.headline),
              h('span', { style: NOTE_STYLE }, copy.note),
              globalMinLine,
            ];
          })()
      : [
          echo.bestPracticalNearZeroC3Degenerate && hideNearZeroC3
            ? h('span', { style: 'color:#cbd5e1;font-weight:600;' }, nearZeroC3HiddenNotice(nearZeroC3HiddenCount))
            : h(
                'span',
                { style: 'color:#eef2ff;font-weight:600;' },
                `${formatC3WithUnits(best.c3)} (${compareGridLabel}) · single-revolution (M=0)`,
                NearZeroC3Badge({ flagged: echo.bestPracticalNearZeroC3Degenerate }),
              ),
          h('span', { style: NOTE_STYLE }, `departs ${best.argmin.dateIso} · ${formatDays(best.argmin.tofDays)} d transfer`),
          arrivalAfterSupport && supportBoundary !== undefined
            ? [
                h(
                  'span',
                  {
                    style:
                      'display:block;width:fit-content;margin-top:6px;padding:2px 7px;border:1px solid rgba(251,191,36,0.55);border-radius:4px;color:#fbbf24;font-size:10px;font-weight:700;letter-spacing:0.04em;',
                  },
                  'ARRIVES AT OR AFTER SUPPORTED DATE',
                ),
                h(
                  'span',
                  { style: NOTE_STYLE + 'color:#fbbf24;' },
                  arrivesAfterEncounterNote(
                    formatArrivalDate(best.argmin.depJd, best.argmin.tofDays),
                    supportBoundary.encounterDateLabel,
                    supportBoundary.encounterBody,
                    label,
                  ),
                ),
              ]
            : null,
          hiddenNotice,
          shownNotice,
          globalMinLine,
        ]),

    // Distinct opportunities at the active threshold.
    h('td', { style: CELL_STYLE }, [
      h('span', null, String(segmentation.components.length)),
      h(
        'span',
        { style: NOTE_STYLE },
        `${segmentation.practical.length} meet the breadth qualifier ` +
          `(a window at least ${B_MIN_CELLS} departure cells wide: ${formatDays(B_MIN_CELLS * echo.depCellDays)} days; one cell is ${formatDays(echo.depCellDays)} days)`,
      ),
    ]),

    // Widest window — A2 triple, sampling interval from the echo.
    h('td', { style: CELL_STYLE }, widest === null
      ? h('span', { style: 'color:#94a3b8;' }, '—')
      : h('span', null, formatBreadth(widest, echo.depCellDays))),

    // Delivered mass.
    massWithheld
      ? renderWithheldMassCell(eligibilityLines, result.deliveredMass, notAValidTarget, estimate)
      : h('td', { style: CELL_STYLE }, [
          h('span', { style: `color:${massColor};` }, massSummary),
          nearZeroMassCaveat,
          mass.note ? h('span', { style: NOTE_STYLE }, mass.note) : null,
          hasMassDetails
            ? h('span', { style: NOTE_STYLE }, payloadCurveProvenance(vehicle, best.c3, result.payloadAtC3), nearZeroMassCaveat)
            : null,
        ]),

    // With no supported cell there is no floor to anchor on: show a dash, never a non-finite number.
    // B-1 fix (2026-12-03 addendum): this is the second site (main.ts ~969-977 in the
    // dispatch's original line numbering) that fed `?? Number.NaN` into formatC3WithUnits
    // and an unguarded, possibly-Infinity `segmentation.threshold.valueKm2S2` — missed on
    // first pass of this fix because `noSupportedWindow` alone does not cover the
    // allUnsupportedNoWindow case (hiddenWindowCount === 0, see field doc comment).
    h('td', { style: CELL_STYLE }, noSupportedWindow || allUnsupportedNoWindow
      // N-3 ratification (2026-12-03 addendum): tracked as C-12, not inlined.
      ? [h('span', { style: 'color:#94a3b8;' }, NO_THRESHOLD_TOKEN)]
      : [
          h('span', null, formatC3WithUnits(
            Number.isFinite(segmentation.threshold.valueKm2S2) ? segmentation.threshold.valueKm2S2 : null,
          )),
          h('span', { style: NOTE_STYLE }, segmentation.threshold.mode === 'relative'
            ? `${echo.deltaKm2S2} ${C3_UNITS} above this body's ${filterHidesCells ? 'lowest supported C3' : 'own floor'} of ${formatC3WithUnits(echo.liveMin)}`
            : `disclosed screening boundary, ${formatC3WithUnits(echo.absoluteKm2S2)}`),
        ]),

    // A4c — size + orbit quality (catalog facts).
    ...renderFactCells(facts),

    // S20 Front D2: the paired return's burn (D-26 .. D-32), last.
    renderReturnBurnCell(result.pairedReturn, filter),
  ]);
}

// ---------------------------------------------------------------------------
// Method badge (provenance)
// ---------------------------------------------------------------------------

function formatComputeTime(totalComputeMs: number, timingAvailable: boolean): string {
  if (!timingAvailable || !Number.isFinite(totalComputeMs) || totalComputeMs <= 0) {
    return 'live grids recomputed for this selection; solver timing is not instrumented here';
  }
  return `${totalComputeMs.toFixed(1)} ms of solver time for this selection`;
}

function MethodBadge(props: {
  readonly echo: CompareEcho | null;
  readonly ephemerisSpan: { readonly firstJd: number; readonly lastJd: number };
  readonly vehicleName: string;
  readonly totalComputeMs: number;
  readonly timingAvailable: boolean;
  readonly thresholdMode: 'relative' | 'absolute';
  /** The filter setting the rows were computed with. */
  readonly hideUnsupported?: boolean;
  /** At least one compared body has a solved cell that filter removes. */
  readonly filterRemovesCells?: boolean;
}) {
  const { echo } = props;
  const lines: string[] = [
    'Method — single-revolution (M=0) Lambert patched-conic screen, the same solver the porkchop view uses.',
  ];
  if (echo) {
    lines.push(
      `Grid — ${echo.nDep} departures × ${echo.nTof} transfer times, sampled every ${formatDays(echo.depCellDays)} d.`,
      C3_GRID_SAMPLING_DISCLOSURE,
    );
  }
  lines.push(
    `Departure window — ${DEPARTURE_WINDOW_START_UTC} to ${DEPARTURE_WINDOW_END_UTC} (UTC).`,
    `Ephemeris — Horizons inner-solar-system series, covering JD ${props.ephemerisSpan.firstJd.toFixed(1)} to ${props.ephemerisSpan.lastJd.toFixed(1)} (TDB).`,
    'Status — screening-grade. These are first-cut transfer energies, not refined mission designs.',
  );
  if (echo) {
    lines.push(
      `Feasibility boundary — ${formatC3WithUnits(echo.absoluteKm2S2)}, a constant read from the screening cache (the grids themselves are recomputed live in this browser; see the segmentation-mode line that follows).`,
      // S-S17-FRONTB-BATCH-2026-08-11-A (D2): the badge states the active
      // mode, so it also discloses that switching recomputes.
      `Segmentation mode — ${
        props.thresholdMode === 'relative'
          ? `relative: each body's window threshold is its own energy floor plus ${echo.deltaKm2S2} km²/s²` +
            (props.hideUnsupported === true && props.filterRemovesCells === true
              ? '; where the filter excludes arrivals, the floor counts only the cells that remain'
              : '')
          : `absolute: one shared boundary at ${formatC3WithUnits(echo.absoluteKm2S2)} for every body`
      }. Switching modes recomputes every grid live in this browser.`,
    );
  }
  lines.push(
    `Reference mass at fixed \u0394V \u2014 interpolated from the published performance curve for ${props.vehicleName}, against a fixed reference rendezvous budget of ${REFERENCE_RENDEZVOUS_MPS} m/s plus ${SPACECRAFT_STATIONKEEPING_MPS} m/s stationkeeping and a ${(DETERMINISTIC_MARGIN_FRACTION * 100).toFixed(0)}% margin on the rendezvous budget (${REFERENCE_DV_TOTAL_KMPS.toFixed(2)} km/s in all). Rendezvous ΔV varies by target; a single reference budget is used here so the mass column is comparable across bodies, which means it is not a per-target mission estimate.`,
    "NASA Launch Services contract context \u2014 these official-published curves reflect performance available through NASA's launch-services contract; terms, performance, and services may differ from provider advertising or commercial or other contracts. Mission-unique analysis can change usable performance.",
    'New Glenn caveat \u2014 interior values on its steep final published-anchor segment are linearly interpolated and optimistic versus the held-out NASA LSP checks.',
    // A4c (S-S17-BATCH2-2026-08-12-A): size-column provenance — the formula
    // and reflectivity values, cited, so the per-row range is traceable.
    'Size column — diameters are estimated from brightness (absolute magnitude H) via D = (1329/√reflectivity) × 10^(−H/5); the range spans the dark-to-bright taxonomy median reflectivities 0.053–0.166 (Mainzer et al. 2011), and the survey-average 0.14 (Stuart & Binzel 2004) quoted beneath it is the same assumption behind this tool\'s 3D marker sizes. These are estimates, not measurements.',
    // S-S17-FRONTB-BATCH-2026-08-11-A (D1): plain-English legend for the
    // DEC-17-3 badge — three named measurements, no composite score.
    'Dominance badge — each compared body is checked on three measurements: best practical window energy (lower is better), widest window in departure columns (higher), and reference mass at fixed \u0394V (higher). A body is "dominated" when another selected body is at least as good on all three and better on at least one; "nondominated" otherwise. There is no combined score. Rows missing any of the three measurements read "insufficient data" and are not compared. ' +
    EL8_DOMINANCE_LEGEND_ADDITION,
    `Computed live in this browser — ${formatComputeTime(props.totalComputeMs, props.timingAvailable)}.`,
  );

  return h(
    'div',
    { style: 'margin:20px 0;padding:14px 16px;border:1px solid rgba(255,255,255,0.12);border-radius:6px;background:rgba(255,255,255,0.03);' },
    lines.map((line) =>
      h('div', { style: 'font-size:11px;color:#94a3b8;line-height:1.7;' }, line),
    ),
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

/** Everything loaded once per selection, independent of threshold mode —
 * S-S17-FRONTB-BATCH-2026-08-11-A (D2): the mode toggle recomputes from these
 * without refetching fixtures. */
interface LoadedSources {
  readonly earthStateSeries: readonly CanonicalState[];
  readonly ephemerisSpan: { readonly firstJd: number; readonly lastJd: number };
  readonly bodies: readonly CompareBodyInput[];
  readonly labels: ReadonlyMap<string, string>;
  /** A4c catalog facts (H, conditionCode) per bodyId. */
  readonly facts: ReadonlyMap<string, BodyFacts>;
  readonly tiers: ReadonlyMap<string, TierAssignment>;
  readonly vehicle: LaunchVehicle;
  /** DEC-17-5(a) runtime read of metadata.feasibleC3MaxKm2S2 — never a literal. */
  readonly absoluteKm2S2: number;
}

function ComparePage() {
  const [sources, setSources] = useState<LoadedSources | null>(null);
  const [data, setData] = useState<PageData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  // S20 Front E1, E-9: the rows whose withheld estimate is shown.
  const [shownEstimates, setShownEstimates] = useState<ReadonlySet<string>>(new Set());
  // DEC-17-8 UI clause: "mode toggle (relative Δ=5 | absolute 25), both
  // labeled with values". Session state only — the DEC does not require URL
  // persistence.
  const [thresholdMode, setThresholdMode] = useState<'relative' | 'absolute'>('relative');
  const [hideNearZeroC3, setHideNearZeroC3] = useState(false);
  const [busy, setBusy] = useState(false);
  // DEC-20-6 / SS9.11 item 6: the supported-windows filter is ON unless the
  // URL says `unsupported=show`. The control rewrites the URL in place and
  // recomputes; nothing is stored between visits.
  const [hideUnsupported, setHideUnsupported] = useState(() => parseHideUnsupported(window.location.search));
  const toggleHideUnsupported = useCallback(() => {
    const next = !hideUnsupported;
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${withHideUnsupported(window.location.search, next)}${window.location.hash}`,
    );
    setHideUnsupported(next);
  }, [hideUnsupported]);

  const requestedBodyIds = useMemo(() => parseCompareBodies(window.location.search), []);

  // Load fixtures + catalog + screen cache once per selection.
  useEffect(() => {
    let cancelled = false;
    if (requestedBodyIds.length === 0) {
      return () => { cancelled = true; };
    }
    setSelectedBodySet(requestedBodyIds);

    void Promise.all([
      fetch(HORIZONS_FIXTURE_URL).then(async (response) => {
        if (!response.ok) {
          throw new Error(`Failed to load ephemeris fixture: ${response.status}`);
        }
        return ingestSlice2Fixture((await response.json()) as HorizonsFixture);
      }),
      loadSlice9NeaCatalogFixture(),
      loadLambertScreenCacheAsync(),
      loadTierAssignments(),
    ])
      .then(([horizonsStates, catalog, screenCache, tierAssignments]) => {
        if (cancelled) {
          return;
        }
        const earthSamples = horizonsStates.earth;
        const earthStateSeries: readonly CanonicalState[] = earthSamples.map((s) => s.state);
        const firstJd = tdbSecondsToJd(earthSamples[0].state.tdbSeconds);
        const lastJd = tdbSecondsToJd(earthSamples[earthSamples.length - 1].state.tdbSeconds);

        const labels = new Map<string, string>();
        const facts = new Map<string, BodyFacts>();
        const tiers = new Map<string, TierAssignment>();
        const bodies: CompareBodyInput[] = [];
        const missing: string[] = [];
        for (const bodyId of requestedBodyIds) {
          // S18 Item 2: the 22d4fa7 rule (bodyId, then designation), shared with
          // the porkchop page so the two entries accept the same forms.
          const body = resolveSlice9CatalogBody(catalog, bodyId);
          if (!body) {
            missing.push(bodyId);
            continue;
          }
          labels.set(body.bodyId, body.name || body.designation || body.bodyId);
          facts.set(body.bodyId, { H: body.H, conditionCode: body.conditionCode });
          const tier = tierAssignments.get(body.designation);
          if (!tier) {
            throw new Error(`No fidelity tier assignment for ${body.designation}`);
          }
          tiers.set(body.bodyId, tier);
          const supportBoundary = supportBoundaryFor(tier);
          bodies.push({
            bodyId: body.bodyId,
            bodyElements: body.elements,
            ...(supportBoundary === undefined ? {} : { supportBoundary }),
            bodyMetadata: { tier: tier.tier },
          });
        }
        if (bodies.length === 0) {
          throw new Error(
            `None of the requested bodies are in the catalog: ${missing.join(', ')}`,
          );
        }

        setSources({
          earthStateSeries,
          ephemerisSpan: { firstJd, lastJd },
          bodies,
          labels,
          facts,
          tiers,
          vehicle: LAUNCH_VEHICLES[0],
          absoluteKm2S2: screenCache.metadata.feasibleC3MaxKm2S2,
        });
      })
      .catch((nextError: Error) => {
        if (!cancelled) {
          setError(nextError.message);
        }
      });

    return () => { cancelled = true; };
  }, [requestedBodyIds]);

  // Compute (and on toggle, recompute) from the loaded sources. The
  // setTimeout(0) lets the busy state paint before computeCompareData's
  // synchronous N-grid pass (~1.4 s at N=5) blocks the main thread.
  useEffect(() => {
    if (sources === null) {
      return undefined;
    }
    let cancelled = false;
    setBusy(true);
    const timer = window.setTimeout(() => {
      try {
        const results = computeCompareData(
          sources.bodies,
          {
            depStartJdTdb: utcMidnightToJdTdb(DEPARTURE_WINDOW_START_UTC),
            depEndJdTdb: utcMidnightToJdTdb(DEPARTURE_WINDOW_END_UTC),
            nDep: N_DEP,
            nTof: N_TOF,
            tofMinDays: TOF_MIN_DAYS,
            tofMaxDays: TOF_MAX_DAYS,
            M: 0,
            thresholdMode,
            deltaKm2S2: DELTA_KM2S2,
            absoluteKm2S2: sources.absoluteKm2S2,
            bMinCells: B_MIN_CELLS,
            earthSpanJdTdb: {
              firstSample: sources.ephemerisSpan.firstJd,
              lastSample: sources.ephemerisSpan.lastJd,
            },
            vehicle: sources.vehicle,
            dvBudget: REFERENCE_DV_BUDGET,
            hideUnsupported,
            // SS9.11 item 4: the paired return is computed per body (M = 0 only) and
            // carried on the result; Front D renders it. Nothing on this page reads it yet.
            pairedReturn: {
              nDep: PAIRED_RETURN_N_DEP,
              nTof: PAIRED_RETURN_N_TOF,
              earthMaxTdbSeconds: sources.earthStateSeries[sources.earthStateSeries.length - 1].tdbSeconds,
            },
          },
          {
            getEarthStateAtTdbSeconds: (tdbSeconds) =>
              interpolateBodyStateSeries('earth', sources.earthStateSeries, tdbSeconds),
            propagateTargetStateAtTdbSeconds: (bodyElements, tdbSeconds) =>
              propagateKeplerianStateVectors(bodyElements, tdbSeconds),
            nowMs: () => performance.now(),
          },
        );
        if (cancelled) {
          return;
        }
        const totalComputeMs = results.reduce(
          (sum, result) => sum + (result.ok ? result.grid.computeMs : 0),
          0,
        );
        const successfulResults = results.filter((result): result is CompareBodyOk => result.ok);
        // S20 Front E1 (\u00a79.23 E1-16b): the E-9 estimates a reader revealed belong to the rows
        // they were revealed on. New rows (a new vehicle, a filter flip or a mode change) hide them again.
        setShownEstimates(new Set());
        setData({
          results,
          labels: sources.labels,
          facts: sources.facts,
          tiers: sources.tiers,
          vehicleName: `${sources.vehicle.name} — ${sources.vehicle.config}`,
          vehicle: sources.vehicle,
          ephemerisSpan: sources.ephemerisSpan,
          totalComputeMs,
          timingAvailable:
            successfulResults.length > 0 && successfulResults.every((result) => result.grid.computeMs > 0),
          hideUnsupported,
        });
      } catch (computeError) {
        if (!cancelled) {
          setError((computeError as Error).message);
        }
      } finally {
        if (!cancelled) {
          setBusy(false);
        }
      }
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sources, thresholdMode, hideUnsupported]);

  const pageStyle = 'max-width:1200px;margin:0 auto;padding:32px 24px 64px;color:#eef2ff;font-family:system-ui,-apple-system,sans-serif;';

  if (requestedBodyIds.length === 0) {
    return h('div', { style: pageStyle }, [
      h('h1', { style: 'font-size:22px;margin:0 0 12px;' }, 'Compare departure targets'),
      h('p', { style: 'color:#94a3b8;font-size:14px;line-height:1.7;max-width:60ch;' },
        `Add up to ${COMPARE_BODIES_CAP} bodies to the address bar to compare them, for example ?bodies=433,163693,99942`),
    ]);
  }

  if (error !== null) {
    return h('div', { style: pageStyle }, [
      h('h1', { style: 'font-size:22px;margin:0 0 12px;' }, 'Compare departure targets'),
      h('p', { style: 'color:#fca5a5;font-size:14px;line-height:1.7;' }, error),
    ]);
  }

  if (data === null) {
    return h('div', { style: pageStyle }, [
      h('h1', { style: 'font-size:22px;margin:0 0 12px;' }, 'Compare departure targets'),
      h('p', { style: 'color:#94a3b8;font-size:14px;' },
        `Computing ${requestedBodyIds.length} departure grids…`),
    ]);
  }

  // A body with no practical window sorts last and is never ranked by its
  // global minimum; refusals sort after that.
  const ordered = [...data.results].sort((a, b) => {
    const rank = (r: CompareBodyResult): number =>
      !r.ok ? 2 : r.segmentation.bestPractical === null ? 1 : 0;
    const rankDelta = rank(a) - rank(b);
    if (rankDelta !== 0) {
      return rankDelta;
    }
    if (a.ok && b.ok && a.segmentation.bestPractical && b.segmentation.bestPractical) {
      return a.segmentation.bestPractical.c3 - b.segmentation.bestPractical.c3;
    }
    return 0;
  });

  // From data, not the checkbox: this describes the rows on screen.
  const filterRemovesCells = data.results.some((result) => {
    if (isRefusal(result)) {
      return false;
    }
    const boundary = supportBoundaryFor(data.tiers.get(result.bodyId));
    return boundary !== undefined && filterRemovesSolvedCells(result.grid.cells, boundary);
  });
  const firstOk = data.results.find((result) => result.ok);
  const echo = firstOk && firstOk.ok ? firstOk.echo : null;
  // DEC-17-3 dominance verdicts, N<=5 — cheap enough to recompute per render.
  const dominance = computeDominance(data.results, data.tiers);
  const nearZeroC3HiddenCount = data.results.reduce(
    (count, result) =>
      !result.ok
        ? count
        : count +
          (result.echo.liveMinNearZeroC3Degenerate ? 1 : 0) +
          (result.echo.bestPracticalNearZeroC3Degenerate ? 1 : 0),
    0,
  );

  const headers = compareTableHeaders();

  // S-S17-FRONTB-BATCH-2026-08-11-A (D2): DEC-17-8 mode toggle, both options
  // labeled with their values. Δ is the injected segmentation parameter; the
  // absolute value is the DEC-17-5(a) runtime metadata read — never a literal.
  const modeButton = (
    mode: 'relative' | 'absolute',
    labelText: string,
  ) =>
    h(
      'button',
      {
        onClick: () => {
          if (!busy && thresholdMode !== mode) {
            setThresholdMode(mode);
          }
        },
        disabled: busy,
        style:
          'font-size:12px;padding:6px 12px;border-radius:6px;cursor:' +
          (busy ? 'wait' : 'pointer') +
          ';border:1px solid ' +
          (thresholdMode === mode ? 'rgba(125,211,252,0.7)' : 'rgba(255,255,255,0.2)') +
          ';background:' +
          (thresholdMode === mode ? 'rgba(125,211,252,0.12)' : 'transparent') +
          ';color:' +
          (thresholdMode === mode ? '#7dd3fc' : '#cbd5e1') +
          ';',
      },
      labelText,
    );

  return h('div', { style: pageStyle }, [
    h('h1', { style: 'font-size:22px;margin:0 0 6px;' }, 'Compare departure targets'),
    h('p', { style: 'color:#94a3b8;font-size:13px;line-height:1.7;margin:0 0 18px;max-width:70ch;' },
      'Every \u0394V and C3 figure below is computed live from the grids shown. Two inputs are published constants, labelled where they appear: the screening threshold and the launch-vehicle performance curve. A target with no practical window is a real answer, not a missing one.'),

    h('div', { style: 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 16px;' }, [
      h('span', { style: 'font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#94a3b8;font-weight:600;' }, 'Window threshold'),
      modeButton('relative', `Relative — Δ = ${DELTA_KM2S2} km²/s² above each body's own floor`),
      modeButton(
        'absolute',
        `Absolute — ${sources ? formatC3WithUnits(sources.absoluteKm2S2) : ''} shared screening boundary`,
      ),
      busy
        ? h('span', { style: 'font-size:12px;color:#94a3b8;' }, 'Recomputing every grid…')
        : null,
    ]),
    h(
      'label',
      { style: 'display:flex;align-items:center;gap:8px;margin:-6px 0 16px;font-size:12px;color:#cbd5e1;cursor:pointer;' },
      h('input', {
        type: 'checkbox',
        id: 'compare-hide-near-zero-c3',
        name: 'compare-hide-near-zero-c3',
        checked: hideNearZeroC3,
        onInput: () => setHideNearZeroC3((current) => !current),
      }),
      'Hide near-zero-C3 windows',
    ),
    // G-5 fix (S20_FRONT_C_FIX_ROUND2_2026-12-03): a PERSISTENT, always-visible
    // toggle for the supported-windows filter (DEC-20-6), reusing the checkbox
    // idiom already established on this page (the near-zero-C3 control above) —
    // not a one-shot button that disappears once clicked. Per-row controls
    // (hiddenNotice/shownNotice/noSupportedNotice/allUnsupportedNotice in
    // renderOkRow) render conditionally on each body's own hiddenWindowCount and
    // can all be absent at once (a body with hiddenWindowCount === 0 renders none
    // of them in either filter state) — this control is the one UI path back to
    // "on" that always exists, regardless of what any individual row shows.
    h(
      'label',
      { style: 'display:flex;align-items:center;gap:8px;margin:-6px 0 16px;font-size:12px;color:#cbd5e1;cursor:pointer;' },
      h('input', {
        type: 'checkbox',
        id: 'compare-hide-unsupported',
        name: 'compare-hide-unsupported',
        checked: hideUnsupported,
        onInput: toggleHideUnsupported,
      }),
      HIDE_UNSUPPORTED_CHECKBOX_LABEL,
    ),

    renderCompareTable(
      headers,
      ordered.flatMap((result) => {
        const label = data.labels.get(result.bodyId) ?? result.bodyId;
        const isExpanded = expanded.has(result.bodyId);
        const onToggle = () => {
          const next = new Set(expanded);
          if (next.has(result.bodyId)) {
            next.delete(result.bodyId);
          } else {
            next.add(result.bodyId);
          }
          setExpanded(next);
        };
        const rows = [
          isRefusal(result)
            ? renderRefusalRow(result, label, dominance.get(result.bodyId), data.facts.get(result.bodyId), data.tiers.get(result.bodyId))
            : renderOkRow(
                result,
                label,
                data.vehicleName,
                isExpanded,
                onToggle,
                dominance.get(result.bodyId),
                data.facts.get(result.bodyId),
                data.tiers.get(result.bodyId),
                hideNearZeroC3,
                nearZeroC3HiddenCount,
                data.vehicle,
                { hideUnsupported: data.hideUnsupported, onToggle: toggleHideUnsupported },
                {
                  shown: shownEstimates.has(result.bodyId),
                  onToggle: () => {
                    const next = new Set(shownEstimates);
                    if (next.has(result.bodyId)) {
                      next.delete(result.bodyId);
                    } else {
                      next.add(result.bodyId);
                    }
                    setShownEstimates(next);
                  },
                },
              ),
        ];
        if (isExpanded && result.ok) {
          rows.push(h('tr', { key: `${result.bodyId}-grid` },
            h('td', { colSpan: 10, style: 'padding:4px 12px 18px;border-bottom:1px solid rgba(255,255,255,0.08);' }, [
              h(PorkchopThumbnail, { cells: result.grid.cells }),
              h('span', { style: NOTE_STYLE },
                `Departure date left to right, transfer time bottom to top. Colour is departure energy on one scale shared by every target on this page, so panels are directly comparable.`),
            ])));
        }
        return rows;
      }),
      busy,
    ),

    h(MethodBadge, {
      echo,
      ephemerisSpan: data.ephemerisSpan,
      vehicleName: data.vehicleName,
      totalComputeMs: data.totalComputeMs,
      timingAvailable: data.timingAvailable,
      thresholdMode,
      hideUnsupported: data.hideUnsupported,
      filterRemovesCells,
    }),
  ]);
}

const mount = document.getElementById('app');

if (!(mount instanceof HTMLElement)) {
  throw new Error('V2 Compare mount point "#app" was not found');
}

render(h(ComparePage, null), mount);

import { h, render } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ingestSlice2Fixture, type HorizonsFixture } from '../../boundary/horizons.js';
import { C3_GRID_SAMPLING_DISCLOSURE, formatJdC3GridLabel } from '../../boundary/c3-grid.js';
import type { AsteroidOrbitalElements } from '../../core/constants/asteroids.js';
import {
  CAPE_CANAVERAL,
  LAUNCH_SITES,
  type FeasibilityClass,
  type LaunchSite,
} from '../../core/lambert/feasibility.js';
import {
  deliveredMassKg,
  DETERMINISTIC_MARGIN_FRACTION,
  deterministicMarginPolicy,
  isBeyondCurve,
  isInvalidInput,
  isNonFiniteC3,
  LAUNCH_VEHICLES,
  payloadAtC3,
  SCREENING_ISP_S,
  SPACECRAFT_STATIONKEEPING_MPS,
  type LaunchVehicle,
  type MissionMode,
  type PayloadAtC3Result,
  type SpacecraftDvBudget,
} from '../../porkchop/launch-vehicles.js';
import { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } from '../../core/units.js';
import { C3Value, type GridDescriptor } from '../design/components/C3Value.js';
import { FeasibilityBadge } from '../design/components/FeasibilityBadge.js';
import { NearZeroC3Badge } from '../design/components/NearZeroC3Badge.js';
import {
  isNearZeroC3Degenerate,
  NEAR_ZERO_C3_MASS_CAVEAT,
  nearZeroC3HiddenNotice,
} from '../../porkchop/near-zero-c3.js';
import { createPorkchopClient, type PorkchopClient } from '../../porkchop/porkchop-client.js';
import {
  buildDeltaVStack,
  DV_MARGIN_FRACTION,
  LEO_PARKING_RADIUS_KM,
  rendezvousDvFromVInf,
  STATIONKEEPING_DV_KMPS,
  type DeltaVStackBreakdown,
} from '../../porkchop/delta-v.js';
import {
  PorkchopView,
  type PorkchopPinnedReadout,
  type PorkchopViewportRect,
} from '../../porkchop/porkchop-view.js';
import { loadSlice9NeaCatalogFixture } from '../solar-system/loader.js';
import { resolveSlice9CatalogBody } from '../../boundary/resolve-catalog-body.js';
import type { Slice9AnchorSource } from '../../boundary/slice9-nea-catalog.js';
import { displayBodyLabel } from '../../boundary/display-body-label.js';
import { loadTierAssignments, type TierAssignment } from '../../boundary/tier-assignments.js';
import { fullTierDisclosure, L1_CRITERION, L2_UNMEASURED_DISCLOSURE, legendLineFor } from '../../porkchop/tier-disclosure.js';
import { supportBoundaryFor } from '../../porkchop/support-boundary.js';
import {
  checkEligibility,
  eligibilityStatusLines,
  isFailing,
  notAValidTargetReason,
  type Eligibility,
} from '../../porkchop/eligibility.js';
import {
  AMBER_MASS_CAVEAT,
  el5Estimate,
  HIDE_ESTIMATE_CONTROL,
  RED_LAUNCH_GEOMETRY_HEADLINE,
  SHOW_ESTIMATE_CONTROL,
} from '../../porkchop/eligibility-copy.js';
import {
  createPairedReturnController,
  resolvePairedReturn,
  type PairedReturnController,
  type PairedReturnState,
} from '../../porkchop/paired-return-controller.js';
import { parseHideUnsupported, withHideUnsupported } from '../../porkchop/compare-url.js';
import { PORKCHOP_DEPARTURE_END_UTC, PORKCHOP_DEPARTURE_START_UTC } from '../../porkchop/grid-span.js';
import {
  Fk3GuidedTour,
  hasSeenFk3Tour,
  markFk3TourSeen,
  type Fk3TourStep,
  type Fk3TourVariant,
  type TourAnchorRect,
} from './fk3-guided-tour.js';
import { ValidationCard } from './validation-card.js';
import { ReturnLegPanel } from './return-leg-panel.js';
import {
  RETURN_BURN_NONE_CONVERGED,
  RETURN_BURN_NOT_PROPAGATABLE,
  RETURN_BURN_NO_SUPPORTED,
  RETURN_LEG_COMPUTING,
  returnBurnAllEarthSpanText,
  returnLegErrorText,
} from '../../porkchop/return-leg-copy.js';
import {
  E11_NO_LAMBERT_SOLUTION,
  E1_DEPARTURE_LABEL,
  E3_ENTRY_CONTROL_LABEL,
  E7_NO_DURATION_NOTE,
  e10NoEarthPositions,
  e12NotPropagatable,
  e2DepartureAssumption,
  e4NotComputed,
  e6FilterNote,
  e8MassEstimate,
  e8TotalEstimate,
} from '../../porkchop/sample-return-copy.js';
import { pairedBurns, readSampleReturn, type SampleReturn } from '../../porkchop/sample-return.js';
import { formatJdTdb, formatTdbSecondsIsoMinute } from '../../porkchop/format-jd.js';
import { RL1_CARD_HEADING, RL2_GREEN_GEOMETRY_BADGE, RL4_DEMO_SCENARIO } from '../../porkchop/relabel-copy.js';
import { installGlobalFocusStyle } from '../design/global-style.js';

installGlobalFocusStyle();

const mount = document.getElementById('app');

if (!(mount instanceof HTMLElement)) {
  throw new Error('V2 Porkchop mount point "#app" was not found');
}

// OQ-13-3 showcase body (measured recon, 2026-07-03): 2020 FK3's globally cheapest
// cell (C3=0.72, dep 2026-12-26) is RED at DLA +82.4° — the naive best deal in the
// grid is infeasible. Id copied verbatim from the catalog key (embedded space).
const DEFAULT_BODY_ID = 'asteroid-2020 FK3';
// Recognizable numbered comparison, one click away (Hudson's option-3 call).
const APOPHIS_BODY_ID = 'asteroid-99942';
const HORIZONS_FIXTURE_URL = new URL(
  '../../data/horizons-inner-solar-system-2026-2040.json',
  import.meta.url,
);
const ABOUT_ROUTE = '../about/';
const FK3_TOUR_REPLAY_SESSION_KEY = 'aster.fk3TourReplay';

const PAGE_STYLE = [
  'width:100%',
  'height:100%',
  'display:flex',
  'background:#03050b',
  'color:#eef2ff',
  'font-family:system-ui,-apple-system,sans-serif',
].join(';');

const SIDEBAR_STYLE = [
  'width:320px',
  'flex-shrink:0',
  'border-right:1px solid rgba(255,255,255,0.1)',
  'background:rgba(255,255,255,0.03)',
  'padding:24px 20px',
  'box-sizing:border-box',
  'overflow:auto',
].join(';');

/**
 * The label and value columns of the sidebar's two grids (\u00a79.27 item 2.1). A label wraps at half
 * the grid, so a long one cannot push the values past their panel's edge.
 */
const SIDEBAR_GRID_COLUMNS = 'grid-template-columns:fit-content(50%) minmax(0,1fr);overflow-wrap:anywhere;';

const MAIN_STYLE = [
  'flex:1',
  'min-width:0',
  'height:100%',
  'overflow:auto',
].join(';');

interface PageState {
  readonly bodyId: string;
  readonly bodyLabel: string;
  readonly bodyElements: AsteroidOrbitalElements;
  /** D-13's provenance (SS9.15 item 2.3, SS9.16): the catalog's per-body anchor source and re-anchor epoch. */
  readonly anchorSource: Slice9AnchorSource;
  readonly reanchorEpochTdbJd: number | null;
  readonly client: PorkchopClient;
  /** The Earth series' last sample, TDB seconds since J2000: the paired return's Earth-span limit (DEC-20-3). */
  readonly earthMaxTdbSeconds: number;
  /** S18 Item 5: the body's fidelity tier from the committed artifact; null if absent. */
  readonly tier: TierAssignment | null;
}

interface StackState {
  readonly readout: PorkchopPinnedReadout;
  readonly breakdown: DeltaVStackBreakdown;
  readonly vInfArrKmps: number;
}

// Mission cost card state (Slice 13 DEC-13-4). No injection field by construction:
// injection is embodied in payload-at-C3 (the launch vehicle already did it).
interface CostCardState {
  readonly readout: PorkchopPinnedReadout;
  readonly c3: number;
  readonly band: FeasibilityClass;
  readonly payload: PayloadAtC3Result;
  readonly rendezvousMps: number;
  readonly stationkeepingMps: number;
  readonly departureMps: number; // 0 in one-way mode, and in sample return with no paired return
  readonly entryControlMps: number; // SS9.21 E-R3; 0 as departureMps
  /** Sample return with no paired return to price: departure, margin and mass are not shown. */
  readonly returnMissing: boolean;
  readonly marginMps: number; // DEC-13-6: 5% of deterministic maneuver lines only
  readonly marginBaseText: string;
  readonly deliveredKg: number | null; // null = beyond published curve OR invalid input
  /** True when deliveredMassKg rejected the inputs (INVALID_INPUT) — renders an
   *  em-dash + "invalid cell data", never the beyond-curve copy (audit MED-2). */
  readonly invalidInput: boolean;
  /** S20 Front E1: the one eligibility check for this cell, vehicle and site (\u00a79.22 item 6). */
  readonly eligibility: Eligibility;
  /** EL-1 to EL-3 for a failing orbit or pairing, orbit first; empty when neither fails. */
  readonly statusLines: readonly string[];
}

/** The card's launch-geometry badge. The green band reads RL-2; `other` labels AMBER and RED. */
function geometryBadge(band: Exclude<FeasibilityClass, null>, other: string) {
  return FeasibilityBadge({ label: band === 'GREEN' ? RL2_GREEN_GEOMETRY_BADGE : other, tone: band });
}

/** S20 Front E1: EL-1 to EL-3, orbit first, each once (eligibility.ts eligibilityStatusLines). */
function EligibilityStatusLines({ lines }: { readonly lines: readonly string[] }) {
  return lines.length === 0
    ? null
    : h(
        'div',
        { 'data-eligibility': 'status', style: 'margin-top:6px;' },
        lines.map((line) =>
          h('div', { key: line, style: 'font-size:12px;color:#fbbf24;line-height:1.5;margin-top:4px;' }, line),
        ),
      );
}

const SAMPLE_RETURN_REASON_STYLE = 'display:block;font-size:11px;color:#fbbf24;line-height:1.5;margin-top:2px;';
const INLINE_CONTROL_STYLE = 'background:none;border:none;padding:0;color:#7dd3fc;text-decoration:underline;cursor:pointer;font:inherit;';
const DASH = '\u2014';

/** SS9.21 E-4 and E-5: why a sample-return burn is not shown. Nothing when a return is selected. */
function SampleReturnReason({ sample, onTurnOffFilter }: { readonly sample: SampleReturn | null; readonly onTurnOffFilter: () => void }) {
  if (sample === null || sample.kind === 'selected') {
    return null;
  }
  const text = (() => {
    switch (sample.kind) {
      case 'computing':
        return RETURN_LEG_COMPUTING;
      case 'error':
        return returnLegErrorText(sample.message);
      case 'no-supported':
        return e4NotComputed(RETURN_BURN_NO_SUPPORTED.text);
      case 'all-earth-span':
        return e4NotComputed(returnBurnAllEarthSpanText(formatTdbSecondsIsoMinute(sample.earthMaxTdbSeconds)));
      case 'none-converged':
        return e4NotComputed(RETURN_BURN_NONE_CONVERGED);
      case 'not-propagatable':
        return e4NotComputed(RETURN_BURN_NOT_PROPAGATABLE);
    }
  })();
  return h(
    'span',
    { 'data-sample-return': 'reason', style: SAMPLE_RETURN_REASON_STYLE },
    text,
    sample.kind === 'no-supported'
      ? h(
          'button',
          { type: 'button', 'data-sample-return': 'turn-off-filter', style: INLINE_CONTROL_STYLE, onClick: onTurnOffFilter },
          RETURN_BURN_NO_SUPPORTED.control,
        )
      : null,
  );
}

/** SS9.21 E-R1.2: where no estimate exists, what would find the answer (E-10 to E-12). */
function noEstimateLine(sample: SampleReturn | null): string | null {
  switch (sample?.kind) {
    case 'all-earth-span':
      return e10NoEarthPositions(formatTdbSecondsIsoMinute(sample.earthMaxTdbSeconds));
    case 'none-converged':
      return E11_NO_LAMBERT_SOLUTION;
    case 'not-propagatable':
      return e12NotPropagatable(sample.message);
    default:
      return null;
  }
}

/** SS9.21 E-R1.1: the filter-off paired return's total and mass, as E-8 states them. */
interface ReturnEstimate {
  readonly total: string;
  /** Null where the card can state no mass: RED, or beyond the published curve. */
  readonly mass: string | null;
}

/**
 * The line under the headline in sample-return mode when no return is selected: the reason,
 * then either what would find the answer or the estimate behind E-9. Showing the estimate
 * changes nothing else: the filter, the panel and the selection stay as they are.
 */
function SampleReturnNotes({
  sample,
  estimate,
  amber,
  showEstimate,
  onToggle,
  onTurnOffFilter,
}: {
  readonly sample: SampleReturn | null;
  readonly estimate: ReturnEstimate | null;
  readonly amber: boolean;
  readonly showEstimate: boolean;
  readonly onToggle: () => void;
  readonly onTurnOffFilter: () => void;
}) {
  if (sample === null || sample.kind === 'selected') {
    return null;
  }
  const noEstimate = noEstimateLine(sample);
  return h(
    'div',
    { key: 'card-sample-return', 'data-sample-return': 'headline', style: 'font-size:12px;color:#cbd5e1;line-height:1.5;margin:-4px 0 10px;' },
    SampleReturnReason({ sample, onTurnOffFilter }),
    noEstimate === null ? null : h('div', { 'data-sample-return': 'no-estimate', style: 'margin-top:4px;' }, noEstimate),
    estimate === null
      ? null
      : h(
          'div',
          { style: 'margin-top:6px;' },
          h(
            'button',
            { type: 'button', 'data-eligibility': 'estimate-control', style: INLINE_CONTROL_STYLE, onClick: onToggle },
            showEstimate ? HIDE_ESTIMATE_CONTROL : SHOW_ESTIMATE_CONTROL,
          ),
          showEstimate
            ? h('div', { 'data-sample-return': 'estimate-total', style: 'margin-top:4px;' }, estimate.total)
            : null,
          showEstimate && estimate.mass !== null
            ? h('div', { 'data-sample-return': 'estimate-mass', style: 'margin-top:4px;' }, estimate.mass)
            : null,
          // \u00a79.23 E1-16a's rule: a revealed mass keeps the AMBER caveat.
          showEstimate && estimate.mass !== null && amber
            ? h('div', { 'data-eligibility': 'amber-caveat', style: 'font-size:11px;color:#fbbf24;line-height:1.45;margin-top:6px;' }, AMBER_MASS_CAVEAT)
            : null,
        ),
  );
}

/** E-9: shows or hides what an eligibility failure withholds. */
function EstimateControl({ showEstimate, onToggle }: { readonly showEstimate: boolean; readonly onToggle: () => void }) {
  return h(
    'button',
    { type: 'button', 'data-eligibility': 'estimate-control', style: INLINE_CONTROL_STYLE, onClick: onToggle },
    showEstimate ? HIDE_ESTIMATE_CONTROL : SHOW_ESTIMATE_CONTROL,
  );
}

/**
 * The line under the card's headline. In sample return the headline is the mass left at Earth
 * entry, not a mass delivered to the body (\u00a79.27 item 2.9, T9).
 */
function cardHeadlineSubline(mode: MissionMode, bodyLabel: string): string {
  return mode === 'sample-return' ? `at Earth entry, after the round trip to ${bodyLabel}` : `delivered to ${bodyLabel}`;
}

/**
 * S20 Front E1 (\u00a79.22 items 6.3 and 6.4): an unsupported orbit or an unverified pairing gets no
 * headline mass. The status line says why; the computed mass waits behind the E-9 control,
 * labelled EL-5. The control is also offered with no computed mass (beyond the curve, invalid
 * input) when the stack holds a withheld total (\u00a79.26 item 2.1).
 */
function WithheldMassHeadline({
  state,
  subline,
  totalOffered,
  showEstimate,
  onToggle,
}: {
  readonly state: CostCardState;
  readonly subline: string;
  /** True when the stack holds a total that this control reveals. */
  readonly totalOffered: boolean;
  readonly showEstimate: boolean;
  readonly onToggle: () => void;
}) {
  return h(
    'div',
    { key: 'card-headline', 'data-eligibility': 'withheld', style: 'margin:6px 0 10px;' },
    h('div', { style: 'font-size:22px;font-weight:700;color:#93a4bf;line-height:1.3;' }, '\u2014'),
    h(
      'div',
      { style: 'display:flex;align-items:center;gap:8px;font-size:12px;color:#cbd5e1;margin-top:4px;' },
      subline,
      state.band === null
        ? null
        : geometryBadge(state.band, `${state.band} \u00B7 launch geometry`),
    ),
    EligibilityStatusLines({ lines: state.statusLines }),
    state.deliveredKg === null && !totalOffered
      ? null
      : h(
          'div',
          { style: 'font-size:12px;color:#cbd5e1;line-height:1.5;margin-top:6px;' },
          EstimateControl({ showEstimate, onToggle }),
          showEstimate && state.deliveredKg !== null
            ? h('div', { 'data-eligibility': 'estimate', style: 'margin-top:4px;' }, el5Estimate(formatKg(state.deliveredKg)))
            : null,
          // S20 Front E1 (\u00a79.23 E1-16a): the revealed estimate is the same mass the card's AMBER
          // caveat is about, so it keeps that caveat on an AMBER cell.
          showEstimate && state.deliveredKg !== null && state.band === 'AMBER'
            ? h('div', { 'data-eligibility': 'amber-caveat', style: 'font-size:11px;color:#fbbf24;line-height:1.45;margin-top:6px;' }, AMBER_MASS_CAVEAT)
            : null,
        ),
  );
}

const MISSION_MODE_LABELS: Record<MissionMode, string> = {
  'one-way': 'One-way rendezvous',
  'sample-return': 'Sample return',
};

const CARD_PICKER_SELECT_STYLE =
  'width:100%;box-sizing:border-box;border:1px solid rgba(255,255,255,0.18);border-radius:6px;background:#0b1220;color:#eef2ff;padding:7px 8px;font:inherit;';
const CARD_PICKER_LABEL_STYLE =
  'font-size:11px;color:#93a4bf;text-transform:uppercase;letter-spacing:0.08em;';
const CARD_DISCLOSURE_STYLE =
  'margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);font-size:11px;line-height:1.55;color:#9fb0c8;';
const DETERMINISTIC_MARGIN_PERCENT = (DETERMINISTIC_MARGIN_FRACTION * 100).toFixed(0);
const STACK_MARGIN_PERCENT = (DV_MARGIN_FRACTION * 100).toFixed(0);
const SPACECRAFT_STATIONKEEPING_DISPLAY_MPS = SPACECRAFT_STATIONKEEPING_MPS.toFixed(0);

const vehicleKey = (vehicle: LaunchVehicle): string => `${vehicle.name} — ${vehicle.config}`;

function jdTdbToUtcDateString(jdTdb: number): string {
  const tdbSecondsSinceJ2000 = (jdTdb - J2000_TDB_JULIAN_DATE) * SECONDS_PER_DAY;
  const utcMillis = (tdbSecondsSinceJ2000 - 69.184 + 946_728_000) * 1000;
  return new Date(utcMillis).toISOString().slice(0, 10);
}

function formatKg(valueKg: number): string {
  // Floor sub-half-kilogram results (including exp() underflow to exact 0) at
  // "< 1 kg" — a confident "0 kg" headline overstates the precision (audit L-e).
  // Payload-at-C3 values are always >= the smallest anchor (120 kg), so only the
  // delivered-mass headline can reach this branch.
  if (valueKg < 0.5) {
    return '< 1 kg';
  }
  return `${Math.round(valueKg).toLocaleString('en-US')} kg`;
}

function formatMps(valueMps: number): string {
  return `${Math.round(valueMps).toLocaleString('en-US')} m/s`;
}

function utcMidnightToJdTdb(utcDate: string): number {
  const utcMillis = Date.parse(`${utcDate}T00:00:00Z`);
  if (!Number.isFinite(utcMillis)) {
    throw new Error(`Invalid UTC date '${utcDate}'`);
  }
  const utcSecondsSinceUnix = utcMillis / 1000;
  const unixToJ2000Seconds = 946_728_000;
  const tdbMinusUtcSeconds = 69.184;
  const tdbSecondsSinceJ2000 = utcSecondsSinceUnix - unixToJ2000Seconds + tdbMinusUtcSeconds;
  return J2000_TDB_JULIAN_DATE + tdbSecondsSinceJ2000 / SECONDS_PER_DAY;
}

export const GRID_PARAMS = {
  depStartJD: utcMidnightToJdTdb(PORKCHOP_DEPARTURE_START_UTC),
  depEndJD: utcMidnightToJdTdb(PORKCHOP_DEPARTURE_END_UTC),
  tofMinDays: 182.5,
  tofMaxDays: 1826.25,
  nDep: 200,
  nTof: 100,
} as const;
const PORKCHOP_GRID_LABEL = formatJdC3GridLabel(GRID_PARAMS);
const PORKCHOP_C3_GRID_DESCRIPTOR: GridDescriptor = {
  spanStartUtc: PORKCHOP_DEPARTURE_START_UTC,
  spanEndUtc: PORKCHOP_DEPARTURE_END_UTC,
  nDep: GRID_PARAMS.nDep,
  nTof: GRID_PARAMS.nTof,
  departureStepLabel: `${(GRID_PARAMS.depEndJD - GRID_PARAMS.depStartJD) / (GRID_PARAMS.nDep - 1)} d`,
  tofStepLabel: `${(GRID_PARAMS.tofMaxDays - GRID_PARAMS.tofMinDays) / (GRID_PARAMS.nTof - 1)} d`,
};
export const PORKCHOP_DEPARTURE_SPAN_LABEL = `${jdTdbToUtcDateString(GRID_PARAMS.depStartJD)}–${jdTdbToUtcDateString(GRID_PARAMS.depEndJD)}`;

/**
 * S18 Item 5 (DEC-18-8): the body's full fidelity-tier disclosure, visible on
 * the page near the title — not hover-only. L1 also states the criterion, and
 * because that names 10^6 km it carries the threshold provenance with it.
 */
function renderTierDisclosure(tier: TierAssignment | null) {
  if (tier === null) {
    return h(
      'div',
      { style: 'font-size:12px;color:#fca5a5;margin-bottom:12px;' },
      'Fidelity tier: this body is not in the committed tier artifact.',
    );
  }
  const color = tier.tier === 'L0' ? '#fca5a5' : tier.tier === 'L1' ? '#fcd34d' : '#93c5fd';
  const sentence = fullTierDisclosure(tier) ?? legendLineFor(tier.tier);
  return h(
    'section',
    {
      style: `border:1px solid ${color}55;border-left:3px solid ${color};border-radius:8px;padding:10px 12px;margin-bottom:14px;background:rgba(255,255,255,0.03);`,
    },
    h(
      'div',
      { style: `font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:${color};margin-bottom:4px;` },
      `Fidelity tier ${tier.tier}`,
    ),
    h('div', { style: 'font-size:12px;line-height:1.6;color:#e2e8f0;' }, sentence),
    tier.tier === 'L1'
      ? h('div', { style: 'font-size:11px;line-height:1.6;color:#94a3b8;margin-top:6px;' }, L1_CRITERION)
      : null,
  );
}

function resolveRequestedBodyId(): string {
  const params = new URLSearchParams(location.search);
  return params.get('body') || DEFAULT_BODY_ID;
}

function readReplayRequest(): boolean {
  try {
    return sessionStorage.getItem(FK3_TOUR_REPLAY_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function writeReplayRequest(): void {
  try {
    sessionStorage.setItem(FK3_TOUR_REPLAY_SESSION_KEY, '1');
  } catch {
    // sessionStorage unavailable; same-page replay still uses state.
  }
}

function clearReplayRequest(): void {
  try {
    sessionStorage.removeItem(FK3_TOUR_REPLAY_SESSION_KEY);
  } catch {
    // sessionStorage unavailable; nothing to clear.
  }
}

function readoutMatchesCell(
  readout: PorkchopPinnedReadout | null,
  target: PorkchopPinnedReadout | null,
): boolean {
  if (readout === null || target === null || readout.c3 === null || target.c3 === null) {
    return false;
  }
  return (
    Math.abs(readout.depJD - target.depJD) < 1e-9 &&
    Math.abs(readout.tofDays - target.tofDays) < 1e-9 &&
    Math.abs(readout.c3 - target.c3) < 1e-9
  );
}

function toTourAnchorRect(rect: PorkchopViewportRect | DOMRect): TourAnchorRect {
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  };
}

function sameTourAnchorRect(left: TourAnchorRect | null, right: TourAnchorRect | null): boolean {
  if (left === null || right === null) {
    return left === right;
  }
  return (
    Math.abs(left.left - right.left) < 0.5 &&
    Math.abs(left.top - right.top) < 0.5 &&
    Math.abs(left.width - right.width) < 0.5 &&
    Math.abs(left.height - right.height) < 0.5
  );
}

async function loadLongWindowEarthSeries() {
  const response = await fetch(HORIZONS_FIXTURE_URL);
  if (!response.ok) {
    throw new Error(
      `Failed to load long-window Horizons fixture: ${response.status} ${response.statusText}`,
    );
  }

  const fixture = (await response.json()) as HorizonsFixture;
  const horizonsStates = ingestSlice2Fixture(fixture);
  return horizonsStates.earth.map((sample) => sample.state);
}

function PorkchopDedicatedPage() {
  const costCardRef = useRef<HTMLElement | null>(null);
  const requestedBodyId = useMemo(() => resolveRequestedBodyId(), []);
  const [pageState, setPageState] = useState<PageState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pinnedReadout, setPinnedReadout] = useState<PorkchopPinnedReadout | null>(null);
  const [globalMinimumReadout, setGlobalMinimumReadout] = useState<PorkchopPinnedReadout | null>(null);
  const [showDlaContours, setShowDlaContours] = useState(true);
  const [hideNearZeroC3, setHideNearZeroC3] = useState(false);
  // DEC-20-6 / SS9.11 item 6: the supported-windows filter on the ranked readouts is ON
  // unless the URL says `unsupported=show`. The control rewrites the URL in place; nothing
  // is stored between visits.
  const [hideUnsupported, setHideUnsupported] = useState(() => parseHideUnsupported(location.search));
  const handleHideUnsupportedChange = useCallback((next: boolean) => {
    history.replaceState(history.state, '', `${location.pathname}${withHideUnsupported(location.search, next)}${location.hash}`);
    setHideUnsupported(next);
  }, []);
  const [selectedLaunchSite, setSelectedLaunchSite] = useState<LaunchSite>(CAPE_CANAVERAL);
  const [selectedVehicle, setSelectedVehicle] = useState<LaunchVehicle>(LAUNCH_VEHICLES[0]);
  const [selectedMode, setSelectedMode] = useState<MissionMode>('one-way');
  // S20 Front E1, E-9: the withheld mass stays behind the control until asked for; a new
  // pin, vehicle, site or mode hides it again.
  const [showEstimate, setShowEstimate] = useState(false);
  const [tourPinRequestId, setTourPinRequestId] = useState(0);
  const [tourPendingStart, setTourPendingStart] = useState(false);
  const [tourAutoAttempted, setTourAutoAttempted] = useState(false);
  const [tourReplayRequestId, setTourReplayRequestId] = useState(0);
  const [tourStep, setTourStep] = useState<Fk3TourStep | null>(null);
  const [tourVariant, setTourVariant] = useState<Fk3TourVariant>('red-no-price');
  const [tourCellRect, setTourCellRect] = useState<TourAnchorRect | null>(null);
  const [tourCostCardRect, setTourCostCardRect] = useState<TourAnchorRect | null>(null);
  const handleGlobalMinimumCellRectChange = useCallback((rect: PorkchopViewportRect | null) => {
    const nextRect = rect === null ? null : toTourAnchorRect(rect);
    setTourCellRect((current) => (sameTourAnchorRect(current, nextRect) ? current : nextRect));
  }, []);

  useEffect(() => {
    let cancelled = false;
    let activeClient: PorkchopClient | null = null;

    setLoading(true);
    setError(null);
    setPageState(null);
    setPinnedReadout(null);

    void Promise.all([
      loadLongWindowEarthSeries(),
      loadSlice9NeaCatalogFixture(),
      loadTierAssignments(),
    ]).then(async ([earthStateSeries, catalog, tierAssignments]) => {
      // S18 Item 2: accept the same forms the compare page does (canonical
      // bodyId or bare designation) through the same shared resolver.
      const body = resolveSlice9CatalogBody(catalog, requestedBodyId);
      if (!body) {
        throw new Error(`Body not found for ?body=${requestedBodyId}`);
      }

      const client = await createPorkchopClient(earthStateSeries);
      activeClient = client;
      if (cancelled) {
        client.dispose();
        return;
      }

      setPageState({
        bodyId: body.bodyId,
        bodyLabel: displayBodyLabel(body.name, body.designation),
        bodyElements: body.elements,
        anchorSource: body.anchorSource,
        reanchorEpochTdbJd: body.reanchorEpochTdbJd,
        client,
        earthMaxTdbSeconds: earthStateSeries[earthStateSeries.length - 1].tdbSeconds,
        tier: tierAssignments.get(body.designation) ?? null,
      });
      setLoading(false);
    }).catch((nextError: Error) => {
      if (activeClient !== null) {
        activeClient.dispose();
        activeClient = null;
      }
      if (cancelled) {
        return;
      }
      setError(nextError.message);
      setLoading(false);
    });

    return () => {
      cancelled = true;
      if (activeClient !== null) {
        activeClient.dispose();
        activeClient = null;
      }
    };
  }, [requestedBodyId]);

  // S20 Front D step 2: the paired return for the pinned cell, M = 0 and M = 1. Held in page
  // state; the Return leg panel renders it and builds the JSON export from it on click.
  const [pairedReturnState, setPairedReturnState] = useState<PairedReturnState>({ kind: 'empty' });
  const pairedReturnController = useRef<PairedReturnController | null>(null);
  useEffect(() => {
    setPairedReturnState({ kind: 'empty' });
    if (pageState === null) {
      pairedReturnController.current = null;
      return undefined;
    }
    const controller = createPairedReturnController({
      client: pageState.client,
      bodyId: pageState.bodyId,
      bodyElements: pageState.bodyElements,
      supportBoundary: supportBoundaryFor(pageState.tier),
      ...(pageState.tier === null ? {} : { bodyMetadata: { tier: pageState.tier.tier } }),
      earthMaxTdbSeconds: pageState.earthMaxTdbSeconds,
      onState: setPairedReturnState,
    });
    pairedReturnController.current = controller;
    return () => {
      controller.dispose();
      if (pairedReturnController.current === controller) {
        pairedReturnController.current = null;
      }
    };
  }, [pageState]);
  useEffect(() => {
    pairedReturnController.current?.pin(pinnedReadout);
  }, [pageState, pinnedReadout]);
  // The filter toggle re-runs the selection only; the kernel is not called again.
  const pairedReturn = useMemo(
    () => (pairedReturnState.kind === 'computed' ? resolvePairedReturn(pairedReturnState, hideUnsupported) : null),
    [pairedReturnState, hideUnsupported],
  );

  const isDefaultTourState =
    requestedBodyId === DEFAULT_BODY_ID &&
    selectedLaunchSite.name === CAPE_CANAVERAL.name &&
    showDlaContours;

  // SS9.21: sample-return lines read the same paired return, under the same filter, that the
  // Return leg panel renders.
  const sampleReturn: SampleReturn | null = useMemo(
    () => (selectedMode !== 'sample-return' || pinnedReadout === null
      ? null
      : readSampleReturn(pinnedReadout, pairedReturnState, pairedReturn)),
    [selectedMode, pinnedReadout, pairedReturnState, pairedReturn],
  );
  // E-R1.1: the estimate is the filter-off selection of the same grids; the page's filter,
  // panel and selection are not touched.
  const estimateBurns = useMemo(
    () => (sampleReturn?.kind === 'no-supported' && pairedReturnState.kind === 'computed'
      ? pairedBurns(resolvePairedReturn(pairedReturnState, false))
      : null),
    [sampleReturn, pairedReturnState],
  );

  const stackState: StackState | null = useMemo(() => {
    if (
      pinnedReadout === null ||
      pinnedReadout.status !== 'ok' ||
      pinnedReadout.c3 === null ||
      pinnedReadout.vInfArr === null
    ) {
      return null;
    }

    // With no paired return there is no sample-return total: the rows the two modes share are
    // built one-way, and the stack shows no departure, subtotal, margin or total from them.
    const burns = sampleReturn?.kind === 'selected' ? sampleReturn.burns : undefined;
    return {
      readout: pinnedReadout,
      breakdown: burns === undefined
        ? buildDeltaVStack(pinnedReadout.c3, pinnedReadout.vInfArr, 'one-way')
        : buildDeltaVStack(pinnedReadout.c3, pinnedReadout.vInfArr, 'sample-return', burns),
      vInfArrKmps: pinnedReadout.vInfArr,
    };
  }, [pinnedReadout, sampleReturn]);

  const costCardState: CostCardState | null = useMemo(() => {
    if (
      pinnedReadout === null ||
      pinnedReadout.status !== 'ok' ||
      pinnedReadout.c3 === null ||
      pinnedReadout.vInfArr === null ||
      !Number.isFinite(pinnedReadout.c3) ||
      !Number.isFinite(pinnedReadout.vInfArr)
    ) {
      // The finiteness clauses close the audit's NaN-velocity-with-finite-position
      // seam (MED-2 / A-2): `=== null` alone is NaN-transparent.
      return null;
    }

    // Spacecraft ΔV budget in m/s (DEC-13-4). Injection is ABSENT by construction —
    // payload-at-C3 embodies it. Dogleg adds zero in GREEN/AMBER (DEC-13-3 / OQ-13-2
    // option (a): zero-with-disclosure); RED cells never price (infeasible panel).
    const c3 = pinnedReadout.c3;
    const rendezvousMps = rendezvousDvFromVInf(pinnedReadout.vInfArr) * 1000;
    const burns = sampleReturn?.kind === 'selected' ? sampleReturn.burns : null;
    const returnMissing = selectedMode === 'sample-return' && burns === null;
    const departureMps = burns === null ? 0 : burns.departureKmps * 1000;
    const entryControlMps = burns === null ? 0 : burns.entryControlKmps * 1000;
    const stationkeepingMps = SPACECRAFT_STATIONKEEPING_MPS;
    // DEC-13-6: margin on deterministic maneuver lines only; stationkeeping is
    // the generic allocation and is not margined.
    const marginPolicy = deterministicMarginPolicy(rendezvousMps, departureMps, selectedMode, entryControlMps);
    const marginMps = marginPolicy.marginMps;
    const budget: SpacecraftDvBudget =
      selectedMode === 'sample-return'
        ? { rendezvousMps, stationkeepingMps, marginMps, departureMps, entryControlMps }
        : { rendezvousMps, stationkeepingMps, marginMps };

    const payload = payloadAtC3(selectedVehicle, pinnedReadout.c3);
    // With no return to price there is no sample-return mass; the launch-curve part still
    // reads this vehicle's payload at this C3.
    const delivered = returnMissing ? payload : deliveredMassKg(selectedVehicle, pinnedReadout.c3, budget, selectedMode);

    const eligibility = checkEligibility({
      tier: pageState?.tier ?? null,
      cell: pinnedReadout,
      launch: { vehicle: selectedVehicle, result: delivered },
      siteName: selectedLaunchSite.name,
    });

    return {
      readout: pinnedReadout,
      c3,
      band: pinnedReadout.feasibility,
      payload,
      rendezvousMps,
      stationkeepingMps,
      departureMps,
      entryControlMps,
      returnMissing,
      marginMps,
      marginBaseText: marginPolicy.baseText,
      deliveredKg: returnMissing || isBeyondCurve(delivered) || isInvalidInput(delivered) || isNonFiniteC3(delivered) ? null : delivered,
      invalidInput: isInvalidInput(delivered),
      eligibility,
      statusLines: eligibilityStatusLines(eligibility),
    };
  }, [pageState, pinnedReadout, sampleReturn, selectedLaunchSite, selectedMode, selectedVehicle]);
  // In sample return the filter chooses the return, so changing it hides an estimate too.
  const estimateFilterKey = selectedMode === 'sample-return' ? hideUnsupported : null;
  useEffect(() => {
    setShowEstimate(false);
  }, [pinnedReadout, selectedLaunchSite, selectedMode, selectedVehicle, estimateFilterKey]);

  const returnEstimate: ReturnEstimate | null = useMemo(() => {
    const boundary = supportBoundaryFor(pageState?.tier ?? null);
    if (estimateBurns === null || costCardState === null || stackState === null || boundary === undefined) {
      return null;
    }
    const { c3, rendezvousMps, stationkeepingMps } = costCardState;
    const departureMps = estimateBurns.departureKmps * 1000;
    const entryControlMps = estimateBurns.entryControlKmps * 1000;
    const { marginMps } = deterministicMarginPolicy(rendezvousMps, departureMps, 'sample-return', entryControlMps);
    const delivered = deliveredMassKg(
      selectedVehicle,
      c3,
      { rendezvousMps, stationkeepingMps, marginMps, departureMps, entryControlMps },
      'sample-return',
    );
    const total = buildDeltaVStack(c3, stackState.vInfArrKmps, 'sample-return', estimateBurns).totalKmps;
    return {
      total: e8TotalEstimate(`${total.toFixed(3)} km/s`, boundary.encounterDateLabel, boundary.encounterBody),
      mass: costCardState.band !== 'RED' && typeof delivered === 'number' ? e8MassEstimate(formatKg(delivered)) : null,
    };
  }, [pageState, estimateBurns, costCardState, stackState, selectedVehicle]);
  // L0 (destroyed, disintegrated, hyperbolic): the card is refused by name, with no mass and no control.
  const notAValidTarget = notAValidTargetReason(pageState?.tier ?? null);
  // An orbit or pairing failure withholds the headline; the mass waits behind E-9 (EL-5).
  const massWithheld = costCardState !== null && costCardState.statusLines.length > 0;
  const sampleReturnMode = selectedMode === 'sample-return';
  // SS9.29 N1: the stack is a vehicle- and site-agnostic total, so it withholds only what it
  // depends on: the orbit (EL-1, EL-2) and a body refused by name (EL-4). A solver failure leaves
  // no stack at all. An unverified pairing (EL-3) or a launch-curve failure does not withhold it.
  const orbitFailure = costCardState !== null && isFailing(costCardState.eligibility.orbitSupport)
    ? costCardState.eligibility.orbitSupport.reason
    : null;
  const totalStatusLines = notAValidTarget !== null ? [notAValidTarget] : orbitFailure !== null ? [orbitFailure] : [];
  // There is a total one-way, and in sample return once a return is selected.
  const totalComputed = !sampleReturnMode || sampleReturn?.kind === 'selected';
  const totalShown = totalComputed && totalStatusLines.length === 0;
  // The card's E-9 control reveals what is hidden: the stack's withheld total, and the mass where
  // there is one; at RED it offers the total and never a mass. Where only the pairing fails the
  // total is shown, so the control reveals the mass alone. A body refused by name gets no control.
  const totalOffered = totalComputed && orbitFailure !== null && notAValidTarget === null;
  const totalRevealed = totalOffered && showEstimate;
  const turnOffFilter = () => handleHideUnsupportedChange(false);
  const returnReason = () => SampleReturnReason({ sample: sampleReturn, onTurnOffFilter: turnOffFilter });
  const pairedBurnsShown = sampleReturn?.kind === 'selected' ? sampleReturn.burns : null;
  const returnBoundary = supportBoundaryFor(pageState?.tier ?? null);
  const unmeasuredDisclosure = pageState?.tier?.tier === 'L2' && pageState.tier.subReason === 'unmeasured';

  const requestTourStart = () => {
    setTourPendingStart(true);
    setTourPinRequestId((current) => current + 1);
  };

  const restoreDefaultsAndReplayTour = () => {
    writeReplayRequest();
    if (requestedBodyId !== DEFAULT_BODY_ID) {
      location.assign(location.pathname);
      return;
    }
    setSelectedLaunchSite(CAPE_CANAVERAL);
    setShowDlaContours(true);
    setTourReplayRequestId((current) => current + 1);
  };

  useEffect(() => {
    if (loading || pageState === null || globalMinimumReadout === null || tourStep !== null || tourPendingStart) {
      return;
    }
    const replayRequested = readReplayRequest() || tourReplayRequestId > 0;
    const firstVisitRequested = !tourAutoAttempted && !hasSeenFk3Tour();
    if (!replayRequested && !firstVisitRequested) {
      return;
    }
    if (!isDefaultTourState) {
      if (firstVisitRequested) {
        setTourAutoAttempted(true);
      }
      return;
    }
    if (globalMinimumReadout.feasibility === 'GREEN') {
      console.error('FK3 tour premise failed: global-minimum cell is GREEN', globalMinimumReadout);
      setTourAutoAttempted(true);
      clearReplayRequest();
      return;
    }
    if (firstVisitRequested) {
      setTourAutoAttempted(true);
    }
    requestTourStart();
  }, [
    globalMinimumReadout,
    isDefaultTourState,
    loading,
    pageState,
    tourAutoAttempted,
    tourPendingStart,
    tourReplayRequestId,
    tourStep,
  ]);

  useEffect(() => {
    if (
      !tourPendingStart ||
      !isDefaultTourState ||
      !readoutMatchesCell(pinnedReadout, globalMinimumReadout) ||
      costCardState === null
    ) {
      return;
    }

    if (costCardState.band === 'RED') {
      setTourVariant('red-no-price');
    } else if (costCardState.band === 'AMBER') {
      setTourVariant('penalty');
    } else {
      console.error('FK3 tour binding failed: unexpected pinned verdict/card state', {
        globalMinimumReadout,
        costCardState,
      });
      setTourPendingStart(false);
      clearReplayRequest();
      return;
    }

    clearReplayRequest();
    setTourPendingStart(false);
    setTourStep(1);
  }, [costCardState, globalMinimumReadout, isDefaultTourState, pinnedReadout, tourPendingStart]);

  const dismissTour = () => {
    markFk3TourSeen();
    clearReplayRequest();
    setTourPendingStart(false);
    setTourStep(null);
  };

  useEffect(() => {
    let frameOne = 0;
    let frameTwo = 0;
    const measureCostCard = () => {
      const card = costCardRef.current;
      const nextRect = card === null ? null : toTourAnchorRect(card.getBoundingClientRect());
      setTourCostCardRect((current) => (sameTourAnchorRect(current, nextRect) ? current : nextRect));
    };
    if (tourStep === 3 && costCardRef.current !== null) {
      costCardRef.current.scrollIntoView({ block: 'center', inline: 'nearest' });
      frameOne = requestAnimationFrame(() => {
        frameTwo = requestAnimationFrame(measureCostCard);
      });
    } else {
      measureCostCard();
    }
    window.addEventListener('resize', measureCostCard);
    return () => {
      cancelAnimationFrame(frameOne);
      cancelAnimationFrame(frameTwo);
      window.removeEventListener('resize', measureCostCard);
    };
  }, [costCardState, tourStep]);

  if (loading) {
    return h(
      'div',
      { style: PAGE_STYLE },
      h(
        'div',
        { style: 'margin:auto;font-size:18px;opacity:0.88;' },
        'Loading dedicated porkchop view…',
      ),
    );
  }

  if (error !== null || pageState === null) {
    return h(
      'div',
      { style: PAGE_STYLE },
      h(
        'div',
        {
          style: 'margin:auto;max-width:640px;padding:24px;border:1px solid rgba(255,255,255,0.12);border-radius:16px;background:rgba(255,255,255,0.03);',
        },
        h('div', { style: 'font-size:24px;font-weight:700;margin-bottom:12px;' }, 'Porkchop page unavailable'),
        h('div', { style: 'font-size:15px;line-height:1.6;color:#cbd5e1;' }, error ?? 'Failed to initialize porkchop page.'),
      ),
    );
  }

  return h(
    'div',
    { class: 'porkchop-page', style: PAGE_STYLE },
    h(
      'aside',
      { class: 'porkchop-sidebar', style: SIDEBAR_STYLE },
      h('div', { style: 'font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#8da2c0;margin-bottom:10px;' }, 'Porkchop Analysis'),
      h('div', { style: 'font-size:24px;font-weight:700;color:#fff;margin-bottom:8px;' }, pageState.bodyLabel),
      renderTierDisclosure(pageState.tier),
      h(
        'a',
        {
          href: ABOUT_ROUTE,
          style: 'display:inline-block;font-size:12px;color:#7dd3fc;text-decoration:none;margin-bottom:10px;',
        },
        'About this tool →',
      ),
      // The link above and the button below are adjacent inline-blocks with no text between
      // them, so they rendered run together (the link's arrow against the button's text). A separating
      // element, in the " · " form the catalog footer already uses; hidden from assistive tech.
      h(
        'span',
        {
          'aria-hidden': 'true',
          style: 'display:inline-block;font-size:12px;color:#64748b;margin:0 8px 10px;',
        },
        ' · ',
      ),
      h(
        'button',
        {
          type: 'button',
          onClick: restoreDefaultsAndReplayTour,
          title: 'Restores FK3, Cape Canaveral, and DLA-on before replaying.',
          style: 'display:inline-block;background:transparent;border:0;color:#7dd3fc;text-decoration:none;margin:0 0 20px;padding:0;font:inherit;font-size:12px;cursor:pointer;',
        },
        `${RL4_DEMO_SCENARIO} \u2192`,
      ),
      h(
        'a',
        {
          href: `?body=${encodeURIComponent(pageState.bodyId === APOPHIS_BODY_ID ? DEFAULT_BODY_ID : APOPHIS_BODY_ID)}`,
          style: 'display:inline-block;font-size:12px;color:#7dd3fc;text-decoration:none;margin-bottom:20px;',
        },
        `Compare: ${pageState.bodyId === APOPHIS_BODY_ID ? '2020 FK3' : 'Apophis (99942)'} →`,
      ),
      h(
        'div',
        { style: 'font-size:13px;line-height:1.6;color:#cbd5e1;margin-bottom:20px;' },
        `Transfer search from Earth departure to ${pageState.bodyLabel}, over both revolution families — M=0 (direct) and M=1 (one revolution). Grid spans ${PORKCHOP_DEPARTURE_SPAN_LABEL} departures and ${GRID_PARAMS.tofMinDays}–${GRID_PARAMS.tofMaxDays} day flight times. Use the transfer-family control to switch; click a cell to inspect its family, branch and ΔV stack.`,
      ),
      h(
        'section',
        {
          style: 'border:1px solid rgba(255,255,255,0.12);border-radius:12px;padding:14px;background:rgba(255,255,255,0.03);margin-bottom:16px;',
        },
        h('div', { style: 'font-size:15px;font-weight:600;color:#fff;margin-bottom:8px;' }, 'Grid'),
        h('div', { style: 'font-size:12px;color:#cbd5e1;line-height:1.6;' }, `Target: ${pageState.bodyLabel}`),
        h('div', { style: 'font-size:12px;color:#cbd5e1;line-height:1.6;' }, `Sampling grid: ${PORKCHOP_GRID_LABEL}`),
        h('div', { style: 'font-size:11px;color:#93a4bf;line-height:1.45;font-style:italic;' }, C3_GRID_SAMPLING_DISCLOSURE),
        h(
          'label',
          {
            style: 'display:flex;align-items:flex-start;gap:8px;margin-top:14px;font-size:12px;color:#d8e1f1;cursor:pointer;',
            title: 'Screening estimate only; day-specific geometry may differ.',
          },
          h('input', {
            type: 'checkbox',
            id: 'porkchop-dla-contours',
            name: 'porkchop-dla-contours',
            checked: showDlaContours,
            onInput: () => setShowDlaContours((current) => !current),
          }),
          h(
            'span',
            { style: 'display:flex;flex-direction:column;gap:2px;' },
            h('span', null, 'DLA feasibility'),
            h(
              'span',
              { style: 'font-size:10px;line-height:1.35;color:#93a4bf;font-style:italic;' },
              'Screening estimate only; day-specific geometry may differ.',
            ),
          ),
        ),
        [
              h(
                'label',
                {
                  key: 'dla-site-picker',
                  style: 'display:flex;flex-direction:column;gap:6px;margin-top:10px;font-size:12px;color:#cbd5e1;',
                },
                h('span', { style: 'font-size:11px;color:#93a4bf;text-transform:uppercase;letter-spacing:0.08em;' }, 'Launch site'),
                h(
                  'select',
                  {
                    id: 'porkchop-launch-site',
                    name: 'porkchop-launch-site',
                    value: selectedLaunchSite.name,
                    style: 'width:100%;box-sizing:border-box;border:1px solid rgba(255,255,255,0.18);border-radius:6px;background:#0b1220;color:#eef2ff;padding:7px 8px;font:inherit;',
                    onInput: (event: Event) => {
                      const select = event.currentTarget as HTMLSelectElement;
                      const nextSite = LAUNCH_SITES.find((site) => site.name === select.value);
                      if (nextSite !== undefined) {
                        setSelectedLaunchSite(nextSite);
                      }
                    },
                  },
                  LAUNCH_SITES.map((site) => h('option', { key: site.name, value: site.name }, site.name)),
                ),
              ),
              h(
                'div',
                {
                  key: 'dla-016d-disclosure',
                  style: 'margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);font-size:11px;line-height:1.55;color:#9fb0c8;',
                },
                `Launch-feasibility bands are a screening estimate against ${selectedLaunchSite.name}'s azimuth corridor (sourced NASA limits). Day-specific launch geometry can bind tighter — e.g. MGS launched from Cape with DLA 36.5 deg (nominally AMBER) yet required a dogleg because its daily window forced the southerly azimuth side, where the effective ceiling is only ~39 deg. Dogleg cost is priced by a two-regime screening model: zero cost (with disclosure) for cells inside the direct-injection band, and a not-feasible verdict for cells outside it.`,
              ),
            ],
      ),
      h(
        'section',
        {
          ref: (el: HTMLElement | null) => {
            costCardRef.current = el;
          },
          style: 'border:1px solid rgba(255,255,255,0.12);border-radius:12px;padding:14px;background:rgba(255,255,255,0.03);margin-bottom:16px;',
        },
        h('div', { style: 'font-size:15px;font-weight:600;color:#fff;margin-bottom:8px;' }, RL1_CARD_HEADING),
        h(
          'label',
          { key: 'vehicle-picker', style: 'display:flex;flex-direction:column;gap:6px;margin-bottom:10px;font-size:12px;color:#cbd5e1;' },
          h('span', { style: CARD_PICKER_LABEL_STYLE }, 'Launch vehicle'),
          h(
            'select',
            {
              id: 'porkchop-launch-vehicle',
              name: 'porkchop-launch-vehicle',
              value: vehicleKey(selectedVehicle),
              style: CARD_PICKER_SELECT_STYLE,
              onInput: (event: Event) => {
                const select = event.currentTarget as HTMLSelectElement;
                const nextVehicle = LAUNCH_VEHICLES.find((vehicle) => vehicleKey(vehicle) === select.value);
                if (nextVehicle !== undefined) {
                  setSelectedVehicle(nextVehicle);
                }
              },
            },
            LAUNCH_VEHICLES.map((vehicle) =>
              h('option', { key: vehicleKey(vehicle), value: vehicleKey(vehicle) }, `${vehicle.name} — ${vehicle.config} (${vehicle.site})`),
            ),
          ),
        ),
        h(
          'label',
          { key: 'mode-picker', style: 'display:flex;flex-direction:column;gap:6px;margin-bottom:10px;font-size:12px;color:#cbd5e1;' },
          h('span', { style: CARD_PICKER_LABEL_STYLE }, 'Mission mode'),
          h(
            'select',
            {
              id: 'porkchop-mission-mode',
              name: 'porkchop-mission-mode',
              value: selectedMode,
              style: CARD_PICKER_SELECT_STYLE,
              onInput: (event: Event) => {
                const select = event.currentTarget as HTMLSelectElement;
                setSelectedMode(select.value === 'sample-return' ? 'sample-return' : 'one-way');
              },
            },
            h('option', { key: 'one-way', value: 'one-way' }, MISSION_MODE_LABELS['one-way']),
            h('option', { key: 'sample-return', value: 'sample-return' }, MISSION_MODE_LABELS['sample-return']),
          ),
        ),
        notAValidTarget !== null
          ? h(
              'div',
              { key: 'card-not-valid', 'data-eligibility': 'not-a-valid-target', style: 'font-size:13px;color:#fca5a5;line-height:1.55;margin:6px 0 10px;' },
              notAValidTarget,
            )
          : costCardState === null
          ? h(
              'div',
              { style: 'font-size:12px;color:#93a4bf;line-height:1.6;' },
              // Distinguish "nothing pinned" from "pinned cell has no converged branch",
              // mirroring the sibling ΔV-stack panel (audit L-f).
              pinnedReadout === null
                ? 'Pin a cell to price the mission.'
                : 'Pinned cell has no converged branch, so the modeled delivered mass is unavailable.',
            )
          : [
              // Headline: delivered mass for GREEN/AMBER; verdict panel for RED (DEC-13-3 / D3 —
              // layout stays stable, only headline + dogleg line change).
              costCardState.band === 'RED'
                ? h(
                    'div',
                    { key: 'card-headline', style: 'margin:6px 0 10px;' },
                    // SS9.26 item 2.3 (A3): at RED and ineligible the eligibility reason leads.
                    EligibilityStatusLines({ lines: costCardState.statusLines }),
                    h('div', { style: 'font-size:22px;font-weight:700;color:#fca5a5;line-height:1.3;' }, RED_LAUNCH_GEOMETRY_HEADLINE),
                    h(
                      'div',
                      { style: 'font-size:12px;color:#cbd5e1;line-height:1.5;margin-top:6px;' },
                      `DLA ${costCardState.readout.dlaDeg === null ? '—' : costCardState.readout.dlaDeg.toFixed(1)}° exceeds ${costCardState.readout.siteName}'s direct-injection capability; a plane change of this class consumes most of the vehicle's payload (IXPE-class), so no delivered-mass number is honest at screening fidelity.`,
                    ),
                    totalOffered
                      ? h(
                          'div',
                          { style: 'font-size:12px;line-height:1.5;margin-top:6px;' },
                          EstimateControl({ showEstimate, onToggle: () => setShowEstimate((current) => !current) }),
                        )
                      : null,
                  )
                : massWithheld
                ? WithheldMassHeadline({
                    state: costCardState,
                    subline: cardHeadlineSubline(selectedMode, pageState.bodyLabel),
                    totalOffered,
                    showEstimate,
                    onToggle: () => setShowEstimate((current) => !current),
                  })
                : h(
                    'div',
                    { key: 'card-headline', style: 'margin:6px 0 10px;' },
                    h(
                      'div',
                      {
                        style: costCardState.invalidInput || (costCardState.returnMissing && typeof costCardState.payload === 'number')
                          ? 'font-size:22px;font-weight:700;color:#93a4bf;line-height:1.3;'
                          : costCardState.deliveredKg === null
                            ? 'font-size:22px;font-weight:700;color:#fbbf24;line-height:1.3;'
                            : 'font-size:30px;font-weight:700;color:#fff;line-height:1.2;',
                      },
                      costCardState.invalidInput
                        ? '—'
                        : costCardState.deliveredKg === null
                          ? costCardState.returnMissing && typeof costCardState.payload === 'number'
                            ? DASH
                            : '\u2014 (see payload row)'
                          : formatKg(costCardState.deliveredKg),
                    ),
                    h(
                      'div',
                      { style: 'display:flex;align-items:center;gap:8px;font-size:12px;color:#cbd5e1;margin-top:4px;' },
                      costCardState.invalidInput ? 'invalid cell data' : cardHeadlineSubline(selectedMode, pageState.bodyLabel),
                      costCardState.band === null
                        ? null
                        : // 2026-11-04 live review fix 1.2: the badge is the DLA launch-geometry
                          // band, not overall feasibility. When no delivered mass can be stated
                          // (deliveredKg is null: beyond the published curve, or invalid /
                          // non-finite input, see costCardState), say so in the badge itself.
                          // The green band says it either way (RL-2).
                          geometryBadge(
                            costCardState.band,
                            costCardState.deliveredKg === null
                              ? `${costCardState.band} \u00B7 launch geometry`
                              : costCardState.band,
                          ),
                    ),
                    costCardState.band === 'AMBER'
                      ? h(
                          'div',
                          { style: 'font-size:11px;color:#fbbf24;line-height:1.45;margin-top:6px;' },
                          AMBER_MASS_CAVEAT,
                        )
                      : null,
                    unmeasuredDisclosure && costCardState.deliveredKg !== null
                      ? h(
                          'div',
                          { 'data-eligibility': 'l2-unmeasured', style: 'font-size:11px;color:#93c5fd;line-height:1.45;margin-top:6px;' },
                          L2_UNMEASURED_DISCLOSURE,
                        )
                      : null,
                  ),
              SampleReturnNotes({
                sample: sampleReturn,
                estimate: returnEstimate,
                amber: costCardState.band === 'AMBER',
                showEstimate,
                onToggle: () => setShowEstimate((current) => !current),
                onTurnOffFilter: turnOffFilter,
              }),
              h(
                'div',
                { key: 'card-subline', style: 'font-size:11px;color:#93a4bf;margin-bottom:10px;' },
                `${vehicleKey(selectedVehicle)} · ${MISSION_MODE_LABELS[selectedMode]} · ${jdTdbToUtcDateString(costCardState.readout.depJD)} + ${costCardState.readout.tofDays.toFixed(0)} d`,
              ),
              h(
                'div',
                {
                  key: 'card-stack',
                  style: `display:grid;${SIDEBAR_GRID_COLUMNS}gap:7px 14px;font-size:12px;line-height:1.6;color:#d8e1f1;${costCardState.band === 'RED' ? 'opacity:0.55;' : ''}`,
                },
                // S-S17-FRONTB-BATCH-2026-08-11-A (B0): cost-card C3 carries
                // its units; hover/pin 6-decimal readouts stay untouched.
                h(
                  'span',
                  null,
                  isNearZeroC3Degenerate(costCardState.c3) && hideNearZeroC3
                    ? nearZeroC3HiddenNotice(1)
                    : `Launch-vehicle payload at C3 ${C3Value({ value: costCardState.c3, unit: 'km²/s²', grid: PORKCHOP_C3_GRID_DESCRIPTOR, refusal: 'not computed', includeGrid: false })} (pinned cell, shown to 3 significant figures)`,
                  NearZeroC3Badge({ flagged: isNearZeroC3Degenerate(costCardState.c3) && !hideNearZeroC3 }),
                ),
                h(
                  'span',
                  null,
                  isNonFiniteC3(costCardState.payload)
                    ? 'No delivered-mass estimate: C3 was not computed for this cell.'
                    : isBeyondCurve(costCardState.payload)
                    ? 'No published payload data past this C3 — not extrapolating.'
                    : formatKg(costCardState.payload),
                  costCardState.band === 'RED'
                    ? h(
                        'span',
                        { style: 'display:block;font-size:10px;color:#fca5a5;line-height:1.4;margin-top:2px;' },
                        'Vehicle payload at this C3, before any dogleg or launch-site penalty. Not a delivered-mass estimate.',
                      )
                    : null,
                ),
                isNearZeroC3Degenerate(costCardState.c3) && !hideNearZeroC3
                  ? h(
                      'span',
                      { style: 'grid-column:1 / -1;color:#fbbf24;font-size:11px;line-height:1.45;' },
                      NEAR_ZERO_C3_MASS_CAVEAT,
                      NearZeroC3Badge({ flagged: true }),
                    )
                  : null,
                h('span', null, 'Rendezvous burn'),
                h('span', null, formatMps(costCardState.rendezvousMps)),
                sampleReturnMode
                  ? [
                      h('span', { key: 'dep-label' }, E1_DEPARTURE_LABEL),
                      h('span', { key: 'dep-value' }, costCardState.returnMissing ? [DASH, returnReason()] : formatMps(costCardState.departureMps)),
                      h('span', { key: 'entry-label' }, E3_ENTRY_CONTROL_LABEL),
                      h('span', { key: 'entry-value' }, costCardState.returnMissing ? DASH : formatMps(costCardState.entryControlMps)),
                    ]
                  : null,
                h('span', null, 'Stationkeeping'),
                h('span', null, formatMps(costCardState.stationkeepingMps)),
                h('span', null, 'Dogleg penalty'),
                h(
                  'span',
                  null,
                  costCardState.band === 'GREEN'
                    ? 'none (GREEN)'
                    : costCardState.band === 'AMBER'
                      ? '0 m/s \u0394V (plane-matching absorbed by launch geometry \u2014 AMBER); the launch-site payload penalty is not modelled'
                      : costCardState.band === 'RED'
                        ? 'exceeds site capability'
                        : '— (no DLA for this cell)',
                ),
                h('span', null, `Margin (${DETERMINISTIC_MARGIN_PERCENT}% of deterministic maneuver \u0394V; stationkeeping not margined)`),
                h('span', null, costCardState.returnMissing ? DASH : `${formatMps(costCardState.marginMps)} (deterministic lines)`),
                h('span', { style: 'font-weight:700;color:#fff;' }, sampleReturnMode ? 'Mass at Earth entry' : 'Delivered mass'),
                h(
                  'span',
                  { style: 'font-weight:700;color:#fff;' },
                  costCardState.band === 'RED' || costCardState.deliveredKg === null || massWithheld ? '\u2014' : formatKg(costCardState.deliveredKg),
                  costCardState.returnMissing ? returnReason() : null,
                ),
              ),
              h(
                'div',
                { key: 'card-injection-split', style: 'font-size:10px;color:#93a4bf;font-style:italic;margin-top:8px;line-height:1.4;' },
                `Launch vehicle provides injection to C3 = ${C3Value({ value: costCardState.c3, unit: 'km²/s²', grid: PORKCHOP_C3_GRID_DESCRIPTOR, refusal: 'not computed', includeGrid: false })} — embodied in payload-at-C3, not a spacecraft ΔV line.`,
              ),
              h(
                'div',
                { key: 'cost-margin-explainer', style: 'font-size:11px;color:#93a4bf;line-height:1.5;margin-top:8px;' },
                `Margin here is ${DETERMINISTIC_MARGIN_PERCENT}% of ${costCardState.marginBaseText}; the \u0394V stack below applies ${STACK_MARGIN_PERCENT}% to the full stack.`,
              ),
              h(
                'details',
                { key: 'card-016e-disclosure', style: CARD_DISCLOSURE_STYLE },
                h('summary', { style: 'cursor:pointer;color:#a5b4cf;' }, 'Assumptions & sources'),
                h(
                  'div',
                  { style: 'margin-top:8px;display:flex;flex-direction:column;gap:6px;' },
                  h('div', null, `Vehicle curve: ${selectedVehicle.source}, as-of ${selectedVehicle.asOf} (queried 2026-07-02); official anchors only.`),
                  h('div', null, 'Interpolation: piecewise-linear between published anchors; no extrapolation — past the last published anchor the card reads "No published payload data past this C3 — not extrapolating."'),
                  h('div', null, `Spacecraft propulsion: screening Isp ${SCREENING_ISP_S} s (representative of the 300–350 s storable-bipropellant class). Mission mode: ${MISSION_MODE_LABELS[selectedMode]}. ${sampleReturnMode ? 'In sample return, the mass shown is what remains after the rendezvous, asteroid-departure and entry-control burns with their margin, and stationkeeping (no dry-mass modeling).' : 'Delivered mass is the wet mass left after the rendezvous burn with its margin, and stationkeeping (no dry-mass modeling).'}`),
                  h('div', null, `Margin policy: ${DETERMINISTIC_MARGIN_PERCENT}% on deterministic maneuver lines (ECSS-anchored); the ${SPACECRAFT_STATIONKEEPING_DISPLAY_MPS} m/s stationkeeping line is a generic allocation and is not margined.`),
                  h(
                    'div',
                    null,
                    costCardState.band === 'GREEN'
                      ? `Dogleg regime (this cell): GREEN — DLA within ${costCardState.readout.siteName}'s direct-injection band; no plane-change cost.`
                      : costCardState.band === 'AMBER'
                        ? `Dogleg regime (this cell): AMBER — plane-matching from ${costCardState.readout.siteName} is absorbed by launch geometry, below screening error bars; zero added ΔV, disclosed rather than fabricated.`
                        : costCardState.band === 'RED'
                          ? `Dogleg regime (this cell): RED — beyond ${costCardState.readout.siteName}'s corridor; the honest cost is IXPE-class capacity destruction, so the card shows a verdict, not a number.`
                          : 'Dogleg regime (this cell): unavailable — the cell has no DLA value (null-band; screening model defines only GREEN/AMBER/RED).',
                  ),
                  selectedVehicle.name === 'New Glenn'
                    ? h('div', null, 'New Glenn: interpolation across the steep C3 20–30 segment overestimates payload by up to ~3.1% (measured, Phase B oracle).')
                    : null,
                ),
              ),
            ],
      ),
      h(
        'section',
        {
          style: 'border:1px solid rgba(255,255,255,0.12);border-radius:12px;padding:14px;background:rgba(255,255,255,0.03);',
        },
        h(
          'div',
          { style: 'font-size:15px;font-weight:600;color:#fff;margin-bottom:8px;' },
          `ΔV stack — ${MISSION_MODE_LABELS[selectedMode]}`,
        ),
        pinnedReadout === null
          ? h('div', { style: 'font-size:12px;color:#93a4bf;line-height:1.6;' }, 'Pin a cell to see the ΔV stack.')
          : stackState === null
            ? h(
                'div',
                { style: 'font-size:12px;color:#93a4bf;line-height:1.6;' },
                'Pinned cell has no converged branch, so the ΔV stack is unavailable.',
              )
            : [
                h(
                  'div',
                  {
                    key: 'stack-total',
                    style: 'display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,0.08);',
                  },
                  h('span', { style: 'font-size:13px;color:#a5b4cf;text-transform:uppercase;letter-spacing:0.08em;' }, 'Total ΔV'),
                  h('span', { style: 'font-size:26px;font-weight:700;color:#fff;' }, totalShown ? `${stackState.breakdown.totalKmps.toFixed(3)} km/s` : DASH),
                ),
                sampleReturnMode || totalStatusLines.length > 0
                  ? h(
                      'div',
                      { key: 'stack-total-notes', 'data-sample-return': 'total-notes', style: 'font-size:11px;color:#9fb0c8;line-height:1.5;margin:-4px 0 10px;' },
                      totalStatusLines.map((line) =>
                        h('div', { key: line, 'data-sample-return': 'status', style: 'color:#fbbf24;margin-bottom:4px;' }, line),
                      ),
                      // A body refused by name (EL-4) has no return to explain and no total to qualify.
                      notAValidTarget === null ? returnReason() : null,
                      totalRevealed
                        ? h('div', { 'data-sample-return': 'withheld-total', style: 'margin-bottom:4px;' }, el5Estimate(`${stackState.breakdown.totalKmps.toFixed(3)} km/s`))
                        : null,
                      // E-7 and E-6 are sample-return lines.
                      sampleReturnMode && notAValidTarget === null ? h('div', null, E7_NO_DURATION_NOTE) : null,
                      !sampleReturnMode || returnBoundary === undefined
                        ? null
                        : h('div', { style: 'margin-top:4px;' }, e6FilterNote(returnBoundary.encounterDateLabel, returnBoundary.encounterBody)),
                    )
                  : null,
                h(
                  'div',
                  { key: 'stack-injection-explainer', style: 'font-size:11px;color:#9fb0c8;line-height:1.5;margin-bottom:10px;' },
                  'This stack counts launch injection as ΔV (a vehicle-agnostic total); the Modeled delivered mass card above does not, because the launch-vehicle payload at this C3 already pays for injection.',
                ),
                h(
                  'div',
                  {
                    key: 'stack-lines',
                    style: `display:grid;${SIDEBAR_GRID_COLUMNS}gap:8px 14px;font-size:12px;line-height:1.6;color:#d8e1f1;`,
                  },
                  h('span', null, 'Injection'),
                  h('span', null, `${stackState.breakdown.injectionKmps.toFixed(3)} km/s`),
                  h('span', null, 'Rendezvous'),
                  h('span', null, `${stackState.breakdown.rendezvousKmps.toFixed(3)} km/s`),
                  sampleReturnMode
                    ? [
                        h('span', { key: 'stack-departure-label' }, E1_DEPARTURE_LABEL),
                        h('span', { key: 'stack-departure-value' }, notAValidTarget !== null ? DASH : pairedBurnsShown === null ? [DASH, returnReason()] : `${stackState.breakdown.departureKmps.toFixed(3)} km/s`),
                        h('span', { key: 'stack-entry-label' }, E3_ENTRY_CONTROL_LABEL),
                        h('span', { key: 'stack-entry-value' }, notAValidTarget !== null || pairedBurnsShown === null ? DASH : `${stackState.breakdown.entryControlKmps.toFixed(3)} km/s`),
                      ]
                    : null,
                  h('span', null, 'Stationkeeping'),
                  h('span', null, `${stackState.breakdown.stationkeepingKmps.toFixed(3)} km/s`),
                  h('span', null, 'Subtotal'),
                  h('span', null, totalShown ? `${stackState.breakdown.subtotalKmps.toFixed(3)} km/s` : DASH),
                  h('span', null, `Margin (${(DV_MARGIN_FRACTION * 100).toFixed(0)}% of full \u0394V stack)`),
                  h('span', null, totalShown ? `${stackState.breakdown.marginKmps.toFixed(3)} km/s (${(DV_MARGIN_FRACTION * 100).toFixed(0)}%)` : DASH),
                  h('span', null, 'Pinned C3'),
                  h(
                    'span',
                    null,
                    isNearZeroC3Degenerate(stackState.readout.c3) && hideNearZeroC3
                      ? nearZeroC3HiddenNotice(1)
                      : `${stackState.readout.c3.toFixed(6)} km²/s² (${PORKCHOP_GRID_LABEL})`,
                    NearZeroC3Badge({ flagged: isNearZeroC3Degenerate(stackState.readout.c3) && !hideNearZeroC3 }),
                  ),
                  h('span', null, 'Pinned v∞ arr'),
                  h('span', null, `${stackState.vInfArrKmps.toFixed(6)} km/s`),
                ),
                h(
                  'div',
                  {
                    key: 'stack-assumptions',
                    style: 'margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);font-size:11px;line-height:1.55;color:#9fb0c8;',
                  },
                  `Assumptions: ${MISSION_MODE_LABELS[selectedMode]}; impulsive, patched-conic, no gravity assists, no SEP; 200 km circular LEO (r = ${LEO_PARKING_RADIUS_KM.toFixed(3)} km); rendezvous = arrival v∞; ${sampleReturnMode ? (notAValidTarget !== null || pairedBurnsShown === null ? '' : `${e2DepartureAssumption(formatJdTdb(J2000_TDB_JULIAN_DATE + pairedBurnsShown.departureTdbSeconds / SECONDS_PER_DAY), String(pairedBurnsShown.M))}; `) : 'no departure burn in one-way mode; '}stationkeeping ${STATIONKEEPING_DV_KMPS.toFixed(3)} km/s (${(STATIONKEEPING_DV_KMPS * 1000).toFixed(0)} m/s); ${(DV_MARGIN_FRACTION * 100).toFixed(0)}% margin.`,
                ),
                h(
                  'div',
                  { key: 'stack-margin-explainer', style: 'margin-top:8px;color:#9fb0c8;' },
                  `Margin here is ${STACK_MARGIN_PERCENT}% of the full stack; the Modeled delivered mass card applies ${DETERMINISTIC_MARGIN_PERCENT}% to ${costCardState?.marginBaseText ?? deterministicMarginPolicy(0, 0, selectedMode).baseText} only.`,
                ),
                h(
                  'div',
                  { key: 'stack-rounding-disclosure', style: 'margin-top:8px;color:#9fb0c8;' },
                  'Lines are rounded for display; the total is computed at full precision, so the rounded lines may not add to it exactly.',
                ),
              ],
      ),
      h(ReturnLegPanel, {
        state: pairedReturnState,
        derivation: pairedReturn,
        hideUnsupported,
        // The same setter Front C's controls use: one filter state for the page.
        onHideUnsupportedChange: handleHideUnsupportedChange,
        supportBoundary: supportBoundaryFor(pageState.tier),
        bodyId: pageState.bodyId,
        bodyLabel: pageState.bodyLabel,
        elementsEpochTdbSeconds: pageState.bodyElements.epochTdbSeconds,
        anchorSource: pageState.anchorSource,
        reanchorEpochTdbJd: pageState.reanchorEpochTdbJd,
        tier: pageState.tier?.tier ?? null,
      }),
      h(ValidationCard, null),
    ),
    h(
      'main',
      { class: 'porkchop-main', style: MAIN_STYLE },
      h(PorkchopView, {
        client: pageState.client,
        bodyId: pageState.bodyId,
        bodyLabel: pageState.bodyLabel,
        bodyElements: pageState.bodyElements,
        gridParams: GRID_PARAMS,
        M: 1,
        // DEC-5 dedicated-view behavior: compute both families, expose the prominent
        // toggle, default to "both". props.M stays the single-family fallback for the
        // surfaces that do not opt in (overlay, smoke harness).
        showFamilyToggle: true,
        showGridExtremes: true,
        onHideNearZeroC3Change: setHideNearZeroC3,
        onPinnedCellChange: setPinnedReadout,
        onGlobalMinimumCellChange: setGlobalMinimumReadout,
        onGlobalMinimumCellRectChange: handleGlobalMinimumCellRectChange,
        pinGlobalMinimumRequestId: tourPinRequestId,
        showDlaOverlayControl: true,
        showDlaContours,
        launchSite: selectedLaunchSite,
        // S18 Item 6: L1 bodies get the encounter boundary; every other tier passes undefined.
        supportBoundary: supportBoundaryFor(pageState.tier),
        hideUnsupported,
        onHideUnsupportedChange: handleHideUnsupportedChange,
      }),
    ),
    tourStep === null
      ? null
      : h(Fk3GuidedTour, {
          step: tourStep,
          variant: tourVariant,
          cellRect: tourCellRect,
          costCardRect: tourCostCardRect,
          onNext: () => setTourStep((current) => (current === null || current >= 4 ? current : ((current + 1) as Fk3TourStep))),
          onSkip: dismissTour,
          onClose: dismissTour,
        }),
  );
}

render(h(PorkchopDedicatedPage, {}), mount);

// Front E1: one eligibility check (SLICE_20_FOUNDING.md \u00a79.22 item 6), used by the planner,
// Compare and the MCP package. Four parts and one verdict:
//
//   solver        the cell's solver status is `ok`
//   orbitSupport  Aster's orbit for the body is supported at this cell's arrival:
//                 fails for an L1 arrival at or after its support boundary, an L2 body that
//                 is structurally blind (Jupiter-crossing, comet) or measured but unbounded,
//                 and every L0 body. L2 `unmeasured` passes (its disclosure rides beside the
//                 mass). Rule: the headline is withheld when Aster has a specific reason to
//                 doubt the position.
//   vehicleSite   verified when the vehicle's curve is quoted for KSC or CCSFS and the
//                 selected site is Cape Canaveral; every other pairing is unverified. A
//                 surface without a site selector (or with no site chosen) reports 'n/a'.
//   launchCurve   today's meaning: the BEYOND_CURVE / NON_FINITE_C3 / INVALID_INPUT
//                 sentinels fail it. A surface without a vehicle reports 'n/a', and so
//                 does a cell whose solver failed (\u00a79.26 item 2.5: there is no C3).
//
// `eligible` is true only when no part fails ('n/a' never fails).
//
// The boundary test is `supportBoundaryFor` and `isArrivalAfterEncounter`, used as they are.
// Pure module: no app/ or view imports.

import type { TierAssignment } from '../boundary/tier-assignments.js';
import { CAPE_CANAVERAL } from '../core/lambert/feasibility.js';
import {
  CURVE_BEYOND_REASON,
  CURVE_INVALID_INPUT_REASON,
  CURVE_NON_FINITE_C3_REASON,
  el1AfterEncounter,
  el2UnsupportedOrbit,
  el3PairingUnverified,
  el4NotAValidTarget,
  SOLVER_NO_BRANCH_REASON,
  SOLVER_THROUGH_SUN_REASON,
  tierSentence,
  vehicleLabel,
} from './eligibility-copy.js';
import {
  type DeliveredMassResult,
  isBeyondCurve,
  isInvalidInput,
  isNonFiniteC3,
  type LaunchVehicle,
  type PayloadAtC3Result,
} from './launch-vehicles.js';
import { isArrivalAfterEncounter, supportBoundaryFor } from './support-boundary.js';

export type EligibilityPart = { readonly ok: true } | { readonly ok: false; readonly reason: string } | 'n/a';

export interface Eligibility {
  readonly solver: EligibilityPart;
  readonly orbitSupport: EligibilityPart;
  readonly vehicleSite: EligibilityPart;
  readonly launchCurve: EligibilityPart;
  /** True only when no part fails. */
  readonly eligible: boolean;
}

export interface EligibilityCell {
  /** Solver status token (`ok`, `no_solution`, `stall`, `through-sun`, \u2026). */
  readonly status: string;
  readonly depJD: number;
  readonly tofDays: number;
}

export interface EligibilityInput {
  /** The body's record from the committed tier artifact; null or undefined when it has none. */
  readonly tier: TierAssignment | null | undefined;
  readonly cell: EligibilityCell;
  /** The vehicle and its result at this cell: `payloadAtC3` or `deliveredMassKg` output. Omit on a surface without a vehicle. */
  readonly launch?: {
    readonly vehicle: LaunchVehicle;
    readonly result: PayloadAtC3Result | DeliveredMassResult;
  };
  /** The selected launch site's name (`LaunchSite.name`). Omit on a surface without a site selector. */
  readonly siteName?: string;
}

/** Curve sites quoted from the Florida east coast: verified at Cape Canaveral (\u00a79.22 item 6.4). */
const CAPE_CURVE_SITES: ReadonlySet<string> = new Set(['KSC', 'CCSFS']);

const OK: EligibilityPart = Object.freeze({ ok: true } as const);

function fail(reason: string): EligibilityPart {
  return { ok: false, reason };
}

/** L0: destroyed, disintegrated or hyperbolic. Refused everywhere, by name (EL-4). */
export function isNotAValidTarget(tier: TierAssignment | null | undefined): boolean {
  return tier !== null && tier !== undefined && tier.tier === 'L0';
}

/** EL-4 for an L0 body; null for any other. */
export function notAValidTargetReason(tier: TierAssignment | null | undefined): string | null {
  return tier !== null && tier !== undefined && isNotAValidTarget(tier) ? el4NotAValidTarget(tierSentence(tier)) : null;
}

const UNSUPPORTED_L2_SUB_REASONS: ReadonlySet<string> = new Set([
  'structurally-blind-jupiter-crossing',
  'structurally-blind-comet',
  'measured-but-unbounded',
]);

export function solverPart(cell: EligibilityCell): EligibilityPart {
  if (cell.status === 'ok') {
    return OK;
  }
  return fail(cell.status === 'through-sun' ? SOLVER_THROUGH_SUN_REASON : SOLVER_NO_BRANCH_REASON);
}

export function orbitSupportPart(tier: TierAssignment | null | undefined, cell: EligibilityCell): EligibilityPart {
  if (tier === null || tier === undefined) {
    return OK;
  }
  if (tier.tier === 'L0') {
    return fail(el4NotAValidTarget(tierSentence(tier)));
  }
  if (tier.tier === 'L1') {
    const boundary = supportBoundaryFor(tier);
    if (boundary !== undefined && isArrivalAfterEncounter(cell, boundary)) {
      return fail(el1AfterEncounter(boundary.encounterDateLabel, boundary.encounterBody));
    }
    return OK;
  }
  if (UNSUPPORTED_L2_SUB_REASONS.has(tier.subReason)) {
    return fail(el2UnsupportedOrbit(tierSentence(tier)));
  }
  return OK;
}

export function vehicleSitePart(vehicle: LaunchVehicle | undefined, siteName: string | undefined): EligibilityPart {
  if (vehicle === undefined || siteName === undefined) {
    return 'n/a';
  }
  if (CAPE_CURVE_SITES.has(vehicle.site) && siteName === CAPE_CANAVERAL.name) {
    return OK;
  }
  return fail(el3PairingUnverified(vehicleLabel(vehicle), vehicle.site, siteName));
}

export function launchCurvePart(launch: EligibilityInput['launch']): EligibilityPart {
  if (launch === undefined) {
    return 'n/a';
  }
  const { result } = launch;
  if (typeof result === 'number') {
    return OK;
  }
  if (isBeyondCurve(result)) {
    return fail(CURVE_BEYOND_REASON);
  }
  if (isNonFiniteC3(result)) {
    return fail(CURVE_NON_FINITE_C3_REASON);
  }
  if (isInvalidInput(result)) {
    return fail(CURVE_INVALID_INPUT_REASON);
  }
  return fail(CURVE_INVALID_INPUT_REASON);
}

export function isFailing(part: EligibilityPart): part is { readonly ok: false; readonly reason: string } {
  return part !== 'n/a' && part.ok === false;
}

export function checkEligibility(input: EligibilityInput): Eligibility {
  const solver = solverPart(input.cell);
  const orbitSupport = orbitSupportPart(input.tier, input.cell);
  const vehicleSite = vehicleSitePart(input.launch?.vehicle, input.siteName);
  const launchCurve = isFailing(solver) ? 'n/a' : launchCurvePart(input.launch);
  const eligible = ![solver, orbitSupport, vehicleSite, launchCurve].some(isFailing);
  return { solver, orbitSupport, vehicleSite, launchCurve, eligible };
}

/**
 * The status lines a mass surface shows when the orbit or the pairing fails (EL-1, EL-2, EL-3):
 * orbit first, each line once. Solver and launch-curve failures keep their existing
 * presentation, so they are not listed here.
 */
export function eligibilityStatusLines(eligibility: Eligibility): readonly string[] {
  const lines: string[] = [];
  for (const part of [eligibility.orbitSupport, eligibility.vehicleSite]) {
    if (isFailing(part) && !lines.includes(part.reason)) {
      lines.push(part.reason);
    }
  }
  return lines;
}

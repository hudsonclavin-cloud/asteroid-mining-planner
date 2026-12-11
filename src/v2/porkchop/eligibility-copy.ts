// Front E1 eligibility copy (SLICE_20_FOUNDING.md \u00a79.22 item 7, EL-1 to EL-5; the control
// is \u00a79.21 item 3's E-9). Verbatim, Nova's wording, approved by Hudson with the \u00a79.22 commit.
// UI code and the MCP package import these; they never retype them. Non-ASCII characters
// are written as escapes: the en dash in EL-3 is \u2013, the em dash in vehicle labels \u2014.
//
// Placeholders: {D} {B} the support encounter date and body (\u00a79.14 item 9); {vehicle},
// {curveSite}, {site} as the pages name them; {tierSentence} is fullTierDisclosure output,
// unchanged; {mass} the formatted delivered mass.
//
// The solver and launch-curve reasons below are not new copy: each is an existing sentence,
// reused so that the check reports every part with the words its surface already shows.
//
// Pure module: no app/ or view imports.

import type { TierAssignment } from '../boundary/tier-assignments.js';
import type { LaunchVehicle } from './launch-vehicles.js';
import { THROUGH_SUN_REFUSAL_COPY } from './supported-filter-copy.js';
import { fullTierDisclosure, legendLineFor } from './tier-disclosure.js';

/** EL-1: an L1 arrival at or after its support boundary. */
export function el1AfterEncounter(dateLabel: string, encounterBody: string): string {
  return `Outside the supported orbit model: arrival is at or after the ${dateLabel} ${encounterBody} encounter. Delivered mass not certified.`;
}

/** EL-2: an L2 body that is structurally blind or measured but unbounded. */
export function el2UnsupportedOrbit(tierSentence: string): string {
  return `Outside the supported orbit model. Delivered mass not certified. ${tierSentence}`;
}

/** EL-3: a vehicle whose launch curve is not quoted for the selected site. */
export function el3PairingUnverified(vehicle: string, curveSite: string, site: string): string {
  return `Vehicle\u2013site pairing unverified: the ${vehicle} launch curve is quoted for ${curveSite}, not ${site}. Delivered mass not certified.`;
}

/** EL-4: an L0 body (destroyed, disintegrated, hyperbolic), refused everywhere by name. */
export function el4NotAValidTarget(tierSentence: string): string {
  return `Not a valid target. ${tierSentence}`;
}

/** EL-5: the computed mass behind the E-9 control. */
export function el5Estimate(mass: string): string {
  return `Estimate, not certified: ${mass}.`;
}

/** E-9, the control (\u00a79.21 item 3). */
export const SHOW_ESTIMATE_CONTROL = 'show the estimate';
export const HIDE_ESTIMATE_CONTROL = 'hide the estimate';

/**
 * {tierSentence}: fullTierDisclosure output, unchanged. When the committed record lacks a
 * value the sentence needs, the tier's legend line stands in, as the planner's tier panel
 * already does (tier-disclosure.ts: a missing number is omitted, never invented).
 */
export function tierSentence(tier: TierAssignment): string {
  return fullTierDisclosure(tier) ?? legendLineFor(tier.tier);
}

/** {vehicle} as the pages name it (planner `vehicleKey`, Compare's column header). */
export function vehicleLabel(vehicle: Pick<LaunchVehicle, 'name' | 'config'>): string {
  return `${vehicle.name} \u2014 ${vehicle.config}`;
}

/** Existing sentence (MCP cell tools): a cell whose solver did not converge. */
export const SOLVER_NO_BRANCH_REASON = 'Lambert solver returned no converged branch for the requested cell.';
/** Existing sentence (C-9): a through-sun cell. */
export const SOLVER_THROUGH_SUN_REASON = THROUGH_SUN_REFUSAL_COPY;

/** Existing sentences (planner mass card): the launch-curve sentinels. */
export const CURVE_BEYOND_REASON = 'No published payload data past this C3 \u2014 not extrapolating.';
export const CURVE_NON_FINITE_C3_REASON = 'No delivered-mass estimate: C3 was not computed for this cell.';
export const CURVE_INVALID_INPUT_REASON = 'invalid cell data';

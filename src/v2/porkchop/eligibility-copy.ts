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

/**
 * T8 (§9.27 item 2.9): Compare's mass column holds a reference mass, so there EL-1 to EL-3 say
 * so. The planner and the MCP keep EL-1 to EL-3 as approved.
 */
export function compareStatusLine(line: string): string {
  return line.replace('Delivered mass not certified.', 'Reference mass not certified.');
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

// Front E1 audit fix copy (SLICE_20_FOUNDING.md \u00a79.23 item 7, EL-6 to EL-10), approved by Hudson.

/** EL-6: Compare's chip for a row whose best window is ineligible. */
export const EL6_NOT_CERTIFIED_CHIP = 'not certified';
/** EL-7: the title of that chip. */
export const EL7_NOT_CERTIFIED_CHIP_TITLE =
  "This row's best window is not certified, so it is left out of the Pareto comparison. Its status line says why.";
/** EL-8: appended to Compare's dominance legend. */
export const EL8_DOMINANCE_LEGEND_ADDITION =
  'Rows whose best window is not certified read "not certified" and are left out of the comparison.';
/** EL-10: the MCP assumption for a cell at a site outside the direct-injection band (replaces the untrue "mass is still shown"). */
export const EL10_SITE_OUTSIDE_BAND_ASSUMPTION =
  'Selected site is outside the direct-injection screening band for this cell (siteFeasible:false); the delivered mass is under diagnostics and is not certified.';

// Front E close copy (\u00a79.26 item 4), approved by Hudson.

/** C8: explain_cell's and dla_feasibility's assumption for a cell whose selected site is outside its direct-injection band. */
export const C8_RED_LAUNCH_GEOMETRY_ASSUMPTION =
  'The selected site\'s launch geometry is outside its direct-injection band (RED), so this cell is not feasible at screening fidelity.';

/**
 * Existing planner sentences, moved here unchanged so the MCP reads the planner's own words
 * (\u00a79.23 item 3: "the planner's existing RED headline, verbatim"; item 4, E1-16: the AMBER caveat).
 * The planner card imports them from here; neither is retyped anywhere.
 */
export const RED_LAUNCH_GEOMETRY_HEADLINE = 'Not feasible at screening fidelity';
export const AMBER_MASS_CAVEAT =
  'Delivered mass excludes the launch-site payload penalty for this DLA band; Aster does not model that penalty.';

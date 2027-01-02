// The sample-return total's strings: SLICE_20_FOUNDING.md \u00A79.21 (E-1 to E-12), approved by
// Hudson 2026-12-09, and \u00A79.25 item 3 (MG-1). UI code imports these; it never retypes them.
// E-5 is D-34 and D-35 (return-leg-copy.ts); E-9 is in eligibility-copy.ts; MG-2 and MG-3 are
// the margin sentences the page already builds around MG-1. Non-ASCII is written as \u escapes:
// \u221E infinity, \u0394 Delta.
//
// Placeholders follow \u00A79.14 item 9: {D} {B} the support boundary's encounter date label and
// body; {dep} the paired return's departure (formatJdTdb); {earthEnd} the last Earth sample.

/** E-1: the departure row in sample-return mode, stack and cost card. */
export const E1_DEPARTURE_LABEL = 'Departure burn (paired return)';

/** E-2: the assumptions clause for the departure burn. */
export function e2DepartureAssumption(dep: string, m: string): string {
  return `departure = the asteroid-departure v\u221E of the paired return in the Return leg panel (${dep}, M=${m}); that return is chosen for the lowest departure burn, not the lowest total or the shortest mission`;
}

/** E-3: the entry-control line. */
export const E3_ENTRY_CONTROL_LABEL = 'Entry-control \u0394v (to meet the NHATS 12 km/s entry profile)';

/** E-4: {reason} is D-29 to D-32. */
export function e4NotComputed(reason: string): string {
  return `Sample-return total not computed: ${reason}`;
}

/** E-6: shown in sample-return mode when the body has a support boundary. */
export function e6FilterNote(date: string, body: string): string {
  return `With the filter on, returns departing at or after the ${date} ${body} encounter are excluded, so this total can change when the filter is turned off.`;
}

/** E-7 */
export const E7_NO_DURATION_NOTE =
  'This total does not depend on how long the mission takes: the paired return is chosen by departure burn alone.';

/** E-8, for the total. */
export function e8TotalEstimate(total: string, date: string, body: string): string {
  return `Estimate, not certified: ${total} with a return that departs the asteroid at or after the ${date} ${body} encounter, where Aster's orbit for this body is not supported.`;
}

/** E-8, for the mass. */
export function e8MassEstimate(mass: string): string {
  return `Estimate, not certified: ${mass}, on the same return.`;
}

/** E-10, as amended by SLICE_21_FOUNDING.md SS9.2: the stored positions reach 2060, the search stops earlier. */
export function e10NoEarthPositions(earthEnd: string): string {
  return `No estimate: this search uses Earth positions only up to ${earthEnd}. A cell that arrives at the asteroid earlier might return by then.`;
}

/** E-11 */
export const E11_NO_LAMBERT_SOLUTION =
  'No estimate: no Lambert solution exists in this search window. A longer stay or flight-time range might contain one.';

/** E-12 */
export function e12NotPropagatable(message: string): string {
  return `No estimate: this orbit cannot be propagated by Aster's two-body model (${message}).`;
}

/** MG-1: the sample-return margin base, defined beside the margin policy that states it. */
export { MG1_SAMPLE_RETURN_MARGIN_BASE } from './launch-vehicles.js';

// Approved copy for the Return leg panel (porkchop page), compare's Return burn column and
// the sample-return sentence. UI code imports these; it never retypes them. Non-ASCII is
// written as \u escapes: \u2014 em dash, \u2013 en dash, \u00B7 middle dot, \u221E infinity,
// \u00B2 superscript two, \u00B0 degree, \u0394 Delta, \u2026 ellipsis.
//
// Source: SLICE_20_FOUNDING.md SS9.14 item 9 (D-1 .. D-33, approved by Hudson 2026-12-06),
// SS9.15 item 3 (D-13a, D-13c, D-34, D-35; approved 2026-12-07), SS9.16 (D-13b corrected,
// D-13d withdrawn; approved 2026-12-07) and SS9.17 (Front D audit 1 rulings; approved
// 2026-12-07): D-7 with its grid suffix (item 3); the singular forms of D-18 to D-21 (item
// 5.1); the D-16 row labels (item 5.2); VInfValue's refusal text (item 5.3); D-27's {dep} in
// compare's ISO date format (item 5.4); and SS9.19 item 1 (approved 2026-12-07): D-18, D-23 and
// D-30 state the exact Earth-span cutoff, {earthEnd}.
//
// Placeholders, per SS9.14 item 9 as corrected by SS9.17 item 5.4: {dep} {arr} {epoch} are
// dates in the pinned readout's date format (formatJdTdb) on the panel, and compare's ISO date
// (YYYY-MM-DD) in D-27; {D} {B} the support boundary's encounter date label and body; numbers
// arrive already formatted by the caller (SS9.14 item 5, SS9.15 item 2.7). {earthEnd} (SS9.19
// item 1) is the last Earth sample's epoch, read from the data (earthMaxTdbSeconds) and formatted
// "YYYY-MM-DD HH:MM TDB" by formatTdbSecondsIsoMinute (format-jd.ts); it is never typed here.

/** A notice sentence plus the control that follows it (the sentence ends with an em dash and a space). */
export interface ReturnLegNotice {
  readonly text: string;
  readonly control: string;
}

/** D-1 */
export const RETURN_LEG_TITLE = 'Return leg \u2014 asteroid to Earth';

/** D-2 */
export const RETURN_LEG_EMPTY = 'Pin a cell to see its paired return.';

/** D-3 */
export const RETURN_LEG_NO_OUTBOUND =
  'The pinned cell has no converged outbound transfer, so no return is paired with it.';

/** D-34 */
export const RETURN_LEG_COMPUTING = 'Computing the paired return (M=0 and M=1)\u2026';

/** D-35 */
export function returnLegErrorText(message: string): string {
  return `The paired return could not be computed: ${message} \u2014 pin the cell again to retry.`;
}

/** D-4. smin and smax are the stay window's bounds as stored (8 and 730.5). */
export function returnSearchWindowText(smin: string, smax: string): string {
  return (
    `Return departures searched ${smin}\u2013${smax} d after arrival (730.5 d is a screening choice, ` +
    'not a sourced value); the return with the lowest asteroid-departure v\u221E is shown. ' +
    'Families searched: M=0 and M=1.'
  );
}

/** D-5. tof and stay are days to 3 decimals (SS9.20 item 5.3). */
export function returnDatesText(dep: string, arr: string, tof: string, stay: string): string {
  return `Departs the asteroid ${dep} \u00B7 arrives at Earth ${arr} \u00B7 ${tof} d flight \u00B7 ${stay} d at the asteroid`;
}

/** D-6 */
export function asteroidDepartureVInfText(x: string): string {
  return `Asteroid-departure v\u221E ${x} km/s \u2014 the spacecraft's departure burn in this model`;
}

/** D-7 with its approved grid suffix (SS9.17 item 3). gridLabel is the RETURN grid's label. */
export function earthArrivalText(x: string, c3: string, gridLabel: string): string {
  return `Earth-arrival v\u221E ${x} km/s \u00B7 arrival C3 ${c3} km\u00B2/s\u00B2 (${gridLabel})`;
}

/** VInfValue's refusal on the Return leg panel and compare (SS9.17 item 5.3). gridLabel is the return grid's label. */
export function vInfNotComputedText(quantity: string, gridLabel: string): string {
  return `${quantity} not computed (${gridLabel})`;
}

/** D-8 */
export function arrivalDeclinationText(d: string): string {
  return `Arrival declination ${d}\u00B0 \u2014 of the v\u221E velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)`;
}

/** D-9 */
export function entrySpeedWithinText(v: string): string {
  return `Natural entry speed ${v} km/s (inertial, at 125 km altitude) \u2014 within the NHATS 12 km/s entry profile`;
}

/** D-10 */
export function entrySpeedAboveText(v: string): string {
  return `Natural entry speed ${v} km/s (inertial, at 125 km altitude) \u2014 above the NHATS 12 km/s entry profile`;
}

/** D-11 */
export function entryControlDvText(x: string): string {
  return `Entry-control \u0394v ${x} km/s \u2014 a burn on approach that lowers the entry speed to 12 km/s`;
}

/** D-12 */
export function revolutionsText(m: string, branch: string): string {
  return `Revolutions: M=${m}, ${branch} branch`;
}

/** D-13 */
export function orbitElementsText(provenance: string, tier: string): string {
  return `Orbit elements: ${provenance} \u00B7 tier ${tier}`;
}

/** D-13a (anchorSource 'sbdb'). */
export const ANCHOR_SOURCE_SBDB = 'JPL SBDB osculating elements';

/** D-13b (anchorSource 'horizons-reanchor', SS9.16 item 2). {epoch} is the record's reanchorEpochTdbJd. */
export function anchorSourceReanchoredText(epoch: string): string {
  return `computed from a JPL Horizons state vector at ${epoch} (replacing JPL SBDB's elements)`;
}

/** D-13c (anchorSource 'stale-unanchored'). */
export const ANCHOR_SOURCE_STALE_UNANCHORED = 'JPL SBDB elements, not re-anchored';

/** D-14 (both legs; also on the outbound pinned readout). */
export function epochAgeText(y: string, epoch: string): string {
  return `Asteroid position propagated ${y} years from its orbit epoch (${epoch})`;
}

/** D-15 */
export const RETURN_LEG_NOT_EVALUATED =
  'Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth\u2013Moon capture, catch feasibility.';

/** D-16 (the details block's summary). */
export const RETURN_LEG_VECTORS_SUMMARY = 'Vectors and constants';

/** D-16 row labels (SS9.17 item 5.2). */
export const RETURN_LEG_VECTOR_LABELS = {
  vInfE: 'Earth-arrival v\u221E',
  vInfAsteroidDeparture: 'Asteroid-departure v\u221E',
  v1: 'Lambert endpoint velocity at asteroid departure',
  v2: 'Lambert endpoint velocity at Earth arrival',
  mu: '\u03BC (Sun)',
} as const;

/** D-16: the unit and frame a vector row states (the kernel's vectorFrame is FRAME_HELIO_J2000_ICRF). */
export const RETURN_LEG_VECTOR_UNIT_FRAME = 'km/s, ICRF equatorial';

/** D-17 */
export const RETURN_LEG_DOWNLOAD =
  'Download this return grid (machine-readable JSON with every cell of both families; a large file meant for scripts, not for reading)';

/** D-18; singular ratified in SS9.17 item 5.1; {earthEnd} per SS9.19 item 1; its end per SLICE_21_FOUNDING.md SS9.2. */
export function earthSpanRefusedText(n: number, earthEnd: string): string {
  return n === 1
    ? `1 return cell refused: it arrives at Earth after ${earthEnd}, beyond the Earth positions this search uses.`
    : `${n} return cells refused: they arrive at Earth after ${earthEnd}, beyond the Earth positions this search uses.`;
}

/** D-19 (filter on); singular ratified in SS9.17 item 5.1. */
export function hiddenReturnCellsNotice(n: number, date: string, body: string): ReturnLegNotice {
  return n === 1
    ? { text: `1 return cell hidden: it departs the asteroid at or after the ${date} ${body} encounter \u2014 `, control: 'show it' }
    : { text: `${n} return cells hidden: they depart the asteroid at or after the ${date} ${body} encounter \u2014 `, control: 'show them' };
}

/** D-20 (filter off); singular ratified in SS9.17 item 5.1. */
export function shownReturnCellsNotice(n: number, date: string, body: string): ReturnLegNotice {
  return n === 1
    ? { text: `Showing 1 return cell that departs the asteroid at or after the ${date} ${body} encounter \u2014 `, control: 'hide it' }
    : { text: `Showing ${n} return cells that depart the asteroid at or after the ${date} ${body} encounter \u2014 `, control: 'hide them' };
}

/** D-21; singular ratified in SS9.17 item 5.1. */
export function throughSunRefusedText(n: number): string {
  return n === 1
    ? '1 return transfer refused: its arc passes within one solar radius of the Sun.'
    : `${n} return transfers refused: their arc passes within one solar radius of the Sun.`;
}

/** D-22 (selection kind 'no-supported'). */
export function noSupportedReturnNotice(date: string, body: string): ReturnLegNotice {
  return {
    text: `No return departs the asteroid before the ${date} ${body} encounter within the search window \u2014 `,
    control: 'turn off the filter',
  };
}

/** D-23 (selection kind 'all-earth-span'); {earthEnd} per SS9.19 item 1; its end per SLICE_21_FOUNDING.md SS9.2. */
export function returnAllEarthSpanText(earthEnd: string): string {
  return `Every return in the search window arrives at Earth after ${earthEnd}, beyond the Earth positions this search uses.`;
}

/** D-24 (selection kind 'none-converged'). */
export const RETURN_NONE_CONVERGED = 'No return in the search window has a Lambert solution.';

/** D-25 (selection kind 'not-propagatable'). */
export function returnNotPropagatableText(message: string): string {
  return `This orbit cannot be propagated, so no return is computed: ${message}`;
}

/** D-26: compare's column header. */
export const RETURN_BURN_HEADER = 'Return burn';

/** D-27: compare cell, selected. {dep} is compare's ISO date, YYYY-MM-DD (SS9.17 item 5.4). */
export function returnBurnCellText(x: string, dep: string): string {
  return `${x} km/s asteroid-departure v\u221E \u00B7 departs ${dep}`;
}

/** D-28: compare's header note, shown once. */
export const RETURN_BURN_HEADER_NOTE =
  'Compare searches single-revolution (M=0) returns only; for about half of bodies an M=1 return is cheaper, so this burn is an upper bound there.';

/** D-29: compare cell, 'no-supported'. */
export const RETURN_BURN_NO_SUPPORTED: ReturnLegNotice = {
  text: 'no supported return \u2014 ',
  control: 'turn off the filter',
};

/** D-30: compare cell, 'all-earth-span'; {earthEnd} per SS9.19 item 1. */
export function returnBurnAllEarthSpanText(earthEnd: string): string {
  return `arrives after ${earthEnd}`;
}

/** D-31: compare cell, 'none-converged'. */
export const RETURN_BURN_NONE_CONVERGED = 'no Lambert solution';

/** D-32: compare cell, 'not-propagatable'. */
export const RETURN_BURN_NOT_PROPAGATABLE = 'cannot be propagated';

// D-33 retired with the symmetric-return total (SS9.21 item 2, E-R7).

// Approved copy for the supported-windows filter and the through-sun status.
// UI code imports these; it never retypes them. The em dash is U+2014, written as —.
//
// Source list: S20-FRONT-CD-COPY-2026-12-01-A section C (C-1 .. C-10). Rulings since are
// recorded in SLICE_20_FOUNDING.md SS9.11. "Round 5" is S20_FRONT_C_FIX_ROUND5_2026-12-04,
// worded under Hudson's ruling of 2026-12-04 ("do round 5 keep the most truthful wording"),
// reviewed by Nova the same day. "Round 6" is S20_FRONT_C_FIX_ROUND6_2026-12-05, wording
// table final (Nova, 2026-12-05). "Round 7" is S20_FRONT_C_FIX_ROUND7_2026-12-05, wording
// final (Nova, 2026-12-05).
//
//   C-1   reworded: Hudson 2026-12-03 ("fix it the same way as C-2"); again in Rounds 5 and 6;
//         names its total ("{n} of the {T} windows that qualify without the filter"), Nova
//         2026-12-06, from the Clome re-gate in SLICE_20_FOUNDING.md SS9.12 (S20-FRONT-C-TAIL-2026-12-06-A)
//   C-2   reworded: Hudson 2026-12-03 (G-3) and 2026-12-04 (H-2); again in Round 5
//   C-3   reworded in Rounds 5 and 6
//   C-4   reworded in Round 5
//   C-5   reworded in Round 5
//   C-6   reworded in Round 5
//   C-7   reworded in Round 5
//   C-8   as listed
//   C-9   as listed
//   C-10  exists in the source list and adds no new string (the return grid reuses
//         propagationRefusalMessage in propagation-guard.ts), so nothing here exports it
//   C-11  added by S20-FRONT-C-FIX-2026-12-03-A; reworded in round 2 (G-4)
//   C-12  added by S20-FRONT-C-FIX-2026-12-03-A
//   C-13  added in round 2 (G-2); reworded in Round 5
//   C-14  added in Round 7
//   C-15  added in Round 7
//   C-16  added in Round 7
//   C-17  added in Round 7
//
// Strings with no id: the arrives-after note under a best window (reworded in Round 5) and
// the three persistent toggle labels (added in round 2, G-5; moved here in Round 5, text
// unchanged).
//
// A "counted window" (C-1, C-2, C-3) is a window that qualifies without the filter and
// whose best transfer (departure date and flight time) is in no qualifying window once
// late arrivals are excluded (supported-filter.ts, hiddenWindowCount).

/** C-8: the status token a through-sun cell reports. */
export const THROUGH_SUN_STATUS_TOKEN = 'through-sun';

/** C-9: shown beneath the token in a pinned readout. */
export const THROUGH_SUN_REFUSAL_COPY =
  'Refused: every solution for this cell flies through the Sun (perihelion below one solar radius).';

/** A notice sentence plus the control that follows it (the sentence ends with an em dash and a space). */
export interface FilterNotice {
  readonly text: string;
  readonly control: string;
}

/** The excluded population, named the way the predicate defines it (arrival >= the encounter instant). */
function lateArrivals(date: string, encounterBody: string): string {
  return `arrivals at or after the ${date} ${encounterBody} encounter`;
}

/**
 * C-1 / C-1s: compare, filter on, at least one window counted and at least one window still qualifies.
 * `n` is the counted windows (hiddenWindowCount); `total` is T, every window that qualifies without
 * the filter (the unfiltered `practical` length), so n <= total. A total at or below n is read as
 * "all of them" (n = T); the table has no other case for it.
 */
export function hiddenWindowsNotice(n: number, total: number, date: string, encounterBody: string): FilterNotice {
  const lead = total <= n
    ? n === 1
      ? 'The 1 window that qualifies without the filter has its'
      : `All ${n} windows that qualify without the filter have their`
    : n === 1
      ? `1 of the ${total} windows that qualify without the filter has its`
      : `${n} of the ${total} windows that qualify without the filter have their`;
  return {
    text: `${lead} best transfer (departure date and flight time) in no window that qualifies once ${lateArrivals(date, encounterBody)} are excluded — `,
    control: 'turn off the filter',
  };
}

/**
 * C-2 / C-2s: compare, filter on, no practical window. No window qualifies, so every
 * window that qualifies without the filter is a counted one and n is their number.
 */
export function noSupportedWindowNotice(n: number, date: string, encounterBody: string): FilterNotice {
  return {
    text: `No window qualifies once ${lateArrivals(date, encounterBody)} are excluded; ${n === 1 ? '1 window qualifies' : `${n} windows qualify`} without the filter — `,
    control: 'turn off the filter',
  };
}

/** C-3 / C-3s: compare, filter off, at least one window counted. */
export function shownUnsupportedWindowsNotice(n: number, date: string, encounterBody: string): FilterNotice {
  return {
    text: `With the filter on, ${n} of these windows would have ${n === 1 ? 'its' : 'their'} best transfer (departure date and flight time) in no qualifying window, because ${lateArrivals(date, encounterBody)} are excluded — `,
    control: 'turn on the filter',
  };
}

/** C-4: replaces the "global minimum" line only while the filter is on and hides at least one cell. */
export function lowestSupportedC3Line(c3: string, grid: string, date: string, encounterBody: string): string {
  return `lowest supported C3 ${c3} (${grid}); cells arriving at or after the ${date} ${encounterBody} encounter are excluded`;
}

/** C-5 / C-5s: porkchop grid extremes, filter on, at least one solved cell hidden. */
export function hiddenCellsNotice(n: number, date: string, encounterBody: string): FilterNotice {
  return n === 1
    ? { text: `1 solved cell hidden from these extremes: it arrives at or after the ${date} ${encounterBody} encounter — `, control: 'show it' }
    : { text: `${n} solved cells hidden from these extremes: they arrive at or after the ${date} ${encounterBody} encounter — `, control: 'show them' };
}

/**
 * C-6: porkchop, filter on, no cell arrives before the encounter. `total` is the number of
 * cells the filter removes; `solved` is how many of those have a solution.
 */
export function noSupportedCellNotice(total: number, solved: number, date: string, encounterBody: string): FilterNotice {
  return {
    text: `No cell in this grid arrives before the ${date} ${encounterBody} encounter; the filter hides all ${total} cell${total === 1 ? '' : 's'}, ${solved} of them solved — `,
    control: 'turn off the filter',
  };
}

/** C-7 / C-7s: porkchop, filter off, at least one solved cell the filter would hide. */
export function shownUnsupportedCellsNotice(n: number, date: string, encounterBody: string): FilterNotice {
  return n === 1
    ? { text: `Showing 1 solved cell that arrives at or after the ${date} ${encounterBody} encounter — `, control: 'hide it' }
    : { text: `Showing ${n} solved cells that arrive at or after the ${date} ${encounterBody} encounter — `, control: 'hide them' };
}

/** The note under a best window that arrives at or after the encounter (compare). */
export function arrivesAfterEncounterNote(
  arrival: string,
  date: string,
  encounterBody: string,
  label: string,
): string {
  return `This window arrives ${arrival}, at or after the ${date} ${encounterBody} encounter. Aster's orbit for ${label} is not supported from then on. Not certified; kept in its place in the list but left out of the Pareto comparison.`;
}

/** The persistent per-row toggle (compare), labelled by what it does next. */
export const SHOW_UNSUPPORTED_WINDOWS_LABEL = 'show unsupported windows';
export const HIDE_UNSUPPORTED_WINDOWS_LABEL = 'hide unsupported windows';
/** The persistent page checkbox (compare). */
export const HIDE_UNSUPPORTED_CHECKBOX_LABEL = 'Hide unsupported windows';

/**
 * C-11 (S20-FRONT-C-FIX-2026-12-03-A addendum, B-1): compare, filter on, EVERY
 * converged cell in the grid is unsupported — `allUnsupportedNoWindow`, distinct from
 * C-2/noSupportedWindow (which requires a hidden-window count of at least 1). Replaces
 * the NaN/Infinity-producing fallthrough to describeNoPracticalWindow.
 *
 * G-4 fix (S20_FRONT_C_FIX_ROUND2_2026-12-03): `encounterBody` is read from the
 * boundary's own `encounterBody` field, not hardcoded — an L1 body's encounter is not
 * always Earth (e.g. 391508's is Venus; see docs/tier-sizing-per-body.json). Also N-2:
 * "arrives after" -> "arrives at or after" (matches isArrivalAfterEncounter's own `>=`
 * predicate), and the sentence now ends with this file's own em-dash-and-space
 * convention (see the FilterNotice doc comment above) instead of ". ".
 */
export function allUnsupportedNoWindowNotice(date: string, encounterBody: string): FilterNotice {
  return {
    text: `Every solvable cell in this grid arrives at or after the ${date} ${encounterBody} encounter, so no supported window can be shown — `,
    control: 'turn off the filter',
  };
}

/**
 * C-12 (S20-FRONT-C-FIX-2026-12-03-A addendum, N-3 ratification): the compare
 * threshold cell's token for "no threshold to show" (noSupportedWindow or
 * allUnsupportedNoWindow) — the same em dash formatC3WithUnits already uses as its
 * own null/refusal rendering elsewhere on this page. Tracked here rather than
 * inlined so it is one named string, not a repeated literal.
 */
export const NO_THRESHOLD_TOKEN = '—';

/**
 * C-13 (G-2 fix): porkchop, filter on, at least one cell arrives before the encounter (so
 * C-6 does not apply) but NONE of those has a solution — `noPreDateSolution`. Re-derived
 * case (1620, M=1, production grid): 4 cells arrive before the encounter, 0 of them solve.
 * No count: the pre-encounter cells that failed to solve were not hidden by the filter.
 */
export function noPreDateSolutionNotice(date: string, encounterBody: string): FilterNotice {
  return {
    text: `No cell arriving before the ${date} ${encounterBody} encounter has a solution — `,
    control: 'turn off the filter',
  };
}

// C-14, C-15 and C-16 replace the porkchop grid-extremes wording only while the filter is
// on and hides at least one solved cell. When no hidden cell is solved, "in this grid" is
// true and the view keeps it.

/** The cells the extremes are then taken over, named by the same boundary. */
function earlyArrivalCells(date: string, encounterBody: string): string {
  return `cells arriving before the ${date} ${encounterBody} encounter`;
}

/** C-14: the lowest-extreme label. */
export function lowestSupportedExtremeLabel(date: string, encounterBody: string): string {
  return `Lowest departure C3 among ${earlyArrivalCells(date, encounterBody)}`;
}

/** C-15: the highest-extreme label. */
export function highestSupportedExtremeLabel(date: string, encounterBody: string): string {
  return `Highest departure C3 among ${earlyArrivalCells(date, encounterBody)}`;
}

/** C-16: the first sentence under the "Grid extremes" heading. */
export function supportedExtremesFactsSentence(date: string, encounterBody: string): string {
  return `Facts about the ${earlyArrivalCells(date, encounterBody)}.`;
}

/**
 * C-17: the compare mass note in the C-2 state only (filter on, no window qualifies, at
 * least one qualifies without the filter), where "no practical window" would be false of
 * the body. Every other no-window row keeps "no practical window".
 */
export const NO_WINDOW_WITH_FILTER_MASS_NOTE = 'no window qualifies with the filter on';

// Approved copy for the supported-windows filter and the through-sun status
// (S20-FRONT-CD-COPY-2026-12-01-A section C, strings C-1 .. C-10; S20-FRONT-C-FIX-
// 2026-12-03-A addendum: C-11, C-12; S20_FRONT_C_FIX_ROUND2_2026-12-03 addendum: C-13).
// UI code imports these; it never retypes them. The em dash is U+2014, written as —.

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

const AFTER_DATE_CLAUSE = 'arrive after the date Aster can vouch for this orbit — ';
const AFTER_DATE_CLAUSE_ONE = 'arrives after the date Aster can vouch for this orbit — ';

/**
 * C-1 / C-1s (S20_FRONT_C_FIX_ROUND2_2026-12-03 addendum, Hudson's ruling on the
 * C-1 open question, 2026-12-03, verbatim: "fix it the same way as C-2"): compare,
 * filter on, at least one window hidden but at least one supported window survives.
 * Reworded to the same generic pattern as C-2 (`noSupportedWindowNotice`) — "N
 * window(s) is/are affected by the filter" — with no claim about WHY (arrival-
 * after-date vs squeezed-below-B_min-after-mask; the G-1 fix means a hidden window
 * is not always one whose own argmin "arrives after the date" — it can be a
 * supported argmin whose component's breadth shrank below B_min after masking).
 * Round 2's own founding-doc addendum (SLICE_20_FOUNDING.md SS9.11) had flagged
 * this as the same defect C-2 had before Hudson's ruling and left it unchanged
 * pending that ruling; this is that fix.
 */
export function hiddenWindowsNotice(n: number): FilterNotice {
  return n === 1
    ? { text: '1 window is affected by the filter — ', control: 'show it' }
    : { text: `${n} windows are affected by the filter — `, control: 'show them' };
}

/**
 * C-2 / C-2s: compare, filter on, no supported window. Wording per Hudson's ruling
 * (2026-12-04, verbatim, round 3 H-2 fix): drop the old lead clause ("No window in
 * this grid arrives before {date}") entirely rather than patch it — it is not
 * reliably true (a window whose cells arrive before the boundary can still fail to
 * survive masking via breadth-collapse, the same G-1 mechanism; see H-3's shared-
 * definition fix in supported-filter.ts). Replace with a clause that claims only
 * what's actually true: no PRACTICAL window survives, full stop. The `date`
 * parameter is kept for call-site stability but is no longer used in the text —
 * the new wording makes no claim about arrival dates.
 */
export function noSupportedWindowNotice(n: number, _date: string): FilterNotice {
  return n === 1
    ? { text: 'No practical window survives the filter — 1 window is affected by the filter — ', control: 'show it' }
    : { text: `No practical window survives the filter — ${n} windows are affected by the filter — `, control: 'show them' };
}

/** C-3 / C-3s: compare, filter off, at least one window the filter would hide. */
export function shownUnsupportedWindowsNotice(n: number): FilterNotice {
  return n === 1
    ? { text: 'Showing 1 window that ' + AFTER_DATE_CLAUSE_ONE, control: 'hide it' }
    : { text: `Showing ${n} windows that ` + AFTER_DATE_CLAUSE, control: 'hide them' };
}

/** C-4: replaces the "global minimum" line only while the filter is on and hides at least one cell. */
export function lowestSupportedC3Line(c3: string, grid: string, date: string): string {
  return `lowest supported C3 ${c3} (${grid}); cells arriving on or after ${date} are excluded`;
}

/** C-5 / C-5s: porkchop grid extremes, filter on, at least one cell hidden. */
export function hiddenCellsNotice(n: number): FilterNotice {
  return n === 1
    ? { text: '1 cell hidden from these extremes: it arrives after the date Aster can vouch for this orbit — ', control: 'show it' }
    : { text: `${n} cells hidden from these extremes: they arrive after the date Aster can vouch for this orbit — `, control: 'show them' };
}

/** C-6 / C-6s: porkchop, filter on, no supported cell. */
export function noSupportedCellNotice(n: number, date: string): FilterNotice {
  return n === 1
    ? { text: `No cell in this grid arrives before ${date}; 1 unsupported cell is hidden — `, control: 'show it' }
    : { text: `No cell in this grid arrives before ${date}; ${n} unsupported cells are hidden — `, control: 'show them' };
}

/** C-7 / C-7s: porkchop, filter off, at least one cell the filter would hide. */
export function shownUnsupportedCellsNotice(n: number): FilterNotice {
  return n === 1
    ? { text: 'Showing 1 cell that arrives after the date Aster can vouch for this orbit — ', control: 'hide it' }
    : { text: `Showing ${n} cells that arrive after the date Aster can vouch for this orbit — `, control: 'hide them' };
}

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
 * C-13 (S20_FRONT_C_FIX_ROUND2_2026-12-03 addendum, G-2 fix): porkchop, filter on,
 * at least one cell arrives before {date} (so C-6/`noPreDateCell` is false) but NONE
 * of them has a solution — `noPreDateSolution`. Distinct from C-6, which is a literal
 * claim that no cell arrives before the date at all; re-derived case (1620, M=1,
 * production grid): 4 cells arrive before the encounter, 0 of them solve. No count in
 * the sentence — the pre-date cells that failed to solve are not a "hidden" count (the
 * filter did not hide them; they never solved), so there is nothing a "show them"
 * control would reveal. The control reuses C-11's "turn off the filter" wording.
 */
export function noPreDateSolutionNotice(date: string): FilterNotice {
  return {
    text: `No cell before ${date} has a solution — `,
    control: 'turn off the filter',
  };
}

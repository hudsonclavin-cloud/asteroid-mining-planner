// Approved copy for the supported-windows filter and the through-sun status
// (S20-FRONT-CD-COPY-2026-12-01-A section C, strings C-1 .. C-10). UI code
// imports these; it never retypes them. The em dash is U+2014, written as —.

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

/** C-1 / C-1s: compare, filter on, at least one window hidden. */
export function hiddenWindowsNotice(n: number): FilterNotice {
  return n === 1
    ? { text: '1 window hidden: it ' + AFTER_DATE_CLAUSE_ONE, control: 'show it' }
    : { text: `${n} windows hidden: they ` + AFTER_DATE_CLAUSE, control: 'show them' };
}

/** C-2 / C-2s: compare, filter on, no supported window; {date} is the boundary's encounterDateLabel. */
export function noSupportedWindowNotice(n: number, date: string): FilterNotice {
  return n === 1
    ? { text: `No window in this grid arrives before ${date}; 1 unsupported window is hidden — `, control: 'show it' }
    : { text: `No window in this grid arrives before ${date}; ${n} unsupported windows are hidden — `, control: 'show them' };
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
 */
export function allUnsupportedNoWindowNotice(date: string): FilterNotice {
  return {
    text: `Every solvable cell in this grid arrives after the ${date} Earth encounter, so no supported window can be shown. `,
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

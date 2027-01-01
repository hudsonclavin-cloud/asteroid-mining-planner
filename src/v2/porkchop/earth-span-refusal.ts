/**
 * DEC-21-3: the end of the Earth data is a refusal, not a crash. A porkchop grid reads Earth at its departure times,
 * so the first and last of them are checked against the loaded series before anything is computed. No date is moved.
 */
import type { CanonicalState } from '../core/types.js';
import { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } from '../core/units.js';
import type { PorkchopGridParams } from './grid-compute.js';

const J2000_UNIX_SECONDS = 946_728_000;

/** The calendar date (TDB) of a time in TDB seconds since J2000. */
function tdbDate(tdbSeconds: number): string {
  return new Date((tdbSeconds + J2000_UNIX_SECONDS) * 1000).toISOString().slice(0, 10);
}

/** The sentence a page shows in place of the grid, or null when the series covers every departure. */
export function earthSpanRefusal(
  gridParams: Pick<PorkchopGridParams, 'depStartJD' | 'depEndJD' | 'nDep'>,
  earthStateSeries: readonly CanonicalState[],
): string | null {
  const { depStartJD, depEndJD, nDep } = gridParams;
  // The kernel's own last departure (grid-compute.ts buildLinspace), which can differ from depEndJD in the last bit.
  const lastJD = nDep <= 1 ? depStartJD : depStartJD + ((depEndJD - depStartJD) / (nDep - 1)) * (nDep - 1);
  const needFirst = (depStartJD - J2000_TDB_JULIAN_DATE) * SECONDS_PER_DAY;
  const needLast = (lastJD - J2000_TDB_JULIAN_DATE) * SECONDS_PER_DAY;
  const first = earthStateSeries[0].tdbSeconds;
  const last = earthStateSeries[earthStateSeries.length - 1].tdbSeconds;
  if (needFirst >= first && needLast <= last) {
    return null;
  }
  return `Earth position data runs from ${tdbDate(first)} to ${tdbDate(last)} (TDB). `
    + `These launch dates need ${tdbDate(needFirst)} to ${tdbDate(needLast)}.`;
}

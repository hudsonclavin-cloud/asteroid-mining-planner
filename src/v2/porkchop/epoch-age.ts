// Epoch age (S20 Front D, step 5; SS9.14 item 5, copy D-14):
//   "Asteroid position propagated {y} years from its orbit epoch ({epoch})"
//
// The asteroid's position is a two-body propagation from the epoch of its osculating
// elements. The further from that epoch, the less the position is worth, in either
// direction, so the age is a MAGNITUDE: a position 2.4 years before the epoch and one
// 2.4 years after it are both "2.4 years". Rounded to 0.1 year, half away from zero.
//
//   outbound: the asteroid at the pinned cell's arrival epoch;
//   return:   the asteroid at the selected return's departure epoch.
//
// Pure: no app/ or view imports.

import { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } from '../core/units.js';
import { formatJdTdb } from './format-jd.js';

const DAYS_PER_JULIAN_YEAR = 365.25;

export interface EpochAge {
  /** Magnitude in years, already rounded to 0.1. Never negative. */
  readonly years: number;
  /** `years` as printed: one decimal, e.g. "2.4". */
  readonly yearsText: string;
  /** The orbit epoch, in the pinned readout's date format (e.g. "2024 Feb 10"). */
  readonly epochLabel: string;
}

/** Both arguments are TDB seconds since J2000 (the units of `elements.epochTdbSeconds` and of the return grid's epochs). */
export function epochAge(epochTdbSeconds: number, atTdbSeconds: number): EpochAge {
  const days = (atTdbSeconds - epochTdbSeconds) / SECONDS_PER_DAY;
  const years = Math.round((Math.abs(days) / DAYS_PER_JULIAN_YEAR) * 10) / 10;
  return {
    years,
    yearsText: years.toFixed(1),
    epochLabel: formatJdTdb(J2000_TDB_JULIAN_DATE + epochTdbSeconds / SECONDS_PER_DAY),
  };
}

/** Outbound leg: the asteroid is propagated to the pinned cell's arrival, depJD + tofDays (JD TDB). */
export function outboundEpochAge(epochTdbSeconds: number, arrivalJdTdb: number): EpochAge {
  return epochAge(epochTdbSeconds, (arrivalJdTdb - J2000_TDB_JULIAN_DATE) * SECONDS_PER_DAY);
}

/** Return leg: the asteroid is propagated to the selected return's departure (TDB seconds). */
export function returnEpochAge(epochTdbSeconds: number, asteroidDepartureTdbSeconds: number): EpochAge {
  return epochAge(epochTdbSeconds, asteroidDepartureTdbSeconds);
}

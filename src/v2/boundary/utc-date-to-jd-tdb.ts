/**
 * The one conversion from a UTC calendar date to a Julian date (TDB) that the pages use: 00:00 UTC of the date, plus
 * TDB_MINUS_UTC_SECONDS.
 */
import { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } from '../core/units.js';
import { TDB_MINUS_UTC_SECONDS } from '../core/units/utc-to-tdb.js';

const J2000_UNIX_SECONDS = 946_728_000;

export function utcDateToJdTdb(utcDate: string): number {
  const utcMillis = Date.parse(`${utcDate}T00:00:00Z`);
  if (!Number.isFinite(utcMillis)) {
    throw new Error(`Invalid UTC date '${utcDate}'`);
  }
  const tdbSecondsSinceJ2000 = utcMillis / 1000 - J2000_UNIX_SECONDS + TDB_MINUS_UTC_SECONDS;
  return J2000_TDB_JULIAN_DATE + tdbSecondsSinceJ2000 / SECONDS_PER_DAY;
}

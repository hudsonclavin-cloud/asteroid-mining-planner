// The pinned readout's date format, "2031 Mar 05", from a Julian date (TDB). Moved here unchanged from
// porkchop-view.ts (S20 Front D step 5) so the epoch-age helper and the readout cannot drift apart.
// Pure: no app/ or view imports.

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function jdTdbToDateParts(jdTdb: number): { year: number; monthIndex: number; day: number } {
  const shiftedJulianDay = jdTdb + 0.5;
  const z = Math.floor(shiftedJulianDay);
  const fractionalDay = shiftedJulianDay - z;
  let a = z;
  if (z >= 2_299_161) {
    const alpha = Math.floor((z - 1_867_216.25) / 36_524.25);
    a = z + 1 + alpha - Math.floor(alpha / 4);
  }
  const b = a + 1_524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const exactDay = b - d - Math.floor(30.6001 * e) + fractionalDay;
  const day = Math.floor(exactDay);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4_716 : c - 4_715;
  return { year, monthIndex: month - 1, day };
}

export function formatJdTdb(jdTdb: number): string {
  const { year, monthIndex, day } = jdTdbToDateParts(jdTdb);
  return `${year} ${MONTH_LABELS[monthIndex]} ${String(day).padStart(2, '0')}`;
}

/** The same calendar date as formatJdTdb, as YYYY-MM-DD (S20 Front D2: the return-grid download's file name). */
export function formatJdTdbIsoDate(jdTdb: number): string {
  const { year, monthIndex, day } = jdTdbToDateParts(jdTdb);
  return `${String(year).padStart(4, '0')}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

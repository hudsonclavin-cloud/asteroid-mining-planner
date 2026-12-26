// node guard-search.mjs <compiled departure-range.js>
// Does the last-date guard of departureCoverage ever fire? For every UTC date 2026-01-01..2060-12-31 and for last
// samples within +-8 floating-point steps of that date's UTC midnight (and at the real data's stamps, TDB midnight),
// compare the coverage's lastDateUtc and firstDateUtc with the DEFINITION, checked through resolveDepartureRange:
//   to = lastDateUtc is not refused as after the data; to = the next day is.
//   from = firstDateUtc is not refused as before the data; from = the day before is.
// Counts how often the guard branch (the rendered date's own midnight lies past the sample) is taken.
import { pathToFileURL } from 'node:url';
const range = await import(pathToFileURL(process.argv[2]).href);
const J2000 = 2451545.0; const DAY = 86400;
const shift = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const step = (x, n) => { const f = new Float64Array([x]); const u = new BigInt64Array(f.buffer); u[0] += BigInt(n); return f[0]; };
let cases = 0; let guardLast = 0; let guardFirst = 0; let brokenLast = 0; let brokenFirst = 0; const examples = [];
for (let d = '2026-01-01'; d <= '2060-12-31'; d = shift(d, 1)) {
  const midnightJd = range.utcMidnightToJdTdb(d);
  const s0 = (midnightJd - J2000) * DAY;
  const stamps = [(Date.parse(`${d}T00:00:00Z`) / 86400000 + 2440587.5 - J2000) * DAY];
  for (let k = -8; k <= 8; k += 1) stamps.push(step(s0, k));
  for (const s of stamps) {
    cases += 1;
    // as the last sample
    const far = (range.utcMidnightToJdTdb('2020-01-01') - J2000) * DAY;
    const c = range.departureCoverage(far, s);
    const okLast = !range.resolveDepartureRange({ from: '2021-01-01', to: c.lastDateUtc }, c).refusals?.some((r) => r.reason === 'after-data')
      && range.resolveDepartureRange({ from: '2021-01-01', to: shift(c.lastDateUtc, 1) }, c).refusals?.some((r) => r.reason === 'after-data') === true;
    if (!okLast) { brokenLast += 1; if (examples.length < 3) examples.push({ as: 'last', d, s, last: c.lastDateUtc }); }
    const rendered = new Date(((c.lastSampleJdTdb - J2000) * DAY - 69.184 + 946728000) * 1000).toISOString().slice(0, 10);
    if (rendered !== c.lastDateUtc) guardLast += 1;
    // as the first sample
    const late = (range.utcMidnightToJdTdb('2070-01-01') - J2000) * DAY;
    const c2 = range.departureCoverage(s, late);
    const okFirst = !range.resolveDepartureRange({ from: c2.firstDateUtc, to: '2069-01-01' }, c2).refusals?.some((r) => r.reason === 'before-data')
      && range.resolveDepartureRange({ from: shift(c2.firstDateUtc, -1), to: '2069-01-01' }, c2).refusals?.some((r) => r.reason === 'before-data') === true;
    if (!okFirst) { brokenFirst += 1; if (examples.length < 6) examples.push({ as: 'first', d, s, first: c2.firstDateUtc }); }
  }
}
console.log(JSON.stringify({ cases, lastDateGuardTaken: guardLast, lastDateDisagreesWithTheCheck: brokenLast, firstDateDisagreesWithTheCheck: brokenFirst, examples }, null, 1));

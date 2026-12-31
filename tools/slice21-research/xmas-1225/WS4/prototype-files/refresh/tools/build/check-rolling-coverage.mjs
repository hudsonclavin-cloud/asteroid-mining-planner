#!/usr/bin/env node
// The weekly coverage check (S21-R6, LOCK-12): fail when the rolling sky data has fewer than 60 days left.
//
//   node tools/build/check-rolling-coverage.mjs [--now 2027-03-15T00:00:00Z]
//
// The end of coverage is read from the four rolling files themselves (the last sample of every series), not from a
// record about them. Exit 0: at least 60 days left. Exit 1: fewer than 60 days, or the files disagree or cannot be
// read. The last line printed is one sentence with the numbers.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const MINIMUM_DAYS_LEFT = 60;
export const ROLLING_FILE_PATHS = [
  'src/v2/data/horizons-inner-system-rolling.json',
  'src/v2/data/horizons-jupiter-system-rolling.json',
  'src/v2/data/horizons-mars-system-rolling.json',
  'src/v2/data/horizons-saturn-system-rolling.json',
];
const DAY_MS = 86_400_000;
const UNIX_EPOCH_JD = 2_440_587.5;
/** TDB runs 69.184 s ahead of UTC (TT - UTC, fixed since 2017; the periodic TDB - TT term is under 2 ms). */
const TDB_MINUS_UTC_MS = 69_184;

/** The UTC instant (ms) of the earliest "last sample" over every series of every file. */
export function coverageEndUtcMs(fixtures) {
  let endJd = Infinity;
  for (const fixture of fixtures) {
    const series = Object.values(fixture.targets ?? {});
    if (series.length === 0) {
      throw new Error('a rolling file has no targets');
    }
    for (const target of series) {
      const last = target.records?.at(-1)?.[0];
      if (typeof last !== 'number' || !Number.isFinite(last)) {
        throw new Error('a series has no readable last sample');
      }
      endJd = Math.min(endJd, last);
    }
  }
  return (endJd - UNIX_EPOCH_JD) * DAY_MS - TDB_MINUS_UTC_MS;
}

/** { daysLeft, ok, endUtc }: ok is false when fewer than MINIMUM_DAYS_LEFT days are left at `nowMs`. */
export function rollingCoverage(fixtures, nowMs) {
  const endMs = coverageEndUtcMs(fixtures);
  const daysLeft = (endMs - nowMs) / DAY_MS;
  return { daysLeft, ok: daysLeft >= MINIMUM_DAYS_LEFT, endUtc: new Date(endMs).toISOString() };
}

function main() {
  const nowIndex = process.argv.indexOf('--now');
  const nowMs = nowIndex === -1 ? Date.now() : Date.parse(process.argv[nowIndex + 1]);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`--now must be an ISO time, got ${process.argv[nowIndex + 1]}`);
  }
  const fixtures = ROLLING_FILE_PATHS.map((relative) => JSON.parse(fs.readFileSync(path.join(repoRoot, relative), 'utf8')));
  const { daysLeft, ok, endUtc } = rollingCoverage(fixtures, nowMs);
  // Rounded down, so a failing check never prints the minimum itself.
  const shown = (Math.floor(daysLeft * 100) / 100).toFixed(2);
  const sentence = `rolling sky data ends ${endUtc}; ${shown} days left at ${new Date(nowMs).toISOString()}; the minimum is ${MINIMUM_DAYS_LEFT}`;
  console.log(ok ? `OK: ${sentence}` : `FAIL: ${sentence}`);
  process.exit(ok ? 0 : 1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`FAIL: ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  }
}

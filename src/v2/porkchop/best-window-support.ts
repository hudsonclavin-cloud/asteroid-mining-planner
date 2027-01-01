// S21-R2 (a), the catalog honesty interim: does a body's cached best window pass the
// orbitSupport part of the eligibility check? The site's own copy of the MCP's
// `bestWindowEligibility` (the MCP's best-window.ts); the site does not import from mcp/.
// tests/v2-best-window-support.test.mjs holds the two equal over every committed body.
//
// Pure module: no app/ or view imports.

import type { LambertScreenResult } from '../boundary/lambert-screen-cache.js';
import type { TierAssignment } from '../boundary/tier-assignments.js';
import { J2000_TDB_JULIAN_DATE, SECONDS_PER_DAY } from '../core/units.js';
import { TDB_MINUS_UTC_SECONDS } from '../core/units/utc-to-tdb.js';
import { type EligibilityPart, isFailing, isNotAValidTarget, orbitSupportPart } from './eligibility.js';

const UNIX_TO_J2000_SECONDS = 946_728_000;

/** UTC midnight of 'YYYY-MM-DD' as a TDB Julian date, by the arithmetic the MCP uses. */
function utcMidnightToJdTdb(utcDate: string): number {
  const utcMillis = Date.parse(`${utcDate}T00:00:00Z`);
  if (!Number.isFinite(utcMillis)) {
    throw new Error(`Invalid UTC date '${utcDate}'`);
  }
  const tdbSecondsSinceJ2000 = utcMillis / 1000 - UNIX_TO_J2000_SECONDS + TDB_MINUS_UTC_SECONDS;
  return J2000_TDB_JULIAN_DATE + tdbSecondsSinceJ2000 / SECONDS_PER_DAY;
}

/**
 * The orbitSupport part for the cached best window, or null when there is no window to judge:
 * an L0 body (its row has its own treatment) or a screen row without a departure date or flight time.
 */
export function bestWindowSupport(
  tier: TierAssignment | null | undefined,
  screen: Pick<LambertScreenResult, 'minC3Date' | 'minC3TofDays'>,
): EligibilityPart | null {
  if (isNotAValidTarget(tier) || screen.minC3Date === null || screen.minC3TofDays === null) {
    return null;
  }
  return orbitSupportPart(tier, {
    status: 'ok',
    depJD: utcMidnightToJdTdb(screen.minC3Date),
    tofDays: screen.minC3TofDays,
  });
}

/** True when the cached best window is refused by the eligibility check. */
export function isBestWindowNotCertified(
  tier: TierAssignment | null | undefined,
  screen: Pick<LambertScreenResult, 'minC3Date' | 'minC3TofDays'>,
): boolean {
  const support = bestWindowSupport(tier, screen);
  return support !== null && isFailing(support);
}

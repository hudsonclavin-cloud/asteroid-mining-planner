// S20_MCP_CATALOG R1 (ultrareview #1, F1): whether a body's cached best window passes the
// orbitSupport part of the eligibility check. get_body and search_bodies serve the cached window
// as plain values (they never refuse, SS9.23 item 1); this field says whether the cell tools would
// certify that cell. It is the same check the cell tools run, on the cell built the way they build
// one from a date and a flight time.

import type { LambertScreenResult } from '../../../src/v2/boundary/lambert-screen-cache.js';
import type { TierAssignment } from '../../../src/v2/boundary/tier-assignments.js';
import { type EligibilityPart, isFailing, isNotAValidTarget, orbitSupportPart } from '../../../src/v2/porkchop/eligibility.js';
import { utcMidnightToJdTdb } from './compute-shared.js';

export interface BestWindowEligibility {
  readonly eligible: boolean;
  /** The part exactly as the cell tools return it under `eligibility.orbitSupport`. */
  readonly orbitSupport: EligibilityPart;
  /** The failing part's sentence (EL-1 or EL-2); present only when the window fails. */
  readonly reason?: string;
}

/**
 * The verdict for the cached best window of `screen`, or null for an L0 body (its screening fields
 * are null, V3), a body with no screen row, and a body whose row carries no window.
 */
export function bestWindowEligibility(
  tier: TierAssignment | null | undefined,
  screen: LambertScreenResult | null | undefined
): BestWindowEligibility | null {
  if (screen === null || screen === undefined || isNotAValidTarget(tier)) {
    return null;
  }
  if (screen.minC3Date === null || screen.minC3TofDays === null) {
    return null;
  }
  // Only the orbitSupport part reads the cell's epochs; the solver part is not part of this field.
  const cell = { status: 'ok', depJD: utcMidnightToJdTdb(screen.minC3Date), tofDays: screen.minC3TofDays };
  const orbitSupport = orbitSupportPart(tier, cell);
  return isFailing(orbitSupport)
    ? { eligible: false, orbitSupport, reason: orbitSupport.reason }
    : { eligible: true, orbitSupport };
}

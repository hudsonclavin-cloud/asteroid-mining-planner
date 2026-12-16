// S20 Front E1 (SLICE_20_FOUNDING.md \u00a79.22 items 6.1, 6.5, 6.7 to 6.9): the MCP side of the one
// eligibility check. The check itself is src/v2/porkchop/eligibility.ts, unchanged; this file
// loads the trimmed support data the package ships (mcp/data/tier-support.json, written by
// mcp/scripts/build-support-data.mjs) and shapes the verdict for the envelopes.

import type { TierAssignment } from '../../../src/v2/boundary/tier-assignments.js';
import { type Eligibility, isFailing, isNotAValidTarget } from '../../../src/v2/porkchop/eligibility.js';
import { el4NotAValidTarget, RED_LAUNCH_GEOMETRY_HEADLINE, tierSentence } from '../../../src/v2/porkchop/eligibility-copy.js';
import { formatDisclosureDate, formatMillionKm, fullTierDisclosure } from '../../../src/v2/porkchop/tier-disclosure.js';
import { type EvidenceEnvelope, refuse, type SourceRef } from '../envelope/index.js';
import { gitCommitForPath, readRepoJson } from '../resources/repo.js';

export const SUPPORT_DATA_PATH = 'mcp/data/tier-support.json';

interface SupportDataFile {
  readonly source: { readonly path: string; readonly sha256: string; readonly commit: string };
  readonly recordCount: number;
  readonly records: Record<string, TierAssignment>;
}

let supportPromise: Promise<ReadonlyMap<string, TierAssignment>> | null = null;

/** Tier records by designation, from the shipped support file. */
export async function loadSupportData(): Promise<ReadonlyMap<string, TierAssignment>> {
  if (supportPromise === null) {
    supportPromise = (async () => {
      const file = await readRepoJson<SupportDataFile>(SUPPORT_DATA_PATH);
      const entries = Object.entries(file.records);
      if (entries.length !== file.recordCount) {
        throw new Error(`Support data count mismatch: header ${file.recordCount}, records ${entries.length}`);
      }
      return new Map(entries);
    })();
  }
  return supportPromise;
}

export async function tierForDesignation(designation: string): Promise<TierAssignment | undefined> {
  return (await loadSupportData()).get(designation);
}

export function supportDataProvenance(): SourceRef {
  return {
    id: 'support-data',
    kind: 'repo',
    path: SUPPORT_DATA_PATH,
    commit: gitCommitForPath(SUPPORT_DATA_PATH),
    confidence: 'derived',
    note: 'Per-body fidelity tiers and support boundaries, trimmed from docs/tier-sizing-per-body.json; read by the eligibility check.',
  };
}

/**
 * The MCP's L0 tier sentence (Nova's U3\u2032, approved by Hudson for the tail's finishing run). The
 * planner draws porkchops for destroyed bodies, so its two sentences say the windows are "below";
 * this server computes none. Every other L0 body, and a record missing the value a sentence needs,
 * reads the planner's sentence.
 */
function mcpL0TierSentence(tier: TierAssignment): string {
  if (tier.subReason === 'verified-destroyed-ephemeris-termination') {
    const date = tier.terminationTdb === undefined ? null : formatDisclosureDate(tier.terminationTdb);
    if (date !== null) {
      return `This object no longer exists. Its JPL ephemeris terminates ${date} at a verified Earth impact. ` +
        'This server computes no transfer windows for it: any computed from its last known orbit would describe a mission to nothing.';
    }
  }
  if (tier.subReason === 'historically-destroyed-disintegration') {
    const drift = tier.firstDayDriftKm === undefined ? null : formatMillionKm(tier.firstDayDriftKm);
    if (drift !== null) {
      return 'This object no longer exists. Comet 3D/Biela disintegrated in the 1840s-50s. That is historical record, ' +
        `not ephemeris-verified. This server computes no transfer windows for it: any computed from 1832 elements would be ${drift} km ` +
        "wrong on the window's first day.";
    }
  }
  return tierSentence(tier);
}

/**
 * L0 (destroyed, disintegrated, hyperbolic): refused by name with EL-4, as an envelope and never
 * an exception. `out_of_envelope` is the existing code that fits: the body is outside what
 * Aster's screening model can represent. Null for any other body.
 */
export function notAValidTargetRefusal(
  tool: string,
  tier: TierAssignment | undefined,
  provenance: SourceRef[],
): EvidenceEnvelope<null> | null {
  if (tier === undefined || !isNotAValidTarget(tier)) {
    return null;
  }
  const reason = el4NotAValidTarget(mcpL0TierSentence(tier));
  return refuse(tool, 'out_of_envelope', reason, 'choose a different target body', {
    provenance: [...provenance, supportDataProvenance()],
    validity_envelope: 'Bodies that exist and can be propagated (fidelity tiers L1 and L2) only.',
  });
}

/** The four parts and the verdict, as the envelopes carry them. */
export function eligibilityFields(eligibility: Eligibility) {
  return {
    eligible: eligibility.eligible,
    eligibility: {
      solver: eligibility.solver,
      orbitSupport: eligibility.orbitSupport,
      vehicleSite: eligibility.vehicleSite,
      launchCurve: eligibility.launchCurve,
    },
  };
}

/**
 * The reason an ineligible cell reports: the first failing part's own sentence, in the order
 * solver, orbit support, vehicle-site pairing, launch curve (so orbit comes before pairing when
 * both fail). A through-Sun cell reports the through-Sun sentence; EL-1 to EL-4 are verbatim.
 */
export function ineligibleReason(eligibility: Eligibility): string {
  for (const part of [eligibility.solver, eligibility.orbitSupport, eligibility.vehicleSite, eligibility.launchCurve]) {
    if (isFailing(part)) {
      return part.reason;
    }
  }
  throw new Error('ineligibleReason called on an eligible verdict');
}

/**
 * The reason when the eligibility check passes but the selected site's direct-injection band is
 * RED (\u00a79.23 item 3): the planner's own RED headline, imported from the module the planner
 * card reads, never retyped. Launch geometry is not a fifth eligibility part.
 */
export const RED_LAUNCH_GEOMETRY_REASON = RED_LAUNCH_GEOMETRY_HEADLINE;

/**
 * The tier disclosure an L2 `unmeasured` body carries beside its numbers (\u00a79.22 item 6.2, \u00a79.23 E1-14):
 * fullTierDisclosure(tier), as the planner card shows it. Empty for every other body.
 */
export function tierDisclosureField(tier: TierAssignment | undefined): { tierDisclosure?: string } {
  if (tier === undefined || tier.tier !== 'L2' || tier.subReason !== 'unmeasured') {
    return {};
  }
  const sentence = fullTierDisclosure(tier);
  return sentence === null ? {} : { tierDisclosure: sentence };
}

/** \u00a79.28 U2: explain_cell's EL-10. It emits no `siteFeasible` key, so it names the site verdict it does emit. */
export const EXPLAIN_SITE_OUTSIDE_BAND_ASSUMPTION =
  'Selected site is outside the direct-injection screening band for this cell (site verdict RED); the delivered mass is under diagnostics and is not certified.';

export const INELIGIBLE_ASSUMPTION =
  'Ineligible cells are returned as feasible:false values; the computed screening values sit under diagnostics and are not certified.';

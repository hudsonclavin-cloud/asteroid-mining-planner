import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

import { dlaDegFromVInf } from '../../../src/v2/core/lambert/dla.js';
import { makeEnvelope, quantity, refuse } from '../envelope/index.js';
import { evidenceEnvelopeOutputSchema } from './envelope-schema.js';
import { CLOSED_WORLD_TOOL_ANNOTATIONS, toolResult } from './common.js';
import {
  LAUNCH_SITES,
  baseComputeProvenance,
  classifyDlaForSite,
  computeGridForBody,
  earthSpanLabel,
  earthSpanHelp,
  findSiteById,
  loadComputeContext,
  resolveBodyByDesignation,
  siteVerdictRows,
  unknownSiteIdReason,
  utcDateSchemaPattern,
  utcMidnightToJdTdb,
  withinEarthSpan
} from './compute-shared.js';
import { checkEligibility } from '../../../src/v2/porkchop/eligibility.js';
import { C8_RED_LAUNCH_GEOMETRY_ASSUMPTION } from '../../../src/v2/porkchop/eligibility-copy.js';
import {
  eligibilityFields,
  INELIGIBLE_ASSUMPTION,
  ineligibleReason,
  notAValidTargetRefusal,
  RED_LAUNCH_GEOMETRY_REASON,
  supportDataProvenance,
  tierDisclosureField,
  tierForDesignation
} from './eligibility-shared.js';

export const dlaFeasibilityInputSchema = z.object({
  designation: z.string().trim().min(1),
  departureDate: z.string().regex(utcDateSchemaPattern()),
  tofDays: z.number().positive(),
  M: z.union([z.literal(0), z.literal(1), z.literal(2)]).default(0),
  siteId: z.string().trim().min(1).optional()
});

export function registerDlaFeasibilityTool(server: McpServer): void {
  server.registerTool(
    'dla_feasibility',
    {
      title: 'Assess DLA launch-site feasibility',
      description: 'Return DLA and launch-site screening verdicts for one Lambert cell. Unknown bodies and unknown siteIds return not_found; departure dates outside the committed Earth ephemeris span return out_of_envelope. Every answer except a refusal carries the eligibility check (solver and orbit support; this tool has no vehicle, so the pairing and launch-curve parts are n/a); an ineligible cell is feasible:false with the DLA and site rows under diagnostics. With a siteId, a cell whose selected site is outside its direct-injection band (RED) is feasible:false with reason "Not feasible at screening fidelity" and the site verdict among the values; a cell that is also ineligible follows the ineligible rule above. Bodies that no longer exist or cannot be propagated (L0) are refused with out_of_envelope.',
      inputSchema: dlaFeasibilityInputSchema,
      outputSchema: evidenceEnvelopeOutputSchema,
      annotations: CLOSED_WORLD_TOOL_ANNOTATIONS
    },
    async (args) => toolResult(await runDlaFeasibility(args))
  );
}

export async function runDlaFeasibility(args: z.output<typeof dlaFeasibilityInputSchema>) {
  const [body, computeContext] = await Promise.all([
    resolveBodyByDesignation(args.designation),
    loadComputeContext()
  ]);

  if (!body) {
    return refuse(
      'dla_feasibility',
      'not_found',
      `${args.designation} is not in the catalog`,
      'check the designation format, or call search_bodies',
      {
        provenance: baseComputeProvenance(),
        validity_envelope: 'Closed-world Slice 9 NEA fixture.'
      }
    );
  }

  const tier = await tierForDesignation(body.designation);
  const notAValidTarget = notAValidTargetRefusal('dla_feasibility', tier, baseComputeProvenance());
  if (notAValidTarget !== null) {
    return notAValidTarget;
  }

  const requestedSite = args.siteId === undefined ? undefined : findSiteById(args.siteId);
  if (args.siteId !== undefined && !requestedSite) {
    return refuse(
      'dla_feasibility',
      'not_found',
      unknownSiteIdReason(args.siteId),
      'choose a siteId from the dla-site-bands reference resource',
      {
        provenance: baseComputeProvenance(),
        validity_envelope: 'Closed-world launch-site reference set.'
      }
    );
  }

  const departureJd = utcMidnightToJdTdb(args.departureDate);
  if (!withinEarthSpan(computeContext.earthSpan, departureJd, departureJd)) {
    return refuse(
      'dla_feasibility',
      'out_of_envelope',
      `Departure date ${args.departureDate} is outside the committed Earth ephemeris span ${earthSpanLabel(computeContext.earthSpan)}.`,
      earthSpanHelp(computeContext.earthSpan),
      {
        provenance: baseComputeProvenance(),
        validity_envelope: `Departure dates limited to ${earthSpanLabel(computeContext.earthSpan)}.`
      }
    );
  }

  const grid = await computeGridForBody(
    body,
    {
      depStartJD: departureJd,
      depEndJD: departureJd,
      tofMinDays: args.tofDays,
      tofMaxDays: args.tofDays,
      nDep: 1,
      nTof: 1
    },
    args.M
  );
  const cell = grid.cells[0];
  if (!cell) {
    throw new Error('Single-cell DLA feasibility compute returned no cell');
  }

  // S20 Front E1: dla_feasibility has no vehicle, so the pairing and the launch curve are 'n/a'.
  const eligibility = checkEligibility({ tier, cell });
  if (cell.status !== 'ok' || cell.selectedBranch === null) {
    return makeEnvelope({
      tool: 'dla_feasibility',
      value: {
        feasible: false,
        reason: ineligibleReason(eligibility),
        ...eligibilityFields(eligibility),
        ...tierDisclosureField(tier),
        departureDate: args.departureDate,
        tofDays: quantity(args.tofDays, 'days', {
          confidence: 'derived',
          sourceIds: ['grid-compute']
        }),
        M: args.M
      },
      provenance: [...baseComputeProvenance(), supportDataProvenance()],
      assumptions: ['Known-negative transfer outcomes are returned as values, not refusals.'],
      validity_envelope: `Departure dates limited to ${earthSpanLabel(computeContext.earthSpan)}.`
    });
  }

  const selectedBranch = cell.branches[cell.selectedBranch];
  const departureTdbSeconds = (cell.depJD - 2451545.0) * 86400;
  const earthState = computeContext.porkchopDeps.getEarthStateAtTdbSeconds(departureTdbSeconds);
  const vInfComponents = {
    x: selectedBranch.v1[0] - earthState.velocityMps.x / 1000,
    y: selectedBranch.v1[1] - earthState.velocityMps.y / 1000,
    z: selectedBranch.v1[2] - earthState.velocityMps.z / 1000
  };
  const dlaDeg = dlaDegFromVInf(vInfComponents.x, vInfComponents.y, vInfComponents.z);
  const requestedSites = requestedSite ? [requestedSite] : LAUNCH_SITES;

  const cellIdentity = {
    bodyId: body.bodyId,
    designation: body.designation,
    departureDate: args.departureDate,
    tofDays: quantity(args.tofDays, 'days', {
      confidence: 'derived',
      sourceIds: ['grid-compute']
    }),
    M: args.M
  };
  const computed = {
    dla: dlaDeg === null
      ? null
      : quantity(dlaDeg, 'deg', {
          frame: 'ICRF/equatorial',
          confidence: 'derived',
          sourceIds: ['grid-compute']
        }),
    vInfDep: quantity(selectedBranch.vInfDep, 'km/s', {
      confidence: 'derived',
      sourceIds: ['grid-compute']
    }),
    sites: siteVerdictRows(dlaDeg, requestedSites)
  };

  // \u00a79.26 item 2.2: with a siteId, a RED site is feasible:false here as in the other cell tools. Launch
  // geometry is not a fifth eligibility part, and with no mass to withhold the site rows stay in place.
  const redLaunchGeometry = requestedSite !== undefined && classifyDlaForSite(dlaDeg, requestedSite) === 'RED';

  return makeEnvelope({
    tool: 'dla_feasibility',
    value: eligibility.eligible
      ? {
          ...(redLaunchGeometry ? { feasible: false, reason: RED_LAUNCH_GEOMETRY_REASON } : { feasible: true }),
          ...cellIdentity,
          ...eligibilityFields(eligibility),
          ...tierDisclosureField(tier),
          ...computed
        }
      : {
          feasible: false,
          reason: ineligibleReason(eligibility),
          ...cellIdentity,
          ...eligibilityFields(eligibility),
          ...tierDisclosureField(tier),
          diagnostics: computed
        },
    provenance: [...baseComputeProvenance(), supportDataProvenance()],
    assumptions: [
      // SS9.27 item 2.5: C8 leads at RED, eligible or not, as in explain_cell.
      ...(redLaunchGeometry ? [C8_RED_LAUNCH_GEOMETRY_ASSUMPTION] : []),
      ...(eligibility.eligible ? [] : [INELIGIBLE_ASSUMPTION]),
      'DLA is computed from departure v-infinity components in the ICRF/equatorial frame.',
      args.siteId ? `Only siteId=${args.siteId} was evaluated.` : 'All committed launch-site screening bands were evaluated.',
      'feasible:false site rows are known-negative values, not refusals.'
    ],
    validity_envelope: `Departure dates limited to ${earthSpanLabel(computeContext.earthSpan)}; site verdicts are screening-level only, not day-specific launch geometry.`
  });
}

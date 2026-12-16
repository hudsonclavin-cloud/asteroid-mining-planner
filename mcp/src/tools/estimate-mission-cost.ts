import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

import { dlaDegFromVInf } from '../../../src/v2/core/lambert/dla.js';
import { checkEligibility } from '../../../src/v2/porkchop/eligibility.js';
import { EL10_SITE_OUTSIDE_BAND_ASSUMPTION } from '../../../src/v2/porkchop/eligibility-copy.js';
import { NON_FINITE_C3 } from '../../../src/v2/porkchop/launch-vehicles.js';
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
import { makeEnvelope, quantity, refuse } from '../envelope/index.js';
import { evidenceEnvelopeOutputSchema } from './envelope-schema.js';
import { nearZeroC3EnvelopeField } from './near-zero-c3.js';
import { gitCommitForPath } from '../resources/repo.js';
import { CLOSED_WORLD_TOOL_ANNOTATIONS, toolResult } from './common.js';
import {
  baseComputeProvenance,
  buildOneWayMissionCost,
  classifyDlaForSite,
  computeGridForBody,
  curveDomainRefusal,
  earthSpanLabel,
  earthSpanHelp,
  findSiteById,
  unknownSiteIdReason,
  findVehicleById,
  loadComputeContext,
  makeSiteId,
  makeVehicleId,
  resolveBodyByDesignation,
  utcDateSchemaPattern,
  utcMidnightToJdTdb,
  vehicleCurveDomain,
  withinEarthSpan
} from './compute-shared.js';

export const estimateMissionCostInputSchema = z.object({
  designation: z.string().trim().min(1),
  departureDate: z.string().regex(utcDateSchemaPattern()),
  tofDays: z.number().positive(),
  M: z.union([z.literal(0), z.literal(1), z.literal(2)]).default(0),
  vehicleId: z.string().trim().min(1),
  siteId: z.string().trim().min(1).optional()
});

export function registerEstimateMissionCostTool(server: McpServer): void {
  server.registerTool(
    'estimate_mission_cost',
    {
      title: 'Estimate mission screening cost',
      description: 'Return the Slice 13 delivered-mass screening chain for one Lambert cell and vehicle. Unknown bodies return not_found; choosing a vehicle outside its published C3 curve returns out_of_envelope instead of extrapolating. Every answer except a refusal carries the eligibility check (solver, orbit support, vehicle-site pairing, launch curve); an ineligible cell is feasible:false with its computed values under diagnostics, and so is a cell whose selected site is outside the direct-injection band (RED); bodies that no longer exist or cannot be propagated are refused.',
      inputSchema: estimateMissionCostInputSchema,
      outputSchema: evidenceEnvelopeOutputSchema,
      annotations: CLOSED_WORLD_TOOL_ANNOTATIONS
    },
    async (args) => toolResult(await runEstimateMissionCost(args))
  );
}

export async function runEstimateMissionCost(args: z.output<typeof estimateMissionCostInputSchema>) {
  const [body, computeContext] = await Promise.all([
    resolveBodyByDesignation(args.designation),
    loadComputeContext()
  ]);

  if (!body) {
    return refuse(
      'estimate_mission_cost',
      'not_found',
      `${args.designation} is not in the catalog`,
      'check the designation format, or call search_bodies',
      {
        provenance: baseComputeProvenance({ includeVehicle: true, includeDeltaV: true }),
        validity_envelope: 'Closed-world Slice 9 NEA fixture.'
      }
    );
  }

  const tier = await tierForDesignation(body.designation);
  const notAValidTarget = notAValidTargetRefusal(
    'estimate_mission_cost',
    tier,
    baseComputeProvenance({ includeVehicle: true, includeDeltaV: true })
  );
  if (notAValidTarget !== null) {
    return notAValidTarget;
  }

  const departureJd = utcMidnightToJdTdb(args.departureDate);
  if (!withinEarthSpan(computeContext.earthSpan, departureJd, departureJd)) {
    return refuse(
      'estimate_mission_cost',
      'out_of_envelope',
      `Departure date ${args.departureDate} is outside the committed Earth ephemeris span ${earthSpanLabel(computeContext.earthSpan)}.`,
      earthSpanHelp(computeContext.earthSpan),
      {
        provenance: baseComputeProvenance({ includeVehicle: true, includeDeltaV: true }),
        validity_envelope: `Departure dates limited to ${earthSpanLabel(computeContext.earthSpan)}.`
      }
    );
  }

  const vehicle = findVehicleById(args.vehicleId);
  if (!vehicle) {
    return refuse(
      'estimate_mission_cost',
      'not_found',
      `${args.vehicleId} is not a known vehicleId`,
      'choose a vehicleId from the launch-vehicles reference resource',
      {
        provenance: baseComputeProvenance({ includeVehicle: true, includeDeltaV: true }),
        validity_envelope: 'Closed-world launch-vehicle reference set.'
      }
    );
  }

  const site = args.siteId ? findSiteById(args.siteId) : undefined;
  if (args.siteId && !site) {
    return refuse(
      'estimate_mission_cost',
      'not_found',
      unknownSiteIdReason(args.siteId),
      'choose a siteId from the dla-site-bands reference resource',
      {
        provenance: baseComputeProvenance({ includeVehicle: true, includeDeltaV: true }),
        validity_envelope: 'Closed-world launch-site reference set.'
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
    throw new Error('Single-cell mission-cost compute returned no cell');
  }

  if (cell.status !== 'ok' || cell.selectedBranch === null) {
    const unsolved = checkEligibility({
      tier,
      cell,
      launch: { vehicle, result: NON_FINITE_C3 },
      ...(site ? { siteName: site.name } : {})
    });
    return makeEnvelope({
      tool: 'estimate_mission_cost',
      value: {
        feasible: false,
        reason: ineligibleReason(unsolved),
        ...eligibilityFields(unsolved),
        ...tierDisclosureField(tier),
        vehicleId: args.vehicleId,
        departureDate: args.departureDate,
        tofDays: quantity(args.tofDays, 'days', {
          confidence: 'derived',
          sourceIds: ['grid-compute']
        }),
        M: args.M
      },
      provenance: [
        ...baseComputeProvenance({ includeVehicle: true, includeDeltaV: true }),
        marginPolicyProvenance(),
        supportDataProvenance()
      ],
      assumptions: ['Known-negative transfer outcomes are returned as values, not refusals.'],
      validity_envelope: `Departure dates limited to ${earthSpanLabel(computeContext.earthSpan)}.`
    });
  }

  const selectedBranch = cell.branches[cell.selectedBranch];
  const missionCost = buildOneWayMissionCost(vehicle, selectedBranch.c3, selectedBranch.vInfArr);
  if (missionCost === null) {
    return curveDomainRefusal('estimate_mission_cost', vehicle, selectedBranch.c3);
  }

  const departureTdbSeconds = (cell.depJD - 2451545.0) * 86400;
  const earthState = computeContext.porkchopDeps.getEarthStateAtTdbSeconds(departureTdbSeconds);
  const vInfComponents = {
    x: selectedBranch.v1[0] - earthState.velocityMps.x / 1000,
    y: selectedBranch.v1[1] - earthState.velocityMps.y / 1000,
    z: selectedBranch.v1[2] - earthState.velocityMps.z / 1000
  };
  const dlaDeg = dlaDegFromVInf(vInfComponents.x, vInfComponents.y, vInfComponents.z);
  const siteVerdict = site ? classifyDlaForSite(dlaDeg, site) : null;
  const siteFeasible = siteVerdict === null ? null : siteVerdict === 'GREEN' || siteVerdict === 'AMBER';
  const curveDomain = vehicleCurveDomain(vehicle);
  // S20 Front E1: the one eligibility check. The launch-curve part passed above (a curve
  // failure is still the out_of_envelope refusal it was); solver, orbit and pairing decide here.
  const eligibility = checkEligibility({
    tier,
    cell,
    launch: { vehicle, result: missionCost.deliveredMassKg },
    ...(site ? { siteName: site.name } : {})
  });

  // A RED site (outside the direct-injection band) is not a fifth eligibility part: the check passes,
  // but the planner withholds the mass at RED, so the tool reports feasible:false the same way.
  const redLaunchGeometry = siteFeasible === false;
  const feasible = eligibility.eligible && !redLaunchGeometry;

  const cellIdentity = {
    bodyId: body.bodyId,
    designation: body.designation,
    vehicleId: makeVehicleId(vehicle),
    departureDate: args.departureDate,
    tofDays: quantity(args.tofDays, 'days', {
      confidence: 'derived',
      sourceIds: ['grid-compute']
    }),
    M: args.M
  };
  const computed = {
    c3: quantity(selectedBranch.c3, 'km^2/s^2', {
      confidence: 'derived',
      sourceIds: ['grid-compute']
    }),
    nearZeroC3: nearZeroC3EnvelopeField(selectedBranch.c3),
    payloadAtC3: quantity(missionCost.payloadKg, 'kg', {
      confidence: 'measured',
      sourceIds: ['launch-vehicles']
    }),
    publishedC3Domain: {
      min: quantity(curveDomain.minC3, 'km^2/s^2', {
        confidence: 'measured',
        sourceIds: ['launch-vehicles']
      }),
      max: quantity(curveDomain.maxC3, 'km^2/s^2', {
        confidence: 'measured',
        sourceIds: ['launch-vehicles']
      })
    },
    dvBudget: {
      missionMode: 'one-way',
      rendezvous: quantity(missionCost.rendezvousMps, 'm/s', {
        confidence: 'derived',
        sourceIds: ['delta-v-model']
      }),
      stationkeeping: quantity(missionCost.stationkeepingMps, 'm/s', {
        confidence: 'assumed',
        sourceIds: ['cost-assumptions']
      }),
      margin: quantity(missionCost.marginMps, 'm/s', {
        confidence: 'assumed',
        sourceIds: ['cost-assumptions']
      })
    },
    deliveredMass: quantity(missionCost.deliveredMassKg, 'kg', {
      confidence: 'assumed',
      sourceIds: ['launch-vehicles', 'cost-assumptions']
    }),
    ...(site
      ? {
          site: {
            siteId: makeSiteId(site),
            verdict: siteVerdict,
            siteFeasible,
            dla: dlaDeg === null
              ? null
              : quantity(dlaDeg, 'deg', {
                  frame: 'ICRF/equatorial',
                  confidence: 'derived',
                  sourceIds: ['grid-compute']
                })
          }
        }
      : {})
  };

  return makeEnvelope({
    tool: 'estimate_mission_cost',
    as_of: vehicle.asOf,
    value: feasible
      ? { feasible: true, ...cellIdentity, ...eligibilityFields(eligibility), ...tierDisclosureField(tier), ...computed }
      : {
          feasible: false,
          reason: eligibility.eligible ? RED_LAUNCH_GEOMETRY_REASON : ineligibleReason(eligibility),
          ...cellIdentity,
          ...eligibilityFields(eligibility),
          ...tierDisclosureField(tier),
          diagnostics: computed
        },
    provenance: [
      ...baseComputeProvenance({ includeVehicle: true, includeDeltaV: true }),
      marginPolicyProvenance(),
      supportDataProvenance()
    ],
    assumptions: [
      ...(eligibility.eligible ? [] : [INELIGIBLE_ASSUMPTION]),
      'Mission mode is one-way: no departure burn is included.',
      'Margin policy: deterministic 5% margin on deterministic maneuver lines only; stationkeeping is not margined.',
      'No committed cost-per-kg source exists in the Slice 13 model, so costPerKg is omitted rather than invented.',
      ...(site
        ? [
            `Site verdict evaluated for siteId=${makeSiteId(site)}.`,
            ...(siteFeasible === false ? [EL10_SITE_OUTSIDE_BAND_ASSUMPTION] : [])
          ]
        : ['No launch site selected; site-band feasibility omitted.'])
    ],
    validity_envelope: `Departure dates limited to ${earthSpanLabel(computeContext.earthSpan)}; vehicle stage refuses beyond each published C3 curve domain.`
  });
}

function marginPolicyProvenance() {
  const path = 'src/v2/porkchop/launch-vehicles.ts';
  return {
    id: 'cost-assumptions',
    kind: 'repo' as const,
    path,
    commit: gitCommitForPath(path),
    confidence: 'assumed' as const,
    note: 'Representative screening Isp, stationkeeping allocation, and 5% deterministic margin policy.'
  };
}

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ErrorCode, McpError } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';

import { requestedC3GridFromArgs } from '../../../src/v2/boundary/c3-grid.js';
import { makeEnvelope, quantity, refuse } from '../envelope/index.js';
import { evidenceEnvelopeOutputSchema } from './envelope-schema.js';
import { CLOSED_WORLD_TOOL_ANNOTATIONS, toolResult } from './common.js';
import { nearZeroC3EnvelopeField } from './near-zero-c3.js';
import {
  DEFAULT_GRID_DEPARTURE,
  DEFAULT_GRID_TOF,
  DEFAULT_TOP_N,
  MAX_GRID_CELLS,
  baseComputeProvenance,
  computeGridForBody,
  earthSpanLabel,
  earthSpanHelp,
  jdTdbToUtcDateString,
  loadComputeContext,
  resolveBodyByDesignation,
  utcDateSchemaPattern,
  utcMidnightToJdTdb,
  withinEarthSpan
} from './compute-shared.js';
import { checkEligibility } from '../../../src/v2/porkchop/eligibility.js';
import {
  eligibilityFields,
  ineligibleReason,
  notAValidTargetRefusal,
  supportDataProvenance,
  tierDisclosureField,
  tierForDesignation
} from './eligibility-shared.js';

export const porkchopScanInputSchema = z.object({
  designation: z.string().trim().min(1),
  departureStart: z.string().regex(utcDateSchemaPattern()),
  departureEnd: z.string().regex(utcDateSchemaPattern()),
  tofMinDays: z.number().positive(),
  tofMaxDays: z.number().positive(),
  M: z.union([z.literal(0), z.literal(1), z.literal(2)]).default(0),
  gridDeparture: z.number().int().positive().default(DEFAULT_GRID_DEPARTURE),
  gridTof: z.number().int().positive().default(DEFAULT_GRID_TOF),
  topN: z.number().int().min(1).max(50).default(DEFAULT_TOP_N),
  // S20 Front E1 (\u00a79.22 item 6.8): ineligible cells are left out by default and counted;
  // true includes them, each marked feasible:false with its eligibility parts.
  includeIneligible: z.boolean().default(false)
});

// Cross-field rules are enforced in the handler (validatePorkchopScanCrossFields),
// NOT via .superRefine here: a ZodEffects wrapper made the SDK render this tool's
// inputSchema as empty properties, so agents could not learn its parameters
// (Phase E finding E3-a). The plain z.object above renders; the checks below run
// at the top of runPorkchopScan and throw the same InvalidParams error class the
// SDK surfaces for input errors (never an envelope refusal — DEC-15-8).
function validatePorkchopScanCrossFields(args: z.output<typeof porkchopScanInputSchema>): void {
  if (args.departureStart >= args.departureEnd) {
    throw new McpError(
      ErrorCode.InvalidParams,
      'Invalid arguments for tool porkchop_scan: departureStart must be earlier than departureEnd'
    );
  }
  if (args.tofMinDays >= args.tofMaxDays) {
    throw new McpError(
      ErrorCode.InvalidParams,
      'Invalid arguments for tool porkchop_scan: tofMinDays must be less than tofMaxDays'
    );
  }
  if (args.gridDeparture * args.gridTof > MAX_GRID_CELLS) {
    throw new McpError(
      ErrorCode.InvalidParams,
      `Invalid arguments for tool porkchop_scan: gridDeparture*gridTof must be <= ${MAX_GRID_CELLS}`
    );
  }
}

export function registerPorkchopScanTool(server: McpServer): void {
  server.registerTool(
    'porkchop_scan',
    {
      title: 'Scan porkchop grid',
      description: 'Run a bounded Lambert grid and return the lowest-C3 feasible cells. Unknown bodies return not_found; departure dates outside the committed Earth ephemeris span return out_of_envelope. Cells that fail the eligibility check (orbit support) are left out and counted in summary.ineligibleCells; includeIneligible:true includes them as feasible:false with their computed values under diagnostics, and summary.bestCell is always the best eligible cell (null when there is none).',
      inputSchema: porkchopScanInputSchema,
      outputSchema: evidenceEnvelopeOutputSchema,
      annotations: CLOSED_WORLD_TOOL_ANNOTATIONS
    },
    async (args) => toolResult(await runPorkchopScan(args))
  );
}

/** `includeIneligible` may be omitted by direct callers (the schema defaults it to false). */
export type PorkchopScanArgs = Omit<z.output<typeof porkchopScanInputSchema>, 'includeIneligible'> & {
  includeIneligible?: boolean;
};

/** The departure C3 of a scan cell: top level when eligible, under diagnostics when not. */
function cellC3(cell: { c3: { value: number } } | { diagnostics: { c3: { value: number } } }): number {
  return 'diagnostics' in cell ? cell.diagnostics.c3.value : cell.c3.value;
}

export async function runPorkchopScan(scanArgs: PorkchopScanArgs) {
  const args = { ...scanArgs, includeIneligible: scanArgs.includeIneligible ?? false };
  validatePorkchopScanCrossFields(args);

  const [body, computeContext] = await Promise.all([
    resolveBodyByDesignation(args.designation),
    loadComputeContext()
  ]);

  if (!body) {
    return refuse(
      'porkchop_scan',
      'not_found',
      `${args.designation} is not in the catalog`,
      'check the designation format, or call search_bodies',
      {
        provenance: baseComputeProvenance({ includeScreenCache: true }),
        validity_envelope: 'Closed-world Slice 9 NEA fixture.'
      }
    );
  }

  const tier = await tierForDesignation(body.designation);
  const notAValidTarget = notAValidTargetRefusal('porkchop_scan', tier, baseComputeProvenance({ includeScreenCache: true }));
  if (notAValidTarget !== null) {
    return notAValidTarget;
  }

  const departureStartJd = utcMidnightToJdTdb(args.departureStart);
  const departureEndJd = utcMidnightToJdTdb(args.departureEnd);
  if (!withinEarthSpan(computeContext.earthSpan, departureStartJd, departureEndJd)) {
    return refuse(
      'porkchop_scan',
      'out_of_envelope',
      `Departure window ${args.departureStart} through ${args.departureEnd} is outside the committed Earth ephemeris span ${earthSpanLabel(computeContext.earthSpan)}.`,
      earthSpanHelp(computeContext.earthSpan),
      {
        provenance: baseComputeProvenance({ includeScreenCache: true }),
        validity_envelope: `Departure dates limited to ${earthSpanLabel(computeContext.earthSpan)}.`
      }
    );
  }

  const result = await computeGridForBody(
    body,
    {
      depStartJD: departureStartJd,
      depEndJD: departureEndJd,
      tofMinDays: args.tofMinDays,
      tofMaxDays: args.tofMaxDays,
      nDep: args.gridDeparture,
      nTof: args.gridTof
    },
    args.M
  );

  // S20 Front E1: a scan has no vehicle and no site, so each converged cell is checked on
  // solver and orbit support; the pairing and the launch curve are 'n/a'.
  const converged = result.cells
    .filter((cell) => cell.status === 'ok' && cell.selectedBranch !== null)
    .map((cell) => ({ cell, eligibility: checkEligibility({ tier, cell }) }));
  const ineligibleCount = converged.filter((entry) => !entry.eligibility.eligible).length;
  const eligibleCount = converged.length - ineligibleCount;
  const feasible = converged
    .filter((entry) => args.includeIneligible || entry.eligibility.eligible)
    .map(({ cell, eligibility }) => {
      const branch = cell.branches[cell.selectedBranch!];
      const computed = {
        c3: quantity(branch.c3, 'km^2/s^2', {
          confidence: 'derived',
          sourceIds: ['grid-compute']
        }),
        nearZeroC3: nearZeroC3EnvelopeField(branch.c3),
        vInfDep: quantity(branch.vInfDep, 'km/s', {
          confidence: 'derived',
          sourceIds: ['grid-compute']
        }),
        vInfArr: quantity(branch.vInfArr, 'km/s', {
          confidence: 'derived',
          sourceIds: ['grid-compute']
        })
      };
      const identity = {
        departureDate: jdTdbToUtcDateString(cell.depJD),
        tofDays: quantity(cell.tofDays, 'days', {
          confidence: 'derived',
          sourceIds: ['grid-compute']
        })
      };
      // \u00a79.23 E1-01: an ineligible cell carries its computed values under diagnostics, with its reason.
      return eligibility.eligible
        ? { ...identity, ...computed, feasible: true, ...eligibilityFields(eligibility) }
        : {
            ...identity,
            feasible: false,
            reason: ineligibleReason(eligibility),
            ...eligibilityFields(eligibility),
            diagnostics: computed
          };
    })
    .sort((left, right) => cellC3(left) - cellC3(right));
  // The best cell is the best ELIGIBLE cell, also when includeIneligible lists the others.
  const bestEligible = feasible.find((cell) => cell.feasible) ?? null;

  const coverage = {
    returned: Math.min(args.topN, feasible.length),
    total: result.cells.length,
    selection_rule: args.includeIneligible
      ? 'lowest departure C3 among converged cells, ineligible cells included (includeIneligible:true); summary.bestCell is the best eligible cell'
      : 'lowest departure C3 among feasible cells'
  };

  return makeEnvelope({
    tool: 'porkchop_scan',
    value: {
      grid: requestedC3GridFromArgs({
        departureStartUtc: args.departureStart,
        departureEndUtc: args.departureEnd,
        tofMinDays: args.tofMinDays,
        tofMaxDays: args.tofMaxDays,
        nDep: args.gridDeparture,
        nTof: args.gridTof,
        M: args.M
      }),
      summary: {
        feasibleCells: quantity(eligibleCount, 'cells', {
          confidence: 'derived',
          sourceIds: ['grid-compute']
        }),
        infeasibleCells: quantity(result.cells.length - eligibleCount, 'cells', {
          confidence: 'derived',
          sourceIds: ['grid-compute']
        }),
        ineligibleCells: quantity(ineligibleCount, 'cells', {
          confidence: 'derived',
          sourceIds: ['grid-compute']
        }),
        ineligibleIncluded: args.includeIneligible,
        bestCell: bestEligible
      },
      bestCells: feasible.slice(0, args.topN),
      ...tierDisclosureField(tier)
    },
    provenance: [...baseComputeProvenance({ includeScreenCache: true }), supportDataProvenance()],
    assumptions: [
      `Selected Lambert branch per cell is the lowest departure C3 among converged branches for M=${args.M}.`,
      'Cells with no converged Lambert branch are counted as feasible:false outcomes in summary, never dropped silently.',
      args.includeIneligible
        ? 'Converged cells that fail the eligibility check are included as feasible:false, with their reason, their eligibility parts and their computed values under diagnostics; they are counted in summary.ineligibleCells and never become summary.bestCell.'
        : 'Converged cells that fail the eligibility check are left out of bestCells and counted in summary.ineligibleCells (and in infeasibleCells); includeIneligible:true includes them.'
    ],
    validity_envelope: `Departure dates limited to ${earthSpanLabel(computeContext.earthSpan)}; grid bounded to ${MAX_GRID_CELLS} cells.`,
    coverage
  });
}

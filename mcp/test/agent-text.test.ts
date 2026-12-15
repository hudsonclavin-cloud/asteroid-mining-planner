// S20 tail (SLICE_20_FOUNDING.md §9.28 item 3): the ruled agent-visible strings of the MCP
// package, verbatim, each beside the behaviour it describes where a probe is cheap.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { runDlaFeasibility } from '../src/tools/dla-feasibility.js';
import { runEstimateMissionCost } from '../src/tools/estimate-mission-cost.js';
import { runExplainCell } from '../src/tools/explain-cell.js';
import { EL10_SITE_OUTSIDE_BAND_ASSUMPTION } from '../../src/v2/porkchop/eligibility-copy.js';

// dist/mcp/test -> mcp/
const readme = () => readFileSync(new URL('../../../README.md', import.meta.url), 'utf8');

const FK3_CELL = { designation: '2020 FK3', departureDate: '2027-07-11', tofDays: 266, M: 0 as const };
// RED at Cape Canaveral and eligible (the P9 anchor).
const RED_CELL = { designation: '2020 FK3', departureDate: '2027-06-12', tofDays: 300, M: 0 as const };

test('U1: the span section records the resolved mismatch, and the server accepts the span it names', async () => {
  const text = readme();
  const section = [
    '## Advertised span vs accepted span (recorded 2026-09-22; resolved before 0.2.0)',
    '',
    'Departures are accepted from 2026-01-01 through 2040-12-30 (UTC), the span the server advertises; 2025-12-31 is refused. `acceptedUtcDateBounds` fixed the earlier mismatch, in which a caller following the advertised lower edge was refused.',
    '',
    'Part of the Aster mission-planning project.',
    '',
  ].join('\n');
  assert.equal(text.slice(text.indexOf('## Advertised span')), section);

  const first = await runDlaFeasibility({ ...FK3_CELL, departureDate: '2026-01-01' });
  assert.equal(first.refusal, undefined);
  const before = await runDlaFeasibility({ ...FK3_CELL, departureDate: '2025-12-31' });
  assert.equal(before.refusal?.code, 'out_of_envelope');
  assert.match(before.refusal?.what_would_help ?? '', /2026-01-01 through 2040-12-30/);
});

test('U2: explain_cell names the RED site verdict it carries; estimate_mission_cost keeps EL-10', async () => {
  const U2 = 'Selected site is outside the direct-injection screening band for this cell (site verdict RED); the delivered mass is under diagnostics and is not certified.';
  const args = { ...RED_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'cape-canaveral' };

  const explain = await runExplainCell(args);
  const assumptions = explain.assumptions ?? [];
  assert.equal(assumptions.filter((entry) => entry === U2).length, 1, JSON.stringify(assumptions));
  assert.ok(!assumptions.some((entry) => entry.includes('siteFeasible')), JSON.stringify(assumptions));
  assert.ok(!JSON.stringify(explain.value).includes('siteFeasible'), 'explain_cell emits no siteFeasible key');
  const value = explain.value as { deliveredMass?: unknown; diagnostics: { stages: Array<{ stage: string; site?: { verdict: string }; deliveredMass?: unknown }> } };
  assert.equal(value.diagnostics.stages.find((stage) => stage.stage === 'dla')?.site?.verdict, 'RED');
  assert.ok(value.diagnostics.stages.some((stage) => stage.deliveredMass !== undefined), 'the mass is under diagnostics');
  assert.equal(value.deliveredMass, undefined);

  const estimate = await runEstimateMissionCost(args);
  assert.ok((estimate.assumptions ?? []).includes(EL10_SITE_OUTSIDE_BAND_ASSUMPTION), JSON.stringify(estimate.assumptions));
  assert.ok(!(estimate.assumptions ?? []).includes(U2));
});

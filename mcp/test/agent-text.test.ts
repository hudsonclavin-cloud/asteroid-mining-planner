// S20 tail (SLICE_20_FOUNDING.md \u00a79.28 item 3): the ruled agent-visible strings of the MCP
// package, verbatim, each beside the behaviour it describes where a probe is cheap.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { registerReferenceResources } from '../src/resources/reference.js';
import { registerDlaFeasibilityTool, runDlaFeasibility } from '../src/tools/dla-feasibility.js';
import { registerEstimateMissionCostTool, runEstimateMissionCost } from '../src/tools/estimate-mission-cost.js';
import { registerGetBodyTool } from '../src/tools/get-body.js';
import { registerSearchBodiesTool } from '../src/tools/search-bodies.js';
import { registerExplainCellTool, runExplainCell } from '../src/tools/explain-cell.js';
import { runPorkchopScan } from '../src/tools/porkchop-scan.js';
import { loadSupportData, notAValidTargetRefusal } from '../src/tools/eligibility-shared.js';
import { fullTierDisclosure } from '../../src/v2/porkchop/tier-disclosure.js';
import { EL10_SITE_OUTSIDE_BAND_ASSUMPTION } from '../../src/v2/porkchop/eligibility-copy.js';

// dist/mcp/test -> mcp/
const readme = () => readFileSync(new URL('../../../README.md', import.meta.url), 'utf8');
/** The one README line that starts with `start`. */
const readmeLine = (start: string): string => {
  const lines = readme().split('\n').filter((line) => line.startsWith(start));
  assert.equal(lines.length, 1, start);
  return lines[0]!;
};

type Handler = (args: Record<string, unknown>) => Promise<{ structuredContent: Record<string, unknown> }>;

/** The handler a tool registers, for the two tools that export no run function. */
function handler(register: (server: never) => void): Handler {
  let found: Handler | null = null;
  register({ registerTool: (_name: string, _config: unknown, run: Handler) => { found = run; } } as never);
  assert.ok(found);
  return found;
}

/** The description a tool registers. */
function description(register: (server: never) => void): string {
  let found = '';
  register({ registerTool: (_name: string, config: { description: string }) => { found = config.description; } } as never);
  return found;
}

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

test('U3\u2032: every L0 refusal speaks for this server; the planner keeps its own sentences', async () => {
  const destroyed = (date: string) =>
    `Not a valid target. This object no longer exists. Its JPL ephemeris terminates ${date} at a verified Earth impact. ` +
    'This server computes no transfer windows for it: any computed from its last known orbit would describe a mission to nothing.';
  const biela =
    'Not a valid target. This object no longer exists. Comet 3D/Biela disintegrated in the 1840s-50s. That is historical record, not ephemeris-verified. ' +
    'This server computes no transfer windows for it: any computed from 1832 elements would be 253 million km wrong on the window\'s first day.';
  const expected: Record<string, string> = {
    '2018 LA': destroyed('2018-06-02'),
    '2019 MO': destroyed('2019-06-22'),
    '2022 EB5': destroyed('2022-03-11'),
    '2022 WJ1': destroyed('2022-11-19'),
    '2023 CX1': destroyed('2023-02-13'),
    '2024 BX1': destroyed('2024-01-21'),
    '2024 RW1': destroyed('2024-09-04'),
    '2024 UQ': destroyed('2024-10-22'),
    '2024 XA1': destroyed('2024-12-03'),
    '3D': biela,
  };
  const support = await loadSupportData();
  const l0 = [...support].filter(([, record]) => record.tier === 'L0');
  assert.deepEqual(l0.map(([designation]) => designation).sort(), ['2015 D1', ...Object.keys(expected)].sort());
  for (const [designation, record] of l0) {
    const reason = notAValidTargetRefusal('explain_cell', record, [])?.refusal?.reason;
    if (designation === '2015 D1') {
      // The hyperbolic sentence names no page and is unchanged.
      assert.equal(reason, `Not a valid target. ${fullTierDisclosure(record)}`);
      assert.match(reason ?? '', /No transfer windows are computed\./);
    } else {
      assert.equal(reason, expected[designation], designation);
      assert.match(fullTierDisclosure(record) ?? '', /The transfer windows below are computed from /, `planner: ${designation}`);
    }
  }
  for (const designation of ['2018 LA', '3D']) {
    for (const envelope of [
      await runEstimateMissionCost({ designation, departureDate: '2028-01-01', tofDays: 200, M: 0, vehicleId: 'falcon-heavy-expendable' }),
      await runExplainCell({ designation, departureDate: '2028-01-01', tofDays: 200, M: 0 }),
      await runDlaFeasibility({ designation, departureDate: '2028-01-01', tofDays: 200, M: 0 }),
      await runPorkchopScan({ designation, departureStart: '2028-01-01', departureEnd: '2028-01-05', tofMinDays: 150, tofMaxDays: 300, M: 0, gridDeparture: 2, gridTof: 2, topN: 2 }),
    ]) {
      assert.equal(envelope.refusal?.reason, expected[designation], `${designation} ${envelope.tool}`);
    }
  }
});

test('U4a and V2: at a RED cell dla_feasibility keeps the site verdict among the values when eligible, under diagnostics when not', async () => {
  const U4A = 'With a siteId, a cell whose selected site is outside its direct-injection band (RED) is feasible:false with reason "Not feasible at screening fidelity" and the site verdict among the values; a cell that is also ineligible follows the ineligible rule above.';
  const text = description(registerDlaFeasibilityTool);
  assert.ok(text.includes(` ${U4A} `), text);

  const bullet = readmeLine('- A cell whose selected site is outside the direct-injection band');
  assert.ok(bullet.endsWith(" the failing eligibility part's sentence is the `reason`. `dla_feasibility` reports the site verdict among its values at an eligible cell, under `diagnostics` at an ineligible cell whose transfer was solved, and not at all when no transfer converged."), bullet);

  type Dla = { feasible: boolean; eligible: boolean; reason: string; sites?: Array<{ verdict: string }>; diagnostics?: { sites: Array<{ verdict: string }> } };
  const eligible = (await runDlaFeasibility({ ...RED_CELL, siteId: 'cape-canaveral' })).value as Dla;
  assert.equal(eligible.eligible, true);
  assert.equal(eligible.reason, 'Not feasible at screening fidelity');
  assert.deepEqual(eligible.sites?.map((site) => site.verdict), ['RED']);
  assert.equal(eligible.diagnostics, undefined);

  // 99942 past its support boundary, and RED at the Cape (the A3 cell).
  const both = (await runDlaFeasibility({ designation: '99942', departureDate: '2027-04-07', tofDays: 903.4868421052632, M: 2, siteId: 'cape-canaveral' })).value as Dla;
  assert.equal(both.eligible, false);
  assert.equal(both.feasible, false);
  assert.match(both.reason, /^Outside the supported orbit model: /);
  assert.equal(both.sites, undefined, 'no site rows among the values');
  assert.deepEqual(both.diagnostics?.sites.map((site) => site.verdict), ['RED']);
});

// Through-Sun: an unsolved cell of 2020 FK3.
const THROUGH_SUN_CELL = { designation: '2020 FK3', departureDate: '2027-01-01', tofDays: 275.3846153846154, M: 0 as const };

// A2-06 (Nova's R3): V2 replaces U4b. An unsolved cell is ineligible but has no site verdict anywhere.
test('V2: dla_feasibility at a through-Sun cell with a siteId carries no site verdict, among the values or under diagnostics', async () => {
  const envelope = await runDlaFeasibility({ ...THROUGH_SUN_CELL, siteId: 'cape-canaveral' });
  assert.equal(envelope.refusal, undefined);
  const value = envelope.value as { eligible: boolean; feasible: boolean; sites?: unknown; diagnostics?: { sites?: unknown } };
  assert.equal(value.eligible, false);
  assert.equal(value.feasible, false);
  assert.equal(value.sites, undefined, 'no site rows among the values');
  assert.equal(value.diagnostics?.sites, undefined, 'no site rows under diagnostics');
  assert.ok(!JSON.stringify(envelope.value).includes('"verdict"'), 'no site verdict anywhere');
});

test('U5: the disclosure claim is about cell-tool answers that return a value, and no others', async () => {
  assert.equal(
    readmeLine('- For an L2 body'),
    '- For an L2 body whose screening error is unmeasured, every cell-tool answer that returns a value carries `tierDisclosure`, the sentence the planner shows beside the mass; a refusal (such as a C3 beyond the curve) carries none, and `get_body` and `search_bodies` do not carry it.',
  );
  const fk3 = (await loadSupportData()).get('2020 FK3');
  assert.ok(fk3 && fk3.tier === 'L2' && fk3.subReason === 'unmeasured');
  const sentence = fullTierDisclosure(fk3)!;

  const value = await runDlaFeasibility({ ...FK3_CELL });
  assert.equal((value.value as { tierDisclosure?: string }).tierDisclosure, sentence);
  const refused = await runExplainCell({ designation: '2020 FK3', departureDate: '2028-01-01', tofDays: 40, M: 0, vehicleId: 'falcon-heavy-expendable' });
  assert.equal(refused.refusal?.code, 'out_of_envelope');
  assert.match(refused.refusal?.reason ?? '', /payload anchors only for C3/);
  assert.ok(!JSON.stringify(refused).includes(sentence));

  const body = (await handler(registerGetBodyTool)({ designation: '2020 FK3' })).structuredContent;
  assert.ok(body.value !== null);
  const search = (await handler(registerSearchBodiesTool)({ query: '2020 FK3', limit: 25 })).structuredContent;
  assert.ok(JSON.stringify(search.value).includes('2020 FK3'));
  for (const envelope of [body, search]) {
    assert.ok(!JSON.stringify(envelope).includes('tierDisclosure'));
    assert.ok(!JSON.stringify(envelope).includes(sentence));
  }
});

test('U6: the L0 bullet promises a reason that says why, not one that names the body', async () => {
  const bullet = readmeLine('- L0 bodies');
  assert.ok(bullet.includes('are refused by every cell tool with `out_of_envelope` and a reason that says why.'), bullet);
  assert.ok(!bullet.includes('names them'), bullet);
  // Nova's V1 (R4): the bullet's final sentence says the two catalog tools still list an L0 body.
  assert.ok(bullet.endsWith(' `get_body` and `search_bodies` still list an L0 body, with its screening fields null.'), bullet);
  const reason = (await runDlaFeasibility({ designation: '2018 LA', departureDate: '2028-01-01', tofDays: 200, M: 0 })).refusal?.reason ?? '';
  assert.match(reason, /no longer exists/);
  assert.ok(!reason.includes('2018 LA'), 'the sentence does not name the body');
});

test('U7: every answer of the three single-cell tools carries the eligibility check, except a refusal', async () => {
  for (const register of [registerExplainCellTool, registerDlaFeasibilityTool, registerEstimateMissionCostTool]) {
    const text = description(register);
    assert.ok(text.includes(' Every answer except a refusal carries the eligibility check ('), text);
    assert.ok(!text.includes('Every answer carries'), text);
  }
  const vehicleId = 'falcon-heavy-expendable';
  for (const cell of [FK3_CELL, RED_CELL, THROUGH_SUN_CELL]) {
    for (const envelope of [
      await runExplainCell({ ...cell }),
      await runDlaFeasibility({ ...cell }),
      await runEstimateMissionCost({ ...cell, vehicleId }),
    ]) {
      assert.equal(envelope.refusal, undefined);
      assert.ok((envelope.value as { eligibility?: unknown }).eligibility !== undefined, envelope.tool);
    }
  }
  for (const envelope of [
    await runExplainCell({ ...FK3_CELL, designation: 'NO_SUCH_BODY' }),
    await runDlaFeasibility({ ...FK3_CELL, departureDate: '2025-12-31' }),
    await runEstimateMissionCost({ ...FK3_CELL, vehicleId: 'no-such-vehicle' }),
  ]) {
    assert.ok(envelope.refusal, envelope.tool);
    assert.equal(envelope.value, null, envelope.tool);
  }
});

test('U8\u2032: as_of is on estimate_mission_cost answers that use a curve and on curve-domain refusals', async () => {
  const line = readmeLine('Outputs are evidence envelopes');
  assert.ok(line.includes("freshness is explicit via as_of, the launch-vehicle curve's as-of date, on estimate_mission_cost answers that use a curve and on curve-domain refusals; infeasibility is a value, not an error."), line);
  const vehicleId = 'falcon-heavy-expendable';
  // Answers that use a curve: certified, and RED with the mass under diagnostics.
  for (const cell of [FK3_CELL, RED_CELL]) {
    const solved = await runEstimateMissionCost({ ...cell, vehicleId, siteId: 'cape-canaveral' });
    assert.equal(solved.as_of, '2024-02-29');
  }
  // An unsolved cell uses no curve.
  const unsolved = await runEstimateMissionCost({ ...THROUGH_SUN_CELL, vehicleId });
  assert.equal(unsolved.refusal, undefined);
  assert.equal(unsolved.as_of, undefined);
  const beyond = { designation: '2020 FK3', departureDate: '2028-01-01', tofDays: 40, M: 0 as const, vehicleId };
  for (const refused of [await runEstimateMissionCost(beyond), await runExplainCell(beyond)]) {
    assert.equal(refused.refusal?.code, 'out_of_envelope', refused.tool);
    assert.equal(refused.as_of, '2024-02-29', refused.tool);
  }
});

test('U9: the dv-stack-model resource names the card and the stack the planner shows today', async () => {
  const reads = new Map<string, (uri: URL) => { contents: Array<{ text: string }> }>();
  registerReferenceResources({
    registerResource: (name: string, _uri: string, _config: unknown, read: never) => { reads.set(name, read); },
  } as never);
  const text = reads.get('dv-stack-model')!(new URL('aster://reference/dv-stack-model')).contents[0]!.text;
  const body = JSON.parse(text) as { provenance: Array<{ note?: string }>; note: string };
  assert.equal(body.note, "The app's Modeled delivered mass card uses deliveredMassScreening constants; deltaVStack records the patched-conic stack helper in src/v2/porkchop/delta-v.ts, which the planner's \u0394V stack uses.");
  assert.ok(body.provenance.some((entry) => entry.note === 'Delivered-mass screening constants used by the Modeled delivered mass card.'), text);
  assert.ok(!text.includes('cost card'), text);
  assert.ok(!text.includes('older'), text);
});

// A2-04 (Nova's R2, V3): an L0 body's cached screen row is not served as a transfer window, because
// this server computes none for a destroyed body. Both tools still list it (SS9.23 item 1).
const V3 = 'An L0 body (destroyed, disintegrated or hyperbolic) is listed with its screening fields null: this server computes no transfer windows for it.';

test('V3: get_body lists an L0 body with its screening fields null, and says why', async () => {
  const envelope = (await handler(registerGetBodyTool)({ designation: '2018 LA' })).structuredContent as {
    refusal?: unknown; assumptions?: string[]; value: { designation: string; screening: Record<string, unknown> | null };
  };
  assert.equal(envelope.refusal, undefined, 'SS9.23 item 1: not refused');
  assert.equal(envelope.value.designation, '2018 LA');
  assert.deepEqual(envelope.value.screening, {
    screeningStatus: null, minC3: null, nearZeroC3: null, grid: null, minC3Date: null, minC3TofDays: null, isCoOrbital: null,
  });
  assert.equal((envelope.assumptions ?? []).filter((entry) => entry === V3).length, 1, JSON.stringify(envelope.assumptions));
  assert.ok(!JSON.stringify(envelope.value).includes('low_departure_c3'));
  assert.ok(!JSON.stringify(envelope.value).includes('2038-09-02'));
});

test('V3: search_bodies lists an L0 body with its screening fields null, and says why', async () => {
  const envelope = (await handler(registerSearchBodiesTool)({ query: '2018 LA', limit: 25 })).structuredContent as {
    refusal?: unknown; assumptions?: string[]; value: { results: Array<Record<string, unknown>> };
  };
  assert.equal(envelope.refusal, undefined, 'SS9.23 item 1: not refused');
  const hits = envelope.value.results.filter((row) => row.designation === '2018 LA');
  assert.equal(hits.length, 1);
  assert.equal(hits[0]!.screeningStatus, null);
  assert.equal(hits[0]!.minC3, null);
  assert.equal(hits[0]!.nearZeroC3, null);
  assert.equal(hits[0]!.grid, null);
  assert.equal((envelope.assumptions ?? []).filter((entry) => entry === V3).length, 1, JSON.stringify(envelope.assumptions));
});

test('V3: a screeningStatus filter never matches an L0 body', async () => {
  const support = await loadSupportData();
  const l0 = new Set([...support].filter(([, record]) => record.tier === 'L0').map(([designation]) => designation));
  assert.ok(l0.has('2018 LA'));
  for (const screeningStatus of ['low_departure_c3', 'high_departure_c3', 'lambert_unconvergeable', 'propagator_failed']) {
    const envelope = (await handler(registerSearchBodiesTool)({ screeningStatus, limit: 200 })).structuredContent as {
      assumptions?: string[]; value: { results: Array<{ designation: string }>; coverage: { total: number } };
    };
    assert.ok(envelope.value.results.every((row) => !l0.has(row.designation)), screeningStatus);
    assert.ok(!(envelope.assumptions ?? []).includes(V3), 'no L0 body in the answer, so no V3');
  }
  // The query "2018 LA" also matches other bodies (a substring); 2018 LA itself is never among them.
  const named = (await handler(registerSearchBodiesTool)({ query: '2018 LA', screeningStatus: 'low_departure_c3', limit: 25 })).structuredContent as {
    value: { results: Array<{ designation: string }> };
  };
  assert.ok(!named.value.results.some((row) => row.designation === '2018 LA'));
  const unfiltered = (await handler(registerSearchBodiesTool)({ query: '2018 LA', limit: 25 })).structuredContent as {
    value: { results: Array<{ designation: string }> };
  };
  assert.ok(unfiltered.value.results.some((row) => row.designation === '2018 LA'), 'setup: without the filter it is listed');
});

test('V3: a body that is not L0 is unchanged', async () => {
  const body = (await handler(registerGetBodyTool)({ designation: '99942' })).structuredContent as {
    assumptions?: string[]; value: { screening: { screeningStatus: string | null; minC3: unknown; grid: unknown; isCoOrbital: unknown } | null };
  };
  assert.ok(body.value.screening !== null);
  assert.equal(typeof body.value.screening!.screeningStatus, 'string');
  assert.ok(body.value.screening!.minC3 !== undefined && body.value.screening!.grid !== null);
  assert.ok(!(body.assumptions ?? []).includes(V3));
  const search = (await handler(registerSearchBodiesTool)({ query: '99942', limit: 25 })).structuredContent as {
    assumptions?: string[]; value: { results: Array<{ designation: string; screeningStatus: string | null; grid: unknown; nearZeroC3: unknown }> };
  };
  const row = search.value.results.find((entry) => entry.designation === '99942');
  assert.ok(row !== undefined);
  assert.equal(typeof row.screeningStatus, 'string');
  assert.ok(row.grid !== null && row.nearZeroC3 !== null);
  assert.ok(!(search.assumptions ?? []).includes(V3));
});

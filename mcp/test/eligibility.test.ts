// S20 Front E1, step 4 (SLICE_20_FOUNDING.md \u00a79.22 items 6.5, 6.7 and 6.8): the MCP tools carry the
// one eligibility check. Boundaries and tiers come from the shipped support data, whose hash
// against docs/tier-sizing-per-body.json is checked in support-data.test.ts.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { validateLeafRefs } from '../src/envelope/index.js';
import { registerDlaFeasibilityTool, runDlaFeasibility } from '../src/tools/dla-feasibility.js';
import { runEstimateMissionCost } from '../src/tools/estimate-mission-cost.js';
import { runExplainCell } from '../src/tools/explain-cell.js';
import { porkchopScanInputSchema, runPorkchopScan } from '../src/tools/porkchop-scan.js';
import { loadSupportData } from '../src/tools/eligibility-shared.js';
import { fullTierDisclosure } from '../../src/v2/porkchop/tier-disclosure.js';
import {
  EL10_SITE_OUTSIDE_BAND_ASSUMPTION,
  RED_LAUNCH_GEOMETRY_HEADLINE,
  SOLVER_THROUGH_SUN_REASON,
} from '../../src/v2/porkchop/eligibility-copy.js';

type Part = { ok: true } | { ok: false; reason: string } | 'n/a';
type Verdict = {
  feasible: boolean;
  reason?: string;
  eligible: boolean;
  eligibility: { solver: Part; orbitSupport: Part; vehicleSite: Part; launchCurve: Part };
  diagnostics?: Record<string, unknown>;
};

// RECON \u00a73c: 99942, departure 2028-08-12, TOF 245.46149144254278 d, M=0, arrival 2029-04-14.
const APOPHIS_CELL = { designation: '99942', departureDate: '2028-08-12', tofDays: 245.46149144254278, M: 0 as const };
// An eligible cell: 2020 FK3 is L2 unmeasured, and this cell's C3 (0.61) is inside every Falcon Heavy anchor.
const FK3_CELL = { designation: '2020 FK3', departureDate: '2027-07-11', tofDays: 266, M: 0 as const };

async function el1ForApophis(): Promise<string> {
  const record = (await loadSupportData()).get('99942');
  assert(record?.encounter);
  const months: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
  const [year, month, day] = record.encounter.cd.slice(0, 11).split('-');
  return `Outside the supported orbit model: arrival is at or after the ${year}-${months[month!]}-${day} ${record.encounter.body} encounter. Delivered mass not certified.`;
}

test('E1: the RECON \u00a73c Apophis cell is feasible:false with EL-1, and its mass, 2,013.98 kg, under diagnostics', async () => {
  const el1 = await el1ForApophis();
  const envelope = await runEstimateMissionCost({ ...APOPHIS_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'cape-canaveral' });
  assert.equal(envelope.refusal, undefined);
  const value = envelope.value as Verdict & { deliveredMass?: unknown; payloadAtC3?: unknown; c3?: unknown };
  assert.equal(value.feasible, false);
  assert.equal(value.eligible, false);
  assert.equal(value.reason, el1);
  assert.deepEqual(value.eligibility.orbitSupport, { ok: false, reason: el1 });
  assert.deepEqual(value.eligibility.solver, { ok: true });
  assert.deepEqual(value.eligibility.vehicleSite, { ok: true });
  assert.deepEqual(value.eligibility.launchCurve, { ok: true });
  assert.equal(value.deliveredMass, undefined, 'no mass at the top level');
  assert.equal(value.payloadAtC3, undefined);
  assert.equal(value.c3, undefined);
  const diagnostics = value.diagnostics as { deliveredMass: { value: number }; site: { verdict: string; siteFeasible: boolean } };
  assert.equal(diagnostics.deliveredMass.value.toFixed(2), '2013.98');
  assert.equal(diagnostics.site.verdict, 'AMBER');
  assert.deepEqual(validateLeafRefs(envelope), []);

  for (const other of [
    await runExplainCell({ ...APOPHIS_CELL, vehicleId: 'falcon-heavy-expendable' }),
    await runDlaFeasibility({ ...APOPHIS_CELL, siteId: 'cape-canaveral' }),
  ]) {
    assert.equal(other.refusal, undefined);
    const verdict = other.value as Verdict;
    assert.equal(verdict.feasible, false, other.tool);
    assert.equal(verdict.reason, el1, other.tool);
    assert.ok(verdict.diagnostics, other.tool);
  }
  const dla = (await runDlaFeasibility({ ...APOPHIS_CELL, siteId: 'cape-canaveral' })).value as Verdict;
  assert.equal(dla.eligibility.vehicleSite, 'n/a');
  assert.equal(dla.eligibility.launchCurve, 'n/a');
});

test('E1: an eligible cell keeps feasible:true and reports every part', async () => {
  const envelope = await runEstimateMissionCost({ ...FK3_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'cape-canaveral' });
  const value = envelope.value as Verdict & { deliveredMass: { value: number } };
  assert.equal(value.feasible, true);
  assert.equal(value.eligible, true);
  assert.deepEqual(value.eligibility, {
    solver: { ok: true },
    orbitSupport: { ok: true },
    vehicleSite: { ok: true },
    launchCurve: { ok: true },
  });
  assert.ok(value.deliveredMass.value > 0);
  assert.equal(value.diagnostics, undefined);

  const noSite = (await runEstimateMissionCost({ ...FK3_CELL, vehicleId: 'falcon-heavy-expendable' })).value as Verdict;
  assert.equal(noSite.eligibility.vehicleSite, 'n/a', 'no site selected: the pairing is not applied');
  assert.equal(noSite.feasible, true);

  const explain = (await runExplainCell(FK3_CELL)).value as Verdict;
  assert.equal(explain.feasible, true);
  assert.equal(explain.eligibility.vehicleSite, 'n/a');
  assert.equal(explain.eligibility.launchCurve, 'n/a');
});

test('E1: Falcon Heavy at Vandenberg SFB is unverified (EL-3); at Cape Canaveral it is verified', async () => {
  const el3 =
    'Vehicle\u2013site pairing unverified: the Falcon Heavy \u2014 Expendable launch curve is quoted for KSC, not Vandenberg SFB. Delivered mass not certified.';
  for (const run of [
    () => runEstimateMissionCost({ ...FK3_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'vandenberg-sfb' }),
    () => runExplainCell({ ...FK3_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'vandenberg-sfb' }),
  ]) {
    const envelope = await run();
    const value = envelope.value as Verdict;
    assert.equal(value.feasible, false, envelope.tool);
    assert.equal(value.reason, el3, envelope.tool);
    assert.deepEqual(value.eligibility.vehicleSite, { ok: false, reason: el3 }, envelope.tool);
    assert.deepEqual(value.eligibility.orbitSupport, { ok: true }, envelope.tool);
  }
  const cape = (await runExplainCell({ ...FK3_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'cape-canaveral' })).value as Verdict;
  assert.equal(cape.feasible, true);
  assert.deepEqual(cape.eligibility.vehicleSite, { ok: true });
});

test('E1: 433 Eros (L2 measured but unbounded) is ineligible with EL-2', async () => {
  const explain = (await runExplainCell({ designation: '433', departureDate: '2032-06-10', tofDays: 272, M: 0 })).value as Verdict;
  assert.equal(explain.feasible, false);
  assert.equal(
    explain.reason,
    'Outside the supported orbit model. Delivered mass not certified. Aster measured the screening error for this object, but it exceeds the bound Aster can certify.',
  );
  assert.ok(explain.diagnostics, 'the computed stages are kept under diagnostics');
  const dla = (await runDlaFeasibility({ designation: '433', departureDate: '2032-06-10', tofDays: 272, M: 0 })).value as Verdict;
  assert.equal(dla.feasible, false);
  assert.equal(dla.reason, explain.reason);
});

test('E1: L0 bodies are refused by every cell tool, by name with EL-4; 2015 D1 never throws', async () => {
  const cases = [
    {
      designation: '2018 LA',
      reason: /^Not a valid target\. This object no longer exists\. Its JPL ephemeris terminates 2018-06-02 at a verified Earth impact\./,
    },
    {
      designation: '2015 D1',
      reason: /^Not a valid target\. /,
    },
  ];
  for (const { designation, reason } of cases) {
    const envelopes = [
      await runEstimateMissionCost({ designation, departureDate: '2028-01-01', tofDays: 200, M: 0, vehicleId: 'falcon-heavy-expendable' }),
      await runExplainCell({ designation, departureDate: '2028-01-01', tofDays: 200, M: 0, vehicleId: 'falcon-heavy-expendable' }),
      await runDlaFeasibility({ designation, departureDate: '2028-01-01', tofDays: 200, M: 0 }),
      await runPorkchopScan({ designation, departureStart: '2028-01-01', departureEnd: '2028-01-05', tofMinDays: 150, tofMaxDays: 300, M: 0, gridDeparture: 2, gridTof: 2, topN: 2 }),
    ];
    for (const envelope of envelopes) {
      assert.equal(envelope.refusal?.code, 'out_of_envelope', `${designation} ${envelope.tool}`);
      assert.match(envelope.refusal?.reason ?? '', reason, `${designation} ${envelope.tool}`);
      assert.equal(envelope.value, null);
    }
  }
});

test('E1: porkchop_scan leaves ineligible cells out by default and counts them; includeIneligible:true includes them', async () => {
  // Departures across Apophis's 2028-09-12 boundary: some arrivals before, some after.
  const args = {
    designation: '99942',
    departureStart: '2027-06-01',
    departureEnd: '2028-06-01',
    tofMinDays: 150,
    tofMaxDays: 600,
    M: 0 as const,
    gridDeparture: 12,
    gridTof: 10,
    topN: 50,
  };
  type ScanCell = {
    c3?: { value: number };
    diagnostics?: { c3: { value: number } };
    feasible: boolean;
    eligible: boolean;
    eligibility: { orbitSupport: Part };
  };
  // \u00a79.23 E1-01: an ineligible cell's computed values sit under diagnostics.
  const c3Of = (cell: ScanCell) => (cell.diagnostics ?? (cell as { c3: { value: number } })).c3.value;
  type ScanValue = {
    summary: { feasibleCells: { value: number }; infeasibleCells: { value: number }; ineligibleCells: { value: number }; ineligibleIncluded: boolean };
    bestCells: ScanCell[];
  };
  assert.equal(porkchopScanInputSchema.parse({ ...args }).includeIneligible, false, 'the default is false');

  const byDefault = await runPorkchopScan(args);
  const filtered = byDefault.value as ScanValue;
  assert.ok(filtered.summary.ineligibleCells.value > 0, 'setup: some cells arrive after the boundary');
  assert.ok(filtered.summary.feasibleCells.value > 0, 'setup: some cells arrive before it');
  assert.equal(filtered.summary.ineligibleIncluded, false);
  assert.equal(filtered.summary.feasibleCells.value + filtered.summary.infeasibleCells.value, 120);
  assert.equal(filtered.bestCells.length, Math.min(50, filtered.summary.feasibleCells.value));
  for (const cell of filtered.bestCells) {
    assert.equal(cell.feasible, true);
    assert.equal(cell.eligible, true);
  }

  const optedIn = await runPorkchopScan({ ...args, includeIneligible: true });
  const included = optedIn.value as ScanValue;
  assert.equal(included.summary.ineligibleIncluded, true);
  assert.equal(included.summary.ineligibleCells.value, filtered.summary.ineligibleCells.value);
  assert.equal(included.summary.feasibleCells.value, filtered.summary.feasibleCells.value);
  const ineligible = included.bestCells.filter((cell) => !cell.eligible);
  assert.ok(ineligible.length > 0, 'the opt-in returns ineligible cells');
  const el1 = await el1ForApophis();
  for (const cell of ineligible) {
    assert.equal(cell.feasible, false);
    assert.deepEqual(cell.eligibility.orbitSupport, { ok: false, reason: el1 });
  }
  for (let index = 1; index < included.bestCells.length; index += 1) {
    assert.ok(c3Of(included.bestCells[index - 1]!) <= c3Of(included.bestCells[index]!));
  }
  assert.match(optedIn.coverage?.selection_rule ?? '', /ineligible cells included/);
});

// ---------------------------------------------------------------------------
// S20 Front E1 audit fix (SLICE_20_FOUNDING.md \u00a79.23): E1-01, E1-17, E1-10, E1-05, E1-06, E1-14, E1-03.
// ---------------------------------------------------------------------------

const SCAN_ACROSS_BOUNDARY = {
  designation: '99942',
  departureStart: '2027-06-01',
  departureEnd: '2028-06-01',
  tofMinDays: 150,
  tofMaxDays: 600,
  M: 0 as const,
  gridDeparture: 12,
  gridTof: 10,
  topN: 50,
};
// Every cell of this grid arrives after the Apophis boundary.
const SCAN_ALL_AFTER_BOUNDARY = {
  designation: '99942',
  departureStart: '2028-08-01',
  departureEnd: '2028-09-01',
  tofMinDays: 200,
  tofMaxDays: 300,
  M: 0 as const,
  gridDeparture: 4,
  gridTof: 4,
  topN: 50,
};
const SCAN_COMPUTED_KEYS = ['c3', 'nearZeroC3', 'vInfDep', 'vInfArr'] as const;

type ScanCellShape = Record<string, unknown> & {
  feasible: boolean;
  eligible: boolean;
  reason?: string;
  diagnostics?: Record<string, { value?: number } | undefined>;
  c3?: { value: number };
};

test('E1-01: an included ineligible scan cell puts its computed values under diagnostics, with its reason', async () => {
  const el1 = await el1ForApophis();
  const envelope = await runPorkchopScan({ ...SCAN_ACROSS_BOUNDARY, includeIneligible: true });
  const cells = (envelope.value as { bestCells: ScanCellShape[] }).bestCells;
  const ineligible = cells.filter((cell) => !cell.eligible);
  assert.ok(ineligible.length > 0, 'setup: the opt-in returns ineligible cells');
  for (const cell of ineligible) {
    assert.equal(cell.feasible, false);
    assert.equal(cell.reason, el1);
    for (const key of SCAN_COMPUTED_KEYS) {
      assert.equal(cell[key], undefined, `${key} is not at the top level of an ineligible cell`);
      assert.ok(cell.diagnostics?.[key] !== undefined, `${key} is under diagnostics`);
    }
  }
  for (const cell of cells.filter((entry) => entry.eligible)) {
    assert.equal(cell.feasible, true);
    assert.equal(cell.diagnostics, undefined);
    assert.equal(cell.reason, undefined);
    for (const key of SCAN_COMPUTED_KEYS) assert.ok(cell[key] !== undefined, key);
  }
  assert.deepEqual(validateLeafRefs(envelope), []);

  // The default leaves the ineligible cells out, so no cell carries diagnostics.
  const byDefault = (await runPorkchopScan(SCAN_ACROSS_BOUNDARY)).value as { bestCells: ScanCellShape[] };
  assert.ok(byDefault.bestCells.length > 0);
  for (const cell of byDefault.bestCells) assert.equal(cell.diagnostics, undefined);
});

test('E1-01: summary.bestCell is the best eligible cell, never an ineligible one, with includeIneligible true or false', async () => {
  const withIneligible = await runPorkchopScan({ ...SCAN_ACROSS_BOUNDARY, includeIneligible: true });
  const without = await runPorkchopScan({ ...SCAN_ACROSS_BOUNDARY, includeIneligible: false });
  type Scan = { summary: { bestCell: ScanCellShape | null }; bestCells: ScanCellShape[] };
  const included = withIneligible.value as Scan;
  const filtered = without.value as Scan;
  const diagnosticC3 = (cell: ScanCellShape) => (cell.diagnostics?.c3?.value ?? cell.c3?.value) as number;
  // Setup: an ineligible cell has the lowest C3 of the whole list, so a "first cell" rule would pick it.
  assert.equal(included.bestCells[0]!.eligible, false, 'setup: the lowest-C3 cell is ineligible');
  const firstEligible = included.bestCells.find((cell) => cell.eligible)!;
  assert.ok(diagnosticC3(included.bestCells[0]!) < diagnosticC3(firstEligible));
  assert.equal(included.summary.bestCell?.eligible, true);
  assert.equal(included.summary.bestCell?.feasible, true);
  assert.deepEqual(included.summary.bestCell, firstEligible);
  assert.deepEqual(included.summary.bestCell, filtered.summary.bestCell, 'the opt-in does not change the best cell');
  assert.deepEqual(filtered.summary.bestCell, filtered.bestCells[0]);
});

test('E1-01: with no eligible cell, summary.bestCell is null (opt-in or not)', async () => {
  for (const includeIneligible of [true, false]) {
    const envelope = await runPorkchopScan({ ...SCAN_ALL_AFTER_BOUNDARY, includeIneligible });
    const value = envelope.value as { summary: { bestCell: unknown; feasibleCells: { value: number }; ineligibleCells: { value: number } }; bestCells: ScanCellShape[] };
    assert.equal(value.summary.feasibleCells.value, 0);
    assert.ok(value.summary.ineligibleCells.value > 0);
    assert.equal(value.summary.bestCell, null, `includeIneligible ${includeIneligible}`);
    assert.equal(value.bestCells.length, includeIneligible ? value.summary.ineligibleCells.value : 0);
  }
});

// A RED launch-geometry cell on an eligible body: the P9 anchor (2020 FK3, 2027-06-12 + 300 d) at Cape Canaveral.
const RED_CELL = { designation: '2020 FK3', departureDate: '2027-06-12', tofDays: 300, M: 0 as const };

test('E1-17: a RED launch-geometry cell returns feasible:false, the mass under diagnostics, and the planner\'s RED headline', async () => {
  const envelope = await runEstimateMissionCost({ ...RED_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'cape-canaveral' });
  assert.equal(envelope.refusal, undefined);
  const value = envelope.value as Verdict & { deliveredMass?: unknown; payloadAtC3?: unknown; c3?: unknown; tierDisclosure?: string };
  assert.equal(RED_LAUNCH_GEOMETRY_HEADLINE, 'Not feasible at screening fidelity');
  assert.equal(value.feasible, false);
  assert.equal(value.reason, RED_LAUNCH_GEOMETRY_HEADLINE);
  assert.equal(value.eligible, true, 'launch geometry is not a fifth eligibility part');
  assert.equal(value.deliveredMass, undefined, 'no mass at the top level');
  assert.equal(value.payloadAtC3, undefined);
  assert.equal(value.c3, undefined);
  const diagnostics = value.diagnostics as { deliveredMass: { value: number }; site: { verdict: string; siteFeasible: boolean } };
  assert.ok(diagnostics.deliveredMass.value > 0);
  assert.equal(diagnostics.site.verdict, 'RED');
  assert.equal(diagnostics.site.siteFeasible, false);
  assert.ok((envelope.assumptions ?? []).includes(EL10_SITE_OUTSIDE_BAND_ASSUMPTION));
  assert.ok(!(envelope.assumptions ?? []).some((entry) => entry.includes('is still shown')));
  assert.deepEqual(validateLeafRefs(envelope), []);

  const explain = await runExplainCell({ ...RED_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'cape-canaveral' });
  const explained = explain.value as Verdict & { stages?: unknown };
  assert.equal(explained.feasible, false);
  assert.equal(explained.reason, RED_LAUNCH_GEOMETRY_HEADLINE);
  assert.equal(explained.eligible, true);
  assert.equal(explained.stages, undefined);
  const stages = (explained.diagnostics as { stages: Array<{ stage: string }> }).stages;
  assert.ok(stages.some((stage) => stage.stage === 'screening-dv-and-delivered-mass'));
  // \u00a79.28 U2: explain_cell has its own variant; it emits no siteFeasible key.
  assert.ok((explain.assumptions ?? []).includes(
    'Selected site is outside the direct-injection screening band for this cell (site verdict RED); the delivered mass is under diagnostics and is not certified.',
  ));

  // The same cell at a GREEN site is feasible with its mass at the top level, and no RED sentence.
  const green = await runEstimateMissionCost({ ...RED_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'vandenberg-sfb' });
  const greenValue = green.value as Verdict & { site?: { verdict: string } };
  assert.notEqual(greenValue.reason, RED_LAUNCH_GEOMETRY_HEADLINE);
  assert.ok(!(green.assumptions ?? []).includes(EL10_SITE_OUTSIDE_BAND_ASSUMPTION));
});

test('E1-17: with no vehicle, a RED site alone makes explain_cell feasible:false (the planner headline does not depend on the vehicle)', async () => {
  const explain = await runExplainCell({ ...RED_CELL, siteId: 'cape-canaveral' });
  const value = explain.value as Verdict;
  assert.equal(value.feasible, false);
  assert.equal(value.reason, RED_LAUNCH_GEOMETRY_HEADLINE);
  assert.ok(value.diagnostics);
  const open = await runExplainCell({ ...RED_CELL });
  assert.equal((open.value as Verdict).feasible, true, 'no site, no RED verdict');
});

test('E1-10: reason is the failing part\'s own sentence; with orbit and pairing both failing, orbit comes first', async () => {
  const el1 = await el1ForApophis();
  for (const run of [
    () => runEstimateMissionCost({ ...APOPHIS_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'vandenberg-sfb' }),
    () => runExplainCell({ ...APOPHIS_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'vandenberg-sfb' }),
  ]) {
    const envelope = await run();
    const value = envelope.value as Verdict;
    assert.equal(value.feasible, false, envelope.tool);
    assert.ok(value.eligibility.orbitSupport !== 'n/a' && value.eligibility.orbitSupport.ok === false, envelope.tool);
    assert.ok(value.eligibility.vehicleSite !== 'n/a' && value.eligibility.vehicleSite.ok === false, `both parts fail: ${envelope.tool}`);
    assert.equal(value.reason, el1, `orbit before pairing: ${envelope.tool}`);
  }
});

// 2020 FK3, M=0, departing 2027-01-01 with a 275.38 d transfer: the Lambert arc passes through the Sun.
const THROUGH_SUN_CELL = { designation: '2020 FK3', departureDate: '2027-01-01', tofDays: 275.3846153846154, M: 0 as const };

test('E1-10: an unsolved through-Sun cell reports the through-Sun sentence, not the no-branch one', async () => {
  const cases = [
    await runEstimateMissionCost({ ...THROUGH_SUN_CELL, vehicleId: 'falcon-heavy-expendable' }),
    await runExplainCell({ ...THROUGH_SUN_CELL }),
    await runDlaFeasibility({ ...THROUGH_SUN_CELL }),
  ];
  for (const envelope of cases) {
    const value = envelope.value as Verdict;
    assert.equal(value.feasible, false, envelope.tool);
    assert.deepEqual(value.eligibility.solver, { ok: false, reason: SOLVER_THROUGH_SUN_REASON }, envelope.tool);
    assert.equal(value.reason, SOLVER_THROUGH_SUN_REASON, envelope.tool);
    assert.notEqual(value.reason, 'Lambert solver returned no converged branch for the requested cell.', envelope.tool);
  }
});

test('E1-05: an ineligible dla_feasibility and explain_cell keep dla, vInfDep, sites and stages off the top level', async () => {
  const dla = (await runDlaFeasibility({ ...APOPHIS_CELL, siteId: 'cape-canaveral' })).value as Verdict & Record<string, unknown>;
  assert.equal(dla.feasible, false);
  for (const key of ['dla', 'vInfDep', 'sites']) {
    assert.equal(dla[key], undefined, `${key} is not at the top level`);
    assert.ok((dla.diagnostics as Record<string, unknown>)[key] !== undefined, `${key} is under diagnostics`);
  }
  const explain = (await runExplainCell({ ...APOPHIS_CELL, vehicleId: 'falcon-heavy-expendable' })).value as Verdict & Record<string, unknown>;
  assert.equal(explain.feasible, false);
  assert.equal(explain.stages, undefined, 'stages are not at the top level');
  assert.ok((explain.diagnostics as { stages: unknown[] }).stages.length > 0);
  // An eligible cell keeps them at the top level.
  const fk3 = (await runDlaFeasibility({ ...FK3_CELL })).value as Verdict & Record<string, unknown>;
  assert.equal(fk3.feasible, true);
  assert.ok(fk3.dla !== undefined && fk3.vInfDep !== undefined && fk3.sites !== undefined);
  assert.equal(fk3.diagnostics, undefined);
});

test('E1-14: an L2 unmeasured body carries fullTierDisclosure(tier) in tierDisclosure; no other body does', async () => {
  const support = await loadSupportData();
  const fk3 = support.get('2020 FK3');
  assert.ok(fk3 && fk3.tier === 'L2' && fk3.subReason === 'unmeasured');
  const sentence = fullTierDisclosure(fk3);
  assert.ok(sentence && sentence.startsWith('Aster has not measured the screening error for this object.'));
  const answers = [
    await runEstimateMissionCost({ ...FK3_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'cape-canaveral' }),
    await runExplainCell({ ...FK3_CELL, vehicleId: 'falcon-heavy-expendable' }),
    await runDlaFeasibility({ ...FK3_CELL }),
    await runPorkchopScan({ designation: '2020 FK3', departureStart: '2027-07-11', departureEnd: '2027-07-12', tofMinDays: 266, tofMaxDays: 266.02, M: 0, gridDeparture: 2, gridTof: 2, topN: 2 }),
    // Ineligible for another reason (pairing), the disclosure still rides with the numbers.
    await runEstimateMissionCost({ ...FK3_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'vandenberg-sfb' }),
    // E1F-02: an unsolved cell of the same body carries it too.
    await runEstimateMissionCost({ ...THROUGH_SUN_CELL, vehicleId: 'falcon-heavy-expendable' }),
    await runExplainCell({ ...THROUGH_SUN_CELL }),
    await runDlaFeasibility({ ...THROUGH_SUN_CELL }),
    // E1F-03: explain_cell's own ineligible branch.
    await runExplainCell({ ...FK3_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'vandenberg-sfb' }),
  ];
  for (const envelope of answers) {
    assert.equal((envelope.value as { tierDisclosure?: string }).tierDisclosure, sentence, envelope.tool);
  }
  // L1 Apophis (before the boundary) and an L2 measured-unbounded body carry none.
  const apophisBefore = await runEstimateMissionCost({ designation: '99942', departureDate: '2027-06-03', tofDays: 232.3, M: 0, vehicleId: 'falcon-heavy-expendable' });
  assert.equal((apophisBefore.value as { tierDisclosure?: string }).tierDisclosure, undefined);
  const eros = await runExplainCell({ designation: '433', departureDate: '2032-06-10', tofDays: 272, M: 0 });
  assert.equal((eros.value as { tierDisclosure?: string }).tierDisclosure, undefined);
});

// ---------------------------------------------------------------------------
// S20 close (SLICE_20_FOUNDING.md \u00a79.26 item 2): A4, A5.
// ---------------------------------------------------------------------------

test('A4: an unsolved explain_cell returns its stages under diagnostics, never at the top level', async () => {
  for (const extra of [{}, { vehicleId: 'falcon-heavy-expendable', siteId: 'cape-canaveral' }]) {
    const envelope = await runExplainCell({ ...THROUGH_SUN_CELL, ...extra });
    const value = envelope.value as Verdict & { stages?: unknown };
    assert.equal(value.feasible, false);
    assert.deepEqual(value.eligibility.solver, { ok: false, reason: SOLVER_THROUGH_SUN_REASON });
    assert.equal(value.stages, undefined, 'stages are not at the top level');
    const stages = (value.diagnostics as { stages: Array<{ stage: string }> } | undefined)?.stages;
    assert.deepEqual(stages?.map((entry) => entry.stage), ['geometry']);
    assert.deepEqual(validateLeafRefs(envelope), []);
  }
});

test('A5: when the solver failed, launchCurve is n/a in every tool that reports it; the pairing is still checked', async () => {
  const el3 =
    'Vehicle\u2013site pairing unverified: the Falcon Heavy \u2014 Expendable launch curve is quoted for KSC, not Vandenberg SFB. Delivered mass not certified.';
  const args = { ...THROUGH_SUN_CELL, vehicleId: 'falcon-heavy-expendable', siteId: 'vandenberg-sfb' };
  for (const envelope of [
    await runEstimateMissionCost(args),
    await runExplainCell(args),
    await runDlaFeasibility({ ...THROUGH_SUN_CELL, siteId: 'vandenberg-sfb' }),
  ]) {
    const value = envelope.value as Verdict;
    assert.equal(value.eligibility.launchCurve, 'n/a', envelope.tool);
    assert.equal(value.eligible, false, envelope.tool);
    assert.equal(value.reason, SOLVER_THROUGH_SUN_REASON, envelope.tool);
    if (envelope.tool !== 'dla_feasibility') {
      assert.deepEqual(value.eligibility.vehicleSite, { ok: false, reason: el3 }, envelope.tool);
    }
  }
});

// \u00a79.26 item 4, C8, verbatim.
const C8 = 'The selected site\'s launch geometry is outside its direct-injection band (RED), so this cell is not feasible at screening fidelity.';

test('A2: all four cell tools at the same RED cell (2020 FK3, 2027-06-12 + 300 d, Cape Canaveral)', async () => {
  const atCape = { ...RED_CELL, siteId: 'cape-canaveral' };

  // SS9.27 item 2.7: 2020 FK3 is L2 unmeasured, so every verdict at this RED cell carries its disclosure.
  const fk3 = (await loadSupportData()).get('2020 FK3');
  assert.ok(fk3 && fk3.tier === 'L2' && fk3.subReason === 'unmeasured');
  const sentence = fullTierDisclosure(fk3);
  const disclosure = (envelope: { value: unknown }) => (envelope.value as { tierDisclosure?: string }).tierDisclosure;

  const estimateEnvelope = await runEstimateMissionCost({ ...atCape, vehicleId: 'falcon-heavy-expendable' });
  assert.equal(disclosure(estimateEnvelope), sentence, 'estimate_mission_cost');
  const estimate = estimateEnvelope.value as Verdict;
  assert.equal(estimate.feasible, false, 'estimate_mission_cost');
  assert.equal(estimate.reason, RED_LAUNCH_GEOMETRY_HEADLINE, 'estimate_mission_cost');

  for (const extra of [{}, { vehicleId: 'falcon-heavy-expendable' }]) {
    const envelope = await runExplainCell({ ...atCape, ...extra });
    const explain = envelope.value as Verdict;
    assert.equal(disclosure(envelope), sentence, 'explain_cell');
    assert.equal(explain.feasible, false, 'explain_cell');
    assert.equal(explain.reason, RED_LAUNCH_GEOMETRY_HEADLINE, 'explain_cell');
    assert.ok((envelope.assumptions ?? []).includes(C8), `explain_cell carries C8: ${JSON.stringify(envelope.assumptions)}`);
  }

  const dlaEnvelope = await runDlaFeasibility(atCape);
  const dla = dlaEnvelope.value as Verdict & { dla?: unknown; vInfDep?: unknown; sites?: Array<{ siteId: string; verdict: string; feasible: boolean }> };
  assert.equal(disclosure(dlaEnvelope), sentence, 'dla_feasibility');
  assert.equal(dla.feasible, false, 'dla_feasibility');
  assert.equal(dla.reason, RED_LAUNCH_GEOMETRY_HEADLINE, 'dla_feasibility');
  assert.equal(dla.eligible, true, 'launch geometry is not a fifth eligibility part');
  assert.deepEqual(dla.sites?.map((site) => [site.siteId, site.verdict, site.feasible]), [['cape-canaveral', 'RED', false]], 'the site verdict stays among the values');
  assert.ok(dla.dla !== undefined && dla.vInfDep !== undefined);
  assert.equal(dla.diagnostics, undefined, 'there is no mass to move');
  assert.deepEqual(validateLeafRefs(dlaEnvelope), []);

  // porkchop_scan takes no site, so launch geometry does not enter it.
  const scan = await runPorkchopScan({ designation: '2020 FK3', departureStart: '2027-06-12', departureEnd: '2027-06-13', tofMinDays: 300, tofMaxDays: 300.02, M: 0, gridDeparture: 2, gridTof: 2, topN: 4 });
  assert.equal(disclosure(scan), sentence, 'porkchop_scan');
  const cells = (scan.value as { bestCells: Array<{ departureDate: string; tofDays: { value: number }; feasible: boolean; reason?: string }> }).bestCells;
  const cell = cells.find((entry) => entry.departureDate === '2027-06-12' && entry.tofDays.value === 300);
  assert.ok(cell, 'setup: the scan returns the cell');
  assert.equal(cell.feasible, true, 'porkchop_scan');
  assert.equal(cell.reason, undefined, 'porkchop_scan');

  // Without a RED site: no siteId, and a GREEN site, stay feasible and carry no C8.
  for (const extra of [{}, { siteId: 'vandenberg-sfb' }]) {
    const open = (await runDlaFeasibility({ ...RED_CELL, ...extra })).value as Verdict;
    assert.equal(open.feasible, true, `dla_feasibility ${JSON.stringify(extra)}`);
    assert.equal(open.reason, undefined);
    const explained = await runExplainCell({ ...RED_CELL, ...extra });
    assert.equal((explained.value as Verdict).feasible, true);
    assert.ok(!(explained.assumptions ?? []).includes(C8));
  }
});

test('A3: at a cell both RED and ineligible, every site tool reports the eligibility sentence', async () => {
  const el1 = await el1ForApophis();
  const cell = { designation: '99942', departureDate: '2027-04-07', tofDays: 903.4868421052632, M: 2 as const, siteId: 'cape-canaveral' };
  for (const envelope of [
    await runEstimateMissionCost({ ...cell, vehicleId: 'falcon-heavy-expendable' }),
    await runExplainCell({ ...cell, vehicleId: 'falcon-heavy-expendable' }),
    await runDlaFeasibility(cell),
  ]) {
    const value = envelope.value as Verdict;
    assert.equal(value.feasible, false, envelope.tool);
    assert.equal(value.eligible, false, envelope.tool);
    assert.equal(value.reason, el1, envelope.tool);
    assert.ok(value.diagnostics, envelope.tool);
  }
  const sites = ((await runDlaFeasibility(cell)).value as { diagnostics: { sites: Array<{ verdict: string }> } }).diagnostics.sites;
  assert.equal(sites[0]?.verdict, 'RED', 'setup: the cell is RED at the Cape');
});

// SS9.27 item 2.5: dla_feasibility carries C8 at RED, as explain_cell does.
test('L3: dla_feasibility carries C8 once at a RED site, eligible or not, and nowhere else', async () => {
  const count = (envelope: { assumptions?: readonly string[] }) => (envelope.assumptions ?? []).filter((entry) => entry === C8).length;
  const red = await runDlaFeasibility({ ...RED_CELL, siteId: 'cape-canaveral' });
  assert.equal(count(red), 1, JSON.stringify(red.assumptions));
  assert.equal(red.assumptions?.[0], C8, 'C8 leads, as in explain_cell');
  // RED and ineligible (the A3 cell).
  const ineligible = await runDlaFeasibility({ designation: '99942', departureDate: '2027-04-07', tofDays: 903.4868421052632, M: 2, siteId: 'cape-canaveral' });
  assert.equal((ineligible.value as Verdict).eligible, false, 'setup');
  assert.equal(count(ineligible), 1, JSON.stringify(ineligible.assumptions));
  // No siteId, a GREEN site, and an unsolved cell carry none.
  for (const envelope of [
    await runDlaFeasibility({ ...RED_CELL }),
    await runDlaFeasibility({ ...RED_CELL, siteId: 'vandenberg-sfb' }),
    await runDlaFeasibility({ ...THROUGH_SUN_CELL, siteId: 'cape-canaveral' }),
  ]) {
    assert.equal(count(envelope), 0, JSON.stringify(envelope.assumptions));
  }
});

// SS9.27 item 3, T1 and T2: the two ruled sentences on the registered description and the README.
// \u00a79.28 S4 amends T1 to U4a.
test('T1 (as U4a) and T2: dla_feasibility describes the RED refusal; the README says why launchCurve is "n/a"', () => {
  let description = '';
  registerDlaFeasibilityTool({
    registerTool: (_name: string, config: { description: string }) => { description = config.description; }
  } as unknown as Parameters<typeof registerDlaFeasibilityTool>[0]);
  const U4A = 'With a siteId, a cell whose selected site is outside its direct-injection band (RED) is feasible:false with reason "Not feasible at screening fidelity" and the site verdict among the values; a cell that is also ineligible follows the ineligible rule above.';
  assert.ok(description.includes(` ${U4A} `), description);

  // dist/mcp/test -> mcp/
  const readme = readFileSync(new URL('../../../README.md', import.meta.url), 'utf8');
  const parts = readme.split(/\r?\n/).find((line) => line.includes('It has four parts'));
  assert.ok(parts?.includes('`eligible` is true only when no part fails. When the solver fails, `launchCurve` is `"n/a"`: there is no C3 to check.'), parts);
});

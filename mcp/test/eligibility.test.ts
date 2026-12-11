// S20 Front E1, step 4 (SLICE_20_FOUNDING.md \u00a79.22 items 6.5, 6.7 and 6.8): the MCP tools carry the
// one eligibility check. Boundaries and tiers come from the shipped support data, whose hash
// against docs/tier-sizing-per-body.json is checked in support-data.test.ts.

import assert from 'node:assert/strict';
import test from 'node:test';

import { validateLeafRefs } from '../src/envelope/index.js';
import { runDlaFeasibility } from '../src/tools/dla-feasibility.js';
import { runEstimateMissionCost } from '../src/tools/estimate-mission-cost.js';
import { runExplainCell } from '../src/tools/explain-cell.js';
import { porkchopScanInputSchema, runPorkchopScan } from '../src/tools/porkchop-scan.js';
import { loadSupportData } from '../src/tools/eligibility-shared.js';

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
  type ScanCell = { c3: { value: number }; feasible: boolean; eligible: boolean; eligibility: { orbitSupport: Part } };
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
    assert.ok(included.bestCells[index - 1]!.c3.value <= included.bestCells[index]!.c3.value);
  }
  assert.match(optedIn.coverage?.selection_rule ?? '', /ineligible cells included/);
});

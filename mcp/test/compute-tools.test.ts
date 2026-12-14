import assert from 'node:assert/strict';
import test from 'node:test';

import { validateLeafRefs } from '../src/envelope/index.js';
import { dlaFeasibilityInputSchema, runDlaFeasibility } from '../src/tools/dla-feasibility.js';
import { estimateMissionCostInputSchema, runEstimateMissionCost } from '../src/tools/estimate-mission-cost.js';
import { runExplainCell } from '../src/tools/explain-cell.js';
import { runGetValidationReport } from '../src/tools/get-validation-report.js';
import { porkchopScanInputSchema, runPorkchopScan } from '../src/tools/porkchop-scan.js';
import { bodySummary, fullBodyRecord, loadCatalogContext } from '../src/tools/catalog-shared.js';
import { readRepoJson, readRepoText } from '../src/resources/repo.js';
import {
  LAUNCH_VEHICLES,
  buildOneWayMissionCost,
  earthSpanLabel,
  loadComputeContext,
  utcMidnightToJdTdb,
  withinEarthSpan,
} from '../src/tools/compute-shared.js';
import { CAPE_CANAVERAL, dlaBandMargin } from '../../src/v2/core/lambert/feasibility.js';
import {
  NEAR_ZERO_C3_DEGENERACY_THRESHOLD_KM2_S2,
  isNearZeroC3Degenerate,
} from '../../src/v2/core/constants/near-zero-c3.js';

type PinnedFixture = {
  toleranceRel: number;
  cells: Array<{
    id: string;
    departureUtc: string;
    arrivalOffsetDays: number;
    M: 0 | 1 | 2;
    expected: {
      ok: boolean;
      c3Km2S2?: number;
      vInfDepKmps?: number;
      vInfArrKmps?: number;
    };
  }>;
};

const relError = (actual: number, expected: number): number =>
  Math.abs(actual - expected) / Math.max(1, Math.abs(expected));

async function loadPinnedFixture(): Promise<PinnedFixture> {
  return readRepoJson<PinnedFixture>('tests/fixtures/v2/lambert-multi-rev-pinned-cells.json');
}

function parseCostOracle(text: string) {
  const strictMax = Number(text.match(/\*\*Max \|error\|:\*\* ([0-9.]+)% \(New Glenn @ C3=15\)/)?.[1]);
  const strictRms = Number(text.match(/## STRICT verdict: PASS[\s\S]*?\*\*RMS \|error\|:\*\* ([0-9.]+)%/)?.[1]);
  const observedMax = Number(text.match(/\*\*Max \|error\|:\*\* ([0-9.]+)% \(New Glenn @ C3=25\)/)?.[1]);
  const observedRms = Number(text.match(/## OBSERVED summary[\s\S]*?\*\*RMS \|error\|:\*\* ([0-9.]+)%/)?.[1]);
  return { strictMax, strictRms, observedMax, observedRms };
}

test('T12 explain_cell lambert stage matches the pinned fixture', async () => {
  const fixture = await loadPinnedFixture();
  const sample = fixture.cells.find((cell) => cell.id === 'apophis-M0');
  assert(sample);

  const envelope = await runExplainCell({
    designation: '99942',
    departureDate: sample.departureUtc,
    tofDays: sample.arrivalOffsetDays,
    M: sample.M
  });

  assert.equal(envelope.refusal, undefined);
  // S20 Front E1: this cell arrives after the Apophis support boundary, so it is ineligible and
  // its stages sit under diagnostics (an Apophis-type expectation the dispatch names).
  assert.equal((envelope.value as { feasible: boolean }).feasible, false);
  const lambertStage = (envelope.value as { diagnostics: { stages: Array<Record<string, unknown>> } }).diagnostics.stages.find(
    (stage) => stage.stage === 'lambert'
  ) as {
    c3: { value: number };
    vInfDep: { value: number };
    vInfArr: { value: number };
    nearZeroC3: { degenerate: boolean; thresholdKm2S2: number };
  };
  assert(lambertStage);
  assert(relError(lambertStage.c3.value, sample.expected.c3Km2S2!) <= fixture.toleranceRel);
  assert(relError(lambertStage.vInfDep.value, sample.expected.vInfDepKmps!) <= fixture.toleranceRel);
  assert(relError(lambertStage.vInfArr.value, sample.expected.vInfArrKmps!) <= fixture.toleranceRel);
  assert.equal(
    lambertStage.nearZeroC3.degenerate,
    lambertStage.c3.value < lambertStage.nearZeroC3.thresholdKm2S2,
  );
  assert.equal(lambertStage.nearZeroC3.thresholdKm2S2, 0.1);
});

test('T13 explain_cell infeasible M2 inputs return feasible:false without refusal', async () => {
  const envelope = await runExplainCell({
    designation: '99942',
    departureDate: '2028-01-31',
    tofDays: 182,
    M: 2
  });

  assert.equal(envelope.refusal, undefined);
  assert.equal((envelope.value as { feasible: boolean }).feasible, false);
});

test('T14 explain_cell returns out_of_envelope when vehicle curve domain is exceeded', async () => {
  const fixture = await loadPinnedFixture();
  const sample = fixture.cells.find((cell) => cell.id === 'apophis-M0');
  assert(sample);

  const envelope = await runExplainCell({
    designation: '99942',
    departureDate: sample.departureUtc,
    tofDays: sample.arrivalOffsetDays,
    M: sample.M,
    vehicleId: 'falcon-heavy-expendable'
  });

  assert.equal(envelope.refusal?.code, 'out_of_envelope');
  assert.match(envelope.refusal?.reason ?? '', /0 through 55 km\^2\/s\^2/);
});

test('T15 porkchop_scan tiny grid reports coverage, sorted best cells, and infeasible counts', async () => {
  const envelope = await runPorkchopScan({
    designation: '99942',
    departureStart: '2028-01-31',
    departureEnd: '2028-02-01',
    tofMinDays: 182,
    tofMaxDays: 900,
    M: 2,
    gridDeparture: 5,
    gridTof: 5,
    topN: 5
  });

  assert.equal(envelope.refusal, undefined);
  assert.equal(envelope.coverage?.total, 25);
  const value = envelope.value as {
    summary: { feasibleCells: { value: number }; infeasibleCells: { value: number } };
    bestCells: Array<{ c3: { value: number }; nearZeroC3: { degenerate: boolean; thresholdKm2S2: number } }>;
  };
  assert.equal(value.summary.feasibleCells.value + value.summary.infeasibleCells.value, 25);
  assert(value.summary.infeasibleCells.value > 0);
  for (let index = 1; index < value.bestCells.length; index += 1) {
    assert(value.bestCells[index - 1]!.c3.value <= value.bestCells[index]!.c3.value);
  }
  for (const cell of value.bestCells) {
    assert.equal(cell.nearZeroC3.thresholdKm2S2, 0.1);
    assert.equal(cell.nearZeroC3.degenerate, cell.c3.value < cell.nearZeroC3.thresholdKm2S2);
  }
});

test('DEC-19-1 catalog envelopes carry the structured near-zero-C3 field without changing minC3', async () => {
  const context = await loadCatalogContext();
  const apophis = Object.values(context.catalog.asteroids).find((body) => body.designation === '99942');
  const eros = Object.values(context.catalog.asteroids).find((body) => body.designation === '433');
  assert(apophis);
  assert(eros);
  const apophisScreen = context.screenByBodyId.get(apophis.bodyId);
  const erosScreen = context.screenByBodyId.get(eros.bodyId);
  assert(apophisScreen);
  assert(erosScreen);

  const apophisSummary = bodySummary(apophis, apophisScreen, context.screeningGrid);
  const apophisRecord = fullBodyRecord(apophis, apophisScreen, context.screeningGrid);
  const erosSummary = bodySummary(eros, erosScreen, context.screeningGrid);
  assert.equal(apophisSummary.nearZeroC3.degenerate, true);
  assert.equal(apophisSummary.nearZeroC3.thresholdKm2S2, 0.1);
  assert.equal(apophisSummary.minC3?.value, apophisScreen.minC3);
  assert.equal((apophisRecord.screening as { nearZeroC3: { degenerate: boolean } }).nearZeroC3.degenerate, true);
  assert.equal(erosSummary.nearZeroC3.degenerate, false);
});

test('T4 DEC-19-1 non-catalog MCP envelopes carry structured near-zero-C3 fields without changing C3', async () => {
  const nearPorkchop = await runPorkchopScan({
    designation: '99942',
    departureStart: '2028-08-24',
    departureEnd: '2028-08-25',
    tofMinDays: 232.30,
    tofMaxDays: 232.32,
    M: 0,
    gridDeparture: 2,
    gridTof: 2,
    topN: 4,
    // S20 Front E1: these Apophis cells arrive after the support boundary; include them.
    includeIneligible: true,
  });
  // S20 Front E1 (Hudson, 2026-12-10, gate-b override): 433 Eros is L2 measured-but-unbounded and
  // now ineligible, so the eligible half of this test uses a 2020 FK3 (L2 unmeasured) cell.
  const normalPorkchop = await runPorkchopScan({
    designation: '2020 FK3',
    departureStart: '2027-07-11',
    departureEnd: '2027-07-12',
    tofMinDays: 266,
    tofMaxDays: 266.02,
    M: 0,
    gridDeparture: 2,
    gridTof: 2,
    topN: 4,
  });
  assert.equal(nearPorkchop.refusal, undefined);
  assert.equal(normalPorkchop.refusal, undefined);
  // S20 Front E1 (\u00a79.23 E1-01): an ineligible scan cell's computed values sit under diagnostics;
  // only the accessor changes, the assertions below are the same.
  type ScanValues = { c3: { value: number }; nearZeroC3: { degenerate: boolean; thresholdKm2S2: number } };
  const nearCells = (nearPorkchop.value as { bestCells: Array<ScanValues & { diagnostics?: ScanValues }> }).bestCells.map(
    (cell) => cell.diagnostics ?? cell
  );
  const normalCells = (normalPorkchop.value as {
    bestCells: Array<{ c3: { value: number }; nearZeroC3: { degenerate: boolean; thresholdKm2S2: number } }>;
  }).bestCells;
  assert(nearCells.some((cell) => cell.c3.value < NEAR_ZERO_C3_DEGENERACY_THRESHOLD_KM2_S2));
  assert(normalCells.some((cell) => cell.c3.value > NEAR_ZERO_C3_DEGENERACY_THRESHOLD_KM2_S2));
  for (const cell of [...nearCells, ...normalCells]) {
    assert.equal(cell.nearZeroC3.thresholdKm2S2, NEAR_ZERO_C3_DEGENERACY_THRESHOLD_KM2_S2);
    assert.equal(cell.nearZeroC3.degenerate, isNearZeroC3Degenerate(cell.c3.value));
  }

  const nearDeparture = '2028-08-24';
  const nearTofDays = 232.3;
  const nearExplain = await runExplainCell({
    designation: '99942',
    departureDate: nearDeparture,
    tofDays: nearTofDays,
    M: 0,
  });
  const normalExplain = await runExplainCell({
    designation: '2020 FK3',
    departureDate: '2027-07-11',
    tofDays: 266,
    M: 0,
  });
  const lambert = (envelope: typeof nearExplain) =>
    ((envelope.value as { stages?: Array<Record<string, unknown>>; diagnostics?: { stages: Array<Record<string, unknown>> } }).stages ??
      (envelope.value as { diagnostics: { stages: Array<Record<string, unknown>> } }).diagnostics.stages).find(
      (stage) => stage.stage === 'lambert',
    ) as {
      c3: { value: number };
      nearZeroC3: { degenerate: boolean; thresholdKm2S2: number };
    };
  for (const stage of [lambert(nearExplain), lambert(normalExplain)]) {
    assert(stage);
    assert.equal(stage.nearZeroC3.thresholdKm2S2, NEAR_ZERO_C3_DEGENERACY_THRESHOLD_KM2_S2);
    assert.equal(stage.nearZeroC3.degenerate, isNearZeroC3Degenerate(stage.c3.value));
  }
  assert(lambert(nearExplain).c3.value < NEAR_ZERO_C3_DEGENERACY_THRESHOLD_KM2_S2);
  assert(lambert(normalExplain).c3.value > NEAR_ZERO_C3_DEGENERACY_THRESHOLD_KM2_S2);

  const nearEstimate = await runEstimateMissionCost({
    designation: '99942',
    departureDate: nearDeparture,
    tofDays: nearTofDays,
    M: 0,
    vehicleId: 'falcon-heavy-expendable',
  });
  const normalEstimate = await runEstimateMissionCost({
    designation: '2020 FK3',
    departureDate: '2027-07-11',
    tofDays: 266,
    M: 0,
    vehicleId: 'falcon-heavy-expendable',
  });
  type C3Fields = { c3: { value: number }; nearZeroC3: { degenerate: boolean; thresholdKm2S2: number } };
  const c3Fields = (envelope: typeof nearEstimate) =>
    ((envelope.value as { diagnostics?: C3Fields }).diagnostics ?? (envelope.value as C3Fields));
  for (const envelope of [nearEstimate, normalEstimate]) {
    assert.equal(envelope.refusal, undefined);
    const value = c3Fields(envelope);
    assert.equal(value.nearZeroC3.thresholdKm2S2, NEAR_ZERO_C3_DEGENERACY_THRESHOLD_KM2_S2);
    assert.equal(value.nearZeroC3.degenerate, isNearZeroC3Degenerate(value.c3.value));
  }
  assert.equal((nearEstimate.value as { feasible: boolean }).feasible, false);
  assert.equal((normalEstimate.value as { feasible: boolean }).feasible, true);
  const nearEstimateValue = c3Fields(nearEstimate);
  const normalEstimateValue = c3Fields(normalEstimate);
  assert(nearEstimateValue.c3.value < NEAR_ZERO_C3_DEGENERACY_THRESHOLD_KM2_S2);
  assert(normalEstimateValue.c3.value > NEAR_ZERO_C3_DEGENERACY_THRESHOLD_KM2_S2);
});

test('T16 porkchop_scan grid cap is an input error and ephemeris miss is an out_of_envelope refusal', async () => {
  // E3-a regression guard: the input schema must be a plain ZodObject (has .shape)
  // so tools/list renders its properties. A .superRefine() wrapper (ZodEffects) has
  // no .shape and rendered empty properties — do not reintroduce it.
  assert.ok(porkchopScanInputSchema.shape.tofMinDays, 'porkchop_scan input schema must expose properties');

  // Cross-field cap now enforced in the handler as an InvalidParams input error.
  await assert.rejects(
    runPorkchopScan({
      designation: '433',
      departureStart: '2032-06-10',
      departureEnd: '2032-06-11',
      tofMinDays: 200,
      tofMaxDays: 300,
      M: 0,
      gridDeparture: 201,
      gridTof: 100,
      topN: 5
    }),
    /<= 20000/
  );

  const envelope = await runPorkchopScan({
    designation: '433',
    departureStart: '2025-01-01',
    departureEnd: '2025-01-10',
    tofMinDays: 200,
    tofMaxDays: 300,
    M: 0,
    gridDeparture: 5,
    gridTof: 5,
    topN: 5
  });
  assert.equal(envelope.refusal?.code, 'out_of_envelope');
});

test('derived Earth span exposes the first and last accepted UTC midnights', async () => {
  const { earthSpan } = await loadComputeContext();
  const shiftUtcDate = (date: string, days: number): string =>
    new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
  const lowerJd = utcMidnightToJdTdb(earthSpan.startDate);
  const upperJd = utcMidnightToJdTdb(earthSpan.endDate);

  assert.equal(withinEarthSpan(earthSpan, lowerJd, lowerJd), true);
  assert.equal(withinEarthSpan(earthSpan, upperJd, upperJd), true);
  assert.equal(withinEarthSpan(earthSpan, utcMidnightToJdTdb(shiftUtcDate(earthSpan.startDate, -1)), lowerJd), false);
  assert.equal(withinEarthSpan(earthSpan, upperJd, utcMidnightToJdTdb(shiftUtcDate(earthSpan.endDate, 1))), false);
  assert.equal(earthSpanLabel(earthSpan), '2026-01-01 through 2040-12-30');
});

test('T17 every explain_cell quantity leaf carries confidence and resolving sourceIds', async () => {
  const envelope = await runExplainCell({
    designation: '433',
    departureDate: '2032-06-10',
    tofDays: 272,
    M: 0,
    vehicleId: 'falcon-heavy-expendable',
    siteId: 'cape-canaveral'
  });

  assert.equal(envelope.refusal, undefined);
  const quantities: Array<{ confidence?: string; sourceIds?: string[] }> = [];
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (value && typeof value === 'object') {
      const maybeQuantity = value as { value?: unknown; units?: unknown; confidence?: string; sourceIds?: string[] };
      if (typeof maybeQuantity.value === 'number' && typeof maybeQuantity.units === 'string') {
        quantities.push(maybeQuantity);
      }
      Object.values(value).forEach(visit);
    }
  };
  visit(envelope.value);

  assert(quantities.length > 0);
  for (const leaf of quantities) {
    assert.equal(typeof leaf.confidence, 'string');
    assert(Array.isArray(leaf.sourceIds));
    assert((leaf.sourceIds?.length ?? 0) > 0);
  }
  assert.deepEqual(validateLeafRefs(envelope), []);
});

test('T18 dla_feasibility returns a DLA quantity and RED sites as values, not refusals', async () => {
  const envelope = await runDlaFeasibility({
    designation: '99942',
    departureDate: '2027-04-07',
    tofDays: 903.4868421052632,
    M: 2
  });

  assert.equal(envelope.refusal, undefined);
  // S20 Front E1: the cell arrives after the Apophis support boundary (an Apophis-type expectation).
  assert.equal((envelope.value as { feasible: boolean }).feasible, false);
  const value = (envelope.value as { diagnostics: {
    dla: { value: number; frame: string };
    sites: Array<{ siteId: string; feasible: boolean; marginDeg: { value: number } }>;
  } }).diagnostics;
  assert.equal(value.dla.frame, 'ICRF/equatorial');
  const cape = value.sites.find((site) => site.siteId === 'cape-canaveral');
  assert(cape);
  assert.equal(cape.feasible, false);
  assert(cape.marginDeg.value < 0);
});

test('T19 dla_feasibility unknown siteId refuses not_found naming the valid ids and dates beyond 2040 refuse out_of_envelope', async () => {
  const unknownSite = dlaFeasibilityInputSchema.parse({
    designation: '99942',
    departureDate: '2032-06-10',
    tofDays: 272,
    siteId: 'ksc'
  });
  const siteRefusal = await runDlaFeasibility(unknownSite);
  assert.equal(siteRefusal.refusal?.code, 'not_found');
  assert.equal(siteRefusal.value, null);
  assert.match(siteRefusal.refusal?.reason ?? '', /ksc is not a known siteId/);
  assert.match(siteRefusal.refusal?.reason ?? '', /cape-canaveral/);
  assert.match(siteRefusal.refusal?.reason ?? '', /vandenberg-sfb/);

  const envelope = await runDlaFeasibility({
    designation: '99942',
    departureDate: '2041-01-01',
    tofDays: 272,
    M: 0
  });
  assert.equal(envelope.refusal?.code, 'out_of_envelope');
  assert.match(envelope.refusal?.reason ?? '', /through 2040-/);
});

test('T19b dla_feasibility margin comes from core: P9 anchor gives -17.868682593370664 exactly', async () => {
  const envelope = await runDlaFeasibility({
    designation: '2020 FK3',
    departureDate: '2027-06-12',
    tofDays: 300,
    M: 0,
    siteId: 'cape-canaveral'
  });

  assert.equal(envelope.refusal, undefined);
  const value = envelope.value as {
    dla: { value: number };
    sites: Array<{
      siteId: string;
      verdict: string | null;
      feasible: boolean;
      inclinationBand: { value: number };
      marginDeg: { value: number };
    }>;
  };
  assert.equal(value.sites.length, 1);
  const cape = value.sites[0];
  assert.equal(cape.siteId, 'cape-canaveral');
  assert.equal(cape.verdict, 'RED');
  assert.equal(cape.feasible, false);
  assert.equal(cape.marginDeg.value, -17.868682593370664);
  assert.equal(cape.inclinationBand.value, 57);
  // The adapter row is the core function's output, bit for bit.
  const core = dlaBandMargin(value.dla.value, CAPE_CANAVERAL);
  assert.equal(cape.marginDeg.value, core.marginDeg);
  assert.equal(cape.inclinationBand.value, core.activeBandDeg);
});

test('T20 estimate_mission_cost happy path keeps measured payload leaves and assumed top-level confidence', async () => {
  // S20 Front E1 (Hudson, 2026-12-10, gate-b override): 433 Eros is now ineligible (L2 measured
  // but unbounded); the happy path uses an eligible 2020 FK3 (L2 unmeasured) cell.
  const envelope = await runEstimateMissionCost({
    designation: '2020 FK3',
    departureDate: '2027-07-11',
    tofDays: 266,
    M: 0,
    vehicleId: 'falcon-heavy-expendable'
  });

  assert.equal(envelope.refusal, undefined);
  assert.equal(envelope.confidence, 'assumed');
  const value = envelope.value as {
    payloadAtC3: { confidence: string; sourceIds: string[] };
    deliveredMass: { value: number };
    c3: { value: number };
    nearZeroC3: { degenerate: boolean; thresholdKm2S2: number };
  };
  assert(value.deliveredMass.value > 0);
  assert.equal(value.payloadAtC3.confidence, 'measured');
  assert(value.payloadAtC3.sourceIds.includes('launch-vehicles'));
  assert.equal(value.nearZeroC3.thresholdKm2S2, 0.1);
  assert.equal(value.nearZeroC3.degenerate, value.c3.value < value.nearZeroC3.thresholdKm2S2);
  assert.deepEqual(validateLeafRefs(envelope), []);
  assert((envelope.assumptions ?? []).some((entry) => entry.includes('Margin policy: deterministic 5%')));
});

test('T21 estimate_mission_cost refuses out_of_envelope beyond a vehicle curve domain', async () => {
  const fixture = await loadPinnedFixture();
  const sample = fixture.cells.find((cell) => cell.id === 'apophis-M0');
  assert(sample);

  const envelope = await runEstimateMissionCost({
    designation: '99942',
    departureDate: sample.departureUtc,
    tofDays: sample.arrivalOffsetDays,
    M: sample.M,
    vehicleId: 'falcon-heavy-expendable'
  });

  assert.equal(envelope.refusal?.code, 'out_of_envelope');
  assert.match(envelope.refusal?.reason ?? '', /0 through 55 km\^2\/s\^2/);
});

test('T21b estimate_mission_cost unknown well-formed ids return structured refusals', async () => {
  assert.doesNotThrow(() =>
    estimateMissionCostInputSchema.parse({
      designation: '99942',
      departureDate: '2032-06-10',
      tofDays: 272,
      M: 0,
      vehicleId: 'not-a-real-vehicle'
    })
  );

  const vehicleEnvelope = await runEstimateMissionCost({
    designation: '99942',
    departureDate: '2032-06-10',
    tofDays: 272,
    M: 0,
    vehicleId: 'not-a-real-vehicle'
  });

  assert.equal(vehicleEnvelope.refusal?.code, 'not_found');
  assert.match(vehicleEnvelope.refusal?.reason ?? '', /not-a-real-vehicle is not a known vehicleId/);
  assert.match(vehicleEnvelope.refusal?.what_would_help ?? '', /launch-vehicles reference resource/);
  assert.equal(vehicleEnvelope.value, null);

  const siteEnvelope = await runEstimateMissionCost({
    designation: '99942',
    departureDate: '2032-06-10',
    tofDays: 272,
    M: 0,
    vehicleId: 'falcon-heavy-expendable',
    siteId: 'not-a-real-site'
  });

  assert.equal(siteEnvelope.refusal?.code, 'not_found');
  assert.match(siteEnvelope.refusal?.reason ?? '', /not-a-real-site is not a known siteId/);
  assert.match(siteEnvelope.refusal?.what_would_help ?? '', /dla-site-bands reference resource/);
  assert.equal(siteEnvelope.value, null);
});

test('T22 estimate_mission_cost flags RED selected sites with the mass math under diagnostics', async () => {
  const envelope = await runEstimateMissionCost({
    designation: '99942',
    departureDate: '2027-04-07',
    tofDays: 903.4868421052632,
    M: 2,
    vehicleId: 'falcon-heavy-expendable',
    siteId: 'cape-canaveral'
  });

  assert.equal(envelope.refusal, undefined);
  // S20 Front E1: the cell arrives after the Apophis support boundary (an Apophis-type expectation).
  assert.equal((envelope.value as { feasible: boolean }).feasible, false);
  // SS9.26 item 2.3 (A3): RED and ineligible, so the eligibility sentence is the reason, not the RED headline.
  assert.equal(
    (envelope.value as { reason?: string }).reason,
    'Outside the supported orbit model: arrival is at or after the 2028-09-12 Earth encounter. Delivered mass not certified.'
  );
  const value = (envelope.value as { diagnostics: {
    deliveredMass: { value: number };
    site: { siteFeasible: boolean };
  } }).diagnostics;
  assert(value.deliveredMass.value > 0);
  assert.equal(value.site.siteFeasible, false);
  // S20 Front E1 (\u00a79.23 E1-03, EL-10): the assumption no longer says the mass is still shown.
  assert((envelope.assumptions ?? []).includes(
    'Selected site is outside the direct-injection screening band for this cell (siteFeasible:false); the delivered mass is under diagnostics and is not certified.'
  ));
  assert(!(envelope.assumptions ?? []).some((entry) => entry.includes('still shown')));
});

test('T23 get_validation_report(all) keeps all class labels distinct and sourceIds resolvable', async () => {
  const envelope = await runGetValidationReport({ section: 'all' });

  assert.equal(envelope.refusal, undefined);
  const sections = (envelope.value as unknown as {
    sections: {
      lambert_m0: { label: string };
      lambert_multirev: { label: string };
      dla_vectors: { label: string };
      cost_oracle: { strict: { label: string }; observed: { label: string } };
    };
  }).sections;
  assert.equal(sections.lambert_m0.label, 'M=0 vs poliastro');
  assert.match(sections.lambert_multirev.label, /magnitude/i);
  assert.equal(sections.cost_oracle.strict.label, 'STRICT');
  assert.equal(sections.cost_oracle.observed.label, 'OBSERVED');
  assert.deepEqual(validateLeafRefs(envelope), []);
});

test('T24 get_validation_report figures match the committed artifacts', async () => {
  const [lambertM0, multiRev, dlaVectors, costOracleText] = await Promise.all([
    readRepoJson<{ summary: { maxRelErrorAcrossBodies: number } }>('tools/slice11-research/data/poliastro-validation.json'),
    readRepoJson<{ overallMaxRelError: number }>('tools/slice11-research/data/multi-rev-poliastro-validation.json'),
    readRepoJson<{ summary: { maxAngularSeparationDeg: number; maxAbsDeltaDlaDeg: number } }>('tools/slice12-research/data/dla-oracle-m1-vectors.json'),
    readRepoText('tools/slice13-research/elvperf/oracle/oracle-report.md')
  ]);
  const oracle = parseCostOracle(costOracleText);
  const envelope = await runGetValidationReport({ section: 'all' });
  const sections = (envelope.value as unknown as {
    sections: {
      lambert_m0: { maxRelError: { value: number } };
      lambert_multirev: { maxRelError: { value: number } };
      dla_vectors: { maxAngularSeparationDeg: { value: number }; maxAbsDeltaDlaDeg: { value: number } };
      cost_oracle: { strict: { maxErrorPct: { value: number }; rmsErrorPct: { value: number } }; observed: { maxErrorPct: { value: number }; rmsErrorPct: { value: number } } };
    };
  }).sections;

  assert.equal(sections.lambert_m0.maxRelError.value, lambertM0.summary.maxRelErrorAcrossBodies);
  assert.equal(sections.lambert_multirev.maxRelError.value, multiRev.overallMaxRelError);
  assert.equal(sections.dla_vectors.maxAngularSeparationDeg.value, dlaVectors.summary.maxAngularSeparationDeg);
  assert.equal(sections.dla_vectors.maxAbsDeltaDlaDeg.value, dlaVectors.summary.maxAbsDeltaDlaDeg);
  assert.equal(sections.cost_oracle.strict.maxErrorPct.value, oracle.strictMax);
  assert.equal(sections.cost_oracle.strict.rmsErrorPct.value, oracle.strictRms);
  assert.equal(sections.cost_oracle.observed.maxErrorPct.value, oracle.observedMax);
  assert.equal(sections.cost_oracle.observed.rmsErrorPct.value, oracle.observedRms);
});

test('one-way mission cost refuses a non-finite C3 by throwing, never as a curve-domain null', () => {
  const vehicle = LAUNCH_VEHICLES[0];
  assert.ok(vehicle, 'at least one launch vehicle is committed');
  for (const c3 of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    assert.throws(
      () => buildOneWayMissionCost(vehicle, c3, 1),
      /Non-finite C3 reached the one-way mission-cost budget/,
      `C3=${c3} must throw the non-finite error`,
    );
  }
  const finite = buildOneWayMissionCost(vehicle, 10, 1);
  assert.ok(finite === null || Number.isFinite(finite.deliveredMassKg), 'a finite C3 still returns a budget or a curve-domain null');
});

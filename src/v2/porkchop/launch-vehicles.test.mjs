import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-porkchop-launch-vehicles');
const tolerance = 1e-9;

let modulesPromise = null;

function compileModules() {
  fs.rmSync(tempOutDir, { recursive: true, force: true });
  fs.mkdirSync(tempOutDir, { recursive: true });

  const tscBin = path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc');
  const result = spawnSync(
    process.execPath,
    [
      tscBin,
      '--pretty',
      'false',
      '--outDir',
      tempOutDir,
      '--rootDir',
      path.join(repoRoot, 'src', 'v2'),
      '--module',
      'NodeNext',
      '--target',
      'ES2020',
      '--moduleResolution',
      'NodeNext',
      '--isolatedModules',
      'true',
      path.join(repoRoot, 'src', 'v2', 'porkchop', 'launch-vehicles.ts'),
    ],
    { cwd: repoRoot, encoding: 'utf8' },
  );

  assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');
}

async function loadModule() {
  if (!modulesPromise) {
    compileModules();
    modulesPromise = import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'launch-vehicles.js')).href);
  }
  return modulesPromise;
}

const expectedAnchors = [
  {
    name: 'Falcon Heavy',
    config: 'Expendable',
    curve: [
      [0, 15010],
      [10, 12345],
      [20, 10115],
      [30, 8225],
      [40, 6640],
      [55, 4670],
    ],
  },
  {
    name: 'Falcon Heavy',
    config: 'Recovery',
    curve: [
      [0, 6690],
      [10, 5130],
      [20, 3845],
      [30, 2740],
      [40, 1805],
      [55, 650],
    ],
  },
  {
    name: 'Vulcan',
    config: 'VC2',
    curve: [
      [0, 5920],
      [10, 4750],
      [20, 3710],
      [30, 2790],
      [40, 1970],
      [55, 945],
    ],
  },
  {
    name: 'Vulcan',
    config: 'VC4',
    curve: [
      [0, 8550],
      [10, 7140],
      [20, 5880],
      [30, 4780],
      [40, 3800],
      [55, 2555],
    ],
  },
  {
    name: 'Vulcan',
    config: 'VC6',
    curve: [
      [0, 10850],
      [10, 9130],
      [20, 7630],
      [30, 6310],
      [40, 5150],
      [55, 3685],
    ],
  },
  {
    name: 'New Glenn',
    config: 'Standard',
    curve: [
      [0, 7180],
      [10, 4930],
      [20, 2365],
      [30, 120],
    ],
  },
  {
    name: 'Falcon 9 FT',
    config: 'ASDS',
    curve: [
      [0, 3310],
      [10, 2220],
    ],
  },
  {
    name: 'Falcon 9 FT',
    config: 'RTLS',
    curve: [
      [0, 1770],
      [10, 875],
    ],
  },
];

function findVehicle(vehicles, name, config) {
  const vehicle = vehicles.find((candidate) => candidate.name === name && candidate.config === config);
  assert.ok(vehicle, `missing vehicle ${name} ${config}`);
  return vehicle;
}

function assertClose(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: got ${actual}, expected ${expected}`);
}

test('launch vehicle catalog matches locked DEC-13-1 anchors exactly', async () => {
  const { LAUNCH_VEHICLES, payloadAtC3 } = await loadModule();

  assert.equal(LAUNCH_VEHICLES.length, expectedAnchors.length);

  for (const expected of expectedAnchors) {
    const vehicle = findVehicle(LAUNCH_VEHICLES, expected.name, expected.config);
    assert.equal(vehicle.source, 'NASA LSP elvperf');
    assert.equal(vehicle.asOf, '2024-02-29');
    assert.deepEqual(
      vehicle.curve.map((point) => [point.c3, point.payloadKg]),
      expected.curve,
      `${expected.name} ${expected.config} curve mismatch`,
    );

    for (const [c3, payloadKg] of expected.curve) {
      assert.equal(payloadAtC3(vehicle, c3), payloadKg, `${expected.name} ${expected.config} C3=${c3}`);
    }
  }
});

test('payloadAtC3 interpolates linearly between published anchors', async () => {
  const { LAUNCH_VEHICLES, payloadAtC3 } = await loadModule();
  const vc6 = findVehicle(LAUNCH_VEHICLES, 'Vulcan', 'VC6');

  assert.equal(payloadAtC3(vc6, 30), 6310);
  assert.equal(payloadAtC3(vc6, 25), 6970);
});

test('payloadAtC3 never extrapolates past short published curves', async () => {
  const { BEYOND_CURVE, LAUNCH_VEHICLES, payloadAtC3 } = await loadModule();
  const f9Asds = findVehicle(LAUNCH_VEHICLES, 'Falcon 9 FT', 'ASDS');
  const f9Rtls = findVehicle(LAUNCH_VEHICLES, 'Falcon 9 FT', 'RTLS');
  const newGlenn = findVehicle(LAUNCH_VEHICLES, 'New Glenn', 'Standard');

  assert.equal(payloadAtC3(f9Asds, 10.1), BEYOND_CURVE);
  assert.equal(payloadAtC3(f9Rtls, 20), BEYOND_CURVE);
  assert.equal(payloadAtC3(newGlenn, 30.1), BEYOND_CURVE);
});

test('New Glenn keeps C3=30 anchor, interpolates steep interior, and stops after it', async () => {
  const { BEYOND_CURVE, LAUNCH_VEHICLES, payloadAtC3 } = await loadModule();
  const newGlenn = findVehicle(LAUNCH_VEHICLES, 'New Glenn', 'Standard');

  assert.equal(payloadAtC3(newGlenn, 30), 120);
  assert.equal(payloadAtC3(newGlenn, 25), 1242.5);
  assert.equal(payloadAtC3(newGlenn, 31), BEYOND_CURVE);
  assert.equal(payloadAtC3(newGlenn, 35), BEYOND_CURVE);
});

test('payloadAtC3 refuses non-finite C3 separately from beyond-curve inputs', async () => {
  const { BEYOND_CURVE, NON_FINITE_C3, LAUNCH_VEHICLES, payloadAtC3 } = await loadModule();
  const fhExp = findVehicle(LAUNCH_VEHICLES, 'Falcon Heavy', 'Expendable');

  assert.equal(payloadAtC3(fhExp, Number.NaN), NON_FINITE_C3);
  assert.equal(payloadAtC3(fhExp, Number.POSITIVE_INFINITY), NON_FINITE_C3);
  assert.equal(payloadAtC3(fhExp, Number.NEGATIVE_INFINITY), NON_FINITE_C3);
  assert.equal(payloadAtC3(fhExp, -1), BEYOND_CURVE);
});

test('deliveredMassKg excludes injection by construction and applies mode departure only for sample return', async () => {
  const {
    BEYOND_CURVE,
    DETERMINISTIC_MARGIN_FRACTION,
    G0_MPS2,
    LAUNCH_VEHICLES,
    SCREENING_ISP_S,
    SPACECRAFT_STATIONKEEPING_MPS,
    deliveredMassKg,
    deterministicMarginMps,
  } = await loadModule();
  const fhExp = findVehicle(LAUNCH_VEHICLES, 'Falcon Heavy', 'Expendable');
  const newGlenn = findVehicle(LAUNCH_VEHICLES, 'New Glenn', 'Standard');

  const launchVehiclePayloadKg = 10115;
  const rendezvousMps = 1500;
  const stationkeepingMps = SPACECRAFT_STATIONKEEPING_MPS;
  const marginMps = deterministicMarginMps(rendezvousMps);
  assert.equal(marginMps, rendezvousMps * DETERMINISTIC_MARGIN_FRACTION);
  const budget = { rendezvousMps, stationkeepingMps, marginMps, departureMps: 600 };
  const dvNoInjectionMps = rendezvousMps + stationkeepingMps + marginMps;

  // DEC-13-4 double-count guard:
  // Path A (correct): 10115 * exp(-1725 / (320 * 9.80665)) = 5837.652223940382 kg.
  // Path B (wrong): add a 3200 m/s injection term already embodied in payload-at-C3.
  const expectedNoInjectionKg =
    launchVehiclePayloadKg * Math.exp(-dvNoInjectionMps / (SCREENING_ISP_S * G0_MPS2));
  const trapInjectionChargedKg =
    launchVehiclePayloadKg * Math.exp(-(dvNoInjectionMps + 3200) / (SCREENING_ISP_S * G0_MPS2));
  const oneWayKg = deliveredMassKg(fhExp, 20, budget);

  assert.notEqual(oneWayKg, BEYOND_CURVE);
  assertClose(oneWayKg, 5837.652223940382, 'hand-computed no-injection delivered mass');
  assertClose(oneWayKg, expectedNoInjectionKg, 'production matches Path A');
  assert.ok(Math.abs(oneWayKg - trapInjectionChargedKg) > 1000, 'production must not match Path B');

  const sampleReturnKg = deliveredMassKg(fhExp, 20, budget, 'sample-return');
  assert.notEqual(sampleReturnKg, BEYOND_CURVE);
  assert.ok(sampleReturnKg < oneWayKg);
  assertClose(
    sampleReturnKg,
    oneWayKg * Math.exp(-budget.departureMps / (SCREENING_ISP_S * G0_MPS2)),
    'sample-return applies departure factor',
  );

  assert.equal(deliveredMassKg(newGlenn, 35, budget), BEYOND_CURVE);
});

test('spacecraft budget total is mode-owned and preserves every supplied term', async () => {
  const { spacecraftDvTotalMps } = await loadModule();
  const budgets = [
    { rendezvousMps: 1_200, stationkeepingMps: 150, marginMps: 60, departureMps: 1_200 },
    { rendezvousMps: 4_321.25, stationkeepingMps: 150, marginMps: 216.0625, departureMps: 987.654 },
    { rendezvousMps: 0, stationkeepingMps: 150, marginMps: 0, departureMps: 600 },
  ];
  for (const budget of budgets) {
    const oneWay = spacecraftDvTotalMps(budget, 'one-way');
    const sampleReturn = spacecraftDvTotalMps(budget, 'sample-return');
    assert.equal(oneWay, budget.rendezvousMps + budget.stationkeepingMps + budget.marginMps);
    assert.equal(sampleReturn, oneWay + (budget.departureMps ?? 0));
  }
});

test('deliveredMassKg rejects corrupted budgets and invalid modes with INVALID_INPUT, never BEYOND_CURVE or a number', async () => {
  const {
    BEYOND_CURVE,
    INVALID_INPUT,
    LAUNCH_VEHICLES,
    SPACECRAFT_STATIONKEEPING_MPS,
    deliveredMassKg,
    deterministicMarginMps,
    isBeyondCurve,
    isInvalidInput,
  } = await loadModule();
  const fhExp = findVehicle(LAUNCH_VEHICLES, 'Falcon Heavy', 'Expendable');
  const validBudget = {
    rendezvousMps: 1500,
    stationkeepingMps: SPACECRAFT_STATIONKEEPING_MPS,
    marginMps: deterministicMarginMps(1500),
  };

  // Sentinel distinctness (audit MED-2 / D3): frozen singleton, disjoint from BEYOND_CURVE.
  assert.notEqual(INVALID_INPUT, BEYOND_CURVE);
  assert.ok(Object.isFrozen(INVALID_INPUT));
  assert.equal(isInvalidInput(INVALID_INPUT), true);
  assert.equal(isInvalidInput(BEYOND_CURVE), false);
  assert.equal(isBeyondCurve(INVALID_INPUT), false);

  // Corrupted components at an IN-CURVE c3 → INVALID_INPUT, explicitly not the
  // (false) beyond-curve statement — the audit's contradictory-card probe.
  const nanBudget = { ...validBudget, rendezvousMps: Number.NaN };
  assert.equal(deliveredMassKg(fhExp, 20, nanBudget), INVALID_INPUT);
  assert.notEqual(deliveredMassKg(fhExp, 20, nanBudget), BEYOND_CURVE);
  assert.equal(deliveredMassKg(fhExp, 20, { ...validBudget, marginMps: Number.POSITIVE_INFINITY }), INVALID_INPUT);
  assert.equal(deliveredMassKg(fhExp, 20, { ...validBudget, stationkeepingMps: -1 }), INVALID_INPUT);

  // Named regression (Phase F audit probe): a −5000 m/s ΔV previously AMPLIFIED
  // 10,115 kg to 49,765.70… kg through exp(); it must now be rejected.
  assert.equal(
    deliveredMassKg(fhExp, 20, { rendezvousMps: -5000, stationkeepingMps: 0, marginMps: 0 }),
    INVALID_INPUT,
  );

  // Mode hardening: unknown mode strings and departure-less sample return are
  // rejected instead of silently priced as one-way (audit A-9 seams).
  assert.equal(deliveredMassKg(fhExp, 20, validBudget, 'SAMPLE-RETURN'), INVALID_INPUT);
  assert.equal(deliveredMassKg(fhExp, 20, validBudget, 'sample-return'), INVALID_INPUT);

  // Beyond-curve precedence unchanged: curve verdict first, zero budget reads,
  // even when the budget is corrupted (order frozen by the Phase F audit).
  let budgetReads = 0;
  const trackedCorruptBudget = new Proxy({ ...validBudget, rendezvousMps: Number.NaN }, {
    get(target, prop) {
      budgetReads += 1;
      return target[prop];
    },
  });
  const newGlenn = findVehicle(LAUNCH_VEHICLES, 'New Glenn', 'Standard');
  assert.equal(deliveredMassKg(newGlenn, 35, trackedCorruptBudget), BEYOND_CURVE);
  assert.equal(budgetReads, 0, 'beyond-curve short-circuit must read zero budget properties');

  // Finite-input byte-identity: the frozen hand-computed value is unchanged.
  const frozenBudget = {
    rendezvousMps: 1500,
    stationkeepingMps: SPACECRAFT_STATIONKEEPING_MPS,
    marginMps: deterministicMarginMps(1500),
    departureMps: 600,
  };
  assertClose(deliveredMassKg(fhExp, 20, frozenBudget), 5837.652223940382, 'finite behavior byte-identical');
});

test('deliveredMassKg rejects a negative or non-finite entry-control line with INVALID_INPUT', async () => {
  const { INVALID_INPUT, LAUNCH_VEHICLES, deliveredMassKg } = await loadModule();
  const fhExp = findVehicle(LAUNCH_VEHICLES, 'Falcon Heavy', 'Expendable');
  const budget = { rendezvousMps: 1500, stationkeepingMps: 150, marginMps: 75, departureMps: 600 };

  assert.equal(typeof deliveredMassKg(fhExp, 20, { ...budget, entryControlMps: 0 }, 'sample-return'), 'number');
  // A negative line leaves a finite total, so only the input check can refuse it.
  assert.equal(deliveredMassKg(fhExp, 20, { ...budget, entryControlMps: -1 }, 'sample-return'), INVALID_INPUT);
  assert.equal(deliveredMassKg(fhExp, 20, { ...budget, entryControlMps: Number.NaN }, 'sample-return'), INVALID_INPUT);
});

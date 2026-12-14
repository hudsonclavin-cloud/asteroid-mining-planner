// Front E1 eligibility check tests (SLICE_20_FOUNDING.md \u00a79.22 items 6 and 7).
//
// Every boundary, tier and sub-reason is read from the committed tier artifact
// (tools/slice18-research/tier-sizing-per-body.json, identical to the served
// docs/ copy); nothing about a body is typed in here. The copy is checked
// verbatim against \u00a79.22 item 7.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-porkchop-eligibility');
const tierArtifactPath = path.join(repoRoot, 'tools', 'slice18-research', 'tier-sizing-per-body.json');

function runTsc(args) {
  return spawnSync(
    process.execPath,
    [path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'), ...args],
    { cwd: repoRoot, encoding: 'utf8' },
  );
}

let modulesPromise = null;
async function loadModules() {
  if (modulesPromise === null) {
    modulesPromise = (async () => {
      fs.rmSync(tempOutDir, { recursive: true, force: true });
      fs.mkdirSync(tempOutDir, { recursive: true });
      const result = runTsc([
        '--pretty', 'false',
        '--outDir', tempOutDir,
        '--rootDir', path.join(repoRoot, 'src', 'v2'),
        '--module', 'NodeNext',
        '--target', 'ES2020',
        '--moduleResolution', 'NodeNext',
        '--isolatedModules', 'true',
        '--skipLibCheck', 'true',
        path.join(repoRoot, 'src', 'v2', 'porkchop', 'eligibility.ts'),
      ]);
      assert.equal(result.status, 0, `tsc compilation failed\n${result.stderr || result.stdout}`);
      const load = (name) => import(pathToFileURL(path.join(tempOutDir, 'porkchop', `${name}.js`)).href);
      const [eligibility, copy, vehicles, disclosure] = await Promise.all([
        load('eligibility'),
        load('eligibility-copy'),
        load('launch-vehicles'),
        load('tier-disclosure'),
      ]);
      const records = JSON.parse(fs.readFileSync(tierArtifactPath, 'utf8')).records;
      return { eligibility, copy, vehicles, disclosure, records };
    })();
  }
  return modulesPromise;
}

const MONTHS = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
/** 'YYYY-Mon-DD hh:mm' (CAD) \u2192 'YYYY-MM-DD', by its own parse (not the module's). */
function cadDate(cd) {
  const [year, month, day] = cd.slice(0, 11).split('-');
  return `${year}-${MONTHS[month]}-${day}`;
}

const ONE_WAY_BUDGET = { rendezvousMps: 2000, stationkeepingMps: 150, marginMps: 100 };

function vehicleByName(vehicles, name, config) {
  const vehicle = vehicles.LAUNCH_VEHICLES.find((v) => v.name === name && v.config === config);
  assert.ok(vehicle, `${name} ${config} is a committed vehicle`);
  return vehicle;
}

function firstWith(records, tier, subReason) {
  const entry = Object.values(records).find((record) => record.tier === tier && record.subReason === subReason);
  assert.ok(entry, `the artifact has a ${tier} ${subReason} body`);
  return entry;
}

test('copy: EL-1 to EL-5 and the E-9 control are \u00a79.22 item 7 verbatim', async () => {
  const { copy } = await loadModules();
  assert.equal(
    copy.el1AfterEncounter('{D}', '{B}'),
    'Outside the supported orbit model: arrival is at or after the {D} {B} encounter. Delivered mass not certified.',
  );
  assert.equal(
    copy.el2UnsupportedOrbit('{tierSentence}'),
    'Outside the supported orbit model. Delivered mass not certified. {tierSentence}',
  );
  assert.equal(
    copy.el3PairingUnverified('{vehicle}', '{curveSite}', '{site}'),
    'Vehicle\u2013site pairing unverified: the {vehicle} launch curve is quoted for {curveSite}, not {site}. Delivered mass not certified.',
  );
  assert.equal(copy.el4NotAValidTarget('{tierSentence}'), 'Not a valid target. {tierSentence}');
  assert.equal(copy.el5Estimate('{mass}'), 'Estimate, not certified: {mass}.');
  assert.equal(copy.SHOW_ESTIMATE_CONTROL, 'show the estimate');
  assert.equal(copy.HIDE_ESTIMATE_CONTROL, 'hide the estimate');
  // The en dash is U+2013 (not a hyphen, not an em dash).
  assert.equal(copy.el3PairingUnverified('a', 'b', 'c').codePointAt('Vehicle'.length), 0x2013);
});

test('99942 Apophis: an arrival before the boundary passes; at and after it fails with EL-1 (boundary read from the artifact)', async () => {
  const { eligibility, records } = await loadModules();
  const apophis = records['99942'];
  assert.equal(apophis.tier, 'L1');
  const encounterJd = apophis.encounter.jd;
  const depJD = encounterJd - 300;
  const expected =
    `Outside the supported orbit model: arrival is at or after the ${cadDate(apophis.encounter.cd)} ` +
    `${apophis.encounter.body} encounter. Delivered mass not certified.`;

  const before = eligibility.checkEligibility({ tier: apophis, cell: { status: 'ok', depJD, tofDays: 299.999 } });
  assert.deepEqual(before.orbitSupport, { ok: true });
  assert.equal(before.eligible, true);

  // Exactly at the boundary: "at or after" is unsupported.
  const at = eligibility.checkEligibility({ tier: apophis, cell: { status: 'ok', depJD, tofDays: encounterJd - depJD } });
  assert.equal(depJD + (encounterJd - depJD), encounterJd);
  assert.deepEqual(at.orbitSupport, { ok: false, reason: expected });
  assert.equal(at.eligible, false);

  const after = eligibility.checkEligibility({ tier: apophis, cell: { status: 'ok', depJD, tofDays: 400 } });
  assert.deepEqual(after.orbitSupport, { ok: false, reason: expected });
  assert.equal(after.eligible, false);
  assert.deepEqual(eligibility.eligibilityStatusLines(after), [expected]);
});

test('L2: a Jupiter-crossing body, a comet and 433 Eros (measured but unbounded) fail with EL-2; an unmeasured body passes', async () => {
  const { eligibility, disclosure, records } = await loadModules();
  const cell = { status: 'ok', depJD: 2462000.5, tofDays: 200 };
  const jupiter = firstWith(records, 'L2', 'structurally-blind-jupiter-crossing');
  const comet = firstWith(records, 'L2', 'structurally-blind-comet');
  const eros = records['433'];
  assert.equal(eros.tier, 'L2');
  assert.equal(eros.subReason, 'measured-but-unbounded');
  for (const tier of [jupiter, comet, eros]) {
    const sentence = disclosure.fullTierDisclosure(tier);
    assert.equal(typeof sentence, 'string', `${tier.des} has a full disclosure sentence`);
    const result = eligibility.checkEligibility({ tier, cell });
    assert.deepEqual(
      result.orbitSupport,
      { ok: false, reason: `Outside the supported orbit model. Delivered mass not certified. ${sentence}` },
      tier.des,
    );
    assert.equal(result.eligible, false, tier.des);
  }

  const unmeasured = records['2020 FK3'];
  assert.equal(unmeasured.tier, 'L2');
  assert.equal(unmeasured.subReason, 'unmeasured');
  const passing = eligibility.checkEligibility({ tier: unmeasured, cell });
  assert.deepEqual(passing.orbitSupport, { ok: true });
  assert.equal(passing.eligible, true);
});

test('every sub-reason in the artifact gets the verdict \u00a79.22 item 6.2 gives it (all 41,906 records)', async () => {
  const { eligibility, records } = await loadModules();
  const cell = { status: 'ok', depJD: 2400000.5, tofDays: 1 }; // before every L1 boundary
  const failing = new Set([
    'structurally-blind-jupiter-crossing',
    'structurally-blind-comet',
    'measured-but-unbounded',
  ]);
  const counts = {};
  for (const tier of Object.values(records)) {
    const part = eligibility.orbitSupportPart(tier, cell);
    const shouldFail = tier.tier === 'L0' || (tier.tier === 'L2' && failing.has(tier.subReason));
    assert.equal(part.ok, !shouldFail, `${tier.des} ${tier.tier} ${tier.subReason}`);
    const key = `${tier.tier}/${tier.subReason}/${part.ok ? 'pass' : 'fail'}`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  assert.equal(Object.keys(records).length, 41906);
  // \u00a79.22 item 6.2's counts: 482 Jupiter-crossing, 206 comets, 7 measured but unbounded fail;
  // 31,050 unmeasured pass; the 11 L0 bodies fail.
  assert.equal(counts['L2/structurally-blind-jupiter-crossing/fail'], 482);
  assert.equal(counts['L2/structurally-blind-comet/fail'], 206);
  assert.equal(counts['L2/measured-but-unbounded/fail'], 7);
  assert.equal(counts['L2/unmeasured/pass'], 31050);
  const l0 = Object.entries(counts).filter(([key]) => key.startsWith('L0/'));
  assert.equal(l0.reduce((sum, [, n]) => sum + n, 0), 11);
  assert.ok(l0.every(([key]) => key.endsWith('/fail')));
});

test('all 11 L0 bodies are refused by name with EL-4 and their own sentence', async () => {
  const { eligibility, disclosure, records } = await loadModules();
  const l0 = Object.values(records).filter((record) => record.tier === 'L0');
  assert.equal(l0.length, 11);
  const cell = { status: 'ok', depJD: 2462000.5, tofDays: 200 };
  for (const tier of l0) {
    const sentence = disclosure.fullTierDisclosure(tier);
    assert.equal(typeof sentence, 'string', `${tier.des} has its own sentence`);
    const expected = `Not a valid target. ${sentence}`;
    assert.equal(eligibility.isNotAValidTarget(tier), true, tier.des);
    assert.equal(eligibility.notAValidTargetReason(tier), expected, tier.des);
    const result = eligibility.checkEligibility({ tier, cell });
    assert.deepEqual(result.orbitSupport, { ok: false, reason: expected }, tier.des);
    assert.equal(result.eligible, false, tier.des);
  }
  assert.equal(eligibility.isNotAValidTarget(records['99942']), false);
  assert.equal(eligibility.notAValidTargetReason(records['2020 FK3']), null);
});

test('pairing: Falcon Heavy at Cape Canaveral is verified, at Vandenberg SFB unverified (EL-3); every vehicle at Vandenberg is unverified', async () => {
  const { eligibility, vehicles } = await loadModules();
  const cell = { status: 'ok', depJD: 2462000.5, tofDays: 200 };
  const falconHeavy = vehicleByName(vehicles, 'Falcon Heavy', 'Expendable');
  assert.equal(falconHeavy.site, 'KSC');
  const launch = { vehicle: falconHeavy, result: vehicles.deliveredMassKg(falconHeavy, 10, ONE_WAY_BUDGET, 'one-way') };
  assert.equal(typeof launch.result, 'number');

  const cape = eligibility.checkEligibility({ tier: null, cell, launch, siteName: 'Cape Canaveral' });
  assert.deepEqual(cape.vehicleSite, { ok: true });
  assert.deepEqual(cape.launchCurve, { ok: true });
  assert.equal(cape.eligible, true);

  const vandenberg = eligibility.checkEligibility({ tier: null, cell, launch, siteName: 'Vandenberg SFB' });
  assert.deepEqual(vandenberg.vehicleSite, {
    ok: false,
    reason:
      'Vehicle\u2013site pairing unverified: the Falcon Heavy \u2014 Expendable launch curve is quoted for KSC, not Vandenberg SFB. Delivered mass not certified.',
  });
  assert.equal(vandenberg.eligible, false);

  for (const vehicle of vehicles.LAUNCH_VEHICLES) {
    const part = eligibility.vehicleSitePart(vehicle, 'Vandenberg SFB');
    assert.equal(part.ok, false, `${vehicle.name} ${vehicle.config} at Vandenberg`);
    assert.deepEqual(eligibility.vehicleSitePart(vehicle, 'Cape Canaveral'), { ok: true }, `${vehicle.name} ${vehicle.config} at Cape`);
  }
  // A curve quoted from elsewhere is unverified even at the Cape.
  assert.equal(eligibility.vehicleSitePart({ ...falconHeavy, site: 'Kourou' }, 'Cape Canaveral').ok, false);
  // No site selector or no vehicle: not applied.
  assert.equal(eligibility.vehicleSitePart(falconHeavy, undefined), 'n/a');
  assert.equal(eligibility.vehicleSitePart(undefined, 'Vandenberg SFB'), 'n/a');
});

test('launch curve: a C3 beyond the curve, a non-finite C3 and an invalid budget fail; no vehicle is n/a', async () => {
  const { eligibility, vehicles } = await loadModules();
  const cell = { status: 'ok', depJD: 2462000.5, tofDays: 200 };
  const falconHeavy = vehicleByName(vehicles, 'Falcon Heavy', 'Expendable');
  const lastAnchor = falconHeavy.curve[falconHeavy.curve.length - 1].c3;

  const beyond = vehicles.deliveredMassKg(falconHeavy, lastAnchor + 1, ONE_WAY_BUDGET, 'one-way');
  assert.equal(vehicles.isBeyondCurve(beyond), true);
  const result = eligibility.checkEligibility({ tier: null, cell, launch: { vehicle: falconHeavy, result: beyond }, siteName: 'Cape Canaveral' });
  assert.deepEqual(result.launchCurve, { ok: false, reason: 'No published payload data past this C3 \u2014 not extrapolating.' });
  assert.equal(result.eligible, false);
  // Solver, orbit and pairing still pass: the parts are independent.
  assert.deepEqual(result.solver, { ok: true });
  assert.deepEqual(result.orbitSupport, { ok: true });
  assert.deepEqual(result.vehicleSite, { ok: true });
  // The launch curve keeps its own presentation, so it is not a status line.
  assert.deepEqual(eligibility.eligibilityStatusLines(result), []);

  const nonFinite = vehicles.payloadAtC3(falconHeavy, Number.NaN);
  assert.deepEqual(eligibility.launchCurvePart({ vehicle: falconHeavy, result: nonFinite }), {
    ok: false,
    reason: 'No delivered-mass estimate: C3 was not computed for this cell.',
  });
  const invalid = vehicles.deliveredMassKg(falconHeavy, 10, { ...ONE_WAY_BUDGET, rendezvousMps: -1 }, 'one-way');
  assert.equal(vehicles.isInvalidInput(invalid), true);
  assert.deepEqual(eligibility.launchCurvePart({ vehicle: falconHeavy, result: invalid }), { ok: false, reason: 'invalid cell data' });

  const noVehicle = eligibility.checkEligibility({ tier: null, cell });
  assert.equal(noVehicle.launchCurve, 'n/a');
  assert.equal(noVehicle.vehicleSite, 'n/a');
  assert.equal(noVehicle.eligible, true);
});

test('solver: ok passes; no_solution, stall and through-sun fail with their existing sentences', async () => {
  const { eligibility } = await loadModules();
  const base = { depJD: 2462000.5, tofDays: 200 };
  assert.deepEqual(eligibility.solverPart({ ...base, status: 'ok' }), { ok: true });
  for (const status of ['no_solution', 'stall', 'earth-span']) {
    assert.deepEqual(eligibility.solverPart({ ...base, status }), {
      ok: false,
      reason: 'Lambert solver returned no converged branch for the requested cell.',
    });
  }
  assert.deepEqual(eligibility.solverPart({ ...base, status: 'through-sun' }), {
    ok: false,
    reason: 'Refused: every solution for this cell flies through the Sun (perihelion below one solar radius).',
  });
  const result = eligibility.checkEligibility({ tier: null, cell: { ...base, status: 'no_solution' } });
  assert.equal(result.eligible, false);
});

test('two failing parts: the status lines list the orbit first, then the pairing, each once', async () => {
  const { eligibility, vehicles, records } = await loadModules();
  const apophis = records['99942'];
  const falconHeavy = vehicleByName(vehicles, 'Falcon Heavy', 'Expendable');
  const cell = { status: 'ok', depJD: apophis.encounter.jd - 10, tofDays: 100 };
  const result = eligibility.checkEligibility({
    tier: apophis,
    cell,
    launch: { vehicle: falconHeavy, result: 1234 },
    siteName: 'Vandenberg SFB',
  });
  assert.equal(result.eligible, false);
  const lines = eligibility.eligibilityStatusLines(result);
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith('Outside the supported orbit model: arrival is at or after the '));
  assert.ok(lines[1].startsWith('Vehicle\u2013site pairing unverified: '));
  // The same reason twice is shown once.
  const doubled = { ...result, vehicleSite: result.orbitSupport };
  assert.deepEqual(eligibility.eligibilityStatusLines(doubled), [lines[0]]);
});

test('a body with no tier record is not refused on orbit support (no specific reason to doubt it)', async () => {
  const { eligibility } = await loadModules();
  const cell = { status: 'ok', depJD: 2462000.5, tofDays: 200 };
  assert.deepEqual(eligibility.orbitSupportPart(null, cell), { ok: true });
  assert.deepEqual(eligibility.orbitSupportPart(undefined, cell), { ok: true });
  assert.equal(eligibility.isNotAValidTarget(null), false);
});

// S20 close (\u00a79.26 item 2, A5): with no solution there is no C3 to hold against the curve.
test('A5: a failed solver makes launchCurve n/a, and the pairing is still checked', async () => {
  const { eligibility, vehicles } = await loadModules();
  const falconHeavy = vehicleByName(vehicles, 'Falcon Heavy', 'Expendable');
  const nonFinite = vehicles.payloadAtC3(falconHeavy, Number.NaN);
  for (const status of ['no_solution', 'stall', 'through-sun']) {
    const result = eligibility.checkEligibility({
      tier: null,
      cell: { status, depJD: 2462000.5, tofDays: 200 },
      launch: { vehicle: falconHeavy, result: nonFinite },
      siteName: 'Vandenberg SFB',
    });
    assert.equal(result.launchCurve, 'n/a', status);
    assert.equal(result.solver.ok, false, status);
    assert.equal(result.vehicleSite.ok, false, status);
    assert.equal(result.eligible, false, status);
  }
});

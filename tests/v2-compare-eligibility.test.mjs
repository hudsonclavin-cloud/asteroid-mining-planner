// S20 Front E1, step 3: Compare reads the one eligibility check (SLICE_20_FOUNDING.md \u00a79.22
// item 6.6). An ineligible best window (reachable with the filter off) shows "\u2014" with its
// status line and the E-9 control revealing EL-5, and leaves the Pareto dominance
// computation. Tiers and boundaries come from the committed tier artifact.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-compare-eligibility');
const compareSourcePath = path.join(repoRoot, 'src', 'v2', 'app', 'compare', 'main.ts');
const tiers = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tools', 'slice18-research', 'tier-sizing-per-body.json'), 'utf8')).records;

let loaded = null;
async function loadCompareRenderers() {
  if (loaded !== null) return loaded;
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
    compareSourcePath,
  ], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(result.status, 0, `tsc compilation failed\n${result.stderr || result.stdout}`);
  const emittedPath = path.join(tempOutDir, 'app', 'compare', 'main.js');
  const emitted = fs.readFileSync(emittedPath, 'utf8');
  const mountStart = emitted.lastIndexOf("const mount = document.getElementById('app');");
  assert.notEqual(mountStart, -1, 'compare module mount should be present in emitted source');
  fs.writeFileSync(emittedPath, `${emitted.slice(0, mountStart)}\nexport { renderOkRow, renderRefusalRow, computeDominance, renderDominanceChip };\n`);
  const compare = await import(`${pathToFileURL(emittedPath).href}?eligibility=${Date.now()}`);
  const vehicles = await import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'launch-vehicles.js')).href);
  loaded = { ...compare, vehicles };
  return loaded;
}

function textOf(value) {
  if (value === null || value === undefined || typeof value === 'boolean') return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(textOf).join('');
  if (typeof value === 'object' && value.props) return textOf(value.props.children);
  return '';
}

function findAll(value, predicate) {
  if (value === null || value === undefined || typeof value !== 'object') return [];
  if (Array.isArray(value)) return value.flatMap((child) => findAll(child, predicate));
  const self = value.props && predicate(value) ? [value] : [];
  return [...self, ...findAll(value.props?.children, predicate)];
}

const isoToJd = (dateIso) => Date.parse(`${dateIso}T00:00:00Z`) / 86_400_000 + 2_440_587.5;

/** A converged row whose best practical window departs `dateIso` with `tofDays`. */
function row(bodyId, { c3 = 1, breadthCells = 2, deliveredMass = 12_345, dateIso = '2028-08-24', tofDays = 232.3 } = {}) {
  const practical = {
    breadthCells,
    breadthDays: (breadthCells - 1) * 7,
    minC3: c3,
    c3,
    argmin: { depJd: isoToJd(dateIso), dateIso, tofDays },
  };
  return {
    ok: true,
    bodyId,
    grid: { cells: [], computeMs: 1 },
    segmentation: {
      components: [practical],
      practical: [practical],
      bestPractical: practical,
      threshold: { mode: 'relative', valueKm2S2: c3 + 5 },
    },
    support: {
      hiddenWindowCount: 0,
      noSupportedWindow: false,
      allUnsupportedNoWindow: false,
      unfilteredPracticalWindowCount: 1,
      supportedLiveMin: c3,
    },
    deliveredMass,
    payloadAtC3: null,
    echo: {
      liveMin: c3,
      liveMinNearZeroC3Degenerate: false,
      bestPracticalNearZeroC3Degenerate: false,
      deltaKm2S2: 5,
      absoluteKm2S2: 25,
      dvBudgetMps: 1200,
      nDep: 731,
      nTof: 100,
      depCellDays: 7,
    },
  };
}

const MASS_CELL = 5;
function massCell(m, result, tier, { shown = false, onToggle = () => {}, filterOff = true } = {}) {
  const vehicle = m.vehicles.LAUNCH_VEHICLES[0];
  const rendered = m.renderOkRow(result, 'Body', 'Falcon Heavy \u2014 Expendable', false, () => {}, undefined, undefined, tier, false, 0,
    vehicle, { hideUnsupported: !filterOff, onToggle: () => {} }, { shown, onToggle });
  return rendered.props.children[MASS_CELL];
}

const apophis = tiers['99942'];
const apophisEncounterLabel = (() => {
  const months = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
  const [year, month, day] = apophis.encounter.cd.slice(0, 11).split('-');
  return `${year}-${months[month]}-${day}`;
})();
// SS9.27 item 2.9, T8: in Compare's mass column EL-1 to EL-3 read "Reference mass not certified.".
const EL1 = `Outside the supported orbit model: arrival is at or after the ${apophisEncounterLabel} ${apophis.encounter.body} encounter. Reference mass not certified.`;
// 2028-08-24 + 232.3 d arrives 2029-04-13, after the boundary; 2027-06-03 + 232.3 d arrives 2028-01-21, before it.
const LATE = { dateIso: '2028-08-24', tofDays: 232.3 };
const EARLY = { dateIso: '2027-06-03', tofDays: 232.3 };

test('setup: the two windows sit on either side of the Apophis boundary read from the artifact', () => {
  assert.ok(isoToJd(LATE.dateIso) + LATE.tofDays >= apophis.encounter.jd);
  assert.ok(isoToJd(EARLY.dateIso) + EARLY.tofDays < apophis.encounter.jd);
});

test('an ineligible best window: "\u2014", EL-1 and the E-9 control; the control reveals EL-5 and hides it again', async () => {
  const m = await loadCompareRenderers();
  const eligibleText = textOf(massCell(m, row('asteroid-99942', EARLY), apophis));
  const massText = eligibleText.match(/^([0-9,]+ kg)/)?.[1];
  assert.ok(massText, eligibleText);

  let toggled = 0;
  const hidden = massCell(m, row('asteroid-99942', LATE), apophis, { onToggle: () => { toggled += 1; } });
  const hiddenText = textOf(hidden);
  assert.ok(hiddenText.startsWith('\u2014'), hiddenText);
  assert.ok(hiddenText.includes(EL1), hiddenText);
  assert.ok(!hiddenText.includes('Delivered mass'), hiddenText);
  assert.ok(hiddenText.includes('show the estimate'), hiddenText);
  assert.ok(!hiddenText.includes(massText), `no mass before the control is used: ${hiddenText}`);
  assert.ok(!hiddenText.includes('Estimate, not certified'), hiddenText);
  const [control] = findAll(hidden, (node) => node.props['data-eligibility'] === 'estimate-control');
  assert.ok(control, 'the E-9 control');
  control.props.onClick();
  assert.equal(toggled, 1);

  const shownText = textOf(massCell(m, row('asteroid-99942', LATE), apophis, { shown: true }));
  assert.ok(shownText.includes(`Estimate, not certified: ${massText}.`), shownText);
  assert.ok(shownText.includes('hide the estimate'), shownText);
});

test('an eligible best window renders exactly as without the check (filter-on output unchanged)', async () => {
  const m = await loadCompareRenderers();
  // The same supported window with and without the body's tier: identical mass cells.
  for (const filterOff of [false, true]) {
    const withTier = textOf(massCell(m, row('asteroid-99942', EARLY), apophis, { filterOff }));
    const withoutTier = textOf(massCell(m, row('asteroid-99942', EARLY), undefined, { filterOff }));
    assert.equal(withTier, withoutTier);
    assert.match(withTier, /^[0-9,]+ kg$/);
    assert.ok(!withTier.includes('show the estimate'));
  }
  // An L2 unmeasured body (2020 FK3) passes.
  const fk3 = tiers['2020 FK3'];
  assert.equal(fk3.subReason, 'unmeasured');
  assert.ok(!textOf(massCell(m, row('asteroid-fk3'), fk3)).includes('Outside the supported orbit model'));
});

test('an ineligible best window leaves the Pareto dominance computation', async () => {
  const m = await loadCompareRenderers();
  // The late Apophis window is better on every measurement, so it would dominate the other row.
  const late = row('asteroid-99942', { ...LATE, c3: 1, deliveredMass: 20_000 });
  const other = row('asteroid-other', { ...EARLY, c3: 2, deliveredMass: 900 });
  const without = m.computeDominance([late, other]);
  assert.equal(without.get('asteroid-99942'), 'nondominated', 'setup: the window would rank');
  assert.equal(without.get('asteroid-other'), 'dominated', 'setup: and push the other row down');

  const tierMap = new Map([['asteroid-99942', apophis]]);
  const withCheck = m.computeDominance([late, other], tierMap);
  assert.equal(withCheck.get('asteroid-99942'), 'not-certified');
  assert.equal(withCheck.get('asteroid-other'), 'nondominated');

  // A supported Apophis window stays in the comparison.
  const early = row('asteroid-99942', { ...EARLY, c3: 1, deliveredMass: 20_000 });
  assert.equal(m.computeDominance([early, other], tierMap).get('asteroid-other'), 'dominated');
});

test('L2 blind and unbounded bodies (433 Eros) withhold the mass with EL-2', async () => {
  const m = await loadCompareRenderers();
  const eros = tiers['433'];
  assert.equal(eros.subReason, 'measured-but-unbounded');
  const text = textOf(massCell(m, row('asteroid-433'), eros));
  assert.ok(
    text.includes(
      'Outside the supported orbit model. Reference mass not certified. Aster measured the screening error for this object, but it exceeds the bound Aster can certify.',
    ),
    text,
  );
  assert.ok(!text.includes('Delivered mass'), text);
  assert.ok(text.includes('show the estimate'), text);
  assert.equal(m.computeDominance([row('asteroid-433')], new Map([['asteroid-433', eros]])).get('asteroid-433'), 'not-certified');
});

test('L0 bodies are refused by name with EL-4: no mass and no control, in a computed row and in a refusal row', async () => {
  const m = await loadCompareRenderers();
  const la = tiers['2018 LA'];
  assert.equal(la.tier, 'L0');
  const cell = massCell(m, row('asteroid-2018-la'), la);
  const text = textOf(cell);
  assert.ok(text.includes('Not a valid target. This object no longer exists. Its JPL ephemeris terminates 2018-06-02 at a verified Earth impact.'), text);
  assert.doesNotMatch(text, /[0-9] kg/);
  assert.equal(findAll(cell, (node) => node.props['data-eligibility'] === 'estimate-control').length, 0);
  assert.equal(m.computeDominance([row('asteroid-2018-la')], new Map([['asteroid-2018-la', la]])).get('asteroid-2018-la'), 'not-certified');

  const d1 = tiers['2015 D1'];
  assert.equal(d1.subReason, 'cannot-propagate-hyperbolic-orbit');
  const refusal = m.renderRefusalRow(
    { ok: false, bodyId: 'asteroid-2015-d1', reason: 'not-propagatable', detail: 'detail sentence' },
    '2015 D1',
    'insufficient-data',
    undefined,
    d1,
  );
  const refusalText = textOf(refusal);
  assert.match(refusalText, /Not a valid target\. /);
  assert.ok(!refusalText.includes('detail sentence'), refusalText);
});

// S20 Front E1 audit fix (SLICE_20_FOUNDING.md \u00a79.23, E1-02): a row whose best window is ineligible
// has its own dominance state and chip, EL-6 with the title EL-7, not "insufficient data".
test('the not-certified chip reads EL-6 with title EL-7; the insufficient-data chip keeps its own words', async () => {
  const m = await loadCompareRenderers();
  const chip = m.renderDominanceChip('not-certified');
  assert.equal(textOf(chip), 'not certified');
  assert.equal(
    chip.props.title,
    "This row's best window is not certified, so it is left out of the Pareto comparison. Its status line says why.",
  );
  const insufficient = m.renderDominanceChip('insufficient-data');
  assert.equal(textOf(insufficient), 'insufficient data');
  assert.match(insufficient.props.title, /does not carry all three ranked measurements/);

  // The row carries the chip it was given (the page passes computeDominance's verdict).
  const late = row('asteroid-99942', LATE);
  const verdict = m.computeDominance([late], new Map([['asteroid-99942', apophis]])).get('asteroid-99942');
  const rendered = m.renderOkRow(late, 'Body', 'Falcon Heavy \u2014 Expendable', false, () => {}, verdict, undefined, apophis, false, 0,
    m.vehicles.LAUNCH_VEHICLES[0], { hideUnsupported: false, onToggle: () => {} }, { shown: false, onToggle: () => {} });
  assert.ok(textOf(rendered.props.children[0]).includes('not certified'), textOf(rendered.props.children[0]));
  assert.ok(!textOf(rendered.props.children[0]).includes('insufficient data'));
});

test('an ineligible best window with no delivered mass still reads not certified; a refusal row stays insufficient data', async () => {
  const m = await loadCompareRenderers();
  const noMass = row('asteroid-99942', { ...LATE, deliveredMass: null });
  const verdicts = m.computeDominance([noMass], new Map([['asteroid-99942', apophis]]));
  assert.equal(verdicts.get('asteroid-99942'), 'not-certified');
  const refusal = { ok: false, bodyId: 'asteroid-2015-d1', reason: 'not-propagatable', detail: 'detail sentence' };
  assert.equal(m.computeDominance([refusal], new Map([['asteroid-2015-d1', tiers['2015 D1']]])).get('asteroid-2015-d1'), 'insufficient-data');
});

// SS9.27 item 2.9, T8. Compare has no site selector, so EL-3 cannot render there; its variant is
// pinned here. The planner's EL-1 to EL-3 stay as approved.
test('T8: Compare\'s variant of EL-1 to EL-3 names the reference mass and leaves the planner strings alone', async () => {
  await loadCompareRenderers();
  const copy = await import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'eligibility-copy.js')).href);
  const planner = [
    copy.el1AfterEncounter('2028-09-12', 'Earth'),
    copy.el2UnsupportedOrbit('A tier sentence.'),
    copy.el3PairingUnverified('Falcon Heavy — Expendable', 'KSC', 'Vandenberg SFB'),
  ];
  assert.deepEqual(planner.map(copy.compareStatusLine), [
    'Outside the supported orbit model: arrival is at or after the 2028-09-12 Earth encounter. Reference mass not certified.',
    'Outside the supported orbit model. Reference mass not certified. A tier sentence.',
    'Vehicle–site pairing unverified: the Falcon Heavy — Expendable launch curve is quoted for KSC, not Vandenberg SFB. Reference mass not certified.',
  ]);
  for (const line of planner) assert.ok(line.includes('Delivered mass not certified.'), line);
});

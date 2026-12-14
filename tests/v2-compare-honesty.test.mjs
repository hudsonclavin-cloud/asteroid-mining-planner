import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-compare-honesty');
const compareSourcePath = path.join(repoRoot, 'src', 'v2', 'app', 'compare', 'main.ts');

async function loadCompareRenderers() {
  fs.rmSync(tempOutDir, { recursive: true, force: true });
  fs.mkdirSync(tempOutDir, { recursive: true });
  const result = runTsc([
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
    compareSourcePath,
  ], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(result.status, 0, `tsc compilation failed\n${result.stderr || result.stdout}`);

  const emittedPath = path.join(tempOutDir, 'app', 'compare', 'main.js');
  const emitted = fs.readFileSync(emittedPath, 'utf8');
  const mountStart = emitted.lastIndexOf("const mount = document.getElementById('app');");
  assert.notEqual(mountStart, -1, 'compare module mount should be present in emitted source');
  fs.writeFileSync(
    emittedPath,
    `${emitted.slice(0, mountStart)}\nexport { renderOkRow, computeDominance, MethodBadge };\n`,
  );
  const compare = await import(`${pathToFileURL(emittedPath).href}?honesty=${Date.now()}`);
  const constants = await import(
    `${pathToFileURL(path.join(tempOutDir, 'core', 'constants', 'near-zero-c3.js')).href}?honesty=${Date.now()}`,
  );
  return { ...compare, constants };
}

function textOf(value) {
  if (value === null || value === undefined || typeof value === 'boolean') {
    return '';
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map(textOf).join('');
  }
  if (typeof value === 'object' && value.props) {
    return textOf(value.props.children);
  }
  return '';
}

function component(c3, breadthCells, dateIso) {
  return {
    breadthCells,
    breadthDays: (breadthCells - 1) * 7,
    minC3: c3,
    c3,
    argmin: {
      depJd: Date.parse(`${dateIso}T00:00:00Z`) / 86_400_000 + 2_440_587.5,
      dateIso,
      tofDays: 232.3,
    },
  };
}

function result(bodyId, c3, breadthCells, deliveredMass, nearZeroC3Degenerate, payloadAtC3 = null, dvBudgetMps = 1200) {
  const practical = component(c3, breadthCells, '2028-08-24');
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
    deliveredMass,
    payloadAtC3,
    echo: {
      liveMin: c3,
      liveMinNearZeroC3Degenerate: nearZeroC3Degenerate,
      bestPracticalNearZeroC3Degenerate: nearZeroC3Degenerate,
      deltaKm2S2: 5,
      absoluteKm2S2: 25,
      dvBudgetMps,
      nDep: 731,
      nTof: 100,
      depCellDays: 7,
    },
  };
}

test('T1 compare rows render the near-zero flag only for sub-threshold minima and preserve values', async () => {
  const { renderOkRow, constants } = await loadCompareRenderers();
  const nearC3 = 0.00005501593238631661;
  const normalC3 = 1.6244339770314757;
  assert(nearC3 < constants.NEAR_ZERO_C3_DEGENERACY_THRESHOLD_KM2_S2);
  assert(normalC3 > constants.NEAR_ZERO_C3_DEGENERACY_THRESHOLD_KM2_S2);
  const near = result('near-body', nearC3, 2, 1000, constants.isNearZeroC3Degenerate(nearC3));
  const normal = result('normal-body', normalC3, 2, 1000, constants.isNearZeroC3Degenerate(normalC3));

  const nearText = textOf(renderOkRow(near, 'Near', 'vehicle', false, () => {}, undefined, undefined, undefined, false, 0));
  const normalText = textOf(renderOkRow(normal, 'Normal', 'vehicle', false, () => {}, undefined, undefined, undefined, false, 0));
  assert.match(nearText, /near-zero C3/);
  assert.match(nearText, /C3 is near zero here: the payload and delivered mass are mathematically valid but operationally meaningless\./);
  assert.match(nearText, /5\.50e-5 km/);
  assert.doesNotMatch(normalText, /near-zero C3/);
  assert.doesNotMatch(normalText, /C3 is near zero here/);
  assert.match(normalText, /1\.62 km/);
});

test('T2 compare hide state preserves practical order and dominance while replacing flagged values', async () => {
  const { renderOkRow, computeDominance, constants } = await loadCompareRenderers();
  const nearC3 = 0.00005501593238631661;
  const normalC3 = 1.6244339770314757;
  assert(nearC3 < constants.NEAR_ZERO_C3_DEGENERACY_THRESHOLD_KM2_S2);
  assert(normalC3 > constants.NEAR_ZERO_C3_DEGENERACY_THRESHOLD_KM2_S2);
  const near = result('near-body', nearC3, 2, 1000, constants.isNearZeroC3Degenerate(nearC3));
  const normal = result('normal-body', normalC3, 2, 1000, constants.isNearZeroC3Degenerate(normalC3));
  const rows = [near, normal];

  const dominanceOff = [...computeDominance(rows).entries()];
  const dominanceOn = [...computeDominance(rows).entries()];
  assert.deepEqual(dominanceOn, dominanceOff);

  const offRow = renderOkRow(near, 'Near', 'vehicle', false, () => {}, dominanceOff[0][1], undefined, undefined, false, 2);
  const onRow = renderOkRow(near, 'Near', 'vehicle', false, () => {}, dominanceOn[0][1], undefined, undefined, true, 2);
  const offText = textOf(offRow.props.children[2]);
  const onText = textOf(onRow.props.children[2]);
  assert.match(offText, /near-zero C3/);
  assert.match(offText, /5\.50e-5 km/);
  assert.equal((onText.match(/near-zero-C3 window hidden \(2\)/g) ?? []).length, 2);
  assert.doesNotMatch(onText, /near-zero C3/);
  assert.doesNotMatch(onText, /5\.50e-5 km/);
  assert.equal(near.echo.liveMin, 0.00005501593238631661);
  assert.equal(near.segmentation.bestPractical.c3, 0.00005501593238631661);

  const normalOnText = textOf(renderOkRow(normal, 'Normal', 'vehicle', false, () => {}, dominanceOn[1][1], undefined, undefined, true, 2));
  assert.doesNotMatch(normalOnText, /near-zero-C3 window hidden/);
  assert.match(normalOnText, /1\.62 km/);
});

test('T3 compare size factors are derived from the imported albedo constants in both directions', async () => {
  const {
    describeSize,
    diameterFactor,
    COMPARE_DEFAULT_ALBEDO,
    ALBEDO_LOW_REFLECTIVITY,
    ALBEDO_HIGH_REFLECTIVITY,
  } = await loadCompareRenderers();
  assert.ok(Math.abs(diameterFactor(ALBEDO_HIGH_REFLECTIVITY, COMPARE_DEFAULT_ALBEDO) - 2.070196678) < 1e-6);
  assert.ok(Math.abs(diameterFactor(COMPARE_DEFAULT_ALBEDO, ALBEDO_LOW_REFLECTIVITY) - 1.414213562) < 1e-6);
  const note = describeSize(20).notes.join(' ');
  assert.match(note, /≈2\.1×/);
  assert.match(note, /≈1\.4×/);
});

test('W3a compare flags an Apophis window arriving after support without changing ranking data', async () => {
  const { renderOkRow, computeDominance, constants } = await loadCompareRenderers();
  const apophis = result('asteroid-99942', 1, 2, 1000, constants.isNearZeroC3Degenerate(1));
  const other = result('asteroid-other', 2, 2, 900, constants.isNearZeroC3Degenerate(2));
  const rows = [apophis, other];
  const before = structuredClone(rows);
  const rankingBefore = rows.map((row) => row.bodyId);
  const dominance = computeDominance(rows);
  const tierArtifact = JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'docs', 'tier-sizing-per-body.json'), 'utf8'),
  );
  const tier = tierArtifact.records['99942'];
  assert.equal(tier.tier, 'L1');

  const text = textOf(renderOkRow(
    apophis,
    'Apophis',
    'vehicle',
    false,
    () => {},
    dominance.get(apophis.bodyId),
    undefined,
    tier,
    false,
    0,
  ));

  assert.match(text, /ARRIVES AT OR AFTER SUPPORTED DATE/);
  assert.match(
    text,
    /This window arrives 2029-04-13, at or after the 2028-09-12 Earth encounter\. Aster's orbit for Apophis is not supported from then on\. Not certified; kept in its place in the list but left out of the Pareto comparison\./,
  );
  assert.doesNotMatch(text, /asteroid-[0-9A-Z]/);
  assert.deepEqual(rows, before);
  assert.deepEqual(rows.map((row) => row.bodyId), rankingBefore);
});

test('W3b compare exposes delivered-mass anchors, NASA contract context, and the New Glenn caveat', async () => {
  const { renderOkRow, MethodBadge, constants } = await loadCompareRenderers();
  const vehicle = {
    name: 'New Glenn',
    config: 'Standard',
    site: 'CCSFS',
    fairingM: 7,
    source: 'NASA LSP elvperf',
    asOf: '2024-02-29',
    curve: [
      { c3: 0, payloadKg: 1_000, basis: 'official' },
      { c3: 10, payloadKg: 500, basis: 'official' },
    ],
  };
  const row = result('anchor-body', 5, 2, 800, constants.isNearZeroC3Degenerate(5), 750, 1200);
  const rowText = textOf(renderOkRow(
    row,
    'Anchor body',
    'New Glenn - Standard',
    false,
    () => {},
    undefined,
    undefined,
    undefined,
    false,
    0,
    vehicle,
  ));
  assert.match(rowText, /800 kg delivered after 1\.20 km\/s ΔV budget/);
  assert.match(rowText, /launch payload at C3 5\.00 km²\/s²: 750 kg, interpolated between C3 0\.00 km²\/s² at 1,000 kg and C3 10\.0 km²\/s² at 500 kg \(official-published curve\)/);
  assert.equal(row.deliveredMass, 800);
  assert.ok(row.payloadAtC3 > 500 && row.payloadAtC3 < 1000);
  assert.match(rowText, /C3 0.*1,000 kg.*C3 10.*500 kg/);

  const badgeText = textOf(MethodBadge({
    echo: row.echo,
    ephemerisSpan: { firstJd: 2_461_041.5, lastJd: 2_466_519.5 },
    vehicleName: 'New Glenn - Standard',
    totalComputeMs: 1,
    timingAvailable: true,
    thresholdMode: 'absolute',
  }));
  assert.match(badgeText, /Lambert patched-conic screen/);
  assert.match(badgeText, /25\.0 km/);
  assert.match(badgeText, /NASA Launch Services contract/);
  assert.match(badgeText, /New Glenn caveat/);
  assert.match(badgeText, /steep final published-anchor segment/);
  assert.match(badgeText, /Computed live in this browser .*1\.0 ms of solver time for this selection/);
  assert.ok(badgeText.includes('Feasibility boundary \u2014 25.0 km\u00B2/s\u00B2, a constant read from the screening cache (the grids themselves are recomputed live in this browser; see the segmentation-mode line that follows).'), badgeText);
  assert.doesNotMatch(badgeText, /cached grids/);
});

test('T7 compare badge refuses timing when any grid lacks a measurement', async () => {
  const { MethodBadge } = await loadCompareRenderers();
  const common = {
    echo: null,
    ephemerisSpan: { firstJd: 2_461_041.5, lastJd: 2_466_519.5 },
    vehicleName: 'Test vehicle',
    thresholdMode: 'relative',
  };
  const measured = textOf(MethodBadge({ ...common, totalComputeMs: 30, timingAvailable: true }));
  assert.match(measured, /Computed live in this browser .*30\.0 ms of solver time for this selection/);
  const missing = textOf(MethodBadge({ ...common, totalComputeMs: 0, timingAvailable: false }));
  assert.match(missing, /Computed live in this browser .*solver timing is not instrumented here/);
});

test('compare defines the breadth qualifier from B_min and the sampling interval (tail2 F7)', async () => {
  const { renderOkRow } = await loadCompareRenderers();
  const row = result('body', 1.62, 2, 1000, false);
  const text = textOf(renderOkRow(row, 'Body', 'vehicle', false, () => {}, undefined, undefined, undefined, false, 0));
  assert.match(text, /1 meet the breadth qualifier \(a window at least 2 departure cells wide: 14\.0 days; one cell is 7\.00 days\)/);
  assert.doesNotMatch(text, /at least 2 departure cells wide, 7\.00 d/);
});

// S20 close (SS9.26 item 4, C2 to C5): the legend and titles name the mass column by its header.
function titlesOf(value, found = []) {
  if (Array.isArray(value)) {
    value.forEach((child) => titlesOf(child, found));
  } else if (value !== null && typeof value === 'object' && value.props) {
    if (typeof value.props.title === 'string') found.push(value.props.title);
    titlesOf(value.props.children, found);
  }
  return found;
}

test('C2 and C3: the dominance chip titles say reference mass', async () => {
  const { renderOkRow, constants } = await loadCompareRenderers();
  const row = result('chip-body', 5, 2, 800, constants.isNearZeroC3Degenerate(5));
  const titles = (verdict) => titlesOf(renderOkRow(row, 'Chip', 'vehicle', false, () => {}, verdict, undefined, undefined, false, 0)).join('\n');

  for (const verdict of ['nondominated', 'dominated']) {
    const text = titles(verdict);
    assert.ok(text.includes('widest window in departure columns (higher is better), reference mass at fixed \u0394V (higher is better). '), text);
    assert.ok(!text.includes('delivered mass (higher is better)'), text);
  }
  const insufficient = titles('insufficient');
  assert.ok(insufficient.includes('(no practical window, no reference mass, or no computed grid)'), insufficient);
  assert.ok(!insufficient.includes('no delivered mass'), insufficient);
});

test('C4 and C5: the column explainer and the dominance note say reference mass at fixed \u0394V', async () => {
  const { MethodBadge, constants } = await loadCompareRenderers();
  const row = result('note-body', 5, 2, 800, constants.isNearZeroC3Degenerate(5));
  const text = textOf(MethodBadge({
    echo: row.echo,
    ephemerisSpan: { firstJd: 2_461_041.5, lastJd: 2_466_519.5 },
    vehicleName: 'New Glenn - Standard',
    totalComputeMs: 1,
    timingAvailable: true,
    thresholdMode: 'absolute',
  }));
  assert.ok(text.includes('Reference mass at fixed \u0394V \u2014 interpolated from the published performance curve for New Glenn - Standard, against'), text);
  assert.ok(!text.includes('Delivered mass \u2014 interpolated from'), text);
  assert.ok(text.includes('widest window in departure columns (higher), and reference mass at fixed \u0394V (higher).'), text);
  assert.ok(!text.includes('and delivered mass (higher)'), text);
});

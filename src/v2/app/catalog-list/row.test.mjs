// Catalog row badge tests (Slice 18 close-out, Item 3).
//
// 2018 LA impacted Earth on 2018-06-02 (L0, verified-destroyed-ephemeris-
// termination) yet its cached screen says low_departure_c3, so the row wore a
// green LOW C3 badge for a body that no longer exists. Item 3 suppresses the
// two QUALITY badges (low/high C3) on L0 rows only, keeps the numeric C3
// visibly de-emphasised with the context "computed from the last known
// orbit", leaves 2015 D1's '—' alone, and changes nothing on non-L0 rows.
//
// renderRow returns a Preact VNode tree; these tests walk it for text and
// title props. No DOM is involved — the assertions are about what the row
// says, not how the browser lays it out.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-catalog-list-row');
const screenCachePath = path.join(repoRoot, 'tests', 'fixtures', 'v2', 'lambert-screen-cache.json');
const tierArtifactPath = path.join(repoRoot, 'tools', 'slice18-research', 'tier-sizing-per-body.json');

const CONTEXT = 'computed from the last known orbit';
const BADGE_TEXT = {
  low_departure_c3: 'low C3',
  high_departure_c3: 'high C3',
  lambert_unconvergeable: 'unconv.',
  propagator_failed: 'prop fail',
};

// Colocated under src/v2, so the architecture import wall forbids
// tests/helpers/run-tsc.mjs; same contract — spawn the real tsc JS entry.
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
        path.join(repoRoot, 'src', 'v2', 'app', 'catalog-list', 'row.ts'),
        path.join(repoRoot, 'src', 'v2', 'app', 'catalog-list', 'honesty-disclosure.ts'),
      ]);
      assert.equal(result.status, 0, `tsc compilation failed\n${result.stderr || result.stdout}`);
      const row = await import(pathToFileURL(path.join(tempOutDir, 'app', 'catalog-list', 'row.js')).href);
      const disclosure = await import(pathToFileURL(path.join(tempOutDir, 'app', 'catalog-list', 'honesty-disclosure.js')).href);
      const formatC3Module = await import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'format-c3.js')).href);
      const screens = new Map(
        JSON.parse(fs.readFileSync(screenCachePath, 'utf8')).bodies.map((entry) => [entry.bodyId, entry]),
      );
      const tiers = JSON.parse(fs.readFileSync(tierArtifactPath, 'utf8')).records;
      const screenCache = JSON.parse(fs.readFileSync(screenCachePath, 'utf8'));
      return {
        renderRow: row.renderRow,
        formatC3: formatC3Module.formatC3,
        disclosureSections: disclosure.disclosureSections,
        screens,
        tiers,
        screeningGrid: {
          kind: 'screen-cache',
          departureStepDays: screenCache.metadata.departureGridSpacingDays,
          tofStepDays: screenCache.metadata.tofGridSpacingDays,
          tofMinDays: screenCache.metadata.tofMinDays,
          tofMaxDays: screenCache.metadata.tofMaxDays,
          departureSpan: screenCache.metadata.screeningWindow,
        },
      };
    })();
  }
  return modulesPromise;
}

/** Row data for a committed body: screen from the Lambert cache, tier from the S18 artifact. */
function committedRow(modules, designation, orbitClass) {
  const bodyId = `asteroid-${designation}`;
  const screen = modules.screens.get(bodyId);
  const tierRecord = modules.tiers[designation];
  assert.ok(screen, `${bodyId} must be in the screen cache`);
  assert.ok(tierRecord, `${designation} must be in the tier artifact`);
  // The whole committed record, exactly as loadTierAssignments hands it to the
  // panel — including the S18 Item 5 disclosure fields the tooltip reads.
  return {
    bodyId,
    spkId: screen.spkId,
    designation,
    name: '',
    orbitClass,
    H: null,
    screen,
    screeningGrid: modules.screeningGrid,
    tier: tierRecord,
  };
}

function collectTexts(node, out = []) {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return out;
  }
  if (typeof node === 'string' || typeof node === 'number') {
    out.push(String(node));
    return out;
  }
  if (Array.isArray(node)) {
    for (const child of node) collectTexts(child, out);
    return out;
  }
  if (node.props) {
    collectTexts(node.props.children, out);
  }
  return out;
}

function collectTitles(node, out = []) {
  if (node === null || node === undefined || typeof node !== 'object') {
    return out;
  }
  if (Array.isArray(node)) {
    for (const child of node) collectTitles(child, out);
    return out;
  }
  if (node.props) {
    if (typeof node.props.title === 'string') out.push(node.props.title);
    collectTitles(node.props.children, out);
  }
  return out;
}

test('2018 LA (L0, verified impact): LOW C3 badge suppressed; C3 kept with the last-known-orbit context', async () => {
  const modules = await loadModules();
  const data = committedRow(modules, '2018 LA', 'APO');
  // Premise, from the committed artifacts: the cache WOULD grade it, and the tier says it no longer exists.
  assert.equal(data.screen.status, 'low_departure_c3');
  assert.equal(data.tier.tier, 'L0');
  assert.equal(data.tier.subReason, 'verified-destroyed-ephemeris-termination');

  const texts = collectTexts(modules.renderRow(data, 0));
  assert.ok(!texts.includes('low C3') && !texts.includes('high C3'), 'no quality badge on an L0 row');
  assert.ok(texts.includes('L0'), 'the tier badge stays');
  const expected = `C3 ${modules.formatC3(data.screen.minC3)} km²/s² (cached screen: 7 d \u00D7 30 d steps) · ${CONTEXT}`;
  assert.ok(texts.includes(expected), `numeric C3 kept with context: ${expected}\n${JSON.stringify(texts)}`);
  assert.ok(!texts.includes(`C3 ${modules.formatC3(data.screen.minC3)} km²/s²`), 'the bare (undecorated) C3 line is gone');
  assert.ok(collectTitles(modules.renderRow(data, 0)).some((title) => title.startsWith('Computed from the last known orbit')));
});

test('2015 D1 (L0, hyperbolic): "—" stays, PROP FAIL badge stays, no context is invented for a null C3', async () => {
  const modules = await loadModules();
  const data = committedRow(modules, '2015 D1', 'JFC');
  assert.equal(data.screen.status, 'propagator_failed');
  assert.equal(data.screen.minC3, null);
  assert.equal(data.tier.tier, 'L0');

  const texts = collectTexts(modules.renderRow(data, 0));
  assert.ok(texts.includes('prop fail'), 'prop fail is not a quality badge and stays');
  assert.ok(texts.includes('C3 — km²/s² (cached screen: 7 d \u00D7 30 d steps)'), 'grid context stays adjacent to null C3');
  assert.ok(!texts.some((text) => text.includes(CONTEXT)));
});

// S21-R2 (2026-12-16) took the LOW C3 badge off rows whose window the eligibility check refuses, 433 and
// 99942 among them; the rows here are certified ones.
test('certified non-L0 rows are untouched: 2020 FK3 (L2) and 1862 (L1) keep their badge and plain C3', async () => {
  const modules = await loadModules();
  for (const [designation, orbitClass] of [['2020 FK3', 'APO'], ['1862', 'APO']]) {
    const data = committedRow(modules, designation, orbitClass);
    assert.notEqual(data.tier.tier, 'L0');
    const texts = collectTexts(modules.renderRow(data, 0));
    assert.ok(texts.includes(BADGE_TEXT[data.screen.status]), `${designation} keeps its '${BADGE_TEXT[data.screen.status]}' badge`);
    assert.ok(texts.includes(`C3 ${modules.formatC3(data.screen.minC3)} km²/s² (cached screen: 7 d \u00D7 30 d steps)`), `${designation} C3 line includes cache grid`);
    assert.ok(!texts.some((text) => text.includes(CONTEXT)), `${designation} carries no L0 context`);
  }
});

test('near-zero C3 is a separate geometry flag and coexists with the screening status badge', async () => {
  const modules = await loadModules();
  const apophis = committedRow(modules, '99942', 'ATE');
  const apophisTexts = collectTexts(modules.renderRow(apophis, 0));
  const apophisTitles = collectTitles(modules.renderRow(apophis, 0));
  assert.equal(apophis.screen.minC3, 0.00020641346871491306);
  assert.ok(apophisTexts.includes('near-zero C3'));
  assert.ok(apophisTexts.includes('close approach — see caveat'));
  assert.ok(!apophisTexts.includes('low C3'), 'S21-R2: a refused window wears no LOW C3 badge');
  assert.ok(apophisTexts.includes('not certified'));
  // A certified near-zero row still carries both badges.
  const dk36Texts = collectTexts(modules.renderRow(committedRow(modules, '1998 DK36', 'IEO'), 0));
  assert.ok(dk36Texts.includes('near-zero C3') && dk36Texts.includes('low C3'));
  assert.ok(apophisTexts.some((text) => text.includes(`C3 ${modules.formatC3(apophis.screen.minC3)} km`)));
  const nearZeroTitle = apophisTitles.find((title) => title.includes('This flag is triggered because this value is below'));
  assert.ok(nearZeroTitle);
  assert.match(nearZeroTitle, /below 0\.1 km²\/s²/);
  assert.match(nearZeroTitle, /typically indicate/);
  assert.match(nearZeroTitle, /mathematically valid/);
  assert.match(nearZeroTitle, /operationally meaningless/);
  assert.match(nearZeroTitle, /not a planning number/);
  assert.ok(!nearZeroTitle.toLowerCase().includes('invalid'));

  const eros = committedRow(modules, '433', 'AMO');
  const erosTexts = collectTexts(modules.renderRow(eros, 0));
  assert.ok(!erosTexts.includes('near-zero C3'));
  assert.ok(!erosTexts.includes('close approach — see caveat'));
});

test('near-zero catalog disclosure remains byte-identical to the approved wording', async () => {
  const modules = await loadModules();
  const section = modules.disclosureSections(null).find((entry) => entry.title === 'Close-approach degeneracy');
  assert.ok(section);
  assert.equal(
    section.body,
    'For bodies that pass very close to Earth during the screening window, the Lambert ' +
      'solver can find "transfer" geometries with near-zero relative velocity \u2014 the ' +
      'spacecraft and target are accidentally in nearly the same heliocentric state because ' +
      'Earth and the body are nearly co-located. Apophis at its 2029 close approach is the ' +
      'canonical example. The resulting minC3 is mathematically valid but operationally ' +
      'meaningless: it does not describe a real rendezvous mission. Treat any minC3 below ' +
      '0.1 km\u00B2/s\u00B2 as a flag to inspect the geometry, not a real planning number.',
  );
});

test('near-zero hide state replaces only the rendered value and badge, preserving the screening verdict and source value', async () => {
  const modules = await loadModules();
  const data = committedRow(modules, '99942', 'ATE');
  const hiddenTexts = collectTexts(
    modules.renderRow(data, 0, { hideNearZeroC3: true, nearZeroC3HiddenCount: 7 }),
  );
  assert.ok(hiddenTexts.includes('near-zero-C3 window hidden (7)'));
  assert.ok(!hiddenTexts.includes('near-zero C3'));
  assert.ok(hiddenTexts.includes('not certified') && !hiddenTexts.includes('low C3'));
  const certifiedHidden = collectTexts(
    modules.renderRow(committedRow(modules, '1998 DK36', 'IEO'), 0, { hideNearZeroC3: true, nearZeroC3HiddenCount: 7 }),
  );
  assert.ok(certifiedHidden.includes('low C3') && !certifiedHidden.includes('not certified'));
  assert.ok(!hiddenTexts.some((text) => text.includes(`C3 ${modules.formatC3(data.screen.minC3)}`)));
  assert.equal(data.screen.minC3, 0.00020641346871491306);
});

test('S18 Item 5: the tier badge tooltip is the full disclosure sentence, never the slug', async () => {
  const modules = await loadModules();
  const cases = [
    ['2018 LA', 'APO', 'This object no longer exists. Its JPL ephemeris terminates 2018-06-02 at a verified Earth impact.'],
    ['2015 D1', 'JFC', 'Aster cannot propagate this object. Its eccentricity is 1.0035, which is not an elliptical orbit.'],
    ['99942', 'ATE', 'Screening for this object is supported through 2028-09-12. A close approach to Earth on that date'],
    ['433', 'AMO', 'Aster measured the screening error for this object, but it exceeds the bound Aster can certify.'],
  ];
  for (const [designation, orbitClass, opening] of cases) {
    const data = committedRow(modules, designation, orbitClass);
    const titles = collectTitles(modules.renderRow(data, 0));
    assert.ok(titles.some((title) => title.startsWith(opening)), `${designation}: tooltip opens with the verbatim sentence\n${JSON.stringify(titles)}`);
    assert.ok(!titles.includes(data.tier.subReason), `${designation}: the slug '${data.tier.subReason}' must not be a tooltip`);
  }
});

test('the rule is exactly {L0} x {low, high}: every other tier/status combination renders its badge', async () => {
  const modules = await loadModules();
  const seen = [];
  for (const tier of ['L0', 'L1', 'L2']) {
    for (const status of Object.keys(BADGE_TEXT)) {
      const quality = status === 'low_departure_c3' || status === 'high_departure_c3';
      const screen = {
        bodyId: 'asteroid-synthetic', spkId: 0, designation: 'synthetic', status,
        minC3: quality ? 12.5 : null, minC3Date: null, minC3TofDays: null, isCoOrbital: false,
      };
      const data = {
        bodyId: 'asteroid-synthetic', spkId: 0, designation: 'synthetic', name: '', orbitClass: 'APO', H: null,
        screen,
        screeningGrid: modules.screeningGrid,
        tier: { des: 'synthetic', tier, subReason: 'synthetic', classification: 'synthetic' },
      };
      const texts = collectTexts(modules.renderRow(data, 0));
      const badgeShown = texts.includes(BADGE_TEXT[status]);
      const contextShown = texts.some((text) => text.includes(CONTEXT));
      seen.push({ tier, status, badgeShown, contextShown });
      assert.equal(badgeShown, !(tier === 'L0' && quality), `${tier}/${status}: badge shown?`);
      assert.equal(contextShown, tier === 'L0' && screen.minC3 !== null, `${tier}/${status}: context shown?`);
    }
  }
  assert.equal(seen.length, 12);
});

test('catalog C3 grid label is derived from cache metadata and its tooltip carries the full grid details', async () => {
  const modules = await loadModules();
  const data = committedRow(modules, '433', 'AMO');
  const originalTexts = collectTexts(modules.renderRow(data, 0));
  assert.ok(originalTexts.some((text) => text.includes('(cached screen: 7 d \u00D7 30 d steps)')));
  const originalTitles = collectTitles(modules.renderRow(data, 0));
  assert.ok(originalTitles.some((title) => title.includes('departures every 7 d') && title.includes('TOF every 30 d')));

  const changedGrid = {
    ...data,
    screeningGrid: {
      ...data.screeningGrid,
      departureStepDays: 5,
      tofStepDays: 11,
    },
  };
  const changedTexts = collectTexts(modules.renderRow(changedGrid, 0));
  assert.ok(changedTexts.some((text) => text.includes('(cached screen: 5 d \u00D7 11 d steps)')));
  assert.ok(!changedTexts.some((text) => text.includes('(cached screen: 7 d \u00D7 30 d steps)')));
  assert.equal(changedGrid.screen.minC3, data.screen.minC3, 'label change does not change C3');
});

test('CK-12 catalog C3 uses the shared three-significant-figure rule across its display range', async () => {
  const modules = await loadModules();
  const base = committedRow(modules, '433', 'AMO');
  for (const value of [55.5, 2.234, 19.2, 0.106, 0.00001, 100000]) {
    const data = { ...base, screen: { ...base.screen, minC3: value } };
    const texts = collectTexts(modules.renderRow(data, 0));
    const expected = `C3 ${modules.formatC3(value)} km²/s² (cached screen: 7 d \u00D7 30 d steps)`;
    assert.ok(texts.includes(expected), `${value} must render as ${modules.formatC3(value)}: ${JSON.stringify(texts)}`);
  }
});

// S20-FRONT-C-TAIL-2026-12-06-A, Step 2: the class tag and the C3 text are two sibling spans with no
// text between them. On a non-L0 row they were laid out with space-between and no gap, so they sat flush
// ("APOC3") when the C3 text filled the row. The L0 branch already carries gap: 8px; so must this one.
// Mutant killed: the gap removed from the non-L0 row's tag/C3 line.
function findNode(node, predicate) {
  if (node === null || node === undefined || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findNode(child, predicate);
      if (found !== null) return found;
    }
    return null;
  }
  if (predicate(node)) return node;
  return node.props ? findNode(node.props.children, predicate) : null;
}

test('non-L0 and L0 rows: the class tag and the C3 text are separate elements with a gap between them', async () => {
  const modules = await loadModules();
  for (const [designation, orbitClass, tier] of [['433', 'AMO', 'L2'], ['99942', 'ATE', 'L1'], ['2018 LA', 'APO', 'L0']]) {
    const data = committedRow(modules, designation, orbitClass);
    assert.equal(data.tier.tier, tier);
    const line = findNode(modules.renderRow(data, 0), (node) => {
      const kids = node.props?.children;
      return Array.isArray(kids) && kids.length === 2 && textOfNode(kids[0]) === orbitClass && /^C3 /.test(textOfNode(kids[1]));
    });
    assert.ok(line, `${designation}: found the tag/C3 line`);
    const [tag, c3] = line.props.children;
    assert.equal(tag.type, 'span');
    assert.equal(c3.type, 'span');
    assert.notEqual(tag, c3, 'two separate elements');
    assert.equal(textOfNode(tag), orbitClass, 'the tag text is only the class');
    assert.doesNotMatch(textOfNode(tag), /C3/, 'the tag does not carry C3 text');
    assert.match(String(line.props.style.gap), /^\d+(\.\d+)?px$/, `${designation}: the tag and the C3 text are separated by a gap`);
  }
});

function textOfNode(node) {
  return collectTexts(node).join('');
}

// SS9.29 N2: on a row that carries a status chip, the near-zero chip, the close-approach caveat and
// the tier chip (1998 DK36), the name element was squeezed to a sliver (`flex: 1` on a 0 basis,
// beside chips that never shrink). tools/layout-gate measures the real widths in a browser; the
// rendered tree pins the rule that keeps the name from being squeezed.
test('N2: the name element is never squeezed by its chips: a non-zero floor, no shrinking, the chips wrap', async () => {
  const modules = await loadModules();
  for (const [designation, orbitClass] of [['1998 DK36', 'IEO'], ['99942', 'ATE'], ['433', 'AMO']]) {
    const tree = modules.renderRow(committedRow(modules, designation, orbitClass), 0);
    const line = findNode(tree, (node) => node.type === 'div' && node.props?.style?.display === 'flex' && Array.isArray(node.props.children) && node.props.children[0]?.props?.style?.fontWeight === 600);
    assert.ok(line, `${designation}: found the name line`);
    assert.equal(line.props.style.flexWrap, 'wrap', `${designation}: the chips wrap instead of squeezing the name`);
    const style = line.props.children[0].props.style;
    const [grow, shrink, basis] = String(style.flex).split(/\s+/);
    assert.ok(Number(grow) >= 0 && Number(shrink) === 0, `${designation}: the name never shrinks (flex: ${style.flex})`);
    assert.equal(basis, 'auto', `${designation}: the name's basis is its own text, not 0`);
    assert.match(String(style.minWidth), /^[1-9]\d*(\.\d+)?(ch|px|em|rem)$/, `${designation}: a non-zero minimum width`);
    assert.equal(style.maxWidth, '100%', `${designation}: a name wider than the row ellipsizes at the row's edge`);
    assert.equal(style.textOverflow, 'ellipsis');
    // No row style sizes anything from its content.
    assert.ok(!JSON.stringify(tree.props.children).includes('max-content'), `${designation}: no max-content rule`);
  }
  const dk36 = collectTexts(modules.renderRow(committedRow(modules, '1998 DK36', 'IEO'), 0));
  for (const chip of ['low C3', 'near-zero C3', 'close approach \u2014 see caveat']) {
    assert.ok(dk36.includes(chip), `1998 DK36 carries the ${chip} chip, so the case is the squeezed one`);
  }
});

// S21-R2 (a): a cached best window the eligibility check refuses is flagged beside its C3 and loses the
// LOW C3 badge; the HIGH badge stays. tests/v2-best-window-support.test.mjs holds the verdict itself
// equal to the MCP's. These tests say what the row shows for it.
test('S21-R2: every committed row, counted: 8,095 flagged, 7,987 without the LOW badge, 108 with the HIGH badge', async () => {
  const modules = await loadModules();
  let flagged = 0;
  let lostLow = 0;
  let keptHigh = 0;
  let unflaggedWrong = 0;
  for (const screen of modules.screens.values()) {
    const tier = modules.tiers[screen.designation];
    const texts = collectTexts(modules.renderRow(committedRow(modules, screen.designation, 'APO'), 0));
    const low = texts.includes('low C3');
    const high = texts.includes('high C3');
    if (texts.includes('not certified')) {
      flagged += 1;
      if (screen.status === 'low_departure_c3' && !low) lostLow += 1;
      if (screen.status === 'high_departure_c3' && high) keptHigh += 1;
    } else if (tier.tier !== 'L0' && (low !== (screen.status === 'low_departure_c3') || high !== (screen.status === 'high_departure_c3'))) {
      unflaggedWrong += 1;
    }
  }
  assert.deepEqual({ flagged, lostLow, keptHigh, unflaggedWrong }, { flagged: 8_095, lostLow: 7_987, keptHigh: 108, unflaggedWrong: 0 });
});

test('S21-R2: the flag sits in the C3 element, keeps the number, and its hover text is the tier sentence', async () => {
  const modules = await loadModules();
  for (const [designation, orbitClass, reason] of [
    ['99942', 'ATE', /^Screening for this object is supported through 2028-09-12\. A close approach to Earth/],
    ['2000 SG344', 'ATE', /^Screening for this object is supported through /],
    ['3552', 'AMO', /^Aster cannot bound the screening error for this object\. Its orbit reaches /],
    ['433', 'AMO', /^Aster measured the screening error for this object, but it exceeds/],
  ]) {
    const data = committedRow(modules, designation, orbitClass);
    const tree = modules.renderRow(data, 0);
    const c3 = findNode(tree, (node) => node.type === 'span' && /^C3 /.test(textOfNode(node)));
    assert.ok(c3, `${designation}: the C3 element`);
    assert.equal(
      textOfNode(c3),
      `C3 ${modules.formatC3(data.screen.minC3)} km\u00B2/s\u00B2 (cached screen: 7 d \u00D7 30 d steps) \u00B7 single-revolution (M=0)not certified`,
    );
    const chip = findNode(c3, (node) => node.type === 'span' && node.props.title !== undefined && textOfNode(node) === 'not certified');
    assert.ok(chip, `${designation}: the flag carries hover text`);
    assert.match(chip.props.title, reason);
  }
});

test('S21-R2: when the tier record lacks a value its sentence needs, the flag hovers the legend line', async () => {
  const modules = await loadModules();
  const data = committedRow(modules, '3552', 'AMO');
  const { Q, ...withoutReach } = data.tier;
  assert.ok(Q > 0);
  const chip = findNode(modules.renderRow({ ...data, tier: withoutReach }, 0), (node) => node.type === 'span' && node.props.title !== undefined && textOfNode(node) === 'not certified');
  assert.equal(chip.props.title, 'L2 \u2014 measured, exceeds certified bound / not measured');
});

test('S21-R2: a certified row (2020 FK3) says exactly what it said before', async () => {
  const modules = await loadModules();
  const tree = modules.renderRow(committedRow(modules, '2020 FK3', 'APO'), 0);
  assert.deepEqual(collectTexts(tree), [
    '2020 FK3', 'low C3', 'L2', 'APO',
    'C3 0.590 km\u00B2/s\u00B2 (cached screen: 7 d \u00D7 30 d steps)', ' \u00B7 single-revolution (M=0)',
  ]);
  const line = findNode(tree, (node) => node.type === 'div' && node.props.style?.marginTop !== undefined);
  assert.deepEqual(line.props.style, { display: 'flex', justifyContent: 'space-between', gap: '8px', marginTop: '4px', color: '#aaa', fontSize: '11px' });
});

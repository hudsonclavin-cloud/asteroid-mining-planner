import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

// S20 Front C, Step 9 commit A (DEC-20-6, SLICE_20 SS9.11 items 3, 5, 6): the
// compare row's supported-windows filter notices, copy C-1..C-4, and their
// controls. Render-level: renderOkRow is compiled and called directly, as the
// existing compare honesty tests do. Each test names the mutant it kills.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-compare-filter-ui');
const compareSourcePath = path.join(repoRoot, 'src', 'v2', 'app', 'compare', 'main.ts');
const DASH = String.fromCharCode(0x2014);

async function loadRenderers() {
  fs.rmSync(tempOutDir, { recursive: true, force: true });
  fs.mkdirSync(tempOutDir, { recursive: true });
  const result = runTsc([
    '--pretty', 'false', '--outDir', tempOutDir, '--rootDir', path.join(repoRoot, 'src', 'v2'),
    '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
    compareSourcePath,
  ], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(result.status, 0, `tsc compilation failed\n${result.stderr || result.stdout}`);
  const emittedPath = path.join(tempOutDir, 'app', 'compare', 'main.js');
  const emitted = fs.readFileSync(emittedPath, 'utf8');
  const mountStart = emitted.lastIndexOf("const mount = document.getElementById('app');");
  assert.notEqual(mountStart, -1);
  fs.writeFileSync(emittedPath, `${emitted.slice(0, mountStart)}\nexport { renderOkRow };\n`);
  return import(`${pathToFileURL(emittedPath).href}?filterui=${Date.now()}`);
}

function textOf(value) {
  if (value === null || value === undefined || typeof value === 'boolean') return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(textOf).join('');
  if (typeof value === 'object' && value.props) return textOf(value.props.children);
  return '';
}

function buttonsIn(value, found = []) {
  if (Array.isArray(value)) {
    value.forEach((child) => buttonsIn(child, found));
  } else if (value !== null && typeof value === 'object' && value.props) {
    if (value.type === 'button') found.push(value);
    buttonsIn(value.props.children, found);
  }
  return found;
}

const tierArtifact = JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs', 'tier-sizing-per-body.json'), 'utf8'));
const APOPHIS_TIER = tierArtifact.records['99942'];
const FK3_TIER = tierArtifact.records['2020 FK3'];
const VENUS_TIER = tierArtifact.records['391508'];
assert.equal(APOPHIS_TIER.tier, 'L1');
assert.equal(FK3_TIER.tier, 'L2');
assert.equal(VENUS_TIER.tier, 'L1');
assert.equal(VENUS_TIER.encounter.body, 'Venus', 'sanity: 391508 really is a non-Earth encounter');
const APOPHIS_ENCOUNTER_JD = APOPHIS_TIER.encounter.jd;

function component(c3, dateIso, depJd) {
  return { breadthCells: 2, breadthDays: 7, minC3: c3, cellCount: 4, tofSpanDays: 0, argmin: { depJd, dateIso, tofDays: 232.3 } };
}

/** An ok compare result. `best: null` models a body with no practical window (the noSupportedWindow case). */
function okResult({ bestC3 = 4, depJd = 2461300.5, best = true, support = {}, cells = [] } = {}) {
  const practical = best ? component(bestC3, '2026-10-01', depJd) : null;
  return {
    ok: true,
    bodyId: 'asteroid-99942',
    grid: { cells, computeMs: 1 },
    segmentation: {
      components: practical ? [practical] : [],
      practical: practical ? [practical] : [],
      bestPractical: practical ? { c3: practical.minC3, argmin: practical.argmin } : null,
      threshold: { mode: 'relative', valueKm2S2: best ? bestC3 + 5 : Infinity },
    },
    deliveredMass: best ? 900 : null,
    payloadAtC3: null,
    echo: {
      liveMin: best ? bestC3 : null, liveMinNearZeroC3Degenerate: false, bestPracticalNearZeroC3Degenerate: false,
      deltaKm2S2: 5, absoluteKm2S2: 25, dvBudgetMps: 1200, nDep: 731, nTof: 100, depCellDays: 7,
    },
    support: {
      boundary: undefined, filterApplied: true, hiddenWindowCount: 0, unfilteredPracticalWindowCount: 0, noSupportedWindow: false,
      allUnsupportedNoWindow: false,
      supportedLiveMin: best ? bestC3 : null, unfilteredLiveMin: 1, ...support,
    },
  };
}

const render = (m, result, tier, view, label = 'Apophis') =>
  m.renderOkRow(result, label, 'vehicle', false, () => {}, undefined, undefined, tier, false, 0, undefined, view);

// Mutants killed: C-1 shown with the filter off; singular/plural swapped; control missing.
test('filter on, one window hidden: C-1s; three hidden: C-1; each ends in the "turn off the filter" control', async () => {
  const m = await loadRenderers();
  const toggle = () => {};
  const one = render(m, okResult({ support: { hiddenWindowCount: 1, unfilteredPracticalWindowCount: 3 } }), APOPHIS_TIER, { hideUnsupported: true, onToggle: toggle });
  // C-1, names its total (S20-FRONT-C-TAIL-2026-12-06-A).
  assert.ok(textOf(one).includes(`1 of the 3 windows that qualify without the filter has its best transfer (departure date and flight time) in no window that qualifies once arrivals at or after the 2028-09-12 Earth encounter are excluded ${DASH} turn off the filter`), textOf(one));
  assert.doesNotMatch(textOf(one), /ARRIVES AT OR AFTER SUPPORTED DATE/, 'the filter-on best window is supported, so no badge');
  assert.doesNotMatch(textOf(one), /With the filter on/);
  const three = render(m, okResult({ support: { hiddenWindowCount: 3, unfilteredPracticalWindowCount: 5 } }), APOPHIS_TIER, { hideUnsupported: true, onToggle: toggle });
  assert.ok(textOf(three).includes(`3 of the 5 windows that qualify without the filter have their best transfer (departure date and flight time) in no window that qualifies once arrivals at or after the 2028-09-12 Earth encounter are excluded ${DASH} turn off the filter`), textOf(three));
  const none = render(m, okResult({ support: { hiddenWindowCount: 0 } }), APOPHIS_TIER, { hideUnsupported: true, onToggle: toggle });
  assert.doesNotMatch(textOf(none), /windows? that qualif(y|ies) without the filter (has|have) (its|their) best transfer/, 'nothing hidden, no notice');
});

// Mutant killed: an empty cell, or the usual no-practical-window copy, when no window is supported.
test('filter on, no supported window: C-2 stands in place of the best window, never an empty cell or a non-finite number', async () => {
  const m = await loadRenderers();
  const row = render(m, okResult({ best: false, support: { hiddenWindowCount: 2, noSupportedWindow: true, supportedLiveMin: null } }),
    APOPHIS_TIER, { hideUnsupported: true, onToggle: () => {} });
  const text = textOf(row);
  // C-2, Round 5 wording (S20_FRONT_C_FIX_ROUND5_2026-12-04).
  assert.ok(text.includes(`No window qualifies once arrivals at or after the 2028-09-12 Earth encounter are excluded; 2 windows qualify without the filter ${DASH} turn off the filter`), text);
  assert.doesNotMatch(text, /arrives before/, 'the old arrival-claim clause must be gone');
  assert.doesNotMatch(text, /NaN|Infinity|undefined|null/);
  assert.doesNotMatch(text, /global minimum/, 'no supported cell, so there is no floor to quote');
  const single = render(m, okResult({ best: false, support: { hiddenWindowCount: 1, noSupportedWindow: true, supportedLiveMin: null } }),
    APOPHIS_TIER, { hideUnsupported: true, onToggle: () => {} });
  assert.ok(textOf(single).includes(`No window qualifies once arrivals at or after the 2028-09-12 Earth encounter are excluded; 1 window qualifies without the filter ${DASH} turn off the filter`), textOf(single));
});

// B-1 fix (S20-FRONT-C-FIX-2026-12-03-A): a body with zero supported converged cells AND
// hiddenWindowCount 0 (there was never an unfiltered practical window to count as hidden)
// previously fell through to describeNoPracticalWindow and printed "No window at or below
// Infinity" / "...grid: NaN." with no control. Confirmed against real catalog bodies 2020
// XS and 2026 EZ2 outside this synthetic harness (see the dispatch's final report).
//
// H-4 fix (S20_FRONT_C_FIX_ROUND3_2026-12-04): the ORIGINAL version of this test used
// APOPHIS_TIER as its only fixture. Apophis's real encounter body happens to BE "Earth",
// so a regression that re-hardcoded the literal string "Earth" in place of reading
// `boundary.encounterBody` would leave this test green — it could not tell the two
// apart. The PRIMARY assertion below now uses 391508 (Venus encounter, re-verified
// above against the committed tier artifact) specifically so that a re-hardcoded
// "Earth" fails loudly; the original Apophis case is kept as a secondary check.
test('filter on, every converged cell unsupported with zero unfiltered practical windows: C-11, never NaN/Infinity, with a working filter-off control', async () => {
  const m = await loadRenderers();
  const toggle = () => {};
  const venusRow = render(
    m,
    okResult({
      best: false,
      support: {
        hiddenWindowCount: 0,
        noSupportedWindow: false,
        allUnsupportedNoWindow: true,
        supportedLiveMin: null,
      },
    }),
    VENUS_TIER,
    { hideUnsupported: true, onToggle: toggle },
  );
  const venusText = textOf(venusRow);
  // G-4 fix (S20_FRONT_C_FIX_ROUND2_2026-12-03): "at or after" (N-2), encounterBody
  // read from the boundary — PRIMARY assertion, non-Earth body (H-4 fix, see above).
  assert.ok(
    venusText.includes(`Every solvable cell in this grid arrives at or after the 2026-06-01 Venus encounter, so no supported window can be shown ${DASH}`),
    venusText,
  );
  assert.doesNotMatch(venusText, /NaN|Infinity|undefined|Earth/);
  const venusNames = buttonsIn(venusRow).map((b) => textOf(b));
  assert.ok(venusNames.includes('turn off the filter'), 'a working filter-off control, not silence');

  // Secondary check: the same path for an Earth-encounter body (Apophis), confirming
  // the fix did not special-case Venus — both read the same `boundary.encounterBody`.
  const earthRow = render(
    m,
    okResult({
      best: false,
      support: {
        hiddenWindowCount: 0,
        noSupportedWindow: false,
        allUnsupportedNoWindow: true,
        supportedLiveMin: null,
      },
    }),
    APOPHIS_TIER,
    { hideUnsupported: true, onToggle: toggle },
  );
  const earthText = textOf(earthRow);
  assert.ok(
    earthText.includes(`Every solvable cell in this grid arrives at or after the 2028-09-12 Earth encounter, so no supported window can be shown ${DASH}`),
  );
  assert.doesNotMatch(earthText, /NaN|Infinity|undefined/);
});

// Mutants killed: C-3 missing with the filter off; the existing badge and sentence changed or shown with the filter on.
test('filter off: C-3 beside the unchanged badge and sentence', async () => {
  const m = await loadRenderers();
  const unsupportedBest = okResult({ bestC3: 1, depJd: APOPHIS_ENCOUNTER_JD + 1, support: { hiddenWindowCount: 2, filterApplied: false } });
  const text = textOf(render(m, unsupportedBest, APOPHIS_TIER, { hideUnsupported: false, onToggle: () => {} }));
  assert.doesNotMatch(text, /windows? that qualif(?:y|ies) without the filter (?:has|have) (?:its|their) best transfer|No window qualifies once/, 'C-1 and C-2 belong to the filter-on state only');
  assert.match(text, /ARRIVES AT OR AFTER SUPPORTED DATE/);
  assert.match(text, /, at or after the 2028-09-12 Earth encounter\. Aster's orbit for Apophis is not supported from then on\. Not certified; kept in its place in the list but left out of the Pareto comparison\./);
  assert.ok(text.includes(`With the filter on, 2 of these windows would have their best transfer (departure date and flight time) in no qualifying window, because arrivals at or after the 2028-09-12 Earth encounter are excluded ${DASH} turn on the filter`), text);
  const one = textOf(render(m, okResult({ support: { hiddenWindowCount: 1, filterApplied: false } }), APOPHIS_TIER, { hideUnsupported: false, onToggle: () => {} }));
  assert.ok(one.includes(`With the filter on, 1 of these windows would have its best transfer (departure date and flight time) in no qualifying window, because arrivals at or after the 2028-09-12 Earth encounter are excluded ${DASH} turn on the filter`), one);
  const nothing = textOf(render(m, okResult({ support: { hiddenWindowCount: 0, filterApplied: false } }), APOPHIS_TIER, { hideUnsupported: false, onToggle: () => {} }));
  assert.doesNotMatch(nothing, /With the filter on/);
});

// Mutant killed: a notice rendered for a body with no support boundary.
test('an L2 body renders no filter notice in either state', async () => {
  const m = await loadRenderers();
  for (const hideUnsupported of [true, false]) {
    const text = textOf(render(m, okResult({ support: { hiddenWindowCount: 0, filterApplied: false } }), FK3_TIER, { hideUnsupported, onToggle: () => {} }, '2020 FK3'));
    assert.doesNotMatch(text, /windows? qualif(?:y|ies) without the filter, but|No window qualifies once|With the filter on|lowest supported/);
    assert.match(text, /global minimum/);
  }
});

// Mutants killed: C-4 shown with the filter off; C-4 not replacing the global-minimum line; C-4 with zero hidden cells.
test('C-4 replaces the global-minimum line only while the filter is on and hides at least one cell', async () => {
  const m = await loadRenderers();
  const cell = (arrival) => ({ depJD: arrival - 300, tofDays: 300, status: 'ok', selectedBranch: 0, branches: [{ c3: 2 }] });
  const withHidden = [cell(APOPHIS_ENCOUNTER_JD - 10), cell(APOPHIS_ENCOUNTER_JD + 10)];
  const on = textOf(render(m, okResult({ bestC3: 4, cells: withHidden, support: { hiddenWindowCount: 1, supportedLiveMin: 3.5 } }),
    APOPHIS_TIER, { hideUnsupported: true, onToggle: () => {} }));
  assert.match(on, /lowest supported C3 3\.50 km²\/s² \(.+\); cells arriving at or after the 2028-09-12 Earth encounter are excluded/);
  assert.doesNotMatch(on, /global minimum/);
  const off = textOf(render(m, okResult({ bestC3: 4, cells: withHidden, support: { hiddenWindowCount: 1, filterApplied: false } }),
    APOPHIS_TIER, { hideUnsupported: false, onToggle: () => {} }));
  assert.match(off, /global minimum/);
  assert.doesNotMatch(off, /lowest supported/);
  const noneHidden = textOf(render(m, okResult({ bestC3: 4, cells: [cell(APOPHIS_ENCOUNTER_JD - 10)], support: { hiddenWindowCount: 0 } }),
    APOPHIS_TIER, { hideUnsupported: true, onToggle: () => {} }));
  assert.match(noneHidden, /global minimum/);
  assert.doesNotMatch(noneHidden, /lowest supported/);
});

// Mutants killed: the control being a span; accessible name differing from the visible text; the handler not wired.
test('the control is a real button whose accessible name is its visible text and which flips the filter', async () => {
  const m = await loadRenderers();
  let toggles = 0;
  const onToggle = () => { toggles += 1; };
  const on = render(m, okResult({ support: { hiddenWindowCount: 2 } }), APOPHIS_TIER, { hideUnsupported: true, onToggle });
  const control = buttonsIn(on).find((b) => textOf(b) === 'turn off the filter');
  assert.ok(control, 'a button named "turn off the filter"');
  assert.equal(control.props.type, 'button');
  assert.equal(control.props['aria-label'], undefined, 'no aria-label overriding the visible text');
  control.props.onClick();
  assert.equal(toggles, 1);
  const off = render(m, okResult({ support: { hiddenWindowCount: 2, filterApplied: false } }), APOPHIS_TIER, { hideUnsupported: false, onToggle });
  const hide = buttonsIn(off).find((b) => textOf(b) === 'turn on the filter');
  assert.ok(hide, 'a button named "turn on the filter"');
  hide.props.onClick();
  assert.equal(toggles, 2);
});

// Mutants killed (G-5, S20_FRONT_C_FIX_ROUND2_2026-12-03): the persistent toggle
// missing entirely; rendered only when a specific notice also renders (the exact
// one-way bug the audit found — hiddenWindowCount 0, noSupportedWindow false,
// allUnsupportedNoWindow false is okResult()'s own default, so this is the real
// "nothing else renders" case); the label not reflecting current state; the button
// rendered for a body with no support boundary at all.
test('G-5 fix: a persistent filter toggle always exists for a body with a support boundary, even when no other notice renders', async () => {
  const m = await loadRenderers();
  let toggles = 0;
  const onToggle = () => { toggles += 1; };
  // The exact audit scenario: hiddenWindowCount 0, no other special state — every
  // conditional notice (hiddenNotice/shownNotice/noSupportedNotice/allUnsupportedNotice)
  // is null here, in EITHER filter state.
  const on = render(m, okResult({}), APOPHIS_TIER, { hideUnsupported: true, onToggle });
  const onText = textOf(on);
  assert.doesNotMatch(onText, /windows? qualif(?:y|ies) without the filter, but|No window qualifies once|With the filter on|arrives at or after/, 'no other notice renders in this scenario');
  const showControl = buttonsIn(on).find((b) => textOf(b) === 'show unsupported windows');
  assert.ok(showControl, 'filter on: the persistent control reads "show unsupported windows"');
  showControl.props.onClick();
  assert.equal(toggles, 1, 'the SAME control flips the filter back off');

  const off = render(m, okResult({ support: { filterApplied: false } }), APOPHIS_TIER, { hideUnsupported: false, onToggle });
  const hideControl = buttonsIn(off).find((b) => textOf(b) === 'hide unsupported windows');
  assert.ok(hideControl, 'filter off: the SAME control now reads "hide unsupported windows" — reversible both ways');
  hideControl.props.onClick();
  assert.equal(toggles, 2, 'and flips it back on');

  // No support boundary (L2): nothing to toggle, so no button.
  const l2 = render(m, okResult({}), FK3_TIER, { hideUnsupported: true, onToggle: () => {} }, '2020 FK3');
  assert.equal(buttonsIn(l2).find((b) => /unsupported windows/.test(textOf(b))), undefined, 'no boundary, no toggle');
});

// Mutant killed: the default view changing when no filter view is supplied (existing callers keep the pre-Front-C row).
test('without a filter view the row renders exactly as before, with no notice', async () => {
  const m = await loadRenderers();
  const unsupportedBest = okResult({ bestC3: 1, depJd: APOPHIS_ENCOUNTER_JD + 1, support: { hiddenWindowCount: 4 } });
  const text = textOf(render(m, unsupportedBest, APOPHIS_TIER, undefined));
  assert.match(text, /ARRIVES AT OR AFTER SUPPORTED DATE/);
  assert.doesNotMatch(text, /windows? qualif(?:y|ies) without the filter, but|No window qualifies once|With the filter on/);
});

// S20 Front C round 6 (audit F2). Mutants killed: the threshold note reverted to "own floor"
// while the filter hides solved cells; "lowest supported C3" shown with the filter off or
// with nothing hidden.
test('threshold note: "lowest supported C3" only while the filter is on and hides a solved cell', async () => {
  const m = await loadRenderers();
  const cell = (arrival) => ({ depJD: arrival - 300, tofDays: 300, status: 'ok', selectedBranch: 0, branches: [{ c3: 2 }] });
  const withHidden = [cell(APOPHIS_ENCOUNTER_JD - 10), cell(APOPHIS_ENCOUNTER_JD + 10)];
  const row = (cells, hideUnsupported) => textOf(render(m, okResult({ bestC3: 4, cells, support: { filterApplied: hideUnsupported } }),
    APOPHIS_TIER, { hideUnsupported, onToggle: () => {} }));
  const hidden = row(withHidden, true);
  assert.ok(hidden.includes("5 km²/s² above this body's lowest supported C3 of 4.00 km²/s²"), hidden);
  assert.doesNotMatch(hidden, /own floor/);
  for (const text of [row(withHidden, false), row([cell(APOPHIS_ENCOUNTER_JD - 10)], true)]) {
    assert.ok(text.includes("5 km²/s² above this body's own floor of 4.00 km²/s²"), text);
    assert.doesNotMatch(text, /lowest supported C3 of/);
  }
});

// S20 Front C round 6 (audit F3): every call site names the boundary's own encounter body.
// 391508's encounter is Venus, so a call site that passes 'Earth' cannot pass. Mutant
// killed, one per site: that site's encounterBody argument replaced with 'Earth'.
const VENUS_ENCOUNTER_JD = VENUS_TIER.encounter.jd;
const VENUS_X = 'arrivals at or after the 2026-06-01 Venus encounter';

const venusCell = (arrival) => ({ depJD: arrival - 300, tofDays: 300, status: 'ok', selectedBranch: 0, branches: [{ c3: 2 }] });
const venusCells = () => [venusCell(VENUS_ENCOUNTER_JD - 10), venusCell(VENUS_ENCOUNTER_JD + 10)];
const venusRowText = (m, result, hideUnsupported) =>
  textOf(render(m, result, VENUS_TIER, { hideUnsupported, onToggle: () => {} }, '391508'));

test('encounter body at the C-1 call site', async () => {
  const m = await loadRenderers();
  const text = venusRowText(m, okResult({ depJd: VENUS_ENCOUNTER_JD - 400, support: { hiddenWindowCount: 3, unfilteredPracticalWindowCount: 4 } }), true);
  assert.ok(text.includes(`3 of the 4 windows that qualify without the filter have their best transfer (departure date and flight time) in no window that qualifies once ${VENUS_X} are excluded ${DASH}`), text);
});

test('encounter body at the C-2 call site', async () => {
  const m = await loadRenderers();
  const text = venusRowText(m, okResult({ best: false, support: { hiddenWindowCount: 2, noSupportedWindow: true, supportedLiveMin: null } }), true);
  assert.ok(text.includes(`No window qualifies once ${VENUS_X} are excluded; 2 windows qualify without the filter ${DASH}`), text);
});

test('encounter body at the C-3 call site', async () => {
  const m = await loadRenderers();
  const text = venusRowText(m, okResult({ depJd: VENUS_ENCOUNTER_JD - 400, support: { hiddenWindowCount: 2, filterApplied: false } }), false);
  assert.ok(text.includes(`With the filter on, 2 of these windows would have their best transfer (departure date and flight time) in no qualifying window, because ${VENUS_X} are excluded ${DASH}`), text);
});

test('encounter body at the C-4 call site', async () => {
  const m = await loadRenderers();
  const text = venusRowText(m, okResult({ depJd: VENUS_ENCOUNTER_JD - 400, cells: venusCells(), support: { supportedLiveMin: 3.5 } }), true);
  assert.match(text, /lowest supported C3 3\.50 km²\/s² \(.+\); cells arriving at or after the 2026-06-01 Venus encounter are excluded/);
});

test('encounter body at the arrives-after note call site', async () => {
  const m = await loadRenderers();
  const text = venusRowText(m, okResult({ depJd: VENUS_ENCOUNTER_JD + 1, support: { filterApplied: false } }), false);
  assert.ok(text.includes(", at or after the 2026-06-01 Venus encounter. Aster's orbit for 391508 is not supported from then on."), text);
});

test('encounter body at the qualified no-window call site', async () => {
  const m = await loadRenderers();
  const text = venusRowText(m, okResult({ best: false, cells: venusCells(), support: { supportedLiveMin: 60 } }), true);
  assert.ok(text.includes('among cells arriving before the 2026-06-01 Venus encounter'), text);
});

// S20-FRONT-C-TAIL-2026-12-06-A, Step 1: C-1 names its total T (every window that qualifies
// without the filter). One test per case of the dispatch's table, rendered through the real
// row renderer. Mutants killed: T replaced by n at the call site (the first two cases lose
// "of the {T}"); the all-case and singular branches swapped or collapsed; the control missing.
const C1_REST = (x) => `best transfer (departure date and flight time) in no window that qualifies once ${x} are excluded ${DASH} turn off the filter`;
const APOPHIS_X = 'arrivals at or after the 2028-09-12 Earth encounter';
const c1Text = (m, n, total) =>
  textOf(render(m, okResult({ support: { hiddenWindowCount: n, unfilteredPracticalWindowCount: total } }), APOPHIS_TIER,
    { hideUnsupported: true, onToggle: () => {} }));

test('C-1 case n >= 2, T > n: "{n} of the {T} windows ... have their best transfer"', async () => {
  const m = await loadRenderers();
  const text = c1Text(m, 2, 16);
  assert.ok(text.includes(`2 of the 16 windows that qualify without the filter have their ${C1_REST(APOPHIS_X)}`), text);
  assert.doesNotMatch(text, /All \d+ windows|The 1 window that qualifies/);
});

test('C-1 case n = 1, T >= 2: "1 of the {T} windows ... has its best transfer"', async () => {
  const m = await loadRenderers();
  const text = c1Text(m, 1, 4);
  assert.ok(text.includes(`1 of the 4 windows that qualify without the filter has its ${C1_REST(APOPHIS_X)}`), text);
  assert.doesNotMatch(text, /All \d+ windows|The 1 window that qualifies/);
});

test('C-1 case n = T >= 2: "All {T} windows ... have their best transfer"', async () => {
  const m = await loadRenderers();
  const text = c1Text(m, 3, 3);
  assert.ok(text.includes(`All 3 windows that qualify without the filter have their ${C1_REST(APOPHIS_X)}`), text);
  assert.doesNotMatch(text, /\d+ of the \d+ windows/);
});

test('C-1 case n = T = 1: "The 1 window that qualifies ... has its best transfer"', async () => {
  const m = await loadRenderers();
  const text = c1Text(m, 1, 1);
  assert.ok(text.includes(`The 1 window that qualifies without the filter has its ${C1_REST(APOPHIS_X)}`), text);
  assert.doesNotMatch(text, /\d+ of the \d+ windows|All \d+ windows/);
});

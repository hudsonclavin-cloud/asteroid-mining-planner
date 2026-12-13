// S20 Front D, dispatch 2, step 4: compare's "Return burn" column (D-26 .. D-32).
//
// Render-level, on the tests/v2-compare-filter-ui.test.mjs pattern: compare/main.ts is compiled,
// its mount is cut off and renderOkRow, renderRefusalRow, compareTableHeaders and
// renderCompareTable are called directly. One row per return state; the D-28 note appears once on
// the page, below the table (SLICE_20_FOUNDING.md \u00a79.20 item 5.1).
// The column is appended LAST: existing compare tests index cells by position.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { before } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-compare-return-burn');
const compareSourcePath = path.join(repoRoot, 'src', 'v2', 'app', 'compare', 'main.ts');
const DASH = '\u2014';
const J2000 = 2_451_545.0;
const DAY = 86_400;

let m;
let copy;
let formatJdTdb;

before(async () => {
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
  fs.writeFileSync(emittedPath, `${emitted.slice(0, mountStart)}\nexport { renderOkRow, renderRefusalRow, compareTableHeaders, renderCompareTable };\n`);
  m = await import(`${pathToFileURL(emittedPath).href}?returnburn=${Date.now()}`);
  copy = await import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'return-leg-copy.js')).href);
  ({ formatJdTdb } = await import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'format-jd.js')).href));
});

// SS9.19 item 1: the real Earth series' last sample, through the ingest compare itself uses.
let realEarthMax;
before(async () => {
  const horizons = await import(pathToFileURL(path.join(tempOutDir, 'boundary', 'horizons.js')).href);
  const fixture = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src', 'v2', 'data', 'horizons-inner-solar-system-2026-2040.json'), 'utf8'));
  realEarthMax = horizons.ingestSlice2Fixture(fixture).earth.at(-1).state.tdbSeconds;
});

function realEarthMaxTdbSeconds() {
  assert.ok(Number.isFinite(realEarthMax), 'the real Earth series must be loaded');
  return realEarthMax;
}

/** The same paired return with the return grid's Earth maximum replaced. */
function withEarthMax(pairedReturn, earthMaxTdbSeconds) {
  return { ...pairedReturn, grid: { ...pairedReturn.grid, earthMaxTdbSeconds } };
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

/** The row's cells (td vnodes), flattened. */
function cellsOf(row) {
  return [row.props.children].flat(Infinity).filter((child) => child && child.type === 'td');
}

const tierArtifact = JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs', 'tier-sizing-per-body.json'), 'utf8'));
const APOPHIS_TIER = tierArtifact.records['99942'];

const RETURN_GRID = {
  M: 0, m1NotComputed: true, nDep: 200, nTof: 100,
  depStartJD: 2_461_300.5, depEndJD: 2_462_022.5, tofMinDays: 30, tofMaxDays: 1500,
  stayMinDays: 8, stayMaxDays: 730.5, earthMaxTdbSeconds: 0, computeMs: 1,
};
const DEPARTURE_JD = 2_461_469.5; // 2027 Mar 05 (TDB)

function computed(selection, vInf = 1.23456) {
  const departure = (DEPARTURE_JD - J2000) * DAY;
  const selected = selection.kind === 'selected';
  return {
    kind: 'computed',
    selection,
    cell: selected ? { depJD: DEPARTURE_JD, tofDays: 300, asteroidDepartureTdbSeconds: departure, earthArrivalTdbSeconds: departure + 300 * DAY } : null,
    branch: selected ? { vInfAsteroidDepartureKmps: vInf, vInfEKmps: 9.87654, M: 0, branch: 'single' } : null,
    entry: null,
    grid: RETURN_GRID,
  };
}

const SELECTED = { kind: 'selected', gridIndex: 0, cellIndex: 0, branchIndex: 0, hiddenCount: 0, earthSpanRefusedCount: 0, throughSunCount: 0 };

function okResult(pairedReturn) {
  const practical = { breadthCells: 2, breadthDays: 7, minC3: 4, cellCount: 4, tofSpanDays: 0, argmin: { depJd: 2_461_300.5, dateIso: '2026-10-01', tofDays: 232.3 } };
  return {
    ok: true,
    bodyId: 'asteroid-99942',
    grid: { cells: [], computeMs: 1 },
    segmentation: {
      components: [practical], practical: [practical],
      bestPractical: { c3: 4, argmin: practical.argmin },
      threshold: { mode: 'relative', valueKm2S2: 9 },
    },
    deliveredMass: 900,
    payloadAtC3: null,
    echo: {
      liveMin: 4, liveMinNearZeroC3Degenerate: false, bestPracticalNearZeroC3Degenerate: false,
      deltaKm2S2: 5, absoluteKm2S2: 25, dvBudgetMps: 1200, nDep: 731, nTof: 100, depCellDays: 7,
    },
    support: {
      boundary: undefined, filterApplied: true, hiddenWindowCount: 0, unfilteredPracticalWindowCount: 1, noSupportedWindow: false,
      allUnsupportedNoWindow: false, supportedLiveMin: 4, unfilteredLiveMin: 4,
    },
    ...(pairedReturn === undefined ? {} : { pairedReturn }),
  };
}

function returnCell(pairedReturn, view = { hideUnsupported: true, onToggle: () => {} }) {
  const row = m.renderOkRow(okResult(pairedReturn), 'Apophis', 'vehicle', false, () => {}, undefined, undefined, APOPHIS_TIER, false, 0, undefined, view);
  const cells = cellsOf(row);
  return { row, cells, cell: cells.at(-1) };
}

test('headers: Return burn is the last of ten columns; the D-28 note is not in the header', () => {
  const headers = m.compareTableHeaders('Falcon 9');
  assert.equal(headers.length, 10);
  const last = textOf(headers.at(-1));
  assert.ok(last.startsWith(copy.RETURN_BURN_HEADER), last);
  assert.equal(last, copy.RETURN_BURN_HEADER);
  assert.equal(textOf(headers.slice(0, -1)).includes('Return burn'), false);
  // The columns before it are unchanged, in order.
  assert.deepEqual(headers.slice(0, 3).map(textOf), ['Target', 'Fidelity tier', 'Best practical window']);
  assert.deepEqual(headers.slice(-3, -1).map(textOf), ['Size (from brightness)', 'Orbit quality']);
});

test('selected: D-27 with three significant figures and the departure date; VInfValue on the title', () => {
  const { cells, cell } = returnCell(computed(SELECTED, 1.23456));
  assert.equal(cells.length, 10);
  const dep = formatJdTdb(DEPARTURE_JD);
  assert.equal(dep, '2027 Mar 05');
  // SS9.17 item 5.4: D-27's {dep} is compare's ISO date (YYYY-MM-DD), like the outbound "departs".
  const depIso = '2027-03-05';
  assert.equal(textOf(cell), copy.returnBurnCellText('1.23', depIso));
  assert.equal(textOf(cell), `1.23 km/s asteroid-departure v\u221E \u00B7 departs 2027-03-05`);
  assert.equal(cell.props.title, '1.23 km/s (2027 Mar 05; requested grid)');
  // The asteroid-departure v-infinity, never the Earth-arrival one (9.88).
  assert.doesNotMatch(textOf(cell), /9\.88/);
  // sig3 across magnitudes.
  assert.equal(textOf(returnCell(computed(SELECTED, 12.3456)).cell), copy.returnBurnCellText('12.3', depIso));
  assert.equal(textOf(returnCell(computed(SELECTED, 0.0123456)).cell), copy.returnBurnCellText('0.0123', depIso));
});

test('selected with a non-finite v-infinity: the refusal names the return grid (SS9.17 item 5.3), never NaN', () => {
  const { cell } = returnCell(computed(SELECTED, Number.NaN));
  const expected = 'Asteroid-departure v\u221E not computed (200\u00D7100 grid \u00B7 3.6 d \u00D7 14.8 d steps)';
  assert.equal(textOf(cell), expected);
  assert.equal(cell.props.title, expected);
  assert.doesNotMatch(textOf(cell), /requested grid/);
  assert.doesNotMatch(textOf(cell), /NaN|Infinity/);
});

test('D-27 verbatim (SS9.17 item 5.4): the departure in the same ISO format as the outbound "departs" in the row', () => {
  const { row, cell } = returnCell(computed(SELECTED, 1.23456));
  assert.equal(textOf(cell), '1.23 km/s asteroid-departure v\u221E \u00B7 departs 2027-03-05');
  // The row's outbound window states its departure as YYYY-MM-DD.
  assert.match(textOf(row), /departs 2026-10-01 \u00B7/);
  assert.doesNotMatch(textOf(cell), /\d{4} [A-Z][a-z]{2} \d{2}/);
});

test('no-supported: D-29 with a working "turn off the filter" control', () => {
  let toggled = 0;
  const { cell } = returnCell(computed({ kind: 'no-supported', hiddenCount: 4, earthSpanRefusedCount: 0 }), { hideUnsupported: true, onToggle: () => { toggled += 1; } });
  assert.equal(textOf(cell), `no supported return ${DASH} turn off the filter`);
  const buttons = buttonsIn(cell);
  assert.equal(buttons.length, 1);
  assert.equal(textOf(buttons[0]), 'turn off the filter');
  buttons[0].props.onClick();
  assert.equal(toggled, 1);
});

test('all-earth-span, none-converged, not-propagatable: D-30, D-31, D-32', () => {
  assert.equal(textOf(returnCell(withEarthMax(computed({ kind: 'all-earth-span' }), realEarthMaxTdbSeconds())).cell), 'arrives after 2040-12-31 00:00 TDB');
  assert.equal(textOf(returnCell(computed({ kind: 'none-converged', earthSpanRefusedCount: 0 })).cell), 'no Lambert solution');
  assert.equal(textOf(returnCell(computed({ kind: 'not-propagatable', message: 'Orbit is not elliptical.' })).cell), 'cannot be propagated');
});

test('no outbound window, or no paired return on the result: a dash', () => {
  assert.equal(textOf(returnCell({ kind: 'no-outbound-window' }).cell), DASH);
  assert.equal(textOf(returnCell(undefined).cell), DASH);
});

test('each state has its own text (no two kinds share a mapping)', () => {
  const texts = [
    computed(SELECTED),
    computed({ kind: 'no-supported', hiddenCount: 1, earthSpanRefusedCount: 0 }),
    computed({ kind: 'all-earth-span' }),
    computed({ kind: 'none-converged', earthSpanRefusedCount: 0 }),
    computed({ kind: 'not-propagatable', message: 'x' }),
    { kind: 'no-outbound-window' },
  ].map((pairedReturn) => textOf(returnCell(pairedReturn).cell));
  assert.equal(new Set(texts).size, texts.length, texts.join(' | '));
});

test('refusal row: a dash in the return column, and the row still spans ten columns', () => {
  const row = m.renderRefusalRow(
    { ok: false, bodyId: 'asteroid-x', reason: 'no-convergence', detail: 'x' },
    'X', undefined, undefined, undefined,
  );
  const cells = cellsOf(row);
  const span = cells.reduce((sum, td) => sum + (td.props.colSpan ?? 1), 0);
  assert.equal(span, 10);
  assert.equal(textOf(cells.at(-1)), DASH);
});

test('the D-28 note appears once: below the table, never in the header or a row', () => {
  const rows = [
    returnCell(computed(SELECTED)).row,
    returnCell(computed({ kind: 'no-supported', hiddenCount: 1, earthSpanRefusedCount: 0 })).row,
    returnCell({ kind: 'no-outbound-window' }).row,
  ];
  const headersAndRows = textOf(m.compareTableHeaders('Falcon 9')) + rows.map(textOf).join('');
  assert.equal(headersAndRows.split(copy.RETURN_BURN_HEADER_NOTE).length - 1, 0);
  const page = textOf(m.renderCompareTable(m.compareTableHeaders('Falcon 9'), rows, false));
  assert.equal(page.split(copy.RETURN_BURN_HEADER_NOTE).length - 1, 1);
});

// SS9.20 items 5.1 and 5.2: the table scrolls inside its own container at narrow widths, and
// the note follows that container, so it wraps to the page instead of scrolling with the table.
test('the table sits in its own sideways-scrolling container, with D-28 after it', () => {
  const [container, note, ...rest] = m.renderCompareTable(m.compareTableHeaders('Falcon 9'), [], false);
  assert.equal(rest.length, 0);
  assert.equal(container.type, 'div');
  assert.match(container.props.style, /(^|;)overflow-x:auto(;|$)/);
  assert.match(container.props.style, /(^|;)max-width:100%(;|$)/);
  assert.equal(container.props.children.type, 'table');
  assert.equal(textOf(note), copy.RETURN_BURN_HEADER_NOTE);
  assert.ok(!textOf(container).includes(copy.RETURN_BURN_HEADER_NOTE), textOf(container));
});

// ---------------------------------------------------------------- SS9.19 item 1: {earthEnd}

test('SS9.19 item 1: D-30 states the last Earth sample, read from the grid, in TDB to the minute', () => {
  const allEarthSpan = computed({ kind: 'all-earth-span' });
  // The real series ends 2040-12-31 00:00 TDB.
  assert.equal(textOf(returnCell(withEarthMax(allEarthSpan, realEarthMaxTdbSeconds())).cell), 'arrives after 2040-12-31 00:00 TDB');
  assert.equal(copy.returnBurnAllEarthSpanText('2040-12-31 00:00 TDB'), 'arrives after 2040-12-31 00:00 TDB');
  // A synthetic series ending 2035-06-15 06:30 TDB: the cell follows the data, never a typed date.
  const days = (Date.UTC(2035, 5, 15) - Date.UTC(2000, 0, 1)) / 86_400_000;
  const synthetic = (days - 0.5) * DAY + 6 * 3_600 + 30 * 60;
  const text = textOf(returnCell(withEarthMax(allEarthSpan, synthetic)).cell);
  assert.equal(text, 'arrives after 2035-06-15 06:30 TDB');
  assert.doesNotMatch(text, /2040-12-31/);
});

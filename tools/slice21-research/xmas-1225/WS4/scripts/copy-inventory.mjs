// node copy-inventory.mjs <clone> <copy-scan.json> <out dir>
//
// WS4 step 4, the source half of the copy inventory. For every text copy-scan.mjs saw on the built pages, and for
// the source-only strings listed below (the MCP's, which no page draws), it finds:
//   - the source line: the text is split into its literal pieces (the longest run of words that occurs in a
//     non-test source line, then the same on each side of it; unicode escapes in the source are decoded first).
//     The primary line is the one holding the longest piece, or the line named by hand in PRIMARY for a text that
//     is assembled from several literals or by a formatter. The exact source line is copied into the table.
//   - every test that pins it: test lines that hold one of those literal pieces of at least three words and 14
//     characters ("literal"; backslashes of regular expressions are ignored), and test lines that name the
//     function or constant the primary line belongs to ("by name").
// Method limits, stated: a piece shared by several strings counts as a pin of each of them (over-inclusive on
// purpose: these are the tests that can fail when the wording changes); a test that pins a string only through a
// helper defined in another file, or by a regular expression that breaks the words apart, is not found.
// Control in the same run: the light-time line must be found in light-time.ts and pinned by
// tests/v2-light-time.test.mjs; a made-up sentence must find no source line and no test.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const [cloneArg, scanPath, outDirArg] = process.argv.slice(2);
const clone = path.resolve(cloneArg);
const outDir = path.resolve(outDirArg);
const scan = JSON.parse(fs.readFileSync(scanPath, 'utf8'));
const tracked = execFileSync('git', ['-C', clone, 'ls-files'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter(Boolean);
const isTest = (file) => /\.test\.(mjs|ts)$/.test(file) || file.startsWith('tests/') || file.startsWith('mcp/test/') || file.startsWith('mcp/eval/');
const sourceFiles = tracked.filter((file) => !isTest(file) && (/^src\/v2\/.*\.ts$/.test(file) || /^mcp\/src\/.*\.ts$/.test(file) || /^(index\.html|v2\/.*\.html|legacy\/.*\.(html|js))$/.test(file) || file === 'mcp/README.md'));
const testFiles = tracked.filter((file) => isTest(file) && /\.(mjs|ts|json|md)$/.test(file) && !file.startsWith('tests/fixtures/'));
const decode = (line) => line.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))).replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
const load = (files, transform) => files.map((file) => ({ file, lines: fs.readFileSync(path.join(clone, file), 'utf8').split('\n').map(transform) }));
const sources = load(sourceFiles, (line) => decode(line).replace(/\\'/g, "'"));
const tests = load(testFiles, (line) => decode(line).replace(/\\(?![nrtu])/g, ''));

// source-only strings: the MCP's "lowest C3" texts (LOCK-9 names the MCP) and its span label
const SOURCE_ONLY = [
  { groups: ['lowest'], surface: 'MCP: porkchop_scan tool description (tools/list)', text: 'Run a bounded Lambert grid and return the lowest-C3 feasible cells.' },
  { groups: ['lowest'], surface: 'MCP: porkchop_scan answer, coverage.selection_rule', text: 'lowest departure C3 among feasible cells' },
  { groups: ['lowest'], surface: 'MCP: porkchop_scan answer, coverage.selection_rule (includeIneligible:true)', text: 'lowest departure C3 among converged cells, ineligible cells included (includeIneligible:true); summary.bestCell is the best eligible cell' },
  { groups: ['lowest'], surface: 'MCP: porkchop_scan answer, assumptions', text: 'Selected Lambert branch per cell is the lowest departure C3 among converged branches for M=' },
  { groups: ['lowest'], surface: 'MCP: explain_cell answer, selectedBranchReason', text: 'lowest departure C3 among converged branches' },
  { groups: ['lowest'], surface: 'MCP: explain_cell answer, assumptions', text: 'Selected Lambert branch is the lowest departure C3 among converged branches for the requested M.' },
  { groups: ['lowest'], surface: 'MCP: README, what the cached minimum is', text: 'bestWindowEligibility' },
  { groups: ['window'], surface: 'MCP: out_of_envelope refusal for a departure outside the Earth span', text: 'committed Earth ephemeris span' },
];
const CONTROLS = [
  { kind: 'known-good', text: 'Light time from Earth: 8.3 min (1.0 AU \u00f7 c)', expectSource: 'src/v2/app/solar-system/light-time.ts', expectTest: 'tests/v2-light-time.test.mjs' },
  { kind: 'known-bad', text: 'Purple asteroids sing quietly beyond the seventh harbour wall', expectSource: null, expectTest: null },
];

// Where a text is assembled from several literals, or by a formatter, the primary source line is named here by
// hand: file and a fragment that must occur exactly once in it (the line number is then computed, never typed).
const PRIMARY = [
  { match: /^Light time from Earth: /, file: 'src/v2/app/solar-system/light-time.ts', anchor: 'text: `Light time from Earth: ' },
  { match: /^Lowest departure C3 among cells arriving before/, file: 'src/v2/porkchop/supported-filter-copy.ts', anchor: 'return `Lowest departure C3 among ${earlyArrivalCells' },
  { match: /^Facts about the cells arriving before/, file: 'src/v2/porkchop/porkchop-view.ts', anchor: 'Lowest departure C3 is not the best mission' },
  { match: /^global minimum /, file: 'src/v2/app/compare/main.ts', anchor: '`global minimum ${formatC3WithUnits(echo.liveMin)}' },
  { match: /^low C3$/, file: 'src/v2/app/design/components/StatusBadge.ts', anchor: "low_departure_c3: 'low C3'" },
  { match: /^\d{4} [A-Z][a-z]{2} \d{2} \u2192 \d{4} [A-Z][a-z]{2} \d{2}$/, file: 'src/v2/porkchop/porkchop-view.ts', anchor: '`${depStartLabel} \u2192 ${depEndLabel}`' },
  { match: /^Cached screening grid: /, file: 'src/v2/boundary/c3-grid.ts', anchor: '`Cached screening grid: ${formatC3GridSteps(grid)}; departures every' },
  { match: /^Patched-conic screen \u2014 cached departures through/, file: 'src/v2/app/catalog-list/honesty-disclosure.ts', anchor: 'cached departures through ${window.endUtc}; ' },
  { match: /^bestWindowEligibility$/, file: 'mcp/README.md', anchor: '`bestWindowEligibility`', first: true },
];

const words = (text) => text.split(/\s+/).filter(Boolean);
const MIN_PIECE_WORDS = 3;
const MIN_PIECE_CHARS = 12;
function linesWith(run, corpus) {
  const found = [];
  for (const { file, lines } of corpus) lines.forEach((line, index) => { if (line.includes(run)) found.push({ file, line: index + 1, source: line.trim() }); });
  return found;
}
/** The literal pieces a text is made of: the longest run of words found in the source, then the same on what is left of it on each side. */
function pieces(text) {
  const w = words(text);
  for (let n = Math.min(w.length, 16); n >= MIN_PIECE_WORDS; n -= 1) {
    for (let i = 0; i + n <= w.length; i += 1) {
      const run = w.slice(i, i + n).join(' ');
      if (run.length < MIN_PIECE_CHARS) continue;
      const found = linesWith(run, sources);
      if (found.length > 0) return [...pieces(w.slice(0, i).join(' ')), { run, found }, ...pieces(w.slice(i + n).join(' '))];
    }
  }
  return [];
}
function nameAt(file, lineNumber) {
  const { lines } = sources.find((entry) => entry.file === file);
  for (let i = lineNumber - 1; i >= Math.max(0, lineNumber - 80); i -= 1) {
    const match = /export (?:const|function|async function) ([A-Za-z0-9_]+)/.exec(lines[i]) ?? /^(?:const|function|async function) ([A-Za-z0-9_]+)/.exec(lines[i]);
    if (match) return match[1];
  }
  return null;
}
function locate(text) {
  const parts = pieces(text);
  let primary = null;
  let how = '';
  const override = PRIMARY.find((entry) => entry.match.test(text));
  if (override) {
    const entry = sources.find((source) => source.file === override.file);
    const at = entry ? entry.lines.map((line, index) => (line.includes(override.anchor) ? index + 1 : 0)).filter(Boolean) : [];
    if (at.length !== 1 && !(override.first && at.length > 1)) { console.error(`override anchor for ${override.match} occurs ${at.length} times in ${override.file}`); process.exit(1); }
    primary = { file: override.file, line: at[0], source: entry.lines[at[0] - 1].trim() };
    how = 'named by hand (assembled text)';
  } else if (parts.length > 0) {
    const longest = parts.reduce((a, b) => (b.run.length > a.run.length ? b : a));
    primary = longest.found[0];
    how = longest.found.length === 1 ? `longest literal piece (${words(longest.run).length} words), one source line` : `longest literal piece (${words(longest.run).length} words), ${longest.found.length} source lines hold it`;
  }
  const others = [];
  for (const part of parts) for (const hit of part.found.slice(0, 4)) {
    const where = `${hit.file}:${hit.line}`;
    if ((!primary || where !== `${primary.file}:${primary.line}`) && !others.includes(where)) others.push(where);
  }
  return { parts, primary, how, others };
}
function findPins(parts, text, name, constants = []) {
  const pins = new Map();
  // literal: a test line holds at least four consecutive words (18 characters) of one of the text's literal
  // pieces, or the whole text when it is short
  const runs = [];
  for (const part of parts) {
    const w = words(part.run);
    for (let n = w.length; n >= Math.min(4, w.length); n -= 1) {
      for (let i = 0; i + n <= w.length; i += 1) {
        const run = w.slice(i, i + n).join(' ');
        if (run.length >= 18 || (n === w.length && run.length >= 14)) runs.push(run);
      }
    }
  }
  if (text.length < 40 && !runs.includes(text)) runs.unshift(text);
  for (const { file, lines } of tests) {
    lines.forEach((line, index) => {
      const literal = runs.find((run) => line.includes(run));
      const key = `${file}:${index + 1}`;
      const constant = constants.find((candidate) => new RegExp(`\\b${candidate}\\b`).test(line));
      if (literal) pins.set(key, `literal "${literal.length > 70 ? `${literal.slice(0, 67)}...` : literal}"`);
      else if (/^\s*import\b/.test(line)) return;
      else if (name && new RegExp(`\\b${name}\\b`).test(line)) pins.set(key, `by name ${name}`);
      else if (constant) pins.set(key, `by constant ${constant} (the source line interpolates it)`);
    });
  }
  return [...pins].map(([where, how]) => ({ where, how }));
}
/** ALL_CAPS constants the source line interpolates, e.g. ${PORKCHOP_DEPARTURE_END_UTC}. */
function constantsIn(sourceLine) {
  return [...new Set([...sourceLine.matchAll(/\$\{([A-Z][A-Z0-9_]{3,})\}/g)].map((match) => match[1]))];
}

for (const control of CONTROLS) {
  const located = locate(control.text);
  const pins = findPins(located.parts, control.text, null);
  const ok = control.expectSource === null
    ? located.primary === null && pins.length === 0
    : located.primary !== null && located.primary.file === control.expectSource && pins.some((pin) => pin.where.startsWith(control.expectTest));
  console.log(`control ${control.kind}: ${ok ? 'as expected' : 'FAILED'} (source ${located.primary ? `${located.primary.file}:${located.primary.line}` : 'none'}; literal pins ${pins.length})`);
  if (!ok) process.exit(1);
}

const entries = [
  ...scan.rows.map((row) => ({ groups: row.groups, surface: null, row, text: row.text })),
  ...SOURCE_ONLY.map((entry) => ({ ...entry, row: null })),
];
const out = [];
const pinRows = [];
const pieceRows = [];
let id = 0;
for (const entry of entries) {
  id += 1;
  const key = `C${String(id).padStart(2, '0')}`;
  const located = locate(entry.text);
  const top = located.primary;
  const name = top && /\.ts$/.test(top.file) ? nameAt(top.file, top.line) : null;
  const constants = top ? constantsIn(top.source) : [];
  const pins = findPins(located.parts, entry.text, name, constants);
  for (const pin of pins) pinRows.push([key, pin.where, pin.how].join('\t'));
  for (const part of located.parts) pieceRows.push([key, words(part.run).length, part.found.slice(0, 6).map((hit) => `${hit.file}:${hit.line}`).join(' '), part.found.length, part.run].join('\t'));
  const row = entry.row;
  const literalFiles = [...new Set(pins.filter((pin) => pin.how.startsWith('literal')).map((pin) => pin.where.replace(/:\d+$/, '')))];
  const nameFiles = [...new Set(pins.filter((pin) => pin.how.startsWith('by name')).map((pin) => pin.where.replace(/:\d+$/, '')))].filter((file) => !literalFiles.includes(file));
  const constantFiles = [...new Set(pins.filter((pin) => pin.how.startsWith('by constant')).map((pin) => pin.where.replace(/:\d+$/, '')))].filter((file) => !literalFiles.includes(file) && !nameFiles.includes(file));
  out.push({
    id: key, groups: entry.groups.join('+'),
    renders: row ? `${row.states.join(' ')} | ${row.where === 'text' ? 'text of' : `${row.where} of`} ${row.path}${row.visible ? '' : ' (not visible)'}` : entry.surface,
    source: top ? `${top.file}:${top.line}` : 'NOT FOUND', source_found_by: located.how, other_source_lines: located.others.slice(0, 6).join(' '),
    in: name ?? '',
    tests_pinning_the_text: literalFiles.join(' '), tests_naming_its_function: nameFiles.join(' '), interpolated_constants: constants.join(' '), tests_naming_those_constants: constantFiles.join(' '),
    literal_pin_lines: pins.filter((pin) => pin.how.startsWith('literal')).length,
    content_width_px: row ? row.contentWidth : '', font_px: row ? row.fontPx : '', chars: entry.text.length, lines_at_382: row ? row.lines : '', chars_fit_one_line: row ? (row.charsFit ?? '') : '',
    occurrences: row ? row.occurrences : '', text: entry.text, source_line: top ? top.source : '',
  });
}
fs.mkdirSync(outDir, { recursive: true });
const cols = Object.keys(out[0]);
fs.writeFileSync(path.join(outDir, 'copy-inventory.tsv'), [cols.join('\t'), ...out.map((r) => cols.map((c) => String(r[c]).replace(/\t/g, ' ')).join('\t'))].join('\n') + '\n');
fs.writeFileSync(path.join(outDir, 'copy-inventory-pins.tsv'), ['id\ttest_file_and_line\thow'].concat(pinRows).join('\n') + '\n');
fs.writeFileSync(path.join(outDir, 'copy-inventory-pieces.tsv'), ['id\twords\tsource_lines\tsource_line_count\tliteral_piece'].concat(pieceRows).join('\n') + '\n');
const summary = { texts: out.length, fromPages: scan.rows.length, sourceOnly: SOURCE_ONLY.length, sourceNotFound: out.filter((r) => r.source === 'NOT FOUND').length,
  withNoTest: out.filter((r) => r.literal_pin_lines === 0 && r.tests_naming_its_function === '' && r.tests_naming_those_constants === '').length, withLiteralPin: out.filter((r) => r.literal_pin_lines > 0).length, sourceFiles: sourceFiles.length, testFiles: testFiles.length,
  commit: execFileSync('git', ['-C', clone, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() };
fs.writeFileSync(path.join(outDir, 'copy-inventory-summary.json'), `${JSON.stringify(summary, null, 1)}\n`);
console.log(JSON.stringify(summary));

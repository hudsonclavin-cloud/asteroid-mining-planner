// layout-compare.mjs <folder with layout-<label>.json> --out <folder>
//
// WS5: puts the per-build outputs of layout-flag-rows.mjs side by side.
//   layout-summary.tsv       one line per build and window width
//   layout-transitions.tsv   the same rows in two builds: base -> tip (what the branch changed) and
//                            tip -> each mutant (what each surviving mutant would change)
// A row is matched by its name text. Rows seen in only one build of a pair are counted, not compared.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const [folder] = process.argv.slice(2);
const outDir = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : folder;
const labels = ['base', 'tip', 'R11', 'R15', 'R17'].filter((label) => existsSync(path.join(folder, `layout-${label}.json`)));
const data = Object.fromEntries(labels.map((label) => [label, JSON.parse(readFileSync(path.join(folder, `layout-${label}.json`), 'utf8'))]));

const summary = [['build', 'window_px', 'outcome', 'list_visible', 'row_width_px', 'rows_measured', 'flagged_rows', 'flagged_not_fitting', 'unflagged_not_fitting', 'all_not_fitting',
  'flagged_overflow_px_p50', 'flagged_overflow_px_p95', 'flagged_overflow_px_max', 'flagged_second_line_lines_p50', 'flagged_second_line_lines_max', 'second_line_past_row_bottom_px_max',
  'flag_broken_between_words', 'flag_outside_row', 'flag_width_px_max', 'flag_font_px', 'known_bad_tall_line_caught', 'known_bad_wrapped_flag_caught', 'page_errors', 'browser', 'renderer'].join('\t')];
for (const label of labels) {
  for (const entry of data[label].byWidth) {
    if (entry.outcome !== 'value') { summary.push([label, entry.width, entry.outcome].join('\t')); continue; }
    const s = entry.sweep;
    summary.push([label, entry.width, entry.outcome, entry.listVisible, s.rowWidthPx.join('/'), s.rows, s.flaggedRows, s.flaggedNotFitting, s.plainNotFitting, s.flaggedNotFitting + s.plainNotFitting,
      s.flaggedOverflowPx.p50 ?? '', s.flaggedOverflowPx.p95 ?? '', s.flaggedOverflowPx.max ?? '', s.flaggedSecondLines.p50 ?? '', s.flaggedSecondLines.max ?? '', s.flaggedSecondBottomPastRowPx.max ?? '',
      s.flagBroken, s.flagOutsideRow, s.flagWidthPx.max ?? '', s.flagFontPx.join('/'), entry.knownBad.tallLineReportedNotFitting, entry.knownBad.wrappedFlagReportedBroken, entry.pageErrors.length,
      data[label].browser, data[label].renderer].join('\t'));
  }
}
writeFileSync(path.join(outDir, 'layout-summary.tsv'), `${summary.join('\n')}\n`);

const rowsOf = (label, width) => {
  const entry = data[label]?.byWidth.find((e) => e.width === width && e.outcome === 'value');
  return entry ? new Map(entry.sweepRows.map(([name, flagged, fits, overflow, lines, boxes, flagWidth]) => [name, { flagged: flagged === 1, fits: fits === 1, overflow, lines, boxes, flagWidth }])) : null;
};
const transitions = [['from', 'to', 'window_px', 'rows_in_both', 'rows_only_in_from', 'rows_only_in_to', 'fit_then_not', 'not_then_fit', 'not_fitting_in_both', 'overflow_grew', 'overflow_shrank', 'largest_overflow_growth_px',
  'of_the_rows_flagged_in_to__fit_then_not', 'of_the_rows_flagged_in_to__not_fitting_in_both', 'flag_whole_then_broken', 'flag_width_change_px_max', 'examples_fit_then_not'].join('\t')];
const pairs = [['base', 'tip'], ['tip', 'R11'], ['tip', 'R15'], ['tip', 'R17']].filter(([a, b]) => data[a] && data[b]);
const widths = [...new Set(labels.flatMap((label) => data[label].byWidth.map((e) => e.width)))];
for (const [from, to] of pairs) {
  for (const width of widths) {
    const a = rowsOf(from, width);
    const b = rowsOf(to, width);
    if (!a || !b) { transitions.push([from, to, width, 'not measured in both'].join('\t')); continue; }
    const t = { both: 0, onlyA: 0, onlyB: 0, fitNot: 0, notFit: 0, notNot: 0, grew: 0, shrank: 0, growth: 0, flaggedFitNot: 0, flaggedNotNot: 0, broken: 0, widthChange: 0, examples: [] };
    for (const [name, rowA] of a) {
      const rowB = b.get(name);
      if (!rowB) { t.onlyA += 1; continue; }
      t.both += 1;
      if (rowA.fits && !rowB.fits) { t.fitNot += 1; if (t.examples.length < 6) t.examples.push(`${name} (+${rowB.overflow - rowA.overflow} px)`); if (rowB.flagged) t.flaggedFitNot += 1; }
      if (!rowA.fits && rowB.fits) t.notFit += 1;
      if (!rowA.fits && !rowB.fits) { t.notNot += 1; if (rowB.flagged) t.flaggedNotNot += 1; }
      if (rowB.overflow > rowA.overflow) { t.grew += 1; t.growth = Math.max(t.growth, rowB.overflow - rowA.overflow); }
      if (rowB.overflow < rowA.overflow) t.shrank += 1;
      if (rowA.flagged && rowB.flagged) {
        if (rowA.boxes === 1 && rowB.boxes > 1) t.broken += 1;
        t.widthChange = Math.max(t.widthChange, Math.round((rowB.flagWidth - rowA.flagWidth) * 10) / 10);
      }
    }
    for (const name of b.keys()) if (!a.has(name)) t.onlyB += 1;
    transitions.push([from, to, width, t.both, t.onlyA, t.onlyB, t.fitNot, t.notFit, t.notNot, t.grew, t.shrank, t.growth, t.flaggedFitNot, t.flaggedNotNot, t.broken, t.widthChange, t.examples.join('; ')].join('\t'));
  }
}
writeFileSync(path.join(outDir, 'layout-transitions.tsv'), `${transitions.join('\n')}\n`);
console.log(`builds: ${labels.join(', ')}; summary lines ${summary.length - 1}; transition lines ${transitions.length - 1}`);
for (const line of transitions.slice(1)) console.log(line.split('\t').slice(0, 14).join(' | '));

// node supersede-table.mjs <out.tsv> <supersede json> [<supersede json> ...]
// One row per build and case, from the files supersede.mjs wrote. Nothing is recomputed here.
import fs from 'node:fs';
const [outFile, ...files] = process.argv.slice(2);
const cols = ['build', 'commit', 'deliberate_change', 'case', 'trials', 'settled', 'refused', 'other_result_in_document', 'other_result_at_a_frame', 'previous_grid_in_document', 'previous_grid_at_a_frame', 'previous_grid_frame_span_max_ms', 'p50_ms', 'p95_ms', 'max_ms', 'page_errors', 'file'];
const rows = [cols];
const ms = (v) => (typeof v === 'number' ? v.toFixed(1) : ''); // empty: no trial of this case reached that state
for (const file of files) {
  const run = JSON.parse(fs.readFileSync(file, 'utf8'));
  const stamp = run.run?.build ?? {};
  for (const s of run.summary) {
    rows.push([run.label, stamp.commitShort ?? 'not stamped', stamp.deliberateChange || '(none)', s.case, s.trials, s.settled, s.refused, s.other_result_in_document, s.other_result_at_a_frame, s.previous_grid_in_document, s.previous_grid_at_a_frame, ms(s.previous_grid_frame_span_max_ms), ms(s.p50_ms), ms(s.p95_ms), ms(s.max_ms), run.pageErrors.length, file.split('/').pop()]);
  }
}
fs.writeFileSync(outFile, rows.map((r) => r.join('\t')).join('\n') + '\n');
console.log(`wrote ${outFile}: ${rows.length - 1} rows`);

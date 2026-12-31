// node bounds-demo-table.mjs <out.tsv> <bounds-demo json of build 1> <bounds-demo json of build 2> ...
// One row per probe and build, from the files bounds-demo.mjs wrote. Nothing is recomputed here.
import fs from 'node:fs';
const [outFile, ...files] = process.argv.slice(2);
const rows = [['build', 'probe', 'query', 'outcome', 'plots_on_page', 'url_after', 'from_input', 'to_input', 'refusal_in_the_plots_place', 'refusal_beside_the_inputs', 'span_sentence', 'sampling_grid', 'lowest_c3_line', 'return_panel_lines', 'first_valid_date_read_from_the_page', 'last_valid_date_read_from_the_page']];
for (const file of files) {
  const run = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const [name, p] of Object.entries(run.probes)) {
    rows.push([run.label, name, p.query, p.outcome, p.plots, p.url, p.fromInput ?? '', p.toInput ?? '', p.refusedInPlaceOfThePlot.join(' | '), p.refusedBesideTheInputs.join(' | '), p.spanSentence ?? '', p.samplingGrid ?? '', (p.lowest ?? '').replace(/\s+/g, ' ').slice(0, 160), p.returnLines.join(' | ').replace(/\s+/g, ' ').slice(0, 400), run.firstValidDateReadFromThePage ?? '', run.lastValidDateReadFromThePage ?? '']);
  }
}
fs.writeFileSync(outFile, rows.map((r) => r.join('\t')).join('\n') + '\n');
console.log(`wrote ${outFile}: ${rows.length - 1} rows`);

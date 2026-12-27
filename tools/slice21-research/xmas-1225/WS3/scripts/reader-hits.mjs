// node reader-hits.mjs <repo checkout> <out.tsv>
//
// Step 1, the raw search behind the reader inventory. For each name that carries the porkchop grid's span, step or
// dates it lists every line of product source (src/, mcp/src/; tests are counted separately) where the name occurs,
// and classifies the occurrence by FORM (failure class F14): identifier, property access (.name), object key
// (name: or shorthand in an object literal), string literal ('name'), type member (name: Type; / readonly name).
// The same search is then run over tests/, src/**/*.test.mjs and mcp/test to find which tests pin each name.
// Known-good control: the name GRID_PARAMS must be found in src/v2/app/porkchop/main.ts. Known-bad control: a name
// that does not exist (GRID_PARAMZ) must give zero hits.
import fs from 'node:fs';
import path from 'node:path';

const [repoArg, outFile] = process.argv.slice(2);
const repo = path.resolve(repoArg);
const NAMES = [
  // constants and module-level values
  'GRID_PARAMS', 'PORKCHOP_DEPARTURE_START_UTC', 'PORKCHOP_DEPARTURE_END_UTC', 'PORKCHOP_DEPARTURE_SPAN_LABEL', 'PORKCHOP_GRID_LABEL',
  'PORKCHOP_C3_GRID_DESCRIPTOR', 'DEPARTURE_WINDOW_START_UTC', 'DEPARTURE_WINDOW_END_UTC', 'COMPARE_GRID', 'COMPARE_C3_GRID_DESCRIPTOR',
  'compareGridLabel', 'PHASE_C_PORKCHOP_GRID_PARAMS', 'buildPorkchopGridParams', 'N_DEP', 'N_TOF',
  // members that carry the span or the step
  'depStartJD', 'depEndJD', 'depStartJdTdb', 'depEndJdTdb', 'spanStartUtc', 'spanEndUtc', 'departureStepLabel', 'tofStepLabel',
  'departureStepDays', 'gridParams', 'gridDescriptor', 'earthSpan',
  // formatters that print the span or the step
  'formatJdC3GridLabel', 'formatRequestedC3GridLabel', 'formatGridDescriptor', 'formatGridDimensions', 'formatStepDays', 'earthSpanLabel', 'earthSpanHelp', 'acceptedUtcDateBounds',
  // controls
  'GRID_PARAMZ',
];
const walk = (dir, out = []) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|mjs|js|html|md|json)$/.test(entry.name) && fs.statSync(full).size < 2_000_000) out.push(full);
  }
  return out;
};
const isTest = (file) => /\.test\.(mjs|ts)$/.test(file) || file.includes(`${path.sep}tests${path.sep}`) || file.includes(`${path.sep}test${path.sep}`);
const files = [...walk(path.join(repo, 'src')), ...walk(path.join(repo, 'mcp', 'src')), ...walk(path.join(repo, 'mcp', 'test')), ...walk(path.join(repo, 'tests'))]
  .filter((f) => !/\.(md|json)$/.test(f) || true);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function formOf(line, name) {
  const forms = new Set();
  const n = esc(name);
  if (new RegExp(`['"\`]${n}['"\`]`).test(line)) forms.add('string literal');
  if (new RegExp(`\\.${n}\\b`).test(line)) forms.add('property access');
  if (new RegExp(`^\\s*(readonly\\s+)?${n}\\??:\\s*[A-Za-z_'"{\\[(]`).test(line) && /;\s*$/.test(line)) forms.add('type member');
  else if (new RegExp(`(^|[{,(\\s])${n}\\s*:`).test(line)) forms.add('object key');
  else if (new RegExp(`(^|[{,\\s])${n}\\s*[,}]\\s*$`).test(line) && !/import|export/.test(line)) forms.add('object key (shorthand)');
  if (forms.size === 0 || new RegExp(`(^|[^.'"\`\\w])${n}\\b(?!['"\`]|\\s*:)`).test(line)) forms.add('identifier');
  return [...forms].join(' + ');
}
const rows = [['name', 'kind', 'form', 'file', 'line', 'text'].join('\t')];
const counts = new Map();
for (const file of files) {
  const rel = path.relative(repo, file);
  if (/\.(md|json)$/.test(rel)) continue;
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  lines.forEach((text, index) => {
    for (const name of NAMES) {
      if (!new RegExp(`(^|[^\\w])${esc(name)}([^\\w]|$)`).test(text)) continue;
      const kind = isTest(file) ? 'test' : 'product';
      const form = formOf(text, name);
      rows.push([name, kind, form, rel, index + 1, text.trim().slice(0, 200)].join('\t'));
      const key = `${name}\t${kind}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  });
}
fs.writeFileSync(outFile, rows.join('\n') + '\n');
const summary = [['name', 'product_lines', 'test_lines', 'forms_in_product'].join('\t')];
for (const name of NAMES) {
  const forms = new Set(rows.slice(1).map((r) => r.split('\t')).filter((r) => r[0] === name && r[1] === 'product').flatMap((r) => r[2].split(' + ')));
  summary.push([name, counts.get(`${name}\tproduct`) ?? 0, counts.get(`${name}\ttest`) ?? 0, [...forms].sort().join(', ')].join('\t'));
}
fs.writeFileSync(outFile.replace(/\.tsv$/, '-by-name.tsv'), summary.join('\n') + '\n');
const good = rows.some((r) => r.startsWith('GRID_PARAMS\tproduct') && r.includes('src/v2/app/porkchop/main.ts'));
const bad = (counts.get('GRID_PARAMZ\tproduct') ?? 0) + (counts.get('GRID_PARAMZ\ttest') ?? 0);
console.log(`files searched ${files.length}; hit lines ${rows.length - 1}; known-good control (GRID_PARAMS in porkchop/main.ts): ${good ? 'found' : 'NOT FOUND'}; known-bad control (GRID_PARAMZ): ${bad} hits`);
console.log(summary.join('\n'));

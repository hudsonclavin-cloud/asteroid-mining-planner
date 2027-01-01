// make-summary.mjs: the table sections appended to SUMMARY.md (its first sections are written by hand).
// Reads this run, mutants-1210 and night-1209/w3; writes summary-data.md and survivors-1230.csv. Run from the worktree root.
import fs from 'node:fs';
import path from 'node:path';

const out = 'tools/slice21-research/mutants-1230';
const d10 = 'tools/slice21-research/mutants-1210';
const d09 = 'tools/slice20-research/night-1209/w3/raw';
const readNd = (p) => fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const run = (dir, n) => Array.from({ length: n }, (_, k) => readNd(path.join(dir, `results-w${k}.ndjson`))).flat();
const now = run(out, 2);
const r10 = run(d10, 4);
const r09 = run(d09, 4);
const input = JSON.parse(fs.readFileSync(`${out}/S21_MUTANTS_REMAINING_2026-12-30.json`, 'utf8'));
const all = JSON.parse(fs.readFileSync(`${d10}/mutants-all.json`, 'utf8')).mutants;
const byId = new Map(all.map((m) => [m.id, m]));
for (const m of input.mutants) byId.set(m.id, m); // current place and text for the 143

const combinedMap = new Map();
for (const [label, rows] of [['12-09', r09], ['12-10', r10], ['12-30', now]]) {
  for (const r of rows) combinedMap.set(r.id, { ...r, run: label });
}
const combined = [...combinedMap.values()];

const OUT = ['killed', 'survived', 'timeout', 'error', 'not-executed-by-any-test', 'no-test-imports-module'];
const base = (id) => path.basename(id.split('#')[0]);
const meta = (r) => byId.get(r.id) ?? { file: r.id.split('#')[0], operator: '?' };
function table(rows, title, label, key) {
  const used = OUT.filter((o) => rows.some((r) => r.outcome === o));
  const groups = [...new Set(rows.map(key))].sort();
  let s = `### ${title}\n\n| ${label} | run | ${used.join(' | ')} | killed by compiler | killed by test |\n|${'---|'.repeat(used.length + 4)}\n`;
  const line = (name, rs) => `| ${name} | ${rs.length} | ${used.map((o) => rs.filter((r) => r.outcome === o).length).join(' | ')} | `
    + `${rs.filter((r) => r.killKind === 'compile').length} | ${rs.filter((r) => r.killKind === 'test').length} |\n`;
  for (const g of groups) s += line(g, rows.filter((r) => key(r) === g));
  return `${s}${line('**total**', rows)}\n`;
}
const byFile = (r) => base(r.id);
const byOp = (r) => meta(r).operator;

let md = '## Outcomes\n\n';
md += table(now, 'This run alone (143 mutants at `7d844e3`), by file', 'file', byFile);
md += table(now, 'This run alone, by operator', 'operator', byOp);
md += table(combined, `2026-12-09, 2026-12-10 and this run together (${combined.length} ids; the latest result of an id counts), by file`, 'file', byFile);
md += table(combined, 'Together, by operator', 'operator', byOp);

// Argument swaps longer than 200 characters were applied with a cut replacement: their compiler "kill" measured nothing.
const cut = (r) => { const m = meta(r); return m.operator === 'argument-swap' && m.end - m.start > 200; };
const invalid = combined.filter((r) => cut(r) && r.outcome === 'killed' && r.killKind === 'compile');
const invalidBy = {};
for (const r of invalid) invalidBy[`${base(r.id)} (${r.run})`] = (invalidBy[`${base(r.id)} (${r.run})`] ?? 0) + 1;
md += `### Compiler kills that measured nothing (cut replacement)\n\n${invalid.length} of the combined "killed" results are argument swaps longer than 200 characters, applied cut: `
  + `${Object.entries(invalidBy).map(([k, v]) => `${k} ${v}`).join(', ')}.\n\n${invalid.map((r) => `\`${base(r.id)}#${r.id.split('#')[1]}\``).join(' ')}\n\n`;

const survivors = now.filter((r) => r.outcome === 'survived')
  .sort((a, b) => meta(a).file.localeCompare(meta(b).file) || meta(a).line - meta(b).line);
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').slice(0, 200);
md += `## Every survivor of this run (${survivors.length})\n\nLine numbers are at \`7d844e3\` (the two files are unchanged since \`eba8f36\`). "tests" = test files that executed the function, all of which passed.\n\n`
  + '| id | line | operator | function | original line | changed line | tests |\n|---|---|---|---|---|---|---|\n';
const csv = ['id,file,function,operator,line,testsRun,originalLine,mutatedLine'];
for (const r of survivors) {
  const m = meta(r);
  md += `| \`${base(r.id)}#${r.id.split('#')[1]}\` | ${m.line} | ${m.operator} | ${m.function} | \`${esc(m.originalLine)}\` | \`${esc(m.mutatedLine)}\` | ${r.testsRun.length} |\n`;
  csv.push([r.id, m.file, m.function, m.operator, m.line, r.testsRun.length, m.originalLine, m.mutatedLine].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
}

const killers = {};
for (const r of now.filter((x) => x.outcome === 'killed')) killers[`${r.killedBy} (${r.killKind})`] = (killers[`${r.killedBy} (${r.killKind})`] ?? 0) + 1;
md += `\n## Which test file killed (this run)\n\n| test file (kind) | kills |\n|---|---|\n${Object.entries(killers).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`).join('\n')}\n`;

fs.writeFileSync(`${out}/summary-data.md`, md);
fs.writeFileSync(`${out}/survivors-1230.csv`, `${csv.join('\n')}\n`);
console.log(JSON.stringify({ now: now.length, r10: r10.length, r09: r09.length, combined: combined.length, survivors: survivors.length, invalid: invalid.length }));

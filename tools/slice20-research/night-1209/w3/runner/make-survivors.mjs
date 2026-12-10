// night-1209 W3: builds SURVIVORS.md. Usage: node make-survivors.mjs <scratch out dir> <w3 dir> <entries.json>
import fs from 'node:fs';
import path from 'node:path';
const [dir, w3, entriesPath] = process.argv.slice(2);
const V = 'src/v2/porkchop/';
const full = (s) => (s.includes('return-leg-panel') ? `src/v2/app/porkchop/${s.split('#')[0]}#${s.split('#')[1]}` : `${V}${s}`);
const mutants = new Map([...JSON.parse(fs.readFileSync(path.join(dir, 'mutants-lr3.json'), 'utf8')).mutants, ...JSON.parse(fs.readFileSync(path.join(dir, 'mutants-text.json'), 'utf8')).mutants].map((m) => [m.id, m]));
const res = new Map();
for (const f of fs.readdirSync(dir).filter((f) => /^results-w\d\.ndjson$/.test(f))) for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(Boolean)) { try { const r = JSON.parse(l); res.set(r.id, r); } catch { /* torn */ } }
const outcome = (id) => { const r = res.get(id); if (!r) return 'not run'; return r.outcome === 'killed' ? `killed by ${r.killedBy.split('/').pop()}${r.killKind === 'compile' ? ' (compile)' : ''}` : r.outcome; };
const entries = JSON.parse(fs.readFileSync(entriesPath, 'utf8'));
const short = (id) => id.replace('src/v2/porkchop/', '').replace('src/v2/app/porkchop/', '');
const code = (s) => '`' + String(s).replace(/`/g, "'") + '`';
const rows = [...res.values()].map((r) => ({ ...mutants.get(r.id), ...r }));
const files = [...new Set([...mutants.values()].map((m) => m.file))].sort();
let md = '';
md += `# W3: mutation survivors on current main (65aef1b), six files\n\n`;
md += `LEADS-grade until Nova reviews. A survivor is a place where every test that executes that code still passes with the change in; it is a lead to a test gap, not a proven defect, and some survivors are equivalent mutants. Ids are \`<file>#<id>\` in \`w3-mutation.json\`; line numbers are at 65aef1b.\n\n`;
md += `## What ran, and what did not\n\n`;
md += `- Runner: burn-1205 W5 \`mutate-win.mjs\` (LR3 mutate.mjs plus its five Windows/coverage fixes; it is on branch research/s20-burn-1205, not on main) with two further changes, see \`runner/mutate-win.mjs\` header. Operators: LR3's plus the burn's text-blank set (\`runner/enumerate-text.mjs\`).\n`;
md += `- Four throwaway clones of 65aef1b under %TEMP%, remotes removed; baseline 138/138 test files passing in each clone (\`raw/baseline0..3.json\`). Control: mutant \`porkchop-view.ts#185\` (\`cells[depIndex * nTof + tofIndex]\` with + changed to -, the equivalent of the burn's #1604, killed by v2-porkchop-honesty in the burn) was killed by v2-porkchop-honesty.test.mjs in clone c0 (\`raw/control-c0.ndjson\`). All four clones had a clean \`git status\` after the runs.\n`;
md += `- **Time-boxed sample, not the full set.** 1044 mutants were enumerated (967 LR3-operator, 77 text-blank). A surviving porkchop-view mutant runs four tests (about 450 s); the full set would have taken roughly 28 hours on four workers. ${rows.length} mutants were run. The order (\`raw/order-tiered.json\`) is TIERED, not a pure seeded shuffle: tier A = 15 equivalents of the burn's 15; tier B = 114 text-blank and guard-removal mutants (seed 20261209); tier C = 915 others (seed 20261209). Survivor counts below are therefore for a value-targeted sample, and per-file survival rates must not be read as unbiased.\n`;
md += `- Out of scope but relevant: the date formatter (burn entry 12) now lives in \`src/v2/porkchop/format-jd.ts\`, which is not one of the six files; it was not mutated.\n\n`;
md += `## Outcomes per file\n\n| File | enumerated | run | killed | survived | text-blank run / survived |\n|---|---|---|---|---|---|\n`;
for (const f of files) {
  const all = [...mutants.values()].filter((m) => m.file === f).length; const rs = rows.filter((r) => r.file === f);
  const t = rs.filter((r) => r.operator === 'text-blank');
  md += `| ${short(f)} | ${all} | ${rs.length} | ${rs.filter((r) => r.outcome === 'killed' || r.outcome === 'timeout').length} | ${rs.filter((r) => r.outcome === 'survived').length} | ${t.length} / ${t.filter((r) => r.outcome === 'survived').length} |\n`;
}
md += `\nAny other outcome (not-executed, no-importer, error, timeout): ${rows.filter((r) => !['killed', 'survived'].includes(r.outcome)).length}.\n\n`;
md += `## The 15 most worth killing\n\nOrder: refusal and honesty states, then counts and field mapping, then user-visible text, then lifecycle. Each entry is one root cause; siblings are listed with their outcomes.\n\n`;
entries.forEach((e, i) => {
  const ids = e.ids.map(full);
  const primary = mutants.get(ids[0]);
  md += `### ${i + 1}. ${e.title}\n\n`;
  md += `- Mutants: ${ids.map((id) => `${code(short(id))} (${outcome(id)})`).join(', ')}\n`;
  if (primary) {
    md += `- Where: ${code(short(primary.file))} line ${primary.line}, function ${code(primary.function)}, operator ${primary.operator}\n`;
    const plus = primary.mutatedLine.startsWith('(multi-line') ? '(the whole statement is replaced by `;`: the guard and its body are removed)' : primary.mutatedLine;
    md += `- Diff (primary):\n\n\`\`\`diff\n- ${primary.originalLine}\n+ ${plus}\n\`\`\`\n\n`;
  }
  md += `- Why it matters: ${e.why}\n`;
  md += `- Test that would kill it: ${e.sketch}\n\n`;
});
md += `## Comparison with the burn's 15 (\`research/s20-burn-1205\` w5/SURVIVORS.md, at 1c51e93)\n\nMatched by operator and source line text, because Front C and D moved the code (the burn's ids no longer exist).\n\n| Burn # | Burn mutant | Now (id: outcome) |\n|---|---|---|\n`;
const burn = [
  ['1', 'support-boundary disclosure text blanked', ['text7', 'text8', 'text6']],
  ['2', 'de-emphasis guard removed', ['520']],
  ['3', '(unsupported region) blanked', ['text50', 'text51']],
  ['4', 'non-elliptical refusal guard removed', ['457']],
  ['5', 'RED Dogleg advisory blanked', ['text62']],
  ['6', 'M=1 dot guard removed', ['561']],
  ['7', 'family label in C3 readouts blanked', ['text15', 'text17']],
  ['8', 'Screening estimate disclaimer blanked', ['text60']],
  ['9', 'Lowest C3 is not the best mission blanked', ['text44']],
  ['10', 'No solvable cells blanked', ['text46']],
  ['11', 'pinned arrivalJD depJD - tofDays', ['242', '243']],
  ['12', 'displayed dates shifted (jdTdb + 0.5)', null],
  ['13', 'DLA contour sign lost', ['162']],
  ['14', 'hover readout "Solver status: " blanked', ['text32']],
  ['15', 'family option labels blanked', ['text0', 'text1', 'text2']],
];
for (const [n, label, cur] of burn) {
  md += `| ${n} | ${label} | ${cur ? cur.map((c) => `${c}: ${outcome(V + 'porkchop-view.ts#' + c)}`).join('; ') : 'NOT RUN: code moved to format-jd.ts, outside the six files'} |\n`;
}
const nowKilled = burn.filter(([, , cur]) => cur && cur.every((c) => /^killed/.test(outcome(V + 'porkchop-view.ts#' + c)))).map(([n]) => n);
md += `\nBurn entries whose current equivalents are ALL killed: ${nowKilled.join(', ') || 'none'}. Entries with at least one surviving or unrun equivalent remain open.\n\n`;
md += `## Next in line (not in the 15)\n\nFamily option labels (text0-2, lines 56-58), hover readout labels (text31-35, lines 1418-1424), pinned readout row labels (text54-58, 1549-1570), 'Grid extremes' / 'Pinned cell' headings (text43, text52), the validated-target guard (#738, line 1364), buildPinnedReadout guard (#241, line 378), and the M-family explainer sentences (text21, text23, text26). Pixel-level survivors (marker offsets, stroke widths, tooltip clamping, contour interpolation guards at lines 559-625) are low value.\n\n`;
md += `## All survivors in the sample\n\nSee \`survivors.csv\` (id, file, function, operator, line, outcome, tests executing, tests run, original line, mutated line). Raw NDJSON: \`raw/results-w0..3.ndjson\`.\n`;
fs.writeFileSync(path.join(w3, 'SURVIVORS.md'), md);
console.log(md.length, rows.length);

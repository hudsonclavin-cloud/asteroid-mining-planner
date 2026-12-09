// night-1209 W3 summary. Usage: node summarize-w3.mjs <scratch out dir> <w3 dir>
// Joins results-*.ndjson with the enumerated mutants; writes w3-mutation.json (rows), survivors.csv, and prints per-file counts.
import fs from 'node:fs';
import path from 'node:path';
const [dir, outDir] = process.argv.slice(2);
const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const lines = (f) => fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const mutants = new Map([...read('mutants-lr3.json').mutants, ...read('mutants-text.json').mutants].map((m) => [m.id, m]));
const results = new Map();
for (const f of fs.readdirSync(dir).filter((f) => /^results.*\.ndjson$/.test(f))) for (const r of lines(f)) if (!results.has(r.id) || r.outcome !== 'error') results.set(r.id, r);
const set = (op) => (op === 'text-blank' ? 'text' : 'lr3');
const isKill = (o) => o === 'killed' || o === 'timeout';
const rows = [...results.values()].map((r) => ({ ...mutants.get(r.id), ...r }));
const files = [...new Set([...mutants.values()].map((m) => m.file))].sort();
const table = {};
for (const f of files) {
  const all = [...mutants.values()].filter((m) => m.file === f);
  const rs = rows.filter((r) => r.file === f);
  const c = (p) => rs.filter(p).length;
  table[f] = { enumerated: all.length, run: rs.length,
    killed: c((r) => r.outcome === 'killed'), timeout: c((r) => r.outcome === 'timeout'), survived: c((r) => r.outcome === 'survived'),
    notExecuted: c((r) => r.outcome === 'not-executed-by-any-test'), noImporter: c((r) => r.outcome === 'no-test-imports-module'), error: c((r) => r.outcome === 'error'),
    lr3Run: c((r) => set(r.operator) === 'lr3'), textRun: c((r) => set(r.operator) === 'text'),
    textSurvived: c((r) => set(r.operator) === 'text' && r.outcome === 'survived') };
}
const out = rows.map(({ id, file, function: fn, exported, operator, scope, line, column, original, replacement, originalLine, mutatedLine, outcome, killKind, killedBy, testsRun, testsExecuting, testsImporting, ms }) =>
  ({ id, file, function: fn, exported, operator, scope, line, column, original, replacement, originalLine, mutatedLine, outcome, killKind, killedBy, testsRun, testsExecuting, testsImporting, ms })).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column);
fs.writeFileSync(path.join(outDir, 'w3-mutation.json'), JSON.stringify({ generatedUtc: new Date().toISOString(), node: process.version, commitUnderTest: '65aef1b459febe6e4d6abbc8ea653398cdfe65df', table, rows: out }, null, 1) + '\n');
const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
const csv = ['id,file,function,operator,line,outcome,testsExecuting,testsRun,originalLine,mutatedLine'];
for (const r of out.filter((r) => !isKill(r.outcome))) csv.push([r.id, r.file, r.function, r.operator, r.line, r.outcome, r.testsExecuting, (r.testsRun ?? []).length, q(r.originalLine), q(r.mutatedLine)].join(','));
fs.writeFileSync(path.join(outDir, 'survivors.csv'), csv.join('\n') + '\n');
console.log(JSON.stringify(table, null, 1));

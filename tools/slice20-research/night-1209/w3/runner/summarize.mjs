// W5 summary: joins the scratch results (LR3 operators + text-blank extension) with the enumerated mutants,
// counts outcomes, compares with LR3's committed porkchop-view outcomes, and writes w5/w5-mutation.json and
// w5/survivors.csv. Usage: node w5/summarize.mjs <scratch lr3 dir>
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = process.argv[2];
const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const lines = (f) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : []);
const VIEW = 'src/v2/porkchop/porkchop-view.ts';
const mutants = new Map([...read('mutants.json').mutants.filter((m) => m.file === VIEW), ...(fs.existsSync(path.join(dir, 'mutants-text.json')) ? read('mutants-text.json').mutants : [])].map((m) => [m.id, m]));
const results = [];
for (const f of fs.readdirSync(dir).filter((f) => /^results-(w\d|text-\w+)\.ndjson$/.test(f))) for (const r of lines(f)) results.push(r);
const byId = new Map(results.map((r) => [r.id, r]));
const rows = [...byId.values()].map((r) => ({ ...mutants.get(r.id), ...r }));
const set = (op) => (op === 'text-blank' ? 'text' : 'lr3');
function counts(list) {
  const c = {};
  for (const r of list) { const k = r.outcome + (r.killKind ? `:${r.killKind}` : ''); c[k] = (c[k] ?? 0) + 1; }
  return c;
}
// LR3 comparison: match on operator + line + original + mutated line (ids differ between enumerations)
const lr3 = JSON.parse(fs.readFileSync(path.join(here, '../../longrun/lr3-mutation/lr3-mutation.json'), 'utf8')).mutants.filter((m) => m.file === 'porkchop/porkchop-view.ts' || m.file === VIEW);
const key = (m) => `${m.operator}|${m.originalLine}|${m.mutatedLine}`;
const lr3ByKey = new Map();
for (const m of lr3) { const k = key(m); if (!lr3ByKey.has(k)) lr3ByKey.set(k, []); lr3ByKey.get(k).push(m); }
const cmp = { matched: 0, lr3SurvivedNowKilled: 0, lr3SurvivedNowKilledBy: {}, lr3KilledNowSurvived: 0, bothSurvived: 0, bothKilled: 0 };
const isKill = (o) => o === 'killed' || o === 'timeout';
for (const r of rows.filter((r) => set(r.operator) === 'lr3')) {
  const cands = lr3ByKey.get(key(r)); if (!cands || cands.length !== 1) continue;
  const l = cands[0]; cmp.matched++;
  if (!isKill(l.outcome) && isKill(r.outcome)) { cmp.lr3SurvivedNowKilled++; cmp.lr3SurvivedNowKilledBy[r.killedBy] = (cmp.lr3SurvivedNowKilledBy[r.killedBy] ?? 0) + 1; }
  else if (isKill(l.outcome) && !isKill(r.outcome)) cmp.lr3KilledNowSurvived++;
  else if (isKill(l.outcome)) cmp.bothKilled++; else cmp.bothSurvived++;
}
const git = (c) => { try { return execSync(c, { encoding: 'utf8' }).trim(); } catch { return null; } };
const out = {
  generatedUtc: new Date().toISOString(), node: process.version, host: 'hudso laptop win32',
  commitUnderTest: '1c51e93e45232affc0f7ad6ec76a2088c5fdc6cd', worktreeHead: git('git rev-parse HEAD'),
  file: VIEW, runner: 'w5/mutate-win.mjs (copy of LR3 mutate.mjs with Windows fixes W1-W4 and the query-string fix W5)',
  enumerated: { lr3Operators: [...mutants.values()].filter((m) => set(m.operator) === 'lr3').length, textBlank: [...mutants.values()].filter((m) => set(m.operator) === 'text').length },
  run: { lr3Operators: rows.filter((r) => set(r.operator) === 'lr3').length, textBlank: rows.filter((r) => set(r.operator) === 'text').length },
  outcomes: { lr3Operators: counts(rows.filter((r) => set(r.operator) === 'lr3')), textBlank: counts(rows.filter((r) => set(r.operator) === 'text')) },
  byFunction: Object.fromEntries([...new Set(rows.map((r) => r.function))].sort().map((fn) => [fn, counts(rows.filter((r) => r.function === fn))])),
  comparisonWithLr3: cmp,
  rows: rows.map(({ id, function: fn, operator, scope, line, column, originalLine, mutatedLine, outcome, killKind, killedBy, testsRun, testsExecuting, testsImporting, ms, allImporters }) =>
    ({ id, function: fn, operator, scope, line, column, originalLine, mutatedLine, outcome, killKind, killedBy, testsRun, testsExecuting, testsImporting, ms, allImporters })).sort((a, b) => a.line - b.line || a.column - b.column),
};
fs.writeFileSync(path.join(here, 'w5-mutation.json'), JSON.stringify(out, null, 1) + '\n');
const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
const csv = ['id,function,operator,line,outcome,testsRun,originalLine,mutatedLine'];
for (const r of out.rows.filter((r) => !isKill(r.outcome))) csv.push([r.id, r.function, r.operator, r.line, r.outcome, (r.testsRun ?? []).length, q(r.originalLine), q(r.mutatedLine)].join(','));
fs.writeFileSync(path.join(here, 'survivors.csv'), csv.join('\n') + '\n');
console.log(JSON.stringify({ enumerated: out.enumerated, run: out.run, outcomes: out.outcomes, comparisonWithLr3: cmp }, null, 1));

// S21 mutants-1210: data sections of SUMMARY.md (tables only; the judgement section is written by hand).
// Reads results-w0..3.ndjson (this run), ../../slice20-research/night-1209/w3/raw/results-w0..3.ndjson (last night),
// mutants-all.json and order-1210.json; writes summary-data.md and survivors-1210.csv in this folder.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const prev = path.join(dir, '..', '..', 'slice20-research', 'night-1209', 'w3', 'raw');
const readNd = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);
const now = [0, 1, 2, 3].flatMap((k) => readNd(path.join(dir, `results-w${k}.ndjson`)));
const last = [0, 1, 2, 3].flatMap((k) => readNd(path.join(prev, `results-w${k}.ndjson`)));
const byId = new Map(JSON.parse(fs.readFileSync(path.join(dir, 'mutants-all.json'), 'utf8')).mutants.map((m) => [m.id, m]));
const order = JSON.parse(fs.readFileSync(path.join(dir, 'order-1210.json'), 'utf8'));
const FILES = ['paired-return-controller.ts', 'return-cell-counts.ts', 'return-grid-export.ts', 'porkchop-view.ts', 'return-leg-panel.ts', 'paired-return-view.ts'];
const OUT = ['killed', 'survived', 'timeout', 'error', 'not-executed-by-any-test', 'no-test-imports-module'];
const base = (id) => path.basename(id.split('#')[0]);
function table(rows, title) {
  const t = {}; for (const f of FILES) t[f] = Object.fromEntries(OUT.map((o) => [o, 0]));
  for (const r of rows) { const f = base(r.id); t[f] ??= Object.fromEntries(OUT.map((o) => [o, 0])); t[f][r.outcome] = (t[f][r.outcome] ?? 0) + 1; }
  const used = OUT.filter((o) => rows.some((r) => r.outcome === o));
  let s = `### ${title}\n\n| file | run | ${used.join(' | ')} |\n|---|---|${used.map(() => '---').join('|')}|\n`;
  const tot = Object.fromEntries(used.map((o) => [o, 0])); let all = 0;
  for (const [f, c] of Object.entries(t)) {
    const n = used.reduce((a, o) => a + c[o], 0); if (!n) continue; all += n;
    for (const o of used) tot[o] += c[o];
    s += `| ${f} | ${n} | ${used.map((o) => c[o]).join(' | ')} |\n`;
  }
  return s + `| **total** | **${all}** | ${used.map((o) => `**${tot[o]}**`).join(' | ')} |\n`;
}
const nowIds = new Set(now.map((r) => r.id));
const combined = [...last.filter((r) => !nowIds.has(r.id)), ...now];
let md = '## Outcomes\n\n' + table(now, 'This run (2026-12-10, `main` 1ab8a4f)') + '\n' + table(combined, 'This run plus 2026-12-09 (65aef1b), all 1,044 enumerated ids') + '\n';
const surv = now.filter((r) => r.outcome === 'survived').sort((a, b) => a.position - b.position);
md += `## Every survivor of this run (${surv.length})\n\nLine numbers are at 1ab8a4f (identical to 65aef1b for these five files). "tests run" = the tests that executed the mutated function (all passed).\n\n| id | file | line | operator | mutated line | tests run |\n|---|---|---|---|---|---|\n`;
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').slice(0, 140);
const csv = ['id,file,function,operator,line,testsRun,originalLine,mutatedLine'];
for (const r of surv) {
  const m = byId.get(r.id);
  md += `| \`${base(r.id)}#${r.id.split('#')[1]}\` | ${base(r.id)} | ${m.line} | ${m.operator} | \`${esc(m.mutatedLine)}\` | ${r.testsRun.length} |\n`;
  csv.push([r.id, m.file, m.function, m.operator, m.line, r.testsRun.length, m.originalLine, m.mutatedLine].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
}
const ms = now.map((r) => r.ms).filter((x) => typeof x === 'number').sort((a, b) => a - b);
const q = (p) => ms[Math.min(ms.length - 1, Math.floor(p * ms.length))];
const byOut = (o) => { const a = now.filter((r) => r.outcome === o).map((r) => r.ms).sort((x, y) => x - y); return a.length ? `${a.length}: median ${Math.round(a[Math.floor(a.length / 2)] / 1000)} s, max ${Math.round(a[a.length - 1] / 1000)} s` : '0'; };
md += `\n## Per-mutant time (this run, ${ms.length} mutants)\n\nmin ${Math.round(ms[0] / 1000)} s · p10 ${Math.round(q(0.1) / 1000)} s · median ${Math.round(q(0.5) / 1000)} s · p90 ${Math.round(q(0.9) / 1000)} s · max ${Math.round(ms[ms.length - 1] / 1000)} s · total ${Math.round(ms.reduce((a, b) => a + b, 0) / 3600000 * 10) / 10} worker-hours.\nKilled ${byOut('killed')}; survived ${byOut('survived')}; timeout ${byOut('timeout')}.\n`;
const remaining = order.filter((id) => !nowIds.has(id));
const remBy = {}; for (const id of remaining) remBy[base(id)] = (remBy[base(id)] ?? 0) + 1;
md += `\n## Remaining\n\n${remaining.length} of the 878 were not run: ${Object.entries(remBy).map(([f, n]) => `${f} ${n}`).join(', ') || 'none'}.\n`;
fs.writeFileSync(path.join(dir, 'summary-data.md'), md);
fs.writeFileSync(path.join(dir, 'survivors-1210.csv'), csv.join('\n') + '\n');
console.log(JSON.stringify({ now: now.length, survivors: surv.length, remaining: remaining.length, remBy }));

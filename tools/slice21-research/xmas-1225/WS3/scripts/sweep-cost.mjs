// node sweep-cost.mjs <sweep-read.json> <out.tsv>
// "At a fixed cell count every span costs about what today's page costs": the time each swept page took from
// navigation to settled labels (its load, its 200 x 100 two-family compute and the reader's 1.2 s quiet period),
// by range. CLOUD-RELATIVE: it compares ranges with each other on one host; it is not a visitor's time.
import fs from 'node:fs';
const [readFile, outFile] = process.argv.slice(2);
const read = JSON.parse(fs.readFileSync(readFile, 'utf8'));
const q = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
const by = new Map();
for (const page of read.pages) { if (!by.has(page.range)) by.set(page.range, []); by.get(page.range).push(page); }
const rows = [['range', 'pages', 'settled', 'not_settled', 'settle_ms_p50', 'settle_ms_p95', 'settle_ms_max', 'build_commit', 'label']];
for (const [range, pages] of by) {
  const ms = pages.filter((p) => p.outcome === 'settled').map((p) => p.settleMs).sort((a, b) => a - b);
  rows.push([range, pages.length, ms.length, pages.length - ms.length, q(ms, 0.5), q(ms, 0.95), ms[ms.length - 1], read.run?.build?.commitShort ?? 'not stamped', 'CLOUD-RELATIVE']);
}
fs.writeFileSync(outFile, rows.map((r) => r.join('\t')).join('\n') + '\n');
console.log(rows.map((r) => r.join('  ')).join('\n'));

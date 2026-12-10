// S21 mutants-1210: compact per-worker status for LOG.md (reads results-w0..3.ndjson in this folder).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const total = JSON.parse(fs.readFileSync(path.join(dir, 'order-1210.json'), 'utf8')).length;
const outcomes = {}; const perWorker = []; let mismatch = 0; const byFile = {};
for (let k = 0; k < 4; k += 1) {
  const p = path.join(dir, `results-w${k}.ndjson`);
  let n = 0;
  if (fs.existsSync(p)) {
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      if (!line) continue;
      let r; try { r = JSON.parse(line); } catch { continue; }
      n += 1;
      outcomes[r.outcome] = (outcomes[r.outcome] ?? 0) + 1;
      if (r.detail === 'source text does not match the enumerated mutant') mismatch += 1;
      const f = path.basename(r.id.split('#')[0]);
      byFile[f] ??= {}; byFile[f][r.outcome] = (byFile[f][r.outcome] ?? 0) + 1;
    }
  }
  perWorker.push(n);
}
const done = perWorker.reduce((a, b) => a + b, 0);
console.log(JSON.stringify({ perWorker, done, remaining: total - done, outcomes, sourceMismatch: mismatch, byFile }));

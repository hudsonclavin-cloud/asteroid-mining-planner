// W5 run order: every mutant in src/v2/porkchop/porkchop-view.ts, seeded shuffle (20261205), so a partial
// run is an unbiased sample. Usage: node w5/order.mjs <mutants.json> <order.json>
import fs from 'node:fs';
import { mulberry32 } from '../lib/aster.mjs';
const [inp, out] = process.argv.slice(2);
const ids = JSON.parse(fs.readFileSync(inp, 'utf8')).mutants.filter((m) => m.file === 'src/v2/porkchop/porkchop-view.ts').map((m) => m.id).sort();
const r = mulberry32(20261205);
for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
fs.writeFileSync(out, JSON.stringify(ids) + '\n');
console.log(ids.length);

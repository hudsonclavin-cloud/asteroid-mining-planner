// night-1209 W3 run order: every mutant (LR3 operators + text-blank) of the six files, seeded shuffle (20261209), so a partial
// run is an unbiased sample. Usage: node order.mjs <mutants-lr3.json> <mutants-text.json> <order.json>
import fs from 'node:fs';
const [a, b, out] = process.argv.slice(2);
const mulberry32 = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ids = [...JSON.parse(fs.readFileSync(a, 'utf8')).mutants, ...JSON.parse(fs.readFileSync(b, 'utf8')).mutants].map((m) => m.id).sort();
const r = mulberry32(20261209);
for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
fs.writeFileSync(out, JSON.stringify(ids) + '\n');
console.log(ids.length);

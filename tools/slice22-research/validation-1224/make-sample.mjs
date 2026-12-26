// S21-NIGHT-A (2026-12-24), WS2 step 1: the 200-body sample, drawn before any fetch. No network.
// Population: tools/slice18-research/tier-sizing-per-body.json, records keyed by designation, field subReason.
// Draw (choices made here; the dispatch names the generator, seed, strata and ordering, not the draw algorithm):
//   - ONE mulberry32 stream seeded 20261224, used across the strata in the order listed in STRATA;
//   - within a stratum, designations sorted by UTF-16 code unit (Array.prototype.sort with no comparator);
//   - partial Fisher-Yates: for i = 0..k-1, j = i + floor(rng() * (n - i)), swap a[i] and a[j]; the sample is
//     a[0..k-1] in draw order.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, '..', '..', '..');
const SRC = path.join(REPO, 'tools', 'slice18-research', 'tier-sizing-per-body.json');
const SEED = 20261224;
const STRATA = [['unmeasured', 140], ['materially-degraded-delta-v', 40], ['structurally-blind-jupiter-crossing', 10], ['structurally-blind-comet', 10]];
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const bytes = fs.readFileSync(SRC);
const recs = Object.values(JSON.parse(bytes.toString('utf8')).records);
const rng = mulberry32(SEED);
const strata = [];
for (const [subReason, k] of STRATA) {
  const pop = recs.filter((r) => r.subReason === subReason).map((r) => r.des).sort();
  const a = pop.slice();
  for (let i = 0; i < k; i++) { const j = i + Math.floor(rng() * (a.length - i)); [a[i], a[j]] = [a[j], a[i]]; }
  strata.push({ subReason, populationCount: pop.length, sampleSize: k, designations: a.slice(0, k) });
}
const all = strata.flatMap((s) => s.designations);
if (new Set(all).size !== 200) throw new Error('sample has duplicates or wrong size');
const out = {
  dispatch: 'S21-NIGHT-A 2026-12-24, WS2 step 1',
  generator: 'tools/slice22-research/validation-1224/make-sample.mjs',
  source: 'tools/slice18-research/tier-sizing-per-body.json',
  sourceSha256: crypto.createHash('sha256').update(bytes).digest('hex'),
  catalogTotal: recs.length,
  rng: 'mulberry32',
  seed: SEED,
  ordering: 'designations sorted by UTF-16 code unit within each stratum',
  draw: 'one stream across strata in listed order; partial Fisher-Yates, j = i + floor(rng() * (n - i)); draw order kept',
  strata,
};
fs.writeFileSync(path.join(here, 'sample.json'), JSON.stringify(out, null, 1) + '\n');
console.log(strata.map((s) => `${s.subReason}: ${s.sampleSize} of ${s.populationCount}; first ${s.designations.slice(0, 3).join(', ')}`).join('\n'));

// anchored-two-body.mjs --repo <clone> --product <compiled> --out <folder>
// The method WS6 is compared with, on the same 20 bodies: the repository's own two-body propagation restarted
// from a truth record every 91 days (13 samples). Two readings, because the night run's own rule is not in this
// container: each sample uses the anchor AT OR BEFORE it, or the NEAREST anchor. Known-bad: the first anchor only.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs, loadProduct, loadTruth, jdToIso, SPD, hostFacts } from './lib.mjs';
const args = parseArgs(process.argv.slice(2)); const repo = path.resolve(args.repo); const out = path.resolve(args.out);
const product = await loadProduct(args.product); const { bodies } = loadTruth(repo);
const { cartesianToElements } = await import(pathToFileURL(path.join(repo, 'tools/slice7-research/state-to-elements.mjs')).href);
const jdToSec = (jd) => (jd - 2451545.0) * SPD;   // as in control-two-body.mjs
const elements = (r) => { const el = cartesianToElements({ position_km: r.slice(1, 4), velocity_km_per_s: r.slice(4, 7), epoch_tdb_jd: r[0] }); return { aM: el.a * 1000, e: el.e, iRad: el.i, omRad: el.om, wRad: el.w, maRad: el.ma, epochTdbSeconds: jdToSec(el.epoch_tdb_jd) }; };
const EVERY = 13;
const RULES = { 'anchor at or before the sample': (i, n) => i - (i % EVERY), 'nearest anchor': (i, n) => Math.min(Math.round(i / EVERY) * EVERY, Math.floor((n - 1) / EVERY) * EVERY), 'known-bad: the first anchor only': () => 0 };
const lines = [['rule', 'body', 'band', 'max_km', 'max_at'].join('\t')]; const counts = [['rule', 'band', 'bodies', 'under_1e5_km', 'under_1e4_km', 'under_1e3_km', 'median_max_km', 'largest_max_km'].join('\t')];
for (const [rule, pick] of Object.entries(RULES)) {
  const got = [];
  for (const b of bodies) {
    const rec = b.records; const cache = new Map(); let max = 0; let at = 0;
    for (let i = 0; i < rec.length; i += 1) {
      const a = pick(i, rec.length);
      if (!cache.has(a)) cache.set(a, elements(rec[a]));
      const p = product.propagateKeplerianStateVectors(cache.get(a), jdToSec(rec[i][0]));
      const d = Math.hypot(p.positionM.x / 1000 - rec[i][1], p.positionM.y / 1000 - rec[i][2], p.positionM.z / 1000 - rec[i][3]); if (d > max) { max = d; at = i; }
    }
    got.push({ band: b.band, max }); lines.push([rule, b.key, b.band, max.toFixed(1), jdToIso(rec[at][0])].join('\t'));
  }
  for (const band of ['nea', 'comet']) { const x = got.filter((g) => g.band === band).map((g) => g.max).sort((p, q) => p - q); const u = (t) => x.filter((v) => v < t).length;
    counts.push([rule, band, x.length, u(1e5), u(1e4), u(1e3), x[(x.length - 1) >> 1].toFixed(1), x[x.length - 1].toFixed(1)].join('\t')); }
}
fs.writeFileSync(path.join(out, 'anchored-two-body.tsv'), lines.join('\n') + '\n'); fs.writeFileSync(path.join(out, 'anchored-two-body-counts.tsv'), counts.join('\n') + '\n');
fs.writeFileSync(path.join(out, 'host.json'), JSON.stringify({ ...hostFacts(), compiledFrom: product.compiledFrom }, null, 1)); console.log(counts.map((l) => l.split('\t').join(' | ')).join('\n'));

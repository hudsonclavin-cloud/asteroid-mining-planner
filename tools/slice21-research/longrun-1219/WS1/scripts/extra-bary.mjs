// EXTRA (outside the dispatch's body list, labelled as such): Jupiter..Neptune SYSTEM BARYCENTRES (COMMAND 5..8, centre @sun),
// 2027 at 1 h, same parameters otherwise, same fetcher; held-out error with the same imported interpolator.
// Question: is the outer planets' fine step driven by the planet centre's reflex motion about its own barycentre (moons)?
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { horizonsUrl, fetchHorizons, parseSamples, rawPath, ephemSources } from './fetcher.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST = path.join(here, '..', 'extra-barycentre-manifest.tsv');
const { interpolateBodyState } = await import(pathToFileURL(path.join(process.env.HOME, 's21-longrun-1219-store', 'build-core', 'core', 'interpolators', 'hermite.js')).href);
const B = [{ name: 'jupiter_bary', command: '5', center: '@sun' }, { name: 'saturn_bary', command: '6', center: '@sun' }, { name: 'uranus_bary', command: '7', center: '@sun' }, { name: 'neptune_bary', command: '8', center: '@sun' }];
const STEPS = [['1d', 24], ['2d', 48], ['4d', 96], ['8d', 192], ['16d', 384], ['32d', 768]];
const out = [['body', 'window', 'step', 'heldout', 'worst_km', 'p99_km', 'target_source', 'center_source'].join('\t')];
for (const b of B) {
  const id = `x1h_${b.name}_2027`;
  if (!fs.existsSync(rawPath(id))) await fetchHorizons(id, horizonsUrl(b, '2027-01-01', '2028-01-01', '1h'), MANIFEST, (j) => (parseSamples(j.result).length === 8761 ? null : 'rows'));
  const j = JSON.parse(fs.readFileSync(rawPath(id), 'utf8'));
  const src = ephemSources(j.result);
  const s = parseSamples(j.result);
  const st = s.map((r, i) => ({ positionM: { x: r[1] * 1e3, y: r[2] * 1e3, z: r[3] * 1e3 }, velocityMps: { x: r[4] * 1e3, y: r[5] * 1e3, z: r[6] * 1e3 }, frame: 'x', tdbSeconds: (s[0][0] - 2451545) * 86400 + i * 3600 }));
  for (const [label, k] of STEPS) {
    const last = Math.floor((s.length - 1) / k) * k; const errs = [];
    for (let i = 0; i < last; i++) { if (i % k === 0) continue; const a = Math.floor(i / k) * k; const p = interpolateBodyState(st[a], st[a + k], st[i].tdbSeconds); errs.push(Math.hypot(p.positionM.x - st[i].positionM.x, p.positionM.y - st[i].positionM.y, p.positionM.z - st[i].positionM.z) / 1e3); }
    errs.sort((x, y) => x - y);
    out.push([b.name, 2027, label, errs.length, errs[errs.length - 1].toPrecision(4), errs[Math.ceil(0.99 * errs.length) - 1].toPrecision(4), src.target, src.center].join('\t'));
  }
}
fs.writeFileSync(path.join(here, '..', 'extra-barycentre-errors.tsv'), out.join('\n') + '\n');
console.log(out.join('\n'));

// W2: primary sources. GM_EARTH from NAIF gm_de440.tpc; NHATS caveats page for DEC-20-8's 12 km/s.
import { fetchRecorded, loadCache } from '../lib/http.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const base = path.join(here, 'raw-w2');
loadCache(base);
const out = {};
for (const url of ['https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/gm_de440.tpc', 'https://cneos.jpl.nasa.gov/nhats/caveats.html']) {
  const r = await fetchRecorded(url, base);
  out[url] = { httpStatus: r.httpStatus, retrievedUtc: r.retrievedUtc, sha256: r.sha256, bytes: Buffer.byteLength(r.body) };
}
const tpc = fs.readFileSync(base + '.jsonl', 'utf8').split('\n').filter(Boolean).map(JSON.parse).find((x) => x.url.endsWith('gm_de440.tpc')).body;
const line = tpc.split('\n').map((l, i) => ({ l, n: i + 1 })).filter(({ l }) => /BODY399_GM/.test(l));
out.gmLines = line;
console.log(JSON.stringify(out, null, 1));
fs.writeFileSync(path.join(here, 'w2-fetch.json'), JSON.stringify({ generatedUtc: new Date().toISOString(), node: process.version, ...out }, null, 1) + '\n');

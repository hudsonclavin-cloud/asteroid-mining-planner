// W0: egress probe. Each host gets up to 2 attempts; a host failing both is unreachable.
import { fetchRecorded } from '../lib/http.mjs';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const base = join(here, 'raw-egress');
const targets = [
  'https://ssd-api.jpl.nasa.gov/nhats.api',
  'https://ssd.jpl.nasa.gov/api/horizons.api',
  'https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=99942',
  'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/',
  'https://hudsonclavin-cloud.github.io/asteroid-mining-planner/',
];
const out = [];
for (const url of targets) {
  const attempts = [];
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetchRecorded(url, base, { maxTries: 1, timeoutMs: 30000 });
      attempts.push({ status: r.httpStatus, latencyMs: r.latencyMs, bytes: Buffer.byteLength(r.body), sha256: r.sha256 });
      if (r.httpStatus > 0) break;
    } catch (e) {
      attempts.push({ error: String(e?.cause?.code ?? e?.message ?? e) });
    }
  }
  const reachable = attempts.some((a) => typeof a.status === 'number');
  out.push({ url, reachable, attempts });
  console.log(url, JSON.stringify(attempts));
}
writeFileSync(join(here, 'egress.json'), JSON.stringify({
  generatedUtc: new Date().toISOString(), node: process.version, host: 'hudso laptop (win32)',
  commit: '1c51e93e45232affc0f7ad6ec76a2088c5fdc6cd', results: out,
}, null, 2) + '\n');

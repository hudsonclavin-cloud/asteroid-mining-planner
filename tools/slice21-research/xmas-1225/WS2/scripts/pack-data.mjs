// node pack-data.mjs      Writes the two data sets of WS2 step 1 into WS2/data, so the check can be rerun without
// JPL and without the store (the store of a cloud run is deleted with its container):
//   data/grid-chunks/<body>-<span>.bin     the stored grid, 10 bodies x 4 spans, encoding float64-columns-delta-shuffled
//   data/midpoint-truth/<body>.bin         Horizons states at every interval midpoint, one file per body, same encoding
//   data/offmid-truth/<body>.bin           Horizons states at 0.211 of each interval, one year per body (offmid-check.mjs)
//   data/SHA256SUMS.tsv                    bytes and sha256 of each file
// Every file is decoded again here and compared, value for value, with what was parsed from the raw responses.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { BODIES, STORE, readRaw, parseCsvVectors } from './fetcher.mjs';
import { midpointPlan } from './pull-all.mjs';
import { offmidPlan } from './offmid-check.mjs';
import { SPANS, sliceSpan, f64DeltaShuffled } from './chunk-lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(here, '..', 'data');
// Every state value must come back bit for bit. The epoch comes back as first + i x step: exact for the grid and
// the midpoints (binary fractions of a day); for the 0.211-of-a-step file Horizons prints the epoch to 1e-9 d, so
// there it may differ in the last place (jdTolerance), and offmid-check.mjs rounds the epoch to the whole second.
const same = (a, b, jdTolerance) => a.length === b.length && a.every((r, i) => r.every((v, k) => (k === 0 ? Math.abs(v - b[i][0]) <= jdTolerance : Object.is(v, b[i][k]))));
const sums = [['file', 'bytes', 'sha256', 'records', 'first_jd_tdb', 'last_jd_tdb'].join('\t')];
const write = (relative, records, grid, jdTolerance = 0) => {
  const bytes = f64DeltaShuffled.encode(grid, records);
  if (!same(f64DeltaShuffled.decode(bytes), records, jdTolerance)) throw new Error(`${relative}: does not decode to what was encoded`);
  fs.mkdirSync(path.dirname(path.join(dataDir, relative)), { recursive: true });
  fs.writeFileSync(path.join(dataDir, relative), bytes);
  sums.push([relative, bytes.length, crypto.createHash('sha256').update(bytes).digest('hex'), records.length, records[0][0], records[records.length - 1][0]].join('\t'));
};
for (const body of BODIES) {
  const grid = JSON.parse(fs.readFileSync(path.join(STORE, 'ws2work', 'grid', `${body.name}.json`), 'utf8'));
  for (const span of SPANS) write(`grid-chunks/${body.name}-${span.key}.bin`, sliceSpan(grid.records, span), grid);
  const midpoints = [];
  for (const req of midpointPlan().filter((r) => r.body.name === body.name)) for (const row of parseCsvVectors(readRaw(req.id, 'txt'))) midpoints.push([row.jdTdb, ...row.km, ...row.kmPerS]);
  write(`midpoint-truth/${body.name}.bin`, midpoints, grid);
  const off = offmidPlan().find((r) => r.body.name === body.name);
  write(`offmid-truth/${body.name}.bin`, parseCsvVectors(readRaw(off.id, 'txt')).map((row) => [row.jdTdb, ...row.km, ...row.kmPerS]), grid, 1e-9);
}
fs.writeFileSync(path.join(dataDir, 'SHA256SUMS.tsv'), sums.join('\n') + '\n');
const total = sums.slice(1).reduce((s, line) => s + Number(line.split('\t')[1]), 0);
console.log(`${sums.length - 1} files, ${total} bytes, largest ${Math.max(...sums.slice(1).map((l) => Number(l.split('\t')[1])))} bytes; every file decodes to the parsed values`);

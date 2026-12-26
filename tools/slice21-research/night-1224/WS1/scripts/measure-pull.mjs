// WS1 step 3: measurement pulls. Ten bodies x three one-year windows (2027, 2043, 2059) at 1 h.
// Window = START <y>-01-01 00:00 TDB, STOP <y+1>-01-01 00:00 TDB, so rows = 365*24 + 1 = 8761 (none of the three is leap).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BODIES, horizonsUrl, fetchHorizons, parseSamples, TripwireA, ItemFailed, WS1_ROOT } from './fetcher.mjs';
// S21-NIGHT-A copy: manifest under WS1_ROOT; ok is column 10 of the new manifest layout.
const MANIFEST = path.join(WS1_ROOT, 'measure-manifest.tsv');
const WINDOWS = [2027, 2043, 2059];
const done = new Set();
if (fs.existsSync(MANIFEST)) for (const l of fs.readFileSync(MANIFEST, 'utf8').split('\n').slice(1)) { const c = l.split('\t'); if (c[9] === 'yes') done.add(c[0]); }
try {
  for (const y of WINDOWS) for (const b of BODIES) {
    const id = `m1h_${b.name}_${y}`;
    if (done.has(id)) continue;
    const expected = 365 * 24 + 1;
    await fetchHorizons(id, horizonsUrl(b, `${y}-01-01`, `${y + 1}-01-01`, '1h'), MANIFEST, (j) => {
      const s = parseSamples(j.result);
      return s.length === expected ? null : `rows ${s.length} != ${expected}`;
    });
    console.log(new Date().toISOString(), 'ok', id);
  }
  console.log('MEASURE PULLS DONE');
} catch (e) { if (e instanceof TripwireA || e instanceof ItemFailed) { console.log('TRIPWIRE', e.message); process.exit(3); } throw e; }

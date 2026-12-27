// node build-grid.mjs            Builds the stored grid (one file per body, in the store) from the raw grid pull,
// and writes grid-checks.tsv next to the manifests: row counts, spacing, and the year seams of the yearly pulls.
// Record shape is the committed fixture's: [jdTdb, x, y, z, vx, vy, vz] in km and km/s, numbers as Number(text).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { BODIES, STEP_HOURS, STORE, readRaw, parseSamples } from './fetcher.mjs';
import { gridPlan } from './pull-all.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(STORE, 'ws2work', 'grid');
fs.mkdirSync(outDir, { recursive: true });
const rows = [['body', 'step_h', 'requests', 'records', 'expected_records', 'first_jd', 'last_jd', 'spacing_ok', 'seams', 'seams_identical', 'target_source', 'center_source', 'sha256_records_json'].join('\t')];
for (const body of BODIES) {
  const h = STEP_HOURS[body.name];
  const plan = gridPlan().filter((r) => r.body.name === body.name);
  const records = []; let seams = 0; let seamsIdentical = 0; const sources = new Set(); const centerSources = new Set();
  for (const req of plan) {
    const text = JSON.parse(readRaw(req.id, 'json')).result;
    const t = text.match(/Target body name:.*\{source:\s*([^}]+)\}/); const c = text.match(/Center body name:.*\{source:\s*([^}]+)\}/);
    sources.add(t ? t[1].trim() : '?'); centerSources.add(c ? c[1].trim() : '?');
    const samples = parseSamples(text);
    if (records.length > 0) {
      seams += 1;
      const a = records[records.length - 1]; const b = samples[0];
      if (a.length === b.length && a.every((v, i) => Object.is(v, b[i]))) seamsIdentical += 1;
      samples.shift();
    }
    for (const s of samples) records.push(s);
  }
  const stepDays = h / 24;
  let spacingOk = true;
  for (let i = 1; i < records.length; i += 1) if (Math.abs(records[i][0] - records[i - 1][0] - stepDays) > 1e-9) { spacingOk = false; break; }
  const expected = (Date.UTC(2060, 11, 31) - Date.UTC(2026, 0, 1)) / 86400000 * (24 / h) + 1;
  const json = JSON.stringify(records);
  fs.writeFileSync(path.join(outDir, `${body.name}.json`), JSON.stringify({ name: body.name, targetId: body.command, center: body.center, origin: body.origin, stepHours: h, records }));
  rows.push([body.name, h, plan.length, records.length, expected, records[0][0], records[records.length - 1][0], spacingOk, seams, seamsIdentical, [...sources].join('|'), [...centerSources].join('|'), crypto.createHash('sha256').update(json).digest('hex')].join('\t'));
}
fs.writeFileSync(path.join(here, '..', 'grid-checks.tsv'), rows.join('\n') + '\n');
console.log(rows.map((r) => r.split('\t').slice(0, 10).join('  ')).join('\n'));

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// C2-F01: dv-scope-results.json must describe the committed CAD snapshot it claims to (row counts recomputed here
// from cad-all-0.3.json and the committed catalog fixture), and the script that writes it must run from the repo.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => JSON.parse(fs.readFileSync(path.join(repoRoot, p), 'utf8'));
test('C2-F01: rowsTotal and rowsInCatalog equal the committed CAD snapshot', () => {
  const res = rd('tools/slice18-research/dv-scope-results.json');
  const cad = rd('tools/slice18-research/cad-wide/cad-all-0.3.json');
  const meta = rd('tools/slice18-research/cad-wide/cad-all-0.3.metadata.json');
  const des = new Set(Object.values(rd('tests/fixtures/v2/nea-catalog-slice9.json').asteroids).map((b) => b.designation));
  const iDes = cad.fields.indexOf('des');
  const inCat = cad.data.filter((r) => des.has(r[iDes])).length;
  assert.equal(res.rowsTotal, cad.data.length, `rowsTotal ${res.rowsTotal} vs ${cad.data.length} rows in the committed CAD file`);
  assert.equal(res.rowsTotal, meta.rows);
  assert.equal(res.rowsInCatalog, inCat);
  assert.ok(Date.parse(res.generatedAtUtc) >= Date.parse(meta.fetchedAtUtc), `results ${res.generatedAtUtc} predate the CAD fetch ${meta.fetchedAtUtc}`);
});
test('C2-F01: dv-scope.mjs names no machine-local paths', () => {
  const src = fs.readFileSync(path.join(repoRoot, 'tools/slice18-research/dv-scope.mjs'), 'utf8');
  assert.ok(!/C:\/Users\//.test(src), 'dv-scope.mjs still hardcodes C:/Users/ paths');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
// A4-F10 / B2-F05: the committed Kepler-sweep artifact must hold the solver's true (wrapped) residual, the number the
// prose cites, and the script that wrote it must be runnable from the repo. Truth is recomputed here from the
// production solver, compiled independently of the audit script.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'ws2-a4f10');
let solveKeplerEquation;
test.before(async () => {
  const tsc = path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc');
  const r = spawnSync(process.execPath, [tsc, '--outDir', outDir, '--rootDir', 'src/v2', '--module', 'NodeNext', '--target', 'ES2020',
    '--moduleResolution', 'NodeNext', '--isolatedModules', 'true', 'src/v2/core/propagators/keplerian.ts'], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  ({ solveKeplerEquation } = await import(pathToFileURL(path.join(outDir, 'core', 'propagators', 'keplerian.js')).href));
});
function sweep() {
  let worst = 0;
  for (const e of [0, 0.1, 0.3, 0.5, 0.7, 0.8, 0.9, 0.95, 0.99, 0.996, 0.999, 0.9999]) for (let k = 0; k < 1440; k += 1) {
    const M = -Math.PI + (k / 1440) * 2 * Math.PI; const E = solveKeplerEquation(M, e);
    const d = E - e * Math.sin(E) - M; const r = Math.abs(d - 2 * Math.PI * Math.round(d / (2 * Math.PI)));
    if (r > worst) worst = r;
  }
  return worst;
}
const art = () => JSON.parse(fs.readFileSync(path.join(repoRoot, 'tools/slice18-research/audit-1-results.json'), 'utf8')).checks.keplerSweep;
test('A4-F10: committed worstResidualRad is the wrapped residual recomputed from the production solver', () => {
  const truth = sweep();
  assert.ok(truth < 1e-14, `recomputed wrapped residual ${truth}`);
  assert.ok(Math.abs(art().worstResidualRad - truth) <= 1e-15, `artifact ${art().worstResidualRad} vs recomputed ${truth}`);
});
test('A4-F10: MATH_LAYER_AUDIT.md cites the artifact value (2 significant figures)', () => {
  const md = fs.readFileSync(path.join(repoRoot, 'tools/slice18-research/MATH_LAYER_AUDIT.md'), 'utf8');
  const want = art().worstResidualRad.toPrecision(2).replace(/e-0*/, 'e-');
  // Rows are found by their text, not by line number: the audit file gains erratum lines above them (B2-F08).
  const rows = md.split('\n').filter((l) => /^\| L9 \|/.test(l) || /^\| 2\.7 Kepler residual/.test(l));
  assert.equal(rows.length, 2, 'expected the L9 row and the 2.7 Kepler residual row');
  for (const row of rows) assert.ok(row.includes(`**${want} rad**`), `row does not cite **${want} rad**: ${row.slice(0, 60)}`);
});
test('A4-F10: the audit script names no machine-local paths and wraps its residual', () => {
  const src = fs.readFileSync(path.join(repoRoot, 'tools/slice18-research/audit-1-core.mjs'), 'utf8');
  assert.ok(!/C:\/Users\//.test(src), 'audit-1-core.mjs still hardcodes C:/Users/ paths');
  assert.ok(/Math\.round\(raw \/ \(2 \* Math\.PI\)\)/.test(src), 'audit-1-core.mjs does not wrap its residual');
});

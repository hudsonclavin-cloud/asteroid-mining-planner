import test from 'node:test';
import assert from 'node:assert/strict';
// --- mutation guard (S21 longrun WS2): plant a mutant in a production file of THIS throwaway clone,
// run the row's repo test in a child process, restore the file, report the child's exit status.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function runRepoTest(target) {
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT; // a nested node --test otherwise reports to this runner and exits 0
  return spawnSync(process.execPath, ['--test', target], { cwd: repoRoot, encoding: 'utf8', timeout: 600_000, env });
}
function withMutant(file, find, replace, fn) {
  const abs = path.join(repoRoot, file);
  const orig = fs.readFileSync(abs, 'utf8');
  if (!orig.includes(find)) throw new Error(`mutant anchor not found in ${file}`);
  fs.writeFileSync(abs, orig.replace(find, replace));
  try { return fn(); } finally { fs.writeFileSync(abs, orig); }
}
function tail(r) { return ((r.stdout || '') + (r.stderr || '')).split('\n').filter((l) => /^(not ok|ok|# (pass|fail))/.test(l.trim())).slice(-8).join('\n'); }
// ---
// B3-F11: the colour-order test must run on the production c3ToViridisRgb, not on a copy of the normalisation (M-B3F11: brightest stop for 100 < C3 < 250).
const TARGET = 'src/v2/porkchop/colormap.test.mjs';
const MUT = ['src/v2/porkchop/colormap.ts', '  const c3ClampedToFloor = Math.max(c3Km2S2, C3_COLOR_MIN);', '  if (c3Km2S2 > 100 && c3Km2S2 < 250) { return VIRIDIS_STOPS[VIRIDIS_STOPS.length - 1].rgb; }\n  const c3ClampedToFloor = Math.max(c3Km2S2, C3_COLOR_MIN);'];
test('B3-F11 guard: the target test passes on the unmutated code', () => {
  const r = runRepoTest(TARGET);
  assert.equal(r.status, 0, tail(r));
});
test('B3-F11 guard: the target test goes red on the planted mutant', () => {
  const r = withMutant(...MUT, () => runRepoTest(TARGET));
  assert.notEqual(r.status, 0, `target test stayed green on the mutant:\n${tail(r)}`);
});

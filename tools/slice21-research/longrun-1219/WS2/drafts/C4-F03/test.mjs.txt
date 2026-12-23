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
// C4-F03: the top-down preset test must not compare the preset with the production constant it is built from.
const TARGET = 'tests/v2-runtime-camera-presets.test.mjs';
const MUT = ['src/v2/app/solar-system/runtime.ts', 'export const TOP_DOWN_ECLIPTIC_NORMAL_ICRF = rotateEclipticDirectionToIcrf({\n  x: 0,\n  y: 0,\n  z: 1,\n});', 'export const TOP_DOWN_ECLIPTIC_NORMAL_ICRF = rotateEclipticDirectionToIcrf({\n  x: 1,\n  y: 0,\n  z: 0,\n});'];
test('C4-F03 guard: the camera-preset test passes on the unmutated code', () => {
  const r = runRepoTest(TARGET);
  assert.equal(r.status, 0, tail(r));
});
test('C4-F03 guard: the camera-preset test goes red when the preset points along the x axis (M-C4F03)', () => {
  const r = withMutant(...MUT, () => runRepoTest(TARGET));
  assert.notEqual(r.status, 0, `target test stayed green on M-C4F03:\n${tail(r)}`);
});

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
// C4-F04: three.js defaults renderOrder to 0 (Object3D.js:108), so an explicit 'ringMesh.renderOrder = 0' changes nothing; the cutover test must not fail on it (M-C4F04), and must still fail when the main ring's render order really changes.
const TARGET = 'tests/v2-slice5-cutover.test.mjs';
const MUT = ['src/v2/render/saturn-rings.ts', "  ringMesh.name = 'saturn-rings-main';", "  ringMesh.name = 'saturn-rings-main';\n  ringMesh.renderOrder = 0;"];
test('C4-F04 guard: the target test passes on the unmutated code', () => {
  const r = runRepoTest(TARGET);
  assert.equal(r.status, 0, tail(r));
});
test('C4-F04 guard: the target test stays green on a behaviour-neutral edit', () => {
  const r = withMutant(...MUT, () => runRepoTest(TARGET));
  assert.equal(r.status, 0, `target test went red on a no-op edit:\n${tail(r)}`);
});

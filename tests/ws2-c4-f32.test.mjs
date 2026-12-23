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
// C4-F32: the display-integrity test must go red when the asteroid-pick occlusion guard is disabled. The recon's
// mutant (M-C4F32) is generalised so it applies before and after the refactor: the occluder-distance assignment,
// wherever it lives in runtime.ts, becomes +Infinity with the original text kept in a comment.
const TARGET = 'tests/v2-runtime-display-integrity.test.mjs';
const FILE = 'src/v2/app/solar-system/runtime.ts';
const line = fs.readFileSync(path.join(repoRoot, FILE), 'utf8').match(/const occluderDistance = [^;\n]+;/)[0];
test('C4-F32 guard: the target test passes on the unmutated code', () => {
  const r = runRepoTest(TARGET);
  assert.equal(r.status, 0, tail(r));
});
test('C4-F32 guard: the target test goes red with the occlusion guard disabled (M-C4F32)', () => {
  const r = withMutant(FILE, line, `const occluderDistance = Number.POSITIVE_INFINITY; // ${line}`, () => runRepoTest(TARGET));
  assert.notEqual(r.status, 0, `target test stayed green on the mutant:\n${tail(r)}`);
});

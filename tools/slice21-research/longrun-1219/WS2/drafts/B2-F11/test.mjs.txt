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
// B2-F11: the UTC-to-TDB test must pin the literal offset for a date inside the stated validity (>= 2017-01-01), not the exported constant (M-B2F11: 69.184 -> 64.184).
const TARGET = 'tests/v2-lambert/utc-to-tdb.test.mjs';
const MUT = ['src/v2/core/units/utc-to-tdb.ts', 'export const TDB_MINUS_UTC_SECONDS = 69.184;', 'export const TDB_MINUS_UTC_SECONDS = 64.184;'];
test('B2-F11 guard: the target test passes on the unmutated code', () => {
  const r = runRepoTest(TARGET);
  assert.equal(r.status, 0, tail(r));
});
test('B2-F11 guard: the target test goes red on the planted mutant', () => {
  const r = withMutant(...MUT, () => runRepoTest(TARGET));
  assert.notEqual(r.status, 0, `target test stayed green on the mutant:\n${tail(r)}`);
});

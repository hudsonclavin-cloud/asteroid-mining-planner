// C1-F14: no tracked file is matched by .gitignore without a '!' exception (git's own answer, not a pattern match).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
test('C1-F14: git ls-files -ci --exclude-standard is empty', () => {
  const r = spawnSync('git', ['ls-files', '-ci', '--exclude-standard'], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.deepEqual(r.stdout.split('\n').filter(Boolean), []);
});

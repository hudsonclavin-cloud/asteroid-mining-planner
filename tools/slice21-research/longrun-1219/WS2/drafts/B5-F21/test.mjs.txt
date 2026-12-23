// B5-F21: the golden test's provenance header must be checkable from the repository: no capture file outside it,
// and the commit it cites must carry the same launch-vehicles.ts as the commit SLICE_14_FOUNDING.md:142 cites.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const header = fs.readFileSync(path.join(repoRoot, 'tests/v2-golden/launch-vehicles.golden.test.mjs'), 'utf8').split('\n').filter((l) => l.startsWith('//')).join('\n');
const git = (...a) => spawnSync('git', a, { cwd: repoRoot, encoding: 'utf8' });
test('B5-F21: the header cites no capture file outside the repository', () => {
  for (const m of header.matchAll(/(\/tmp\/[^\s)]+)/g)) assert.ok(fs.existsSync(path.join(repoRoot, m[1])), `header cites ${m[1]}, which is not in the repository`);
});
test('B5-F21: the cited capture commit and SLICE_14_FOUNDING.md:142\'s ed56f32 carry the same launch-vehicles.ts', () => {
  const cited = [...header.matchAll(/HEAD \(([0-9a-f]{7,})\)|at ([0-9a-f]{7,})\b/g)].map((m) => m[1] ?? m[2]);
  assert.ok(cited.length > 0, 'no commit cited');
  const ref = git('show', 'ed56f32:src/v2/porkchop/launch-vehicles.ts');
  assert.equal(ref.status, 0);
  for (const c of cited) { const r = git('show', `${c}:src/v2/porkchop/launch-vehicles.ts`); assert.equal(r.status, 0, `${c}: ${r.stderr}`); assert.equal(r.stdout, ref.stdout, `${c} differs from ed56f32`); }
});

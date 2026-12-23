// A4-F12: every tools/ path cited in src/v2 and tests source exists in the tree, unless the citation says it was never committed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])); }
const files = ['src/v2', 'tests'].flatMap((r) => walk(path.join(repoRoot, r))).filter((f) => /\.(ts|mjs)$/.test(f) && !/ws2-/.test(f));
test('A4-F12: cited tools/ paths exist or are marked "never committed"', () => {
  const dead = [];
  for (const f of files) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((l, i) => {
      for (const m of l.matchAll(/tools\/[A-Za-z0-9_./-]+/g)) {
        const p = m[0].replace(/[.,:)]+$/, '');
        const ctx = l + ' ' + (lines[i + 1] ?? '');
        if (!fs.existsSync(path.join(repoRoot, p)) && !/never committed/.test(ctx)) dead.push(`${path.relative(repoRoot, f)}:${i + 1} ${p}`);
      }
    });
  }
  assert.deepEqual(dead, []);
});

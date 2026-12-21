// B4-F13: the post-mortem's stated number of continuations matches the options it lists.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const doc = fs.readFileSync(path.join(repoRoot, 'src/v2/research/slice-10-lambert/pykep-vendor-attempt-postmortem.md'), 'utf8');
test('B4-F13: "N viable continuations" equals the number of listed (A), (B), ... options', () => {
  const m = doc.match(/(\w+) viable continuations were considered:\n\n((?:- \([A-Z]\).*\n)+)/);
  assert.ok(m, 'sentence not found');
  const words = { two: 2, three: 3, four: 4, five: 5 };
  const stated = words[m[1].toLowerCase()];
  const listed = m[2].trim().split('\n').length;
  assert.equal(stated, listed, `text says ${m[1]}, lists ${listed}`);
});

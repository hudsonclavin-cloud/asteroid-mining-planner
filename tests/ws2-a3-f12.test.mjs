// A3-F12: tools/run-tests.mjs's header must not present a stale file count as current: any count it states either equals
// what the runner discovers today (tests/ and src/v2/, *.test.mjs, the runner's own walk) or is marked historical.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)])); }
const discovered = ['tests', 'src/v2'].flatMap((r) => walk(path.join(repoRoot, r))).filter((f) => f.endsWith('.test.mjs')).length;
const header = fs.readFileSync(path.join(repoRoot, 'tools/run-tests.mjs'), 'utf8').split('\n').slice(0, 12).join('\n');
test('A3-F12: header file counts are current or marked historical', () => {
  const counts = [...header.matchAll(/<(\d+) files>|of (\d+) discovered/g)].map((m) => Number(m[1] ?? m[2]));
  const historical = /historical/i.test(header);
  for (const n of counts) assert.ok(n === discovered || historical, `header says ${n} files; runner discovers ${discovered}; not marked historical`);
});

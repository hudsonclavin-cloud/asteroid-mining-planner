// A2-F14: the multi-agent-audit skill must not attribute a general "never touch audited code" rule to INV-019,
// which (src/v2/SLICE_11_FOUNDING.md) only says M=1 porkchop solutions use the audited Slice 10 layer and new
// multi-rev code lives in src/v2/core/lambert/ with its own audit.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skill = fs.readFileSync(path.join(repoRoot, '.claude/skills/multi-agent-audit/SKILL.md'), 'utf8');
const founding = fs.readFileSync(path.join(repoRoot, 'src/v2/SLICE_11_FOUNDING.md'), 'utf8');
test('A2-F14: INV-019 as founded does not forbid touching audited code', () => {
  const inv = founding.split('\n').find((l) => l.startsWith('- **INV-019:**'));
  assert.ok(inv && /src\/v2\/core\/lambert\//.test(inv) && !/must not (touch|modify)/.test(inv));
});
test('A2-F14: the skill does not cite INV-019 for "must not touch audited prior code"', () => {
  assert.doesNotMatch(skill.replace(/\n>\s*/g, ' '), /audited\s+prior code \(it must not\s*[—-]\s*INV-019\)/);
});

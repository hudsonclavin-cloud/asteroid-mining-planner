// B2-F02 + B5-F01 + B5-F02: every superseded instruction in tools/slice12-research/DLA_RESEARCH_SUMMARY.md
// (the Rx(eps) obliquity rotation; the inverted |S| <= 1 feasibility reading; the open question about where the
// rotation lives) carries an ERRATUM note in the same section, as section 1 already does.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const doc = fs.readFileSync(path.join(repoRoot, 'tools/slice12-research/DLA_RESEARCH_SUMMARY.md'), 'utf8');
function annotated(anchor) {
  const i = doc.indexOf(anchor);
  assert.ok(i >= 0, `anchor not found: ${anchor}`);
  const next = doc.indexOf('\n## ', i);
  const section = doc.slice(i, next < 0 ? undefined : next);
  return /ERRATUM/.test(section);
}
for (const [row, anchor] of [
  ['B5-F01 (rotation)', 'So ONE rotation is required'],
  ['B5-F02 (inverted feasibility test)', 'If |S| ≤ 1, a direct launch azimuth exists'],
  ['B5-F01 (open question on the rotation)', 'Where exactly does the obliquity rotation live'],
]) {
  test(`${row}: the superseded instruction carries an ERRATUM in its section`, () => assert.ok(annotated(anchor), `no ERRATUM after "${anchor}"`));
}

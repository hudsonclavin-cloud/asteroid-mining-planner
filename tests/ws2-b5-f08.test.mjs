// B5-F08: tools/slice12-research/data/dla-oracle-m1-vectors.json's deadCounterNote must describe the committed
// dla-oracle-validation.json: if it says the counter was removed in schemaVersion 2, the committed file must be v2 without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(repoRoot, p), 'utf8'));
const validation = read('tools/slice12-research/data/dla-oracle-validation.json');
const m1 = read('tools/slice12-research/data/dla-oracle-m1-vectors.json');
test('B5-F08: the note and the validation artifact agree on whether branchMismatchCells is gone', () => {
  const hasCounter = JSON.stringify(validation).includes('branchMismatchCells');
  if (/was removed in schemaVersion 2 of dla-oracle-validation\.json/.test(m1.deadCounterNote)) {
    assert.ok(validation.schemaVersion >= 2 && !hasCounter, `note says removed in v2; committed file is schemaVersion ${validation.schemaVersion} and ${hasCounter ? 'still has' : 'lacks'} the counter`);
  } else {
    assert.match(m1.deadCounterNote, new RegExp(`schemaVersion ${validation.schemaVersion}\\b`), 'note must name the committed file\'s schemaVersion');
  }
});

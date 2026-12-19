// B5-F09: the verification record's "page updated" date must agree with the committed elvperf screenshots, or say it does not.
// The screenshots cannot be read by a test (no OCR here); their footers were read by eye on 2026-12-19 (S21 longrun WS2):
// five of six show "Page updated: 29 February 2024"; elvperf-c3-10.png has its footer cut off by the taskbar.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rec = fs.readFileSync(path.join(repoRoot, 'tools/slice13-research/literature/3d-verification-record.md'), 'utf8');
test('B5-F09: a "page updated 10 Feb 2026" claim is reconciled with the screenshots\' 29 February 2024', () => {
  if (/page updated 10 Feb 2026/.test(rec)) assert.match(rec, /29 February 2024/, 'record cites 10 Feb 2026; the committed screenshots show 29 February 2024');
});
test('B5-F09: the six screenshots the record relies on are committed', () => {
  for (const c of ['00', '10', '20', '30', '40', '55']) assert.ok(fs.existsSync(path.join(repoRoot, `tools/slice13-research/elvperf/elvperf-c3-${c}.png`)));
});

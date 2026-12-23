// A4-F09: 1.32712440018e20 m^3/s^2 is the DE405-era GM_sun (DE405: 132712440017.987 km^3/s^2; DE430/DE440/DE441:
// 132712440041.939... km^3/s^2). Every evidence file that labels this constant must not call it DE430-era, and must agree
// with the production comment (src/v2/core/propagators/keplerian.ts), which says DE405-era.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DE405 = 132712440017.987e9, DE430 = 132712440041.9394e9, CARRIED = 1.32712440018e20;
test('A4-F09: the carried constant is the DE405 value to the printed digits, not DE430', () => {
  assert.ok(Math.abs(CARRIED - DE405) / DE405 < 1e-12);
  assert.ok(Math.abs(CARRIED - DE430) / DE430 > 1e-10);
  assert.match(fs.readFileSync(path.join(repoRoot, 'src/v2/core/propagators/keplerian.ts'), 'utf8'), /1\.32712440018e20 is the DE405-era/);
});
for (const f of ['tools/slice18-research/audit-3-results.json', 'tools/slice18-research/audit-3-derived.mjs']) {
  test(`A4-F09: ${f} does not label the constant DE430-era`, () => {
    assert.doesNotMatch(fs.readFileSync(path.join(repoRoot, f), 'utf8'), /DE430-era value/);
  });
}

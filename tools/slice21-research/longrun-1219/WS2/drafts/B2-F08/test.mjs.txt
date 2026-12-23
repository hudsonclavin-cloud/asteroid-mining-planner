// B2-F08: tools/slice18-research/MATH_LAYER_AUDIT.md's inventory of obliquity-rotation sites must match the code.
// Forward sites are counted here as the src/v2 .ts files (tests excluded) that build cos(J2000 obliquity) for a rotation.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])); }
const forward = walk(path.join(repoRoot, 'src/v2')).filter((f) => f.endsWith('.ts') && !/test/.test(f))
  .filter((f) => /Math\.cos\(J2000_ECLIPTIC_OBLIQUITY_RAD\)/.test(fs.readFileSync(f, 'utf8')))
  .map((f) => path.relative(repoRoot, f).replace(/\\/g, '/')).sort();
const audit = fs.readFileSync(path.join(repoRoot, 'tools/slice18-research/MATH_LAYER_AUDIT.md'), 'utf8');
test('B2-F08: the audit does not state "exactly two places" unless the code has one forward site', () => {
  if (/obliquity rotation in exactly two places\*\*/.test(audit) && !/ERRATUM[^\n]*B2-F08/.test(audit)) {
    assert.equal(forward.length, 1, `audit says exactly two places (one forward); code has ${forward.length} forward sites: ${forward.join(', ')}`);
  }
});
test('B2-F08: every forward rotation site in the code is named in the audit', () => {
  for (const f of forward) assert.ok(audit.includes(f.replace(/^src\/v2\//, '')) || audit.includes(f), `${f} not named in MATH_LAYER_AUDIT.md`);
});

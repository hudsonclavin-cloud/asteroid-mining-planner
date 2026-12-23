// C1-F12: tests/fixtures/v2/nea-catalog-slice9.spec.md must describe the committed fixture: its epochPolicy, and its example
// record's estimatedRadiusM, which the generator computes as D = 1329 km / sqrt(0.14) * 10^(-H/5), r = D/2 (albedo 0.14).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const spec = fs.readFileSync(path.join(repoRoot, 'tests/fixtures/v2/nea-catalog-slice9.spec.md'), 'utf8');
const fixture = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests/fixtures/v2/nea-catalog-slice9.json'), 'utf8'));
const radius = (H) => ((1329 / Math.sqrt(0.14)) * 10 ** (-H / 5) / 2) * 1000;
test('C1-F12: the spec\'s epochPolicy is the fixture\'s', () => {
  const m = spec.match(/"epochPolicy":\s*"([^"]+)"/);
  assert.ok(m);
  assert.equal(m[1], fixture.propagation.epochPolicy);
});
test('C1-F12: the spec\'s example radius follows the albedo-0.14 formula for its H (as the fixture does)', () => {
  const H = Number(spec.match(/"H":\s*([0-9.]+)/)[1]);
  const r = Number(spec.match(/"estimatedRadiusM":\s*([0-9.]+)/)[1]);
  assert.ok(Math.abs(r - radius(H)) / radius(H) < 1e-6, `spec: H=${H} -> ${r} m; formula ${radius(H)} m`);
  const a = fixture.asteroids['asteroid-433'];
  assert.ok(Math.abs(a.estimatedRadiusM - radius(a.H)) / radius(a.H) < 1e-9);
});

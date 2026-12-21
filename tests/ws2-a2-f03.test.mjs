// A2-F03 + B2-F09 (artifact pins a CRLF-checkout hash) and A2-F04 + B5-F03 (per-year max compares m/s with km/s):
// tools/slice12-research/data/earth-vz-span-max.json must describe the committed fixture, recomputed here
// independently (raw JSON records [jd, x, y, z, vx, vy, vz] in km and km/s; no production code).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixtureBytes = fs.readFileSync(path.join(repoRoot, 'src/v2/data/horizons-inner-solar-system-2026-2040.json'));
const artifact = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tools/slice12-research/data/earth-vz-span-max.json'), 'utf8'));
const earth = JSON.parse(fixtureBytes.toString('utf8')).targets.earth.records;
function calYear(jd) { return new Date(Date.UTC(2000, 0, 1, 12) + (jd - 2451545.0) * 86400000).getUTCFullYear(); }

test('A2-F03/B2-F09: the artifact pins the committed fixture bytes (sha256 and length)', () => {
  assert.equal(artifact.fixture.sha256, crypto.createHash('sha256').update(fixtureBytes).digest('hex'));
  assert.equal(artifact.fixture.bytes, fixtureBytes.length);
});
test('A2-F04/B5-F03: each per-calendar-year value is that year\'s maximum |vZ| in km/s', () => {
  const max = {};
  for (const r of earth) { const y = String(calYear(r[0])); max[y] = Math.max(max[y] ?? 0, Math.abs(r[6])); }
  for (const [y, v] of Object.entries(artifact.perCalendarYearMaxAbsVzKmPerSec)) {
    assert.ok(Math.abs(v - max[y]) < 1e-9, `${y}: artifact ${v} km/s, recomputed ${max[y]} km/s`);
  }
  assert.equal(Object.keys(artifact.perCalendarYearMaxAbsVzKmPerSec).length, Object.keys(max).length);
});

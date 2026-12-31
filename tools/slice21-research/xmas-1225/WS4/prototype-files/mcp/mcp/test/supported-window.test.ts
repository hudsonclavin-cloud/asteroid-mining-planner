// MCP 0.3.0 (S21-R9, LOCK-13): get_body and search_bodies add the cache's best supported window (R-5, LOCK-10) and
// the departure step behind the cached minimum's date (R-3, LOCK-9); porkchop_scan adds the step of its own grid.
// Added fields only: catalog-eligibility.test.ts and compute-tools.test.ts still hold every earlier field.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import type { LambertScreenResult } from '../../src/v2/boundary/lambert-screen-cache.js';
import { runPorkchopScan } from '../src/tools/porkchop-scan.js';
import { registerGetBodyTool } from '../src/tools/get-body.js';
import { registerSearchBodiesTool } from '../src/tools/search-bodies.js';
import { dateResolutionField, requestedDepartureStepDays, supportedWindowField } from '../src/tools/supported-window.js';

type Handler = (args: Record<string, unknown>) => Promise<{ structuredContent: Record<string, unknown> }>;

function handler(register: (server: never) => void): Handler {
  let found: Handler | null = null;
  register({ registerTool: (_name: string, _config: unknown, run: Handler) => { found = run; } } as never);
  assert.ok(found);
  return found;
}

interface CacheRow extends LambertScreenResult { }
// From dist/mcp/test/ the repository root is four levels up.
const cache = JSON.parse(readFileSync(new URL('../../../../tests/fixtures/v2/lambert-screen-cache.json', import.meta.url), 'utf8')) as {
  metadata: { departureGridSpacingDays: number };
  bodies: CacheRow[];
};
const rowOf = (designation: string): CacheRow => {
  const row = cache.bodies.find((body) => body.designation === designation);
  assert.ok(row, `${designation} is in the screening cache`);
  return row;
};

const baseRow: LambertScreenResult = {
  bodyId: 'asteroid-test', spkId: 1, designation: 'TEST', status: 'low_departure_c3',
  minC3: 0.5, minC3Date: '2028-09-14', minC3TofDays: 212, isCoOrbital: false, isNearZeroC3Degenerate: false
};

test('a row from a cache made before the supported window says not_computed, never none', () => {
  assert.deepEqual(supportedWindowField(baseRow), { state: 'not_computed', minC3: null, minC3Date: null, minC3TofDays: null, atGridEdge: null });
});

test('a row whose four supported fields are null says none', () => {
  const row = { ...baseRow, supportedMinC3: null, supportedMinC3Date: null, supportedMinC3TofDays: null, supportedMinC3AtGridEdge: null };
  assert.deepEqual(supportedWindowField(row), { state: 'none', minC3: null, minC3Date: null, minC3TofDays: null, atGridEdge: null });
});

test('a row with a supported window returns it with units, confidence and source, and its edge flag', () => {
  const row = { ...baseRow, supportedMinC3: 1.25, supportedMinC3Date: '2027-04-29', supportedMinC3TofDays: 392, supportedMinC3AtGridEdge: false };
  const field = supportedWindowField(row);
  assert.equal(field.state, 'window');
  assert.equal(field.minC3?.value, 1.25);
  assert.equal(field.minC3?.units, 'km^2/s^2');
  assert.equal(field.minC3?.confidence, 'derived');
  assert.deepEqual(field.minC3?.sourceIds, ['screen-cache-boundary']);
  assert.equal(field.minC3Date, '2027-04-29');
  assert.equal(field.minC3TofDays?.value, 392);
  assert.equal(field.minC3TofDays?.units, 'days');
  assert.equal(field.atGridEdge, false);
  assert.equal(supportedWindowField({ ...row, supportedMinC3AtGridEdge: true }).atGridEdge, true);
});

test('a row with only part of a supported window is an error, not a guess', () => {
  assert.throws(() => supportedWindowField({ ...baseRow, supportedMinC3: 1.25, supportedMinC3Date: null, supportedMinC3TofDays: null, supportedMinC3AtGridEdge: null }), /incomplete supported window/);
  assert.throws(() => supportedWindowField({ ...baseRow, supportedMinC3: null, supportedMinC3Date: null, supportedMinC3TofDays: null }), /incomplete supported window/);
  assert.throws(() => supportedWindowField({ ...baseRow, supportedMinC3: 1.25, supportedMinC3Date: '2027-04-29', supportedMinC3TofDays: 392 }), /incomplete supported window/);
});

test('the date resolution is the departure step and half of it, and null when there is no step', () => {
  const field = dateResolutionField(7, 'screen-cache-boundary');
  assert.equal(field?.departureStepDays.value, 7);
  assert.equal(field?.departureStepDays.units, 'days');
  assert.equal(field?.halfStepDays.value, 3.5);
  assert.equal(field?.halfStepDays.units, 'days');
  assert.deepEqual(field?.halfStepDays.sourceIds, ['screen-cache-boundary']);
  assert.equal(dateResolutionField(Number.NaN, 'grid-compute'), null);
  assert.equal(dateResolutionField(0, 'grid-compute'), null);
  // the planner's default grid: 2026-01-01 to 2040-01-01 over 200 columns
  const step = requestedDepartureStepDays('2026-01-01', '2040-01-01', 200);
  assert.ok(Math.abs(step - 5113 / 199) < 1e-12);
  assert.ok(Math.abs((dateResolutionField(step, 'grid-compute')?.halfStepDays.value ?? 0) - 5113 / 398) < 1e-12);
  assert.ok(Number.isNaN(requestedDepartureStepDays('2026-01-01', '2040-01-01', 1)));
});

test('get_body adds both fields beside bestWindowEligibility and they are the cache row\'s own values', async () => {
  const getBody = handler(registerGetBodyTool);
  for (const designation of ['99942', '101955', '433', '21088']) {
    const row = rowOf(designation);
    const value = (await getBody({ designation })).structuredContent.value as { screening: Record<string, unknown>; supportedWindow: unknown; minC3DateResolution: unknown };
    assert.deepEqual(value.supportedWindow, supportedWindowField(row), designation);
    const resolution = value.minC3DateResolution as { departureStepDays: { value: number }; halfStepDays: { value: number } };
    assert.equal(resolution.departureStepDays.value, cache.metadata.departureGridSpacingDays, designation);
    assert.equal(resolution.halfStepDays.value, cache.metadata.departureGridSpacingDays / 2, designation);
    // the screening object is exactly what it was: nothing is added inside it
    assert.deepEqual(Object.keys(value.screening).sort(), ['grid', 'isCoOrbital', 'minC3', 'minC3Date', 'minC3TofDays', 'nearZeroC3', 'screeningStatus']);
    assert.equal(value.screening.minC3Date, row.minC3Date);
  }
});

test('an L0 body gets null for both added fields, as it does for bestWindowEligibility', async () => {
  const getBody = handler(registerGetBodyTool);
  const value = (await getBody({ designation: '2015 D1' })).structuredContent.value as { screening: Record<string, unknown>; supportedWindow: unknown; minC3DateResolution: unknown; bestWindowEligibility: unknown };
  assert.equal(value.supportedWindow, null);
  assert.equal(value.minC3DateResolution, null);
  assert.equal(value.bestWindowEligibility, null);
  assert.equal(value.screening.minC3, null);
});

test('search_bodies adds both fields to every result row', async () => {
  const search = handler(registerSearchBodiesTool);
  const value = (await search({ limit: 5 })).structuredContent.value as { results: Array<Record<string, unknown>> };
  assert.equal(value.results.length, 5);
  for (const result of value.results) {
    const row = rowOf(result.designation as string);
    assert.deepEqual(result.supportedWindow, supportedWindowField(row), String(result.designation));
    assert.deepEqual(result.minC3DateResolution, dateResolutionField(cache.metadata.departureGridSpacingDays, 'screen-cache-boundary'));
    assert.ok('bestWindowEligibility' in result && 'minC3' in result && 'grid' in result);
  }
});

test('porkchop_scan states the departure step of the grid it ran, and null for a single column', async () => {
  const args = { designation: '101955', departureStart: '2035-09-01', departureEnd: '2035-12-10', tofMinDays: 300, tofMaxDays: 360, M: 0 as const, gridDeparture: 11, gridTof: 3, topN: 3, includeIneligible: false };
  const envelope = await runPorkchopScan(args);
  const summary = (envelope.value as { summary: Record<string, unknown> }).summary;
  const resolution = summary.minC3DateResolution as { departureStepDays: { value: number; units: string; sourceIds: string[] }; halfStepDays: { value: number } };
  assert.equal(resolution.departureStepDays.value, 10);
  assert.equal(resolution.departureStepDays.units, 'days');
  assert.deepEqual(resolution.departureStepDays.sourceIds, ['grid-compute']);
  assert.equal(resolution.halfStepDays.value, 5);
  assert.ok('bestCell' in summary && 'feasibleCells' in summary);

  const oneColumn = await runPorkchopScan({ ...args, gridDeparture: 1 });
  assert.equal(((oneColumn.value as { summary: Record<string, unknown> }).summary).minC3DateResolution, null);
});

// S20 tail (SLICE_20_FOUNDING.md §9.28 item 3): the ruled agent-visible strings of the MCP
// package, verbatim, each beside the behaviour it describes where a probe is cheap.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { runDlaFeasibility } from '../src/tools/dla-feasibility.js';

// dist/mcp/test -> mcp/
const readme = () => readFileSync(new URL('../../../README.md', import.meta.url), 'utf8');

const FK3_CELL = { designation: '2020 FK3', departureDate: '2027-07-11', tofDays: 266, M: 0 as const };

test('U1: the span section records the resolved mismatch, and the server accepts the span it names', async () => {
  const text = readme();
  const section = [
    '## Advertised span vs accepted span (recorded 2026-09-22; resolved before 0.2.0)',
    '',
    'Departures are accepted from 2026-01-01 through 2040-12-30 (UTC), the span the server advertises; 2025-12-31 is refused. `acceptedUtcDateBounds` fixed the earlier mismatch, in which a caller following the advertised lower edge was refused.',
    '',
    'Part of the Aster mission-planning project.',
    '',
  ].join('\n');
  assert.equal(text.slice(text.indexOf('## Advertised span')), section);

  const first = await runDlaFeasibility({ ...FK3_CELL, departureDate: '2026-01-01' });
  assert.equal(first.refusal, undefined);
  const before = await runDlaFeasibility({ ...FK3_CELL, departureDate: '2025-12-31' });
  assert.equal(before.refusal?.code, 'out_of_envelope');
  assert.match(before.refusal?.what_would_help ?? '', /2026-01-01 through 2040-12-30/);
});

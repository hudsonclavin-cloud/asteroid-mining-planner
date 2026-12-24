// S20_MCP_CATALOG R1 (ultrareview #1, F1): get_body and search_bodies say whether each cached best
// window passes the orbitSupport part of the eligibility check, beside values they still serve as
// they always have (they never refuse, SS9.23 item 1).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { bestWindowEligibility } from '../src/tools/best-window.js';
import { l0Designations, loadCatalogContext } from '../src/tools/catalog-shared.js';
import { loadSupportData } from '../src/tools/eligibility-shared.js';
import { runExplainCell } from '../src/tools/explain-cell.js';
import { utcMidnightToJdTdb } from '../src/tools/compute-shared.js';
import { registerGetBodyTool } from '../src/tools/get-body.js';
import { registerSearchBodiesTool } from '../src/tools/search-bodies.js';

type Handler = (args: Record<string, unknown>) => Promise<{ structuredContent: Record<string, unknown> }>;

/** The handler a tool registers (neither catalog tool exports a run function). */
function handler(register: (server: never) => void): Handler {
  let found: Handler | null = null;
  register({ registerTool: (_name: string, _config: unknown, run: Handler) => { found = run; } } as never);
  assert.ok(found);
  return found;
}

interface Window {
  eligible: boolean;
  orbitSupport: { ok: boolean; reason?: string };
  reason?: string;
}

interface BodyValue {
  designation: string;
  bestWindowEligibility: Window | null;
  screening: { screeningStatus: string | null; minC3Date: string | null; minC3TofDays: { value: number } | null } | null;
}

async function getBody(designation: string): Promise<BodyValue> {
  const envelope = (await handler(registerGetBodyTool)({ designation })).structuredContent as { refusal?: unknown; value: BodyValue };
  assert.equal(envelope.refusal, undefined, `${designation}: get_body never refuses a catalog body`);
  return envelope.value;
}

async function searchRow(designation: string): Promise<{ designation: string; bestWindowEligibility: Window | null }> {
  const rows: Array<{ designation: string; bestWindowEligibility: Window | null }> = [];
  let cursor: string | undefined;
  do {
    const envelope = (await handler(registerSearchBodiesTool)({ query: designation, limit: 200, ...(cursor === undefined ? {} : { cursor }) })).structuredContent as {
      value: { results: Array<{ designation: string; bestWindowEligibility: Window | null }>; nextCursor: string | null };
    };
    rows.push(...envelope.value.results.filter((row) => row.designation === designation));
    cursor = envelope.value.nextCursor ?? undefined;
  } while (cursor !== undefined);
  assert.equal(rows.length, 1, `${designation}: exactly one search_bodies row`);
  return rows[0]!;
}

test('R1: 99942 Apophis is not eligible at its cached window, with the reason explain_cell gives at that cell', async () => {
  const body = await getBody('99942');
  // The window itself is served as it always was.
  assert.equal(body.screening?.screeningStatus, 'low_departure_c3');
  assert.equal(body.screening?.minC3Date, '2028-09-14');
  assert.equal(body.screening?.minC3TofDays?.value, 212);

  const window = body.bestWindowEligibility;
  assert.ok(window !== null);
  assert.equal(window.eligible, false);
  assert.equal(window.orbitSupport.ok, false);
  assert.ok(typeof window.reason === 'string' && window.reason.length > 0);
  assert.equal(window.reason, window.orbitSupport.reason);

  const cell = await runExplainCell({ designation: '99942', departureDate: '2028-09-14', tofDays: 212, M: 0 });
  const explained = cell.value as unknown as { feasible: boolean; reason: string; eligibility: { orbitSupport: unknown } };
  assert.equal(explained.feasible, false);
  assert.equal(window.reason, explained.reason, 'the catalog gives explain_cell\'s reason for the same cell');
  assert.deepEqual(window.orbitSupport, explained.eligibility.orbitSupport);
});

test('R1: an L1 body whose cached window departs and arrives before its boundary is eligible', async () => {
  const context = await loadCatalogContext();
  const support = await loadSupportData();
  for (const designation of ['1862', '4660']) {
    const tier = support.get(designation);
    assert.equal(tier?.tier, 'L1', `${designation}: setup, an L1 body`);
    const screen = [...context.screenByBodyId.values()].find((row) => row.designation === designation);
    assert.ok(screen !== undefined && screen.minC3Date !== null && screen.minC3TofDays !== null);
    const arrival = utcMidnightToJdTdb(screen.minC3Date) + screen.minC3TofDays;
    assert.ok(tier!.encounter !== undefined && arrival < tier!.encounter.jd, `${designation}: setup, the window arrives before its encounter`);

    const body = await getBody(designation);
    assert.deepEqual(body.bestWindowEligibility, { eligible: true, orbitSupport: { ok: true } }, designation);
    assert.ok(!('reason' in body.bestWindowEligibility!), 'a passing window carries no reason');
  }
});

test('R1: an L2 quiet body is eligible; an L2 Jupiter-crossing body is not', async () => {
  const support = await loadSupportData();
  assert.equal(support.get('2020 FK3')?.tier, 'L2');
  assert.equal(support.get('2020 FK3')?.subReason, 'unmeasured');
  assert.deepEqual((await getBody('2020 FK3')).bestWindowEligibility, { eligible: true, orbitSupport: { ok: true } });

  assert.equal(support.get('3552')?.subReason, 'structurally-blind-jupiter-crossing');
  const body = await getBody('3552');
  const window = body.bestWindowEligibility;
  assert.ok(window !== null);
  assert.equal(window.eligible, false);
  // The sentence is the one the cell tools give for that body at that cell.
  const cell = await runExplainCell({
    designation: '3552',
    departureDate: body.screening!.minC3Date!,
    tofDays: body.screening!.minC3TofDays!.value,
    M: 0
  });
  const explained = cell.value as unknown as { eligibility: { orbitSupport: unknown } };
  assert.deepEqual(window.orbitSupport, explained.eligibility.orbitSupport);
  assert.equal(window.reason, (explained.eligibility.orbitSupport as { reason: string }).reason);
});

test('R1: a search_bodies row carries the same field as get_body for the same body', async () => {
  for (const designation of ['99942', '1862', '4660', '2020 FK3', '3552', '433', '1P']) {
    const body = await getBody(designation);
    const row = await searchRow(designation);
    assert.ok(body.bestWindowEligibility !== null, `${designation}: has a cached window`);
    assert.deepEqual(row.bestWindowEligibility, body.bestWindowEligibility, designation);
  }
});

test('R1: an L0 body keeps its V3 behaviour and the field is null for it, in both tools', async () => {
  const support = await loadSupportData();
  const l0 = [...support].filter(([, tier]) => tier.tier === 'L0').map(([designation]) => designation);
  assert.ok(l0.includes('2018 LA') && l0.length > 0);
  for (const designation of l0) {
    const body = await getBody(designation);
    assert.equal(body.bestWindowEligibility, null, designation);
    assert.equal(body.screening?.screeningStatus, null, `${designation}: V3, screening fields stay null`);
  }
  const row = await searchRow('2018 LA');
  assert.equal(row.bestWindowEligibility, null);
});

// S21-R9: bestWindowEligibility is read from the support data, so every answer that can carry it names it.
test('0.2.1: get_body and search_bodies list support-data in provenance once, for L0 and non-L0 answers alike', async () => {
  type Answer = { provenance: Array<{ id?: string }> };
  const ids = (answer: unknown) => (answer as Answer).provenance.map((entry) => entry.id);
  const expected = ['catalog-boundary', 'screen-cache-boundary', 'support-data'];
  for (const designation of ['99942', '2020 FK3', '433', '2018 LA']) {
    assert.deepEqual(ids((await handler(registerGetBodyTool)({ designation })).structuredContent), expected, designation);
    assert.deepEqual(ids((await handler(registerSearchBodiesTool)({ query: designation, limit: 50 })).structuredContent), expected, designation);
  }
  // A refusal reads no support data and names none.
  assert.deepEqual(ids((await handler(registerGetBodyTool)({ designation: 'no such body' })).structuredContent), expected.slice(0, 2));
});

// S21-R9: get_body and search_bodies ask for this set on every call.
test('0.2.1: the L0 set is built once and holds exactly the L0 records', async () => {
  const support = await loadSupportData();
  const first = await l0Designations();
  assert.equal(await l0Designations(), first, 'the same Set, not a rebuilt one');
  assert.deepEqual([...first].sort(), [...support].filter(([, tier]) => tier.tier === 'L0').map(([designation]) => designation).sort());
});

test('R1: a body with no screen row or no cached window has no verdict', async () => {
  const support = await loadSupportData();
  const context = await loadCatalogContext();
  const screen = [...context.screenByBodyId.values()].find((row) => row.designation === '1862');
  assert.ok(screen !== undefined);
  const tier = support.get('1862');
  assert.notEqual(bestWindowEligibility(tier, screen), null, 'setup: the window is evaluated');
  assert.equal(bestWindowEligibility(tier, null), null);
  assert.equal(bestWindowEligibility(tier, undefined), null);
  assert.equal(bestWindowEligibility(tier, { ...screen, minC3Date: null }), null);
  assert.equal(bestWindowEligibility(tier, { ...screen, minC3TofDays: null }), null);
  // A body without a tier record is not refused by the check (the cell tools treat it the same way).
  assert.deepEqual(bestWindowEligibility(undefined, screen), { eligible: true, orbitSupport: { ok: true } });
});

// V4 (Nova's R1 copy): the README paragraph, directly after V1's L0 bullet.
const V4 = '`get_body` and `search_bodies` report whether each cached best window passes the `orbitSupport` part of the eligibility check, in `bestWindowEligibility`; a window that fails it carries `eligible:false` and that part\'s sentence, and is not certified.';

test('V4: the README says what bestWindowEligibility reports, right after the L0 bullet', () => {
  // dist/mcp/test -> mcp/
  const lines = readFileSync(new URL('../../../README.md', import.meta.url), 'utf8').split('\n');
  const l0 = lines.findIndex((line) => line.startsWith('- L0 bodies'));
  assert.ok(l0 >= 0);
  assert.equal(lines[l0 + 1], `- ${V4}`);
  assert.equal(lines.filter((line) => line.includes('bestWindowEligibility')).length, 1, 'said once');
});

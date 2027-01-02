// S20 Front E2: the planner's sample-return total (SLICE_20_FOUNDING.md \u00a79.21 E-R1 to E-R8,
// E-1 to E-12), through the mounted page. Part 2 of 3 (S21-0B split by measured duration; no assertion changed).
//
// The harness is tests/helpers/sample-return-total-harness.mjs. Every expected figure is worked by hand (byHand), not taken from the code under test.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installHarness, DASH, PIN_2040, PIN_EARLY, PIN_LATE, SR_MASS_ROW, assertRefused, assertStackComponentsShown, byAttr, byHand, card, click, document, estimateControls, kernelDerivation, labels, modules, oneReturn, panelButton, returnCell, row, sampleReturnAt, stack, syntheticReturn } from './helpers/sample-return-total-harness.mjs';

installHarness('v2-sample-return-total-2');

test('all-earth-span: D-30 and E-10, no estimate', async () => {
  await sampleReturnAt('?body=99942&unsupported=show', PIN_2040);
  assert.equal(kernelDerivation(false).selection.kind, 'all-earth-span');
  assertRefused('Sample-return total not computed: arrives after 2040-12-31 00:00 TDB');
  assert.equal(byAttr(card(), 'data-sample-return', 'no-estimate')[0].textContent, 'No estimate: this search uses Earth positions only up to 2040-12-31 00:00 TDB. A cell that arrives at the asteroid earlier might return by then.');
  assert.equal(estimateControls().length, 0);
});

test('none-converged: D-31 and E-11, no estimate', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, syntheticReturn((gp, M) => [returnCell(gp, 0, M, 'stall')]));
  assertRefused('Sample-return total not computed: no Lambert solution');
  assert.equal(byAttr(card(), 'data-sample-return', 'no-estimate')[0].textContent, modules.sampleCopy.E11_NO_LAMBERT_SOLUTION);
  assert.equal(estimateControls().length, 0);
});

test('not-propagatable: D-32 and E-12 with the message, no estimate', async () => {
  const message = 'Orbit is not elliptical (e = 1.0035), so it cannot be propagated.';
  await sampleReturnAt('?body=99942', PIN_EARLY, (request, worker) => worker.emit({
    type: 'grid-result', direction: 'return', bodyId: request.bodyId, M: request.M, cells: [],
    earthSpanRefusedCount: 0, metadata: {}, compute_ms: 0,
    propagationRefusal: { reason: 'not-elliptical', message },
  }));
  assertRefused('Sample-return total not computed: cannot be propagated');
  assert.equal(byAttr(card(), 'data-sample-return', 'no-estimate')[0].textContent, modules.sampleCopy.e12NotPropagatable(message));
  assert.equal(estimateControls().length, 0);
});

test('computing and error: D-34 and D-35 in place of the figures', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, () => {});
  assertRefused(modules.copy.RETURN_LEG_COMPUTING);
  assert.equal(estimateControls().length, 0);

  await sampleReturnAt('?body=99942', PIN_EARLY, (_message, worker) => worker.emit({ type: 'error', reason: 'kernel exploded' }));
  assertRefused(modules.copy.returnLegErrorText('kernel exploded'));
  assert.equal(estimateControls().length, 0);
});

test('a paired return for another cell never prices this one', () => {
  const pinA = { status: 'ok', depJD: 2_461_000.5, tofDays: 200, M: 0, selectedBranchIndex: 0, selectedBranchLabel: 'single' };
  const pinB = { ...pinA, tofDays: 201 };
  const derivation = {
    selection: { kind: 'selected' },
    cell: { asteroidDepartureTdbSeconds: 1 },
    branch: { vInfAsteroidDepartureKmps: 3, M: 0 },
    entry: { controlDvModelBKmps: 0 },
  };
  const state = { kind: 'computed', pin: pinA };
  assert.equal(modules.sample.readSampleReturn(pinA, state, derivation).kind, 'selected');
  assert.deepEqual(modules.sample.readSampleReturn(pinB, state, derivation), { kind: 'computing' });
  assert.deepEqual(modules.sample.readSampleReturn(pinA, { kind: 'empty' }, null), { kind: 'computing' });
});

// ---------------------------------------------------------------- E1 withholds the total the same way

test('an ineligible outbound cell with a selected return: status line first, total and mass withheld until E-9', async () => {
  await sampleReturnAt('?body=99942&unsupported=show', PIN_LATE);
  const derivation = kernelDerivation(false);
  assert.equal(derivation.selection.kind, 'selected');
  const hand = byHand(derivation.branch.vInfAsteroidDepartureKmps, derivation.branch.vInfEKmps);
  const status = byAttr(card(), 'data-eligibility', 'status')[0].textContent;
  assert.ok(byAttr(stack(), 'data-sample-return', 'total-notes')[0].textContent.startsWith(status));
  assert.equal(row(stack(), 'Total \u0394V'), DASH);
  assert.equal(row(stack(), 'Subtotal'), DASH);
  assert.equal(row(stack(), 'Margin (10% of full \u0394V stack)'), DASH);
  assert.equal(row(card(), SR_MASS_ROW), DASH);
  assert.ok(!document.app.textContent.includes(hand.total), 'the withheld total is on screen');
  assert.ok(!card().textContent.includes(hand.mass), card().textContent);
  assert.equal(estimateControls().length, 1);
  assertStackComponentsShown(labels().departure, labels().entry);

  await click(estimateControls()[0]);
  assert.equal(byAttr(stack(), 'data-sample-return', 'withheld-total')[0].textContent, `Estimate, not certified: ${hand.total}.`);
  assert.ok(card().textContent.includes(`Estimate, not certified: ${hand.mass}.`), card().textContent);
  assert.equal(row(stack(), 'Total \u0394V'), DASH);

  await click(estimateControls()[0]);
  assert.ok(!document.app.textContent.includes(hand.total));
});

test('changing the filter hides a revealed estimate (99942, real kernel)', async () => {
  await sampleReturnAt('?body=99942&unsupported=show', PIN_LATE);
  assert.equal(kernelDerivation(false).selection.kind, 'selected');
  await click(estimateControls()[0]);
  assert.match(card().textContent, /Estimate, not certified/);
  assert.match(stack().textContent, /Estimate, not certified/);

  // Filter on: this cell has no supported return, so E-8 is offered, and not yet shown.
  await click(panelButton('hide them'));
  assert.equal(kernelDerivation(true).selection.kind, 'no-supported');
  assert.equal(estimateControls().length, 1);
  assert.equal(estimateControls()[0].textContent, 'show the estimate');
  assert.doesNotMatch(document.app.textContent, /Estimate, not certified/);
});

test('an L0 body: the total is withheld with EL-4 first, and there is no control', async () => {
  await sampleReturnAt('?body=2018%20LA', PIN_EARLY, oneReturn({ vInfAsteroidDepartureKmps: 3.25 }));
  const refusal = byAttr(card(), 'data-eligibility', 'not-a-valid-target')[0].textContent;
  assert.match(refusal, /^Not a valid target\. /);
  assert.equal(row(stack(), 'Total \u0394V'), DASH);
  assert.equal(row(stack(), 'Subtotal'), DASH);
  assert.equal(row(stack(), 'Margin (10% of full \u0394V stack)'), DASH);
  assert.ok(byAttr(stack(), 'data-sample-return', 'total-notes')[0].textContent.startsWith(refusal));
  assert.equal(estimateControls().length, 0);
});

test('an L0 body: the total\'s notes are EL-4 alone, with no return reason and no E-7', async () => {
  // With a return selected, and while one is still computing (which would add D-34).
  for (const handler of [oneReturn({ vInfAsteroidDepartureKmps: 3.25 }), () => {}]) {
    await sampleReturnAt('?body=2018%20LA', PIN_EARLY, handler);
    const refusal = byAttr(card(), 'data-eligibility', 'not-a-valid-target')[0].textContent;
    assert.equal(byAttr(stack(), 'data-sample-return', 'total-notes')[0].textContent, refusal);
  }
});

// S20 close (SS9.26 item 2.6, E2B-03): a body refused by name shows no burn of a return.
test('an L0 body: the stack\'s departure and entry-control rows show a dash', async () => {
  for (const handler of [oneReturn({ vInfAsteroidDepartureKmps: 3.25 }), () => {}]) {
    await sampleReturnAt('?body=2018%20LA', PIN_EARLY, handler);
    assert.equal(row(stack(), labels().departure), DASH);
    assert.equal(row(stack(), labels().entry), DASH);
    assert.ok(row(stack(), 'Injection').endsWith(' km/s'), 'setup: the stack is shown');
  }
});

// SS9.27 item 2.6: nor does the stack's Assumptions sentence name one.
test('an L0 body: the stack\'s Assumptions sentence names no paired-return departure', async () => {
  // With a return selected, which the sentence would otherwise name, and while one is computing.
  for (const handler of [oneReturn({ vInfAsteroidDepartureKmps: 3.25 }), () => {}]) {
    await sampleReturnAt('?body=2018%20LA', PIN_EARLY, handler);
    // The sentence alone: the departure row's own label also reads "paired return".
    const sentence = stack().textContent.match(/Assumptions: .*?% margin\./)?.[0];
    assert.ok(sentence, stack().textContent);
    assert.ok(sentence.includes('rendezvous = arrival v∞; stationkeeping '), sentence);
    assert.doesNotMatch(sentence, /departure = |paired return/);
  }
});
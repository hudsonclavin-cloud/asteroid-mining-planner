// S20 Front E2: the planner's sample-return total (SLICE_20_FOUNDING.md \u00a79.21 E-R1 to E-R8,
// E-1 to E-12), through the mounted page. Part 3 of 3 (S21-0B split by measured duration; no assertion changed).
//
// The harness is tests/helpers/sample-return-total-harness.mjs. Every expected figure is worked by hand (byHand), not taken from the code under test.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installHarness, DASH, PIN_EARLY, PIN_LATE, SR_MASS_ROW, assertHiddenAfter, assertRedOffersTotalOnly, assertStackComponentsShown, assertTotalWithheld, byAttr, byHand, byHandOneWay, card, choose, chooseSite, click, document, estimateControls, estimateCount, kernelDerivation, modules, mount, oneReturn, otherOption, panelButton, pin, row, sampleReturnAt, selectMode, stack, statusLines, totalNotes, twoReturns, withheldTotal } from './helpers/sample-return-total-harness.mjs';

installHarness('v2-sample-return-total-3');

test('A1: one-way at a cell that fails E1, not RED: total hidden under its status line; E-9 reveals total and mass', async () => {
  await mount('?body=99942');
  await pin(PIN_LATE);
  const hand = byHandOneWay();
  const status = statusLines();
  assert.match(status, /^Outside the supported orbit model: /, status);
  assert.doesNotMatch(row(card(), 'Dogleg penalty'), /RED|AMBER|exceeds/, 'setup: a GREEN cell');
  assertTotalWithheld(hand.total);
  assertStackComponentsShown();
  // The notes are the status line alone: E-6 and E-7 are sample-return lines.
  assert.equal(totalNotes().length, 1);
  assert.equal(totalNotes()[0].textContent, status);
  assert.equal(estimateControls().length, 1);
  assert.equal(estimateCount(), 0);

  await click(estimateControls()[0]);
  assert.deepEqual(withheldTotal(), [`Estimate, not certified: ${hand.total}.`]);
  assert.ok(card().textContent.includes(`Estimate, not certified: ${hand.mass}.`), card().textContent);
  assert.equal(totalNotes()[0].textContent, `${status}Estimate, not certified: ${hand.total}.`);
  assert.equal(row(stack(), 'Total \u0394V'), DASH);
  assert.equal(row(card(), 'Delivered mass'), DASH);

  await click(estimateControls()[0]);
  assert.equal(estimateCount(), 0);
});

test('A1: one-way at RED plus an E1 failure: E-9 offers the total and never a mass', async () => {
  await mount('?body=99942', null, 75);
  await pin(PIN_LATE);
  const hand = byHandOneWay();
  await assertRedOffersTotalOnly(hand.total, hand.mass, 'Delivered mass');
});

test('A1: sample return at RED plus an E1 failure: the same', async () => {
  await sampleReturnAt('?body=99942&unsupported=show', PIN_LATE, null, 75);
  const derivation = kernelDerivation(false);
  assert.equal(derivation.selection.kind, 'selected');
  const hand = byHand(derivation.branch.vInfAsteroidDepartureKmps, derivation.branch.vInfEKmps);
  await assertRedOffersTotalOnly(hand.total, hand.mass, SR_MASS_ROW);
});

test('A1: sample return at RED plus an E1 failure with no supported return has one control, not two', async () => {
  await sampleReturnAt('?body=99942', PIN_LATE, null, 75);
  assert.equal(row(card(), 'Dogleg penalty'), 'exceeds site capability', 'setup: a RED cell');
  assert.equal(estimateControls().length, 1);
  await click(estimateControls()[0]);
  const off = kernelDerivation(false);
  const hand = byHand(off.branch.vInfAsteroidDepartureKmps, off.branch.vInfEKmps);
  assert.ok(card().textContent.includes(modules.sampleCopy.e8TotalEstimate(hand.total, '2028-09-12', 'Earth')), card().textContent);
  assert.ok(!document.app.textContent.includes(hand.mass), 'a mass is on screen at RED');
});

test('A1: a cell that passes E1 is unchanged in both modes, RED or not', async () => {
  for (const dla of [10, 75]) {
    await mount('?body=99942', oneReturn({ vInfAsteroidDepartureKmps: 3.25 }), dla);
    await pin(PIN_EARLY);
    assert.equal(row(stack(), 'Total \u0394V'), byHandOneWay().total);
    assert.equal(totalNotes().length, 0);
    assert.equal(estimateControls().length, 0);
    await selectMode('sample-return');
    assert.equal(row(stack(), 'Total \u0394V'), byHand(3.25, 3).total);
    assert.equal(totalNotes().length, 1);
    assert.equal(byAttr(stack(), 'data-sample-return', 'status').length, 0);
    assert.equal(estimateControls().length, 0);
  }
});

test('A1: an L0 body in one-way mode shows no total, EL-4 and no control', async () => {
  await mount('?body=2018%20LA');
  await pin(PIN_EARLY);
  const refusal = byAttr(card(), 'data-eligibility', 'not-a-valid-target')[0].textContent;
  assert.equal(row(stack(), 'Total \u0394V'), DASH);
  assert.equal(totalNotes()[0].textContent, refusal);
  assert.equal(estimateControls().length, 0);
});

test('A1: the pin, site, vehicle and mode each hide a revealed one-way total at RED', async () => {
  await mount('?body=99942', oneReturn({ vInfAsteroidDepartureKmps: 3.25 }), 75);
  await pin(PIN_LATE);
  await assertHiddenAfter('pin', () => pin({ clientX: PIN_LATE.clientX, clientY: PIN_LATE.clientY + 19 }));
  await assertHiddenAfter('vehicle', () => choose('Launch vehicle', otherOption));
  await assertHiddenAfter('mode', () => selectMode('sample-return'));
  await selectMode('one-way');
  // At Vandenberg SFB nothing is RED; the post-boundary cell still fails E1.
  await assertHiddenAfter('site', () => chooseSite('Vandenberg SFB'));
});

// SS9.29 N1: this test encoded EL-3 withholding the stack's total. The pairing alone no longer does:
// the stack shows its total at Vandenberg SFB, and E-9 reveals the mass only.
test('A1: the filter hides a revealed sample-return mass estimate; the total stays shown at an EL-3-only cell', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, twoReturns);
  // Vandenberg SFB fails the pairing only, so both filter states have a selected return.
  await chooseSite('Vandenberg SFB');
  assert.equal(row(stack(), 'Total \u0394V'), byHand(3.25, 8).total);
  await click(estimateControls()[0]);
  assert.deepEqual(withheldTotal(), []);
  assert.equal(estimateCount(), 1, 'the mass only');
  assert.ok(card().textContent.includes(`Estimate, not certified: ${byHand(3.25, 8).mass}.`), card().textContent);
  assert.equal(row(stack(), 'Total \u0394V'), byHand(3.25, 8).total);
  await click(panelButton('show it'));
  assert.equal(estimateCount(), 0);
  assert.equal(estimateControls()[0].textContent, 'show the estimate');
  assert.equal(row(stack(), 'Total \u0394V'), byHand(1.5, 9).total);
});
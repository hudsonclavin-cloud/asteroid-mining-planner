// S20 Front E2: the planner's sample-return total (SLICE_20_FOUNDING.md \u00a79.21 E-R1 to E-R8,
// E-1 to E-12), through the mounted page. Part 1 of 3 (S21-0B split by measured duration; no assertion changed).
//
// The harness is tests/helpers/sample-return-total-harness.mjs. Every expected figure is worked by hand (byHand), not taken from the code under test.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installHarness, C3, DASH, DAY, EARTH_MU, J2000, PARKING_RADIUS_KM, PIN_EARLY, PIN_LATE, SR_MASS_ROW, V_INF_ARR, assertRefused, byAttr, byHand, card, click, document, estimateControls, harness, historyUrls, kernelDerivation, labels, location, modules, mount, oneReturn, onlyUnsupported, panelButton, panelText, pin, row, sampleReturnAt, stack, twoReturns } from './helpers/sample-return-total-harness.mjs';

installHarness('v2-sample-return-total-1');

// ---------------------------------------------------------------- selected

test('a supported total, checked by hand against its lines: paired departure, entry control inside both margins', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, oneReturn({ vInfAsteroidDepartureKmps: 3.25, vInfEKmps: 8, vInfE: [8, 0, 0] }));
  const hand = byHand(3.25, 8);
  assert.ok(hand.entryKmps > 1, 'setup: entry control must be non-zero');
  assert.notEqual(3.25, V_INF_ARR, 'setup: the departure burn must differ from the rendezvous burn');
  const l = labels();

  assert.equal(row(stack(), 'Rendezvous'), '2.000 km/s');
  assert.equal(row(stack(), l.departure), hand.stackDeparture);
  assert.equal(row(stack(), l.entry), hand.stackEntry);
  assert.equal(row(stack(), 'Subtotal'), hand.subtotal);
  assert.equal(row(stack(), 'Margin (10% of full \u0394V stack)'), hand.margin);
  assert.equal(row(stack(), 'Total \u0394V'), hand.total);

  assert.equal(row(card(), 'Rendezvous burn'), '2,000 m/s');
  assert.equal(row(card(), l.departure), hand.cardDeparture);
  assert.equal(row(card(), l.entry), hand.cardEntry);
  assert.equal(row(card(), 'Margin (5% of deterministic maneuver \u0394V; stationkeeping not margined)'), hand.cardMargin);
  assert.equal(row(card(), SR_MASS_ROW), hand.mass);
  assert.ok(card().textContent.includes(`${hand.mass}at Earth entry, after the round trip to 99942 `), card().textContent);
  assert.ok(!card().textContent.includes('delivered to'), card().textContent);
  assert.equal(row(card(), 'Delivered mass'), undefined);

  // MG-2 and MG-3 with MG-1 as the base.
  assert.ok(card().textContent.includes('Margin here is 5% of rendezvous, departure and entry-control \u0394V; the \u0394V stack below applies 10% to the full stack.'));
  assert.ok(stack().textContent.includes('Margin here is 10% of the full stack; the Modeled delivered mass card applies 5% to rendezvous, departure and entry-control \u0394V only.'));
  // E-2 names this return, E-6 the boundary, E-7 the choice; the retired text is gone.
  const dep = modules.formatJd.formatJdTdb(J2000 + harness.returnResults[0].cells[0].asteroidDepartureTdbSeconds / DAY);
  assert.ok(stack().textContent.includes(modules.sampleCopy.e2DepartureAssumption(dep, '0')), stack().textContent);
  assert.ok(stack().textContent.includes(modules.sampleCopy.E7_NO_DURATION_NOTE));
  assert.ok(stack().textContent.includes(modules.sampleCopy.e6FilterNote('2028-09-12', 'Earth')));
  assert.doesNotMatch(document.app.textContent, /symmetric-return|Sample-return totals here still assume|Sample-return total not computed/);
  assert.equal(estimateControls().length, 0);
});

test('entry speed within the profile: the entry-control line is 0 and adds nothing', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, oneReturn({ vInfAsteroidDepartureKmps: 3.25 }));
  assert.equal(kernelDerivation(true).entry.screen.exceedsLimit, false, 'setup: within the profile');
  const hand = byHand(3.25, 3);
  assert.equal(hand.entryKmps, 0);
  assert.equal(row(stack(), labels().entry), '0.000 km/s');
  assert.equal(row(card(), labels().entry), '0 m/s');
  assert.equal(row(stack(), 'Total \u0394V'), hand.total);
  assert.equal(row(card(), SR_MASS_ROW), hand.mass);
});

test('the total pays the return the Return leg panel shows (99942, real kernel)', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY);
  const derivation = kernelDerivation(true);
  assert.equal(derivation.selection.kind, 'selected');
  const { vInfAsteroidDepartureKmps, vInfEKmps } = derivation.branch;
  assert.notEqual(vInfAsteroidDepartureKmps.toFixed(3), V_INF_ARR.toFixed(3), 'setup: not the rendezvous burn');
  const hand = byHand(vInfAsteroidDepartureKmps, vInfEKmps);
  assert.equal(row(stack(), labels().departure), hand.stackDeparture);
  assert.equal(row(stack(), labels().entry), hand.stackEntry);
  assert.equal(row(stack(), 'Total \u0394V'), hand.total);
  assert.equal(row(card(), SR_MASS_ROW), hand.mass);
  assert.ok(panelText().includes(modules.copy.asteroidDepartureVInfText(vInfAsteroidDepartureKmps.toFixed(3))), panelText());
  // E2A-01: E-2 names this return's date and revolution count. The planner selects M=1 here.
  assert.equal(derivation.branch.M, 1, 'setup: a non-zero M, so a fixed 0 would be wrong');
  const dep = modules.formatJd.formatJdTdb(J2000 + derivation.cell.asteroidDepartureTdbSeconds / DAY);
  const e2 = modules.sampleCopy.e2DepartureAssumption(dep, String(derivation.branch.M));
  assert.ok(stack().textContent.includes(e2), stack().textContent);
});

test('the total follows the supported-windows filter, on and off, without recomputing', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, twoReturns);
  const supported = byHand(3.25, 8);
  const unfiltered = byHand(1.5, 9);
  assert.notEqual(supported.total, unfiltered.total, 'setup: the filter must change the total');
  assert.equal(row(stack(), 'Total \u0394V'), supported.total);
  assert.equal(row(stack(), labels().departure), supported.stackDeparture);
  assert.equal(row(card(), SR_MASS_ROW), supported.mass);

  await click(panelButton('show it'));
  assert.equal(row(stack(), 'Total \u0394V'), unfiltered.total);
  assert.equal(row(stack(), labels().departure), unfiltered.stackDeparture);
  // Filter off: the cell is still the supported outbound one, so nothing is withheld.
  assert.equal(row(card(), SR_MASS_ROW), unfiltered.mass);
  assert.ok(stack().textContent.includes(modules.sampleCopy.e6FilterNote('2028-09-12', 'Earth')));

  await click(panelButton('hide it'));
  assert.equal(row(stack(), 'Total \u0394V'), supported.total);
  assert.equal(harness.returnResults.length, 2);
});

test('one-way mode has no sample-return lines and the same total as before', async () => {
  await mount('?body=99942', oneReturn({ vInfAsteroidDepartureKmps: 3.25 }));
  await pin(PIN_EARLY);
  const injection = Math.sqrt(C3 + (2 * EARTH_MU) / PARKING_RADIUS_KM) - Math.sqrt(EARTH_MU / PARKING_RADIUS_KM);
  assert.equal(row(stack(), 'Total \u0394V'), `${((injection + V_INF_ARR + 0.15) * 1.1).toFixed(3)} km/s`);
  assert.equal(row(stack(), labels().departure), undefined);
  assert.equal(row(card(), labels().departure), undefined);
  assert.equal(byAttr(document.app, 'data-sample-return', 'total-notes').length, 0);
  assert.ok(!document.app.textContent.includes(modules.sampleCopy.E7_NO_DURATION_NOTE));
});

// ---------------------------------------------------------------- refusals

test('no-supported: dashes and D-29 everywhere, the estimate only behind E-9, and showing it changes nothing', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, onlyUnsupported);
  assertRefused('Sample-return total not computed: no supported return \u2014 turn off the filter');
  assert.equal(byAttr(document.app, 'data-sample-return', 'no-estimate').length, 0);
  assert.equal(estimateControls().length, 1);
  assert.equal(estimateControls()[0].textContent, 'show the estimate');

  const panelBefore = panelText();
  const urlBefore = location.search;
  const urlWrites = historyUrls.length;
  const stackBefore = stack().textContent;
  await click(estimateControls()[0]);
  const hand = byHand(1.5, 9);
  assert.equal(estimateControls()[0].textContent, 'hide the estimate');
  assert.ok(card().textContent.includes(modules.sampleCopy.e8TotalEstimate(hand.total, '2028-09-12', 'Earth')), card().textContent);
  assert.ok(card().textContent.includes(modules.sampleCopy.e8MassEstimate(hand.mass)), card().textContent);
  assert.equal(panelText(), panelBefore);
  assert.equal(location.search, urlBefore);
  assert.equal(historyUrls.length, urlWrites);
  assert.equal(stack().textContent, stackBefore);
  assert.equal(row(card(), SR_MASS_ROW).startsWith(DASH), true);

  await click(estimateControls()[0]);
  assert.doesNotMatch(document.app.textContent, /Estimate, not certified/);

  // D-29's control is the page's filter: the return is then selected and totalled.
  await click(byAttr(stack(), 'data-sample-return', 'turn-off-filter')[0]);
  assert.equal(row(stack(), 'Total \u0394V'), hand.total);
  assert.equal(row(card(), SR_MASS_ROW), hand.mass);
  assert.equal(estimateControls().length, 0);
});

test('no-supported on a RED cell: E-8 gives the estimate total and never a mass', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, onlyUnsupported, 75);
  assert.equal(row(card(), 'Dogleg penalty'), 'exceeds site capability', 'setup: a RED cell');
  assert.equal(estimateControls().length, 1);

  await click(estimateControls()[0]);
  const hand = byHand(1.5, 9);
  assert.ok(card().textContent.includes(modules.sampleCopy.e8TotalEstimate(hand.total, '2028-09-12', 'Earth')), card().textContent);
  assert.doesNotMatch(document.app.textContent, /on the same return/);
  assert.ok(!card().textContent.includes(hand.mass), card().textContent);
  assert.equal(row(card(), SR_MASS_ROW).startsWith(DASH), true);
});

test('no-supported on an AMBER cell: the revealed E-8 mass keeps the AMBER caveat after it', async () => {
  await sampleReturnAt('?body=99942', PIN_EARLY, onlyUnsupported, 40);
  assert.match(row(card(), 'Dogleg penalty'), /AMBER/, 'setup: an AMBER cell');
  // The headline's own caveat is not the one asked for: read only the block that holds E-9.
  const block = () => byAttr(card(), 'data-sample-return', 'headline')[0].textContent;
  const { AMBER_MASS_CAVEAT } = modules.eligibilityCopy;
  assert.ok(!block().includes(AMBER_MASS_CAVEAT), block());

  await click(estimateControls()[0]);
  const mass = modules.sampleCopy.e8MassEstimate(byHand(1.5, 9).mass);
  assert.ok(block().includes(mass), block());
  assert.ok(block().indexOf(AMBER_MASS_CAVEAT) > block().indexOf(mass), block());
});

test('a post-boundary cell with no supported return: E1\'s status line comes first, then E-4, and E-8 uses the filter-off return (real kernel)', async () => {
  await sampleReturnAt('?body=99942', PIN_LATE);
  assert.equal(kernelDerivation(true).selection.kind, 'no-supported');
  const status = byAttr(card(), 'data-eligibility', 'status')[0].textContent;
  const notes = byAttr(stack(), 'data-sample-return', 'total-notes')[0].textContent;
  assert.ok(notes.startsWith(status), notes);
  assert.ok(notes.indexOf('Sample-return total not computed') === status.length, notes);
  assert.ok(card().textContent.indexOf(status) < card().textContent.indexOf('Sample-return total not computed'));
  assert.equal(estimateControls().length, 1);
  await click(estimateControls()[0]);
  const off = kernelDerivation(false);
  const hand = byHand(off.branch.vInfAsteroidDepartureKmps, off.branch.vInfEKmps);
  assert.ok(card().textContent.includes(modules.sampleCopy.e8TotalEstimate(hand.total, '2028-09-12', 'Earth')), card().textContent);
});
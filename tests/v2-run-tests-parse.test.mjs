// S21-0B (B16): the runner's summary parser reads the reporter's FINAL summary.
// It is fed recorded outputs in both reporter forms: the spec form that Node 24
// prints when stdout is a pipe ("\u2139 pass N") and the TAP form ("# pass N").

import assert from 'node:assert/strict';
import test from 'node:test';

import { nodeMajor, nodeVersionWarning, parseCounts } from '../tools/run-tests-parse.mjs';

const FORMS = [
  { name: 'spec', mark: '\u2139', tick: '\u2714', cross: '\u2716' },
  { name: 'tap', mark: '#', tick: 'ok', cross: 'not ok' },
];

function summary(mark, { tests, pass, fail }) {
  return [
    `${mark} tests ${tests}`,
    `${mark} suites 0`,
    `${mark} pass ${pass}`,
    `${mark} fail ${fail}`,
    `${mark} cancelled 0`,
    `${mark} skipped 0`,
    `${mark} todo 0`,
    `${mark} duration_ms 82.469314`,
    '',
  ].join('\n');
}

for (const form of FORMS) {
  test(`${form.name} form: a test named "the pass 3 case" does not beat the summary`, () => {
    const output = [
      `${form.tick} the pass 3 case (0.4ms)`,
      `${form.tick} fail 0 appears in this test name (0.1ms)`,
      `${form.tick} four more tests (0.2ms)`,
      summary(form.mark, { tests: 5, pass: 5, fail: 0 }),
    ].join('\n');
    assert.deepEqual(parseCounts(output), { pass: 5, fail: 0 });
  });

  test(`${form.name} form: a body line that looks like a summary loses to the last one`, () => {
    const output = [
      `${form.mark} pass 9`,
      `${form.mark} fail 9`,
      `${form.tick} one test (0.2ms)`,
      summary(form.mark, { tests: 1, pass: 1, fail: 0 }),
    ].join('\n');
    assert.deepEqual(parseCounts(output), { pass: 1, fail: 0 });
  });

  test(`${form.name} form: a summary with failures`, () => {
    const output = [
      `${form.tick} good (0.2ms)`,
      `${form.cross} bad (0.3ms)`,
      summary(form.mark, { tests: 4, pass: 3, fail: 1 }),
    ].join('\n');
    assert.deepEqual(parseCounts(output), { pass: 3, fail: 1 });
  });

  test(`${form.name} form: an output with no summary gives null`, () => {
    const output = [
      `${form.tick} the pass 3 case (0.4ms)`,
      `${form.cross} fail 2 in a name (0.1ms)`,
      'killed before the reporter finished',
    ].join('\n');
    assert.equal(parseCounts(output), null);
  });

  test(`${form.name} form: an output with only one of the two summary lines gives null`, () => {
    assert.equal(parseCounts(`${form.mark} pass 4\n`), null);
  });

  test(`${form.name} form: stderr lines interleaved before the summary`, () => {
    const output = [
      `${form.tick} first (0.2ms)`,
      '(node:123) ExperimentalWarning: something on stderr',
      'a stderr line that says pass 7 and fail 7',
      `${form.tick} second (0.2ms)`,
      '(node:123) another stderr line',
      summary(form.mark, { tests: 2, pass: 2, fail: 0 }),
    ].join('\n');
    assert.deepEqual(parseCounts(output), { pass: 2, fail: 0 });
  });

  test(`${form.name} form: CRLF line endings are read`, () => {
    const output = summary(form.mark, { tests: 6, pass: 5, fail: 1 }).replace(/\n/g, '\r\n');
    assert.deepEqual(parseCounts(output), { pass: 5, fail: 1 });
  });
}

// ---------------------------------------------------------------- B17: the Node-version line

test('the version check warns on a mismatched major version, in the ruled words', () => {
  assert.equal(
    nodeVersionWarning('v22.23.5', '24\n'),
    "WARNING: Node v22.23.5 differs from CI's 24 (.nvmrc); results may differ from CI.",
  );
  assert.equal(
    nodeVersionWarning('v26.7.0', '24'),
    "WARNING: Node v26.7.0 differs from CI's 24 (.nvmrc); results may differ from CI.",
  );
});

test('the version check says nothing when the major version matches', () => {
  assert.equal(nodeVersionWarning('v24.24.0', '24\n'), null);
  assert.equal(nodeVersionWarning('v24.0.0', 'v24.1\r\n'), null);
});

test('the version check never fails a run: an empty or unreadable .nvmrc gives no warning', () => {
  assert.equal(nodeVersionWarning('v24.24.0', ''), null);
  assert.equal(nodeVersionWarning('v24.24.0', 'lts/*\n'), null);
  assert.equal(nodeVersionWarning('not-a-version', '24'), null);
});

test('nodeMajor reads the major number from the forms node -v and .nvmrc use', () => {
  assert.equal(nodeMajor('v24.24.0'), 24);
  assert.equal(nodeMajor('24'), 24);
  assert.equal(nodeMajor(' v8.1\n'), 8);
  assert.equal(nodeMajor('lts/*'), null);
});

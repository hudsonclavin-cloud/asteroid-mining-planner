import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

// S21-R6 / LOCK-12: the weekly check fails when the rolling sky data has fewer than 60 days left.
// A fixed clock is put on both sides of the 60-day line, one second apart, through the function and through the
// command the workflow runs.

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scriptPath = path.join(repoRoot, 'tools', 'build', 'check-rolling-coverage.mjs');
const { rollingCoverage, coverageEndUtcMs, MINIMUM_DAYS_LEFT, ROLLING_FILE_PATHS } = await import(pathToFileURL(scriptPath).href);

const DAY_MS = 86_400_000;
const fixtures = ROLLING_FILE_PATHS.map((relative) => JSON.parse(fs.readFileSync(path.join(repoRoot, relative), 'utf8')));
const provenance = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tools', 'slice21-research', 'sky-roll', 'provenance.json'), 'utf8'));
const endMs = coverageEndUtcMs(fixtures);
const onTheLine = endMs - MINIMUM_DAYS_LEFT * DAY_MS;

const runCheck = (now) => spawnSync(process.execPath, [scriptPath, '--now', now], { cwd: repoRoot, encoding: 'utf8' });

test('the minimum is 60 days and the four rolling files are the ones checked', () => {
  assert.equal(MINIMUM_DAYS_LEFT, 60);
  assert.deepEqual(ROLLING_FILE_PATHS, provenance.files.map((file) => file.path));
});

test('the end of coverage is the last sample of the data: the recorded window end at 00:00 TDB, in UTC', () => {
  // 00:00 TDB is 69.184 s before 00:00 UTC of the same calendar date.
  assert.equal(endMs, Date.parse(`${provenance.window.endDate}T00:00:00Z`) - 69_184);
});

test('exactly 60 days left passes; one second less fails', () => {
  const on = rollingCoverage(fixtures, onTheLine);
  assert.equal(on.daysLeft, 60);
  assert.equal(on.ok, true);
  const past = rollingCoverage(fixtures, onTheLine + 1000);
  assert.ok(past.daysLeft < 60 && past.daysLeft > 59.9999);
  assert.equal(past.ok, false);
  assert.equal(rollingCoverage(fixtures, onTheLine - 1000).ok, true);
  assert.equal(rollingCoverage(fixtures, endMs + DAY_MS).ok, false, 'after the end there is less than nothing left');
  assert.equal(rollingCoverage(fixtures, endMs - 150 * DAY_MS).ok, true);
});

test('the command exits 0 on the line and 1 one second past it, and says which', () => {
  const on = runCheck(new Date(onTheLine).toISOString());
  assert.equal(on.status, 0, on.stdout + on.stderr);
  assert.match(on.stdout, /^OK: .*60\.00 days left/m);
  const past = runCheck(new Date(onTheLine + 1000).toISOString());
  assert.equal(past.status, 1, past.stdout + past.stderr);
  assert.match(past.stdout, /^FAIL: .*59\.99 days left/m, 'a failing check never prints 60.00');
});

test('a clock that cannot be read fails the check instead of passing it', () => {
  const result = runCheck('not-a-time');
  assert.equal(result.status, 1);
  // and says what is wrong with the command, not what a date library said
  assert.match(result.stderr, /FAIL: --now must be an ISO time, got not-a-time/);
});

test('one series that ends early ends the coverage for all', () => {
  const short = structuredClone(fixtures);
  const [firstName] = Object.keys(short[2].targets);
  const records = short[2].targets[firstName].records;
  const lastJd = records.at(-1)[0];
  short[2].targets[firstName].records = records.filter((row) => row[0] <= lastJd - 10);
  assert.equal(coverageEndUtcMs(short), endMs - 10 * DAY_MS);
  assert.equal(rollingCoverage(short, onTheLine).ok, false, '50 days left for one body is 50 days left');
});

test('a file with no series is an error, not a pass', () => {
  assert.throws(() => rollingCoverage([{ targets: {} }], onTheLine));
});

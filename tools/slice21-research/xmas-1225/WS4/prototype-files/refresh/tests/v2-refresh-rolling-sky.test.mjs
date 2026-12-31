import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

// S21-R6, S21-R7, LOCK-12: the window the refresh job asks for, and the checks a regenerated file must pass before
// it replaces a committed one. The job's network path is run by hand (see the run folder's report); these tests
// hold the two decisions the script makes on its own.

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { windowFor, checkRollingFile, ROLLING_FILES, WINDOW_DAYS_INCLUSIVE } = await import(
  pathToFileURL(path.join(repoRoot, 'tools', 'build', 'refresh-rolling-sky.mjs')).href
);
const provenance = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tools', 'slice21-research', 'sky-roll', 'provenance.json'), 'utf8'));
const readJson = (relative) => JSON.parse(fs.readFileSync(path.join(repoRoot, relative), 'utf8'));

test('the window is 151 days inclusive and starts the day before the run', () => {
  assert.equal(WINDOW_DAYS_INCLUSIVE, 151);
  assert.deepEqual(windowFor('2027-01-02'), {
    startDate: '2027-01-01',
    endDate: '2027-05-31',
    startJd: 2461406.5,
    endJd: 2461556.5,
    timeScale: 'TDB',
    daysInclusive: 151,
  });
  const leap = windowFor('2028-01-01');
  assert.equal(leap.startDate, '2027-12-31');
  assert.equal(leap.endDate, '2028-05-29', '2028 is a leap year: 29 February is inside the window');
  assert.equal(leap.endJd - leap.startJd + 1, 151);
});

test('the window the committed data has is the window of a run on the day after its start', () => {
  const next = new Date(Date.parse(`${provenance.window.startDate}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const window = windowFor(next);
  assert.equal(window.startDate, provenance.window.startDate);
  assert.equal(window.endDate, provenance.window.endDate);
  assert.equal(window.startJd, provenance.window.startJd);
  assert.equal(window.endJd, provenance.window.endJd);
});

test('a date that does not exist is refused', () => {
  assert.throws(() => windowFor('2027-02-30'));
  assert.throws(() => windowFor('27-1-2'));
  assert.throws(() => windowFor(undefined));
});

test('the job writes exactly the four files the provenance record lists', () => {
  assert.deepEqual(ROLLING_FILES.map((file) => file.out).sort(), provenance.files.map((file) => file.path).sort());
});

test('each committed rolling file passes the checks against its own window', () => {
  for (const file of ROLLING_FILES) {
    const fixture = readJson(file.out);
    assert.deepEqual(checkRollingFile(fixture, fixture, provenance.window), [], file.out);
  }
});

test('a regenerated file is refused when a body is missing, the window is off, a sample is lost or a value is not a number', () => {
  const file = ROLLING_FILES[0].out;
  const committed = readJson(file);
  const [firstName] = Object.keys(committed.targets);
  const problemsOf = (change) => {
    const built = structuredClone(committed);
    change(built);
    return checkRollingFile(built, committed, provenance.window);
  };
  assert.match(problemsOf((built) => { delete built.targets[firstName]; }).join('\n'), /bodies are/);
  assert.match(problemsOf((built) => { built.targets[firstName].records.shift(); }).join('\n'), /first sample JD/);
  assert.match(problemsOf((built) => { built.targets[firstName].records.pop(); }).join('\n'), /last sample JD/);
  assert.match(problemsOf((built) => { built.targets[firstName].records.splice(40, 1); }).join('\n'), /samples, the committed file has|uneven spacing/);
  assert.match(problemsOf((built) => { built.targets[firstName].records[7][3] = null; }).join('\n'), /not seven finite numbers/);
  // JSON can carry a number too large to hold (1e999 parses to Infinity): that is not a position either
  assert.match(problemsOf((built) => { built.targets[firstName].records[7][3] = JSON.parse('1e999'); }).join('\n'), /sample 7 is not seven finite numbers/);
  assert.match(problemsOf((built) => { built.targets[firstName].records[9].pop(); }).join('\n'), /sample 9 is not seven finite numbers/);
  assert.match(problemsOf((built) => { built.timeScale = 'UTC'; }).join('\n'), /timeScale/);
  // the same data against next month's window: every series starts and ends on the wrong day
  const later = { ...provenance.window, startJd: provenance.window.startJd + 30, endJd: provenance.window.endJd + 30 };
  const stale = checkRollingFile(committed, committed, later);
  assert.equal(stale.length, 2 * Object.keys(committed.targets).length);
});

test('a series resampled at twice the step keeps its ends and its even spacing, and is refused for its sample count', () => {
  const file = ROLLING_FILES[0].out;
  const committed = readJson(file);
  const [firstName] = Object.keys(committed.targets);
  const built = structuredClone(committed);
  const records = built.targets[firstName].records;
  assert.equal(records.length % 2, 1, 'an odd count, so every second sample keeps the first and the last');
  built.targets[firstName].records = records.filter((_, index) => index % 2 === 0);
  const problems = checkRollingFile(built, committed, provenance.window);
  assert.equal(problems.length, 1, problems.join('\n'));
  assert.match(problems[0], /samples, the committed file has/);
});

test('a lost sample in the middle is caught even when the count is not compared', () => {
  const file = ROLLING_FILES[0].out;
  const committed = readJson(file);
  const [firstName] = Object.keys(committed.targets);
  const built = structuredClone(committed);
  built.targets[firstName].records.splice(40, 1);
  const previousWithSameCount = structuredClone(built);
  assert.match(checkRollingFile(built, previousWithSameCount, provenance.window).join('\n'), /uneven spacing/);
});

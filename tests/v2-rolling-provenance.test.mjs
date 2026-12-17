import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// Provenance of the four rolling solar-system sky-data files (S21 R-6, S21_0A).
// tools/slice21-research/sky-roll/provenance.json records each file's bytes and sha256 and
// the window the files cover. This test recomputes both from the files on disk, so a rolled
// file that is edited, regenerated or truncated without the provenance record fails here.
// Uses only node built-ins and paths relative to this file.

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const provenancePath = path.join(repoRoot, 'tools', 'slice21-research', 'sky-roll', 'provenance.json');
const provenance = JSON.parse(fs.readFileSync(provenancePath, 'utf8'));

const EXPECTED_FILES = [
  'src/v2/data/horizons-inner-system-rolling.json',
  'src/v2/data/horizons-jupiter-system-rolling.json',
  'src/v2/data/horizons-mars-system-rolling.json',
  'src/v2/data/horizons-saturn-system-rolling.json',
];

const UNIX_EPOCH_JD = 2_440_587.5;
const jdToDate = (jd) => new Date((jd - UNIX_EPOCH_JD) * 86_400_000).toISOString().slice(0, 10);

function readBuffer(relPath) {
  return fs.readFileSync(path.join(repoRoot, ...relPath.split('/')));
}

test('provenance.json lists exactly the four rolling files', () => {
  assert.deepEqual(provenance.files.map((file) => file.path), EXPECTED_FILES);
});

test('each rolling file matches its recorded bytes and sha256', () => {
  for (const entry of provenance.files) {
    const buffer = readBuffer(entry.path);
    assert.equal(buffer.length, entry.bytes, `${entry.path}: byte length differs from provenance.json`);
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    assert.equal(sha256, entry.sha256, `${entry.path}: sha256 differs from provenance.json`);
  }
});

test('the window in provenance.json is self-consistent', () => {
  const { window } = provenance;
  assert.equal(jdToDate(window.startJd), window.startDate);
  assert.equal(jdToDate(window.endJd), window.endDate);
  assert.equal(window.endJd - window.startJd + 1, window.daysInclusive);
});

test('every series in every rolling file starts and ends on the recorded window dates', () => {
  const { window } = provenance;
  for (const entry of provenance.files) {
    const fixture = JSON.parse(readBuffer(entry.path).toString('utf8'));
    const series = Object.entries(fixture.targets);
    assert.ok(series.length > 0, `${entry.path}: no targets`);
    for (const [name, target] of series) {
      const { records } = target;
      assert.equal(jdToDate(records[0][0]), window.startDate, `${entry.path} ${name}: first sample date`);
      assert.equal(jdToDate(records.at(-1)[0]), window.endDate, `${entry.path} ${name}: last sample date`);
    }
  }
});

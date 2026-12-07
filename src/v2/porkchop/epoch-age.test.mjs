import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// S20 Front D step 5: the epoch-age helper, a magnitude to 0.1 year.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-epoch-age');
const DAY = 86400;
const YEAR = 365.25 * DAY;

let modulePromise = null;
function loadModule() {
  modulePromise ??= (async () => {
    fs.rmSync(tempOutDir, { recursive: true, force: true });
    fs.mkdirSync(tempOutDir, { recursive: true });
    const result = spawnSync(process.execPath, [
      path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
      '--pretty', 'false', '--outDir', tempOutDir, '--rootDir', path.join(repoRoot, 'src', 'v2'),
      '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext',
      '--isolatedModules', 'true', '--skipLibCheck', 'true',
      path.join(repoRoot, 'src', 'v2', 'porkchop', 'epoch-age.ts'),
    ], { cwd: repoRoot, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');
    return import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'epoch-age.js')).href);
  })();
  return modulePromise;
}

// 2024-02-10 00:00 TDB is JD 2460350.5; seconds since J2000 (JD 2451545.0) = 8805.5 days.
const EPOCH = 8805.5 * DAY;

test('after the epoch: years / 365.25 days to 0.1 year, epoch in the readout date format', async () => {
  const { epochAge } = await loadModule();
  const age = epochAge(EPOCH, EPOCH + 2.4 * YEAR);
  assert.equal(age.years, 2.4);
  assert.equal(age.yearsText, '2.4');
  assert.equal(age.epochLabel, '2024 Feb 10');
});

test('before the epoch: the magnitude, never a negative age', async () => {
  const { epochAge } = await loadModule();
  const before = epochAge(EPOCH, EPOCH - 2.4 * YEAR);
  assert.equal(before.years, 2.4);
  assert.equal(before.yearsText, '2.4');
  assert.ok(!before.yearsText.startsWith('-'));
  assert.equal(epochAge(EPOCH, EPOCH - 400 * DAY).years, 1.1);
});

test('at the epoch the age is 0.0', async () => {
  const { epochAge } = await loadModule();
  const age = epochAge(EPOCH, EPOCH);
  assert.equal(age.years, 0);
  assert.equal(age.yearsText, '0.0');
});

test('rounding at x.x5 goes away from zero, on the magnitude, both sides of the epoch', async () => {
  const { epochAge } = await loadModule();
  // 456.5625 d = 1.25 y and 821.8125 d = 2.25 y exactly (365.25 d per year).
  assert.equal(epochAge(EPOCH, EPOCH + 456.5625 * DAY).yearsText, '1.3');
  assert.equal(epochAge(EPOCH, EPOCH - 456.5625 * DAY).yearsText, '1.3');
  assert.equal(epochAge(EPOCH, EPOCH + 821.8125 * DAY).yearsText, '2.3');
  assert.equal(epochAge(EPOCH, EPOCH - 821.8125 * DAY).yearsText, '2.3');
  // just under the half stays down
  assert.equal(epochAge(EPOCH, EPOCH + 456.5 * DAY).yearsText, '1.2');
});

test('outbound takes the pinned cell arrival (JD TDB); return takes the asteroid-departure epoch (TDB seconds)', async () => {
  const { outboundEpochAge, returnEpochAge } = await loadModule();
  const epochJd = 2451545 + EPOCH / DAY;
  const outbound = outboundEpochAge(EPOCH, epochJd + 3 * 365.25);
  assert.equal(outbound.years, 3);
  const returned = returnEpochAge(EPOCH, EPOCH + 5.5 * YEAR);
  assert.equal(returned.years, 5.5);
  assert.equal(returned.epochLabel, outbound.epochLabel);
});

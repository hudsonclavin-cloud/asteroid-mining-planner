import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

// S20 Front D step 3: VInfValue requires value, unit, epoch, grid and refusal (and a precision rule).

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-vinf-value');

let modulePromise = null;
function loadModule() {
  modulePromise ??= (async () => {
    fs.rmSync(tempOutDir, { recursive: true, force: true });
    fs.mkdirSync(tempOutDir, { recursive: true });
    const result = runTsc([
      '--pretty', 'false', '--outDir', tempOutDir, '--rootDir', path.join(repoRoot, 'src', 'v2'),
      '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext',
      '--isolatedModules', 'true', '--skipLibCheck', 'true',
      path.join(repoRoot, 'src', 'v2', 'app', 'design', 'components', 'VInfValue.ts'),
    ]);
    assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');
    return import(pathToFileURL(path.join(tempOutDir, 'app', 'design', 'components', 'VInfValue.js')).href);
  })();
  return modulePromise;
}

const grid = {
  spanStartUtc: '2026-01-01', spanEndUtc: '2040-01-01', nDep: 200, nTof: 100,
  departureStepLabel: '25.7 d', tofStepLabel: '16.6 d',
};
const props = (overrides) => ({ value: 3.2145, unit: 'km/s', epochLabel: '2031 Mar 05', grid, refusal: 'no return', precision: 'readout-3dp', ...overrides });

test('readout-3dp prints three decimals, whatever the magnitude', async () => {
  const { VInfValue } = await loadModule();
  assert.equal(VInfValue(props({ value: 3.2149 })), '3.215 km/s (2031 Mar 05; requested grid)');
  assert.equal(VInfValue(props({ value: 0 })), '0.000 km/s (2031 Mar 05; requested grid)');
  assert.equal(VInfValue(props({ value: 12.3456 })), '12.346 km/s (2031 Mar 05; requested grid)');
});

test('sig3 prints three significant figures without exponent notation', async () => {
  const { VInfValue, formatVInfKmps } = await loadModule();
  assert.equal(VInfValue(props({ value: 3.2149, precision: 'sig3' })), '3.21 km/s (2031 Mar 05; requested grid)');
  assert.equal(formatVInfKmps(12.3456, 'sig3'), '12.3');
  assert.equal(formatVInfKmps(0.012345, 'sig3'), '0.0123');
  assert.equal(formatVInfKmps(99.96, 'sig3'), '100');
  assert.equal(formatVInfKmps(5, 'sig3'), '5.00');
  assert.equal(formatVInfKmps(1234.5, 'sig3'), '1230');
  assert.equal(formatVInfKmps(0, 'sig3'), '0.00');
});

test('null and non-finite render the refusal, never NaN or Infinity', async () => {
  const { VInfValue } = await loadModule();
  for (const precision of ['readout-3dp', 'sig3']) {
    for (const value of [null, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const text = VInfValue(props({ value, precision }));
      assert.equal(text, 'no return (requested grid)');
      assert.ok(!/NaN|Infinity/.test(text));
    }
  }
});

test('the typed grid descriptor is rendered (cached screen when the cell counts are unknown)', async () => {
  const { VInfValue } = await loadModule();
  const text = VInfValue(props({ grid: { ...grid, nDep: null, nTof: null } }));
  assert.equal(text, '3.215 km/s (2031 Mar 05; cached screen: 25.7 d \u00D7 16.6 d steps)');
});

test('type level: each required prop is required (a call missing it must not typecheck)', () => {
  const result = runTsc([
    '--pretty', 'false', '--noEmit', '--strict', '--module', 'NodeNext', '--target', 'ES2020',
    '--moduleResolution', 'NodeNext', '--skipLibCheck',
    path.join(repoRoot, 'tests', 'helpers', 'vinf-value-type-check.ts'),
  ], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout || 'type-level VInfValue check failed');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-porkchop-delta-v');

function compileModule() {
  fs.rmSync(tempOutDir, { recursive: true, force: true });
  fs.mkdirSync(tempOutDir, { recursive: true });

  const result = spawnSync(
    process.execPath,
    [
      path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
      '--pretty', 'false',
      '--outDir', tempOutDir,
      '--rootDir', path.join(repoRoot, 'src', 'v2'),
      '--module', 'NodeNext',
      '--target', 'ES2020',
      '--moduleResolution', 'NodeNext',
      '--isolatedModules', 'true',
      path.join(repoRoot, 'src', 'v2', 'porkchop', 'delta-v.ts'),
    ],
    { cwd: repoRoot, encoding: 'utf8' },
  );

  assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');
}

let modulePromise;

async function loadModule() {
  if (!modulePromise) {
    compileModule();
    modulePromise = import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'delta-v.js')).href);
  }
  return modulePromise;
}

test('ΔV stack is mode-aware: one-way omits departure; sample return takes the paired return\'s burns (SS9.21 E-R2, E-R3)', async () => {
  const { buildDeltaVStack, DV_MARGIN_FRACTION, injectionDvFromC3, STATIONKEEPING_DV_KMPS } = await loadModule();
  const c3 = 25;
  const vInfArr = 4.5;
  const oneWay = buildDeltaVStack(c3, vInfArr, 'one-way');
  const paired = { departureKmps: 1.25, entryControlKmps: 0.75 };
  const sampleReturn = buildDeltaVStack(c3, vInfArr, 'sample-return', paired);
  assert.throws(() => buildDeltaVStack(c3, vInfArr, 'sample-return'), /needs the paired return/);

  assert.equal(oneWay.departureKmps, 0);
  assert.equal(sampleReturn.departureKmps, paired.departureKmps);
  assert.equal(oneWay.entryControlKmps, 0);
  assert.equal(sampleReturn.entryControlKmps, paired.entryControlKmps);
  assert.equal(oneWay.rendezvousKmps, vInfArr);
  assert.equal(sampleReturn.rendezvousKmps, vInfArr);
  assert.equal(
    oneWay.subtotalKmps,
    injectionDvFromC3(c3) + vInfArr + STATIONKEEPING_DV_KMPS,
  );
  assert.equal(
    sampleReturn.subtotalKmps,
    injectionDvFromC3(c3) + vInfArr + paired.departureKmps + paired.entryControlKmps + STATIONKEEPING_DV_KMPS,
  );
  assert.equal(oneWay.marginKmps, oneWay.subtotalKmps * DV_MARGIN_FRACTION);
  assert.ok(oneWay.totalKmps < sampleReturn.totalKmps);
});

test('ΔV stack observes the DE440 Earth GM independently at 1e-12 relative tolerance', async () => {
  const { buildDeltaVStack } = await loadModule();
  const muKm3PerS2 = 398600.43550702266;
  const c3Km2PerS2 = 25;
  const vInfArrKmps = 4.5;
  const parkingRadiusKm = 6_578.137;
  const circularVelocityKmps = Math.sqrt(muKm3PerS2 / parkingRadiusKm);
  const hyperbolicPerigeeVelocityKmps = Math.sqrt(
    c3Km2PerS2 + (2 * muKm3PerS2) / parkingRadiusKm,
  );
  const expectedInjectionKmps = hyperbolicPerigeeVelocityKmps - circularVelocityKmps;
  const expectedSubtotalKmps = expectedInjectionKmps + vInfArrKmps + 0.150;
  const expectedTotalKmps = expectedSubtotalKmps * 1.10;
  const actual = buildDeltaVStack(c3Km2PerS2, vInfArrKmps, 'one-way');
  const relativeError = Math.abs(actual.totalKmps - expectedTotalKmps) / expectedTotalKmps;

  assert.ok(relativeError <= 1e-12, `relative error ${relativeError}`);
});

test('D10 labels name margin bases and preserve the displayed value expressions', () => {
  const source = fs.readFileSync(path.join(repoRoot, 'src', 'v2', 'app', 'porkchop', 'main.ts'), 'utf8');

  assert.ok(source.includes('Margin (\${DETERMINISTIC_MARGIN_PERCENT}% of deterministic maneuver \\u0394V; stationkeeping not margined)'));
  assert.ok(source.includes('Margin (\${(DV_MARGIN_FRACTION * 100).toFixed(0)}% of full \\u0394V stack)'));
  // SS9.21 item 2, E-R7: the symmetric-return clause is retired; E-2 states the departure burn.
  assert.ok(!source.includes('symmetric-return assumption'));
  assert.ok(source.includes('e2DepartureAssumption('));
  assert.ok(source.includes('stackState.breakdown.marginKmps.toFixed(3)'));
  assert.ok(source.includes('formatMps(costCardState.marginMps)'));
});

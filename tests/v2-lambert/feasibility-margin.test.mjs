import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// DEC-20-12: dlaBandMargin — the active band edge and signed margin, beside classifyFeasibility.
// Every expected value below is worked by hand from the rule, not read back from the adapter:
//   activeBandDeg = iMinDeg when GREEN, else dlaCeilingDeg;  marginDeg = activeBandDeg - |DLA|.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-lambert-feasibility-margin');
fs.rmSync(tempOutDir, { recursive: true, force: true });
fs.mkdirSync(tempOutDir, { recursive: true });

const tscBin = path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc');
const tscResult = spawnSync(
    process.execPath,
    [
        tscBin,
        '--pretty',
        'false',
        '--outDir',
        tempOutDir,
        '--rootDir',
        path.join(repoRoot, 'src', 'v2'),
        '--module',
        'NodeNext',
        '--target',
        'ES2020',
        '--moduleResolution',
        'NodeNext',
        '--isolatedModules',
        'true',
        path.join(repoRoot, 'src', 'v2', 'core', 'lambert', 'feasibility.ts'),
    ],
    { cwd: repoRoot, encoding: 'utf8' }
);
assert.equal(tscResult.status, 0, tscResult.stderr || tscResult.stdout || 'tsc failed');

const { dlaBandMargin, CAPE_CANAVERAL, VANDENBERG_SFB } = await import(
    pathToFileURL(path.join(tempOutDir, 'core', 'lambert', 'feasibility.js')).href
);

// Cape Canaveral: GREEN edge iMin = 28.5, ceiling = 57.
// GREEN: the active band is iMin. |-20| = 20 -> 28.5 - 20 = 8.5.
assert.deepEqual(dlaBandMargin(-20, CAPE_CANAVERAL), { activeBandDeg: 28.5, marginDeg: 8.5 });
assert.deepEqual(dlaBandMargin(0, CAPE_CANAVERAL), { activeBandDeg: 28.5, marginDeg: 28.5 });
// GREEN boundary is inclusive: |DLA| = 28.5 -> margin exactly 0, still the iMin band.
assert.deepEqual(dlaBandMargin(28.5, CAPE_CANAVERAL), { activeBandDeg: 28.5, marginDeg: 0 });

// AMBER: the active band is the ceiling 57, NOT iMin. |45| -> 57 - 45 = 12 (iMin would give -16.5).
assert.deepEqual(dlaBandMargin(45, CAPE_CANAVERAL), { activeBandDeg: 57, marginDeg: 12 });
// The sign of the DLA does not matter: |-45| = 45 -> 12 (without the absolute value it would be 102).
assert.deepEqual(dlaBandMargin(-45, CAPE_CANAVERAL), { activeBandDeg: 57, marginDeg: 12 });
// AMBER boundary |DLA| = 57 -> 0.
assert.deepEqual(dlaBandMargin(-57, CAPE_CANAVERAL), { activeBandDeg: 57, marginDeg: 0 });

// RED: beyond the ceiling, the margin is negative against the ceiling. |-60| -> 57 - 60 = -3.
assert.deepEqual(dlaBandMargin(-60, CAPE_CANAVERAL), { activeBandDeg: 57, marginDeg: -3 });
assert.deepEqual(dlaBandMargin(57.5, CAPE_CANAVERAL), { activeBandDeg: 57, marginDeg: -0.5 });
assert.deepEqual(dlaBandMargin(90, CAPE_CANAVERAL), { activeBandDeg: 57, marginDeg: -33 });

// Vandenberg SFB: GREEN edge iMin = 70, ceiling = 90.
// GREEN: |-30| -> 70 - 30 = 40.
assert.deepEqual(dlaBandMargin(-30, VANDENBERG_SFB), { activeBandDeg: 70, marginDeg: 40 });
// AMBER: |80| -> 90 - 80 = 10 (iMin would give -10).
assert.deepEqual(dlaBandMargin(80, VANDENBERG_SFB), { activeBandDeg: 90, marginDeg: 10 });
assert.deepEqual(dlaBandMargin(-80, VANDENBERG_SFB), { activeBandDeg: 90, marginDeg: 10 });
// RED (unreachable from a real DLA, pinned at function level): |95| -> 90 - 95 = -5.
assert.deepEqual(dlaBandMargin(95, VANDENBERG_SFB), { activeBandDeg: 90, marginDeg: -5 });

// Null DLA: nothing to measure. The band is the ceiling (the adapter's rule for any non-GREEN
// verdict) and the margin is NaN.
for (const [site, ceiling] of [[CAPE_CANAVERAL, 57], [VANDENBERG_SFB, 90]]) {
    const result = dlaBandMargin(null, site);
    assert.equal(result.activeBandDeg, ceiling);
    assert(Number.isNaN(result.marginDeg));
}
// NaN DLA propagates to a NaN margin the same way.
{
    const result = dlaBandMargin(Number.NaN, CAPE_CANAVERAL);
    assert.equal(result.activeBandDeg, 57);
    assert(Number.isNaN(result.marginDeg));
}

// -0 is a valid equatorial DLA: GREEN, band 28.5, margin 28.5.
assert.deepEqual(dlaBandMargin(-0, CAPE_CANAVERAL), { activeBandDeg: 28.5, marginDeg: 28.5 });

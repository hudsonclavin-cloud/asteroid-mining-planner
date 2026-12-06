import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// S20 Front C, Step 3 (SLICE_20 SS9.11 item 9b): outbound and return judge the
// support edge against the SAME boundary with the SAME inequality (at or after
// the encounter is unsupported), so the two edges cannot drift apart again.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-support-edge');

let modulesPromise = null;

function loadModules() {
  if (!modulesPromise) {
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
        path.join(repoRoot, 'src', 'v2', 'porkchop', 'support-boundary.ts'),
        path.join(repoRoot, 'src', 'v2', 'porkchop', 'return-selection.ts'),
      ],
      { cwd: repoRoot, encoding: 'utf8' },
    );
    assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');
    modulesPromise = Promise.all([
      import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'support-boundary.js')).href),
      import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'return-selection.js')).href),
    ]).then(([boundaryModule, returnModule]) => ({ ...boundaryModule, ...returnModule }));
  }
  return modulesPromise;
}

// Mutant killed: `>=` weakened back to `>` in isReturnDepartureAfterSupport
// (the "exactly at" case then reads supported on the return leg only).
test('outbound arrival and return departure agree on before / exactly-at / after the same boundary', async () => {
  const modules = await loadModules();
  const boundary = { encounterJd: 2461000.5, encounterDateLabel: '2028-09-12', encounterBody: 'Earth' };
  const tofDays = 250;
  const cases = [
    { label: 'before', jd: boundary.encounterJd - 1, expected: false },
    { label: 'exactly at', jd: boundary.encounterJd, expected: true },
    { label: 'after', jd: boundary.encounterJd + 1, expected: true },
  ];
  for (const { label, jd, expected } of cases) {
    const outbound = modules.isArrivalAfterEncounter({ depJD: jd - tofDays, tofDays }, boundary);
    const back = modules.isReturnDepartureAfterSupport(jd, boundary);
    assert.equal(outbound, expected, `outbound ${label}`);
    assert.equal(back, expected, `return ${label}`);
    assert.equal(back, outbound, `legs agree ${label}`);
  }
  assert.equal(modules.isReturnDepartureAfterSupport(boundary.encounterJd, undefined), null);
});

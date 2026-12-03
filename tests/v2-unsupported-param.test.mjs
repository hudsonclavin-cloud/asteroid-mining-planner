import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

// S20 Front C, Step 9 (SLICE_20 SS9.11 item 6): the `unsupported` URL parameter.
// Absent or any value other than `show` = filter ON; `show` = OFF. The `bodies`
// behaviour of compare-url.ts stays byte-identical.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-unsupported-param');

async function loadUrl() {
  fs.rmSync(tempOutDir, { recursive: true, force: true });
  fs.mkdirSync(tempOutDir, { recursive: true });
  const result = runTsc([
    '--pretty', 'false', '--outDir', tempOutDir, '--rootDir', path.join(repoRoot, 'src', 'v2'),
    '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
    path.join(repoRoot, 'src', 'v2', 'porkchop', 'compare-url.ts'),
  ], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'compare-url.js')).href);
}

// Mutants killed: default flipped to off; any value treated as "show"; case-insensitive match.
test('parse: filter on when absent or any value but exactly "show"', async () => {
  const u = await loadUrl();
  for (const search of ['', '?', '?bodies=433', 'bodies=433', '?unsupported=hide', '?unsupported=', '?unsupported=SHOW', '?unsupported=1', '?unsupported=show2', '?unsupported']) {
    assert.equal(u.parseHideUnsupported(search), true, `filter on for ${JSON.stringify(search)}`);
  }
  for (const search of ['?unsupported=show', 'unsupported=show', '?bodies=433,99942&unsupported=show', '?unsupported=show&bodies=433', 'https://x.test/v2/compare/?bodies=1&unsupported=show']) {
    assert.equal(u.parseHideUnsupported(search), false, `filter off for ${JSON.stringify(search)}`);
  }
});

// Mutants killed: re-encoding the other parameters (commas); leaving a stale `unsupported` pair; dropping other pairs.
test('serialize: other parameters keep their bytes; the pair is added only for filter off and replaced, never duplicated', async () => {
  const u = await loadUrl();
  assert.equal(u.withHideUnsupported('?bodies=433,163693,99942', false), '?bodies=433,163693,99942&unsupported=show');
  assert.equal(u.withHideUnsupported('?bodies=433,163693,99942&unsupported=show', true), '?bodies=433,163693,99942');
  assert.equal(u.withHideUnsupported('?bodies=433&unsupported=show', false), '?bodies=433&unsupported=show');
  assert.equal(u.withHideUnsupported('?unsupported=hide&bodies=433&unsupported=show', false), '?bodies=433&unsupported=show');
  assert.equal(u.withHideUnsupported('', true), '');
  assert.equal(u.withHideUnsupported('', false), '?unsupported=show');
  assert.equal(u.withHideUnsupported('?unsupported=show', true), '');
  assert.equal(u.withHideUnsupported('?bodies=a%20b,c-d_e&x=1', false), '?bodies=a%20b,c-d_e&x=1&unsupported=show');
});

test('round trip: parse(serialize(state)) === state', async () => {
  const u = await loadUrl();
  for (const start of ['', '?bodies=433,99942', '?bodies=433&unsupported=show']) {
    for (const state of [true, false]) {
      assert.equal(u.parseHideUnsupported(u.withHideUnsupported(start, state)), state);
    }
  }
});

// Mutant killed: the new parameter disturbing the existing `bodies` codec.
test('bodies parsing and serialising are unchanged by the new parameter', async () => {
  const u = await loadUrl();
  assert.deepEqual(u.parseCompareBodies('?bodies=433,163693,99942&unsupported=show'), ['433', '163693', '99942']);
  assert.deepEqual(u.parseCompareBodies('?unsupported=show&bodies=a,b'), ['a', 'b']);
  assert.equal(u.serializeCompareBodies(['433', '99942']), 'bodies=433,99942');
  assert.equal(u.COMPARE_BODIES_PARAM, 'bodies');
  assert.equal(u.COMPARE_BODIES_CAP, 5);
});

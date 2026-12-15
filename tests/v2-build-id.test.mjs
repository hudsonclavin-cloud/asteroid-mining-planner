// SS9.27 item 2.2: the return grid export's buildId is the source commit's short SHA, stamped at
// build time. A test build does not go through Vite, so this resolves the real vite.config.ts and
// runs build-id.ts through its `define`, as a build would.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadConfigFromFile, transformWithEsbuild } from 'vite';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('a Vite build stamps BUILD_ID with the source commit\'s short SHA', async () => {
  const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: repoRoot }).toString().trim();
  assert.match(sha, /^[0-9a-f]{7,}$/);
  const { config } = await loadConfigFromFile({ command: 'build', mode: 'production' }, path.join(repoRoot, 'vite.config.ts'), repoRoot);
  assert.equal(config.define?.__ASTER_BUILD_ID__, JSON.stringify(sha));

  const source = path.join(repoRoot, 'src', 'v2', 'porkchop', 'build-id.ts');
  const { code } = await transformWithEsbuild(fs.readFileSync(source, 'utf8'), source, { define: config.define, format: 'esm' });
  const built = await import(`data:text/javascript,${encodeURIComponent(code)}`);
  assert.equal(built.BUILD_ID, sha);
});

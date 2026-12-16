// S20 Front E1 (SLICE_20_FOUNDING.md \u00a79.22 item 6.9): the shipped support data is generated from
// docs/tier-sizing-per-body.json by mcp/scripts/build-support-data.mjs, never by hand. This test
// checks the recorded sha256 against the source file and re-trims the source to compare.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

import { readRepoText, repoPath } from '../src/resources/repo.js';

test('the support data records the sha256 of docs/tier-sizing-per-body.json and equals a fresh trim of it', async () => {
  const supportText = await readRepoText('mcp/data/tier-support.json');
  const support = JSON.parse(supportText) as {
    source: { path: string; sha256: string };
    recordCount: number;
    records: Record<string, unknown>;
  };
  assert.equal(support.source.path, 'docs/tier-sizing-per-body.json');
  const sourceText = await readRepoText(support.source.path);
  assert.equal(support.source.sha256, createHash('sha256').update(sourceText).digest('hex'));

  const script = (await import(pathToFileURL(repoPath('mcp/scripts/build-support-data.mjs')).href)) as {
    trimArtifact: (text: string) => Record<string, unknown>;
  };
  assert.deepEqual(support.records, script.trimArtifact(sourceText));
  assert.equal(support.recordCount, 41906);
  assert.equal(Object.keys(support.records).length, 41906);
});

// S20 Front E1 audit fix (SLICE_20_FOUNDING.md \u00a79.23, E1-08 and E1-09): the generator refuses a tree
// with uncommitted changes, untracked files included. The test runs the script itself in a scratch
// repository: refuses with a stray untracked file (and writes nothing), refuses with a modified
// tracked file, and succeeds once the tree is clean again.
test('the generator refuses an untracked file and a modified tracked file, and writes only from a clean tree', () => {
  const root = mkdtempSync(join(tmpdir(), 'tier-support-gen-'));
  try {
    const git = (...args: string[]) =>
      execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', ...args], {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe']
      });
    git('init', '-q');
    mkdirSync(join(root, 'mcp', 'scripts'), { recursive: true });
    mkdirSync(join(root, 'docs'), { recursive: true });
    copyFileSync(repoPath('mcp/scripts/build-support-data.mjs'), join(root, 'mcp', 'scripts', 'build-support-data.mjs'));
    writeFileSync(
      join(root, 'docs', 'tier-sizing-per-body.json'),
      JSON.stringify({ records: { '1': { des: '1', tier: 'L2', subReason: 'unmeasured', classification: 'x' } } })
    );
    git('add', '-A');
    git('commit', '-q', '-m', 'scratch');

    const script = join(root, 'mcp', 'scripts', 'build-support-data.mjs');
    const output = join(root, 'mcp', 'data', 'tier-support.json');
    const run = () => spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8' });

    writeFileSync(join(root, 'stray.txt'), 'untracked');
    const untracked = run();
    assert.equal(untracked.status, 1, untracked.stdout + untracked.stderr);
    assert.match(untracked.stderr, /REFUSED/);
    assert.match(untracked.stderr, /stray\.txt/);
    assert.equal(existsSync(output), false, 'nothing is written when it refuses');
    rmSync(join(root, 'stray.txt'));

    writeFileSync(join(root, 'docs', 'note.txt'), 'tracked');
    git('add', '-A');
    git('commit', '-q', '-m', 'note');
    writeFileSync(join(root, 'docs', 'note.txt'), 'modified');
    const modified = run();
    assert.equal(modified.status, 1, modified.stdout + modified.stderr);
    assert.match(modified.stderr, /REFUSED/);
    assert.equal(existsSync(output), false);
    git('checkout', '--', 'docs/note.txt');

    const clean = run();
    assert.equal(clean.status, 0, clean.stdout + clean.stderr);
    const written = JSON.parse(readFileSync(output, 'utf8')) as { recordCount: number; source: { treeCommit: string } };
    assert.equal(written.recordCount, 1);
    assert.equal(written.source.treeCommit, git('rev-parse', 'HEAD').trim());
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

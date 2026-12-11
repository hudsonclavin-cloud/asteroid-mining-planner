// S20 Front E1 (SLICE_20_FOUNDING.md \u00a79.22 item 6.9): the shipped support data is generated from
// docs/tier-sizing-per-body.json by mcp/scripts/build-support-data.mjs, never by hand. This test
// checks the recorded sha256 against the source file and re-trims the source to compare.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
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

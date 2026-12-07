// S20 Front D, dispatch 2 addendum (S20-FRONT-D2-ADDENDUM-2026-12-07-A) item 4; SLICE_20_FOUNDING.md SS9.16.
//
// D-13's provenance comes from each catalog record's anchorSource. The catalog parser defaults an
// absent anchorSource to 'sbdb' (boundary/slice9-nea-catalog.ts), which would silently label an
// unsourced record as SBDB, and D-13b names the record's reanchorEpochTdbJd. These two tests read
// the raw shipped catalog, before the parser, so neither default can hide a gap.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalog = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests', 'fixtures', 'v2', 'nea-catalog-slice9.json'), 'utf8'));
const records = Object.entries(catalog.asteroids);
const ANCHOR_SOURCES = new Set(['sbdb', 'horizons-reanchor', 'stale-unanchored']);

test('every Slice 9 catalog record carries an explicit anchorSource (the parser\'s sbdb default never fires)', () => {
  assert.equal(records.length, 41_906);
  const missing = records.filter(([, record]) => !Object.hasOwn(record, 'anchorSource')).map(([bodyId]) => bodyId);
  assert.equal(missing.length, 0, `records without anchorSource: ${missing.length} (first: ${missing.slice(0, 5).join(', ')})`);
  const unknown = records.filter(([, record]) => !ANCHOR_SOURCES.has(record.anchorSource)).map(([bodyId]) => bodyId);
  assert.equal(unknown.length, 0, `records with an unknown anchorSource: ${unknown.slice(0, 5).join(', ')}`);
});

test('every horizons-reanchor record has a non-null reanchorEpochTdbJd', () => {
  const reanchored = records.filter(([, record]) => record.anchorSource === 'horizons-reanchor');
  assert.ok(reanchored.length > 0);
  const missing = reanchored
    .filter(([, record]) => record.reanchorEpochTdbJd === null || record.reanchorEpochTdbJd === undefined || !Number.isFinite(record.reanchorEpochTdbJd))
    .map(([bodyId]) => bodyId);
  assert.equal(missing.length, 0, `horizons-reanchor records without reanchorEpochTdbJd: ${missing.length} (first: ${missing.slice(0, 5).join(', ')})`);
});

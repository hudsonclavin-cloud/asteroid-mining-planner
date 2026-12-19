import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// INV-040 (b): the legacy page's NHATS list is JPL's response stored byte-for-byte, with its
// request URL, retrieval time (UTC) and the sha256 of the bytes as received (S21 C22).
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(repoRoot, ...rel.split('/')));
const provenance = JSON.parse(read('legacy/nhats-snapshot.provenance.json').toString('utf8'));
const body = read('legacy/nhats-snapshot.json');

test('the snapshot is the recorded response, byte for byte', () => {
  assert.equal(body.length, provenance.bytes);
  assert.equal(crypto.createHash('sha256').update(body).digest('hex'), provenance.sha256);
  assert.equal(body.includes(0x0d), false, 'a CR byte would be rewritten by .gitattributes eol=lf');
});

test('the request URL and retrieval time are recorded', () => {
  const url = new URL(provenance.requestUrl);
  assert.equal(url.origin, 'https://ssd-api.jpl.nasa.gov');
  assert.equal(url.pathname, '/nhats.api');
  assert.deepEqual(Object.fromEntries(url.searchParams), { dv: '12', dur: '450', stay: '8' });
  assert.match(provenance.retrievedAtUtc, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);
  assert.ok(Date.parse(provenance.retrievedAtUtc) <= Date.now());
});

test('the snapshot parses and every row has a designation', () => {
  const json = JSON.parse(body.toString('utf8'));
  assert.ok(Array.isArray(json.data));
  assert.equal(json.data.length, provenance.rows);
  for (const row of json.data) assert.ok(row && (row.des ?? row[0]), 'row without a designation');
});

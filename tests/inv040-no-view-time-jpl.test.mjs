import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// INV-040 (a): no page served from docs/ makes a JPL API answer at view time, from the
// browser or through a server Aster runs. Page code may link to JPL pages, never to its APIs.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JPL_API = /ssd-api\.jpl\.nasa\.gov|ssd\.jpl\.nasa\.gov\/api\//;
const PROXY_JPL_ROUTE = /\/api\/(?:nhats|horizons|cad)\b/;
const CODE = /\.(?:html|js|mjs|cjs|ts|tsx|css)$/;

function walk(rel) {
  const abs = path.join(repoRoot, rel);
  if (!fs.existsSync(abs)) return [];
  if (fs.statSync(abs).isFile()) return [rel];
  return fs.readdirSync(abs).flatMap((name) => walk(path.posix.join(rel, name)));
}
const pageCode = ['index.html', 'legacy', 'v2', 'docs', 'src/v2'].flatMap(walk).filter((f) => CODE.test(f));
const text = (rel) => fs.readFileSync(path.join(repoRoot, ...rel.split('/')), 'utf8');

test('page code names no JPL API host', () => {
  assert.ok(pageCode.length > 50, `expected page code to scan, found ${pageCode.length}`);
  assert.deepEqual(pageCode.filter((f) => JPL_API.test(text(f))), []);
});

test('page code requests no proxy route that forwarded to JPL', () => {
  assert.deepEqual(pageCode.filter((f) => PROXY_JPL_ROUTE.test(text(f))), []);
});

test('the proxy source forwards to no JPL API', () => {
  for (const f of ['worker/index.js', 'proxy/index.js']) assert.doesNotMatch(text(f), JPL_API, f);
});

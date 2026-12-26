// S21-R2 (a): the site's verdict on a body's cached best window against the MCP's own
// `bestWindowEligibility`, over every committed body. The MCP function is compiled and run here,
// not restated; its import chain needs no package outside this repository.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { runTsc } from './helpers/run-tsc.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-best-window-support');
const readJson = (...parts) => JSON.parse(fs.readFileSync(path.join(repoRoot, ...parts), 'utf8'));

fs.rmSync(outDir, { recursive: true, force: true });
const compiled = runTsc([
  '--pretty', 'false', '--outDir', outDir, '--rootDir', repoRoot, '--module', 'NodeNext', '--target', 'ES2022',
  '--moduleResolution', 'NodeNext', '--isolatedModules', 'true', '--strict', 'true', '--skipLibCheck', 'true',
  path.join(repoRoot, 'src', 'v2', 'porkchop', 'best-window-support.ts'),
  path.join(repoRoot, 'mcp', 'src', 'tools', 'best-window.ts'),
]);
assert.equal(compiled.status, 0, `tsc compilation failed\n${compiled.stderr || compiled.stdout}`);
const load = (...parts) => import(pathToFileURL(path.join(outDir, ...parts)).href);
const site = await load('src', 'v2', 'porkchop', 'best-window-support.js');
const mcp = await load('mcp', 'src', 'tools', 'best-window.js');

const bodies = readJson('tests', 'fixtures', 'v2', 'lambert-screen-cache.json').bodies;
const tiers = readJson('tools', 'slice18-research', 'tier-sizing-per-body.json').records;

test('parity: the site verdict equals the MCP bestWindowEligibility for all 41,906 bodies', () => {
  assert.equal(bodies.length, 41_906);
  const disagreements = [];
  for (const screen of bodies) {
    const tier = tiers[screen.designation];
    assert.ok(tier, `${screen.designation}: has a tier record`);
    const theirs = mcp.bestWindowEligibility(tier, screen);
    const ours = site.bestWindowSupport(tier, screen);
    const same = theirs === null
      ? ours === null
      : ours !== null && ours.ok === theirs.orbitSupport.ok && ours.reason === theirs.orbitSupport.reason;
    const flagSame = site.isBestWindowNotCertified(tier, screen) === (theirs !== null && !theirs.eligible);
    if (!same || !flagSame) disagreements.push(screen.designation);
  }
  assert.deepEqual(disagreements, []);
});

test('counts: 41,895 evaluated, 11 skipped, 8,095 not certified, by reason', () => {
  const byReason = {};
  let evaluated = 0;
  let refused = 0;
  for (const screen of bodies) {
    const tier = tiers[screen.designation];
    if (site.bestWindowSupport(tier, screen) !== null) evaluated += 1;
    if (site.isBestWindowNotCertified(tier, screen)) {
      refused += 1;
      byReason[tier.subReason] = (byReason[tier.subReason] ?? 0) + 1;
    }
  }
  assert.equal(evaluated, 41_895);
  assert.equal(bodies.length - evaluated, 11);
  assert.equal(refused, 8_095);
  assert.deepEqual(byReason, {
    'materially-degraded-delta-v': 7_400,
    'structurally-blind-jupiter-crossing': 482,
    'structurally-blind-comet': 206,
    'measured-but-unbounded': 7,
  });
});

test('an L1 window is judged at its arrival: the last flight time before the encounter passes, the next one fails', () => {
  const tier = tiers['99942'];
  const minC3Date = '2028-01-01';
  const departure = Date.parse(`${minC3Date}T00:00:00Z`) / 86_400_000 + 2_440_587.5 + 69.184 / 86_400;
  const lastDay = Math.floor(tier.encounter.jd - departure);
  assert.ok(lastDay > 0);
  assert.equal(site.isBestWindowNotCertified(tier, { minC3Date, minC3TofDays: lastDay }), false);
  assert.equal(site.isBestWindowNotCertified(tier, { minC3Date, minC3TofDays: lastDay + 1 }), true);
});

test('no window to judge gives null, and an unreadable date is an error, not a pass', () => {
  assert.equal(site.bestWindowSupport(tiers['99942'], { minC3Date: null, minC3TofDays: null }), null);
  assert.equal(site.bestWindowSupport(tiers['2018 LA'], { minC3Date: '2028-01-01', minC3TofDays: 100 }), null);
  assert.throws(() => site.bestWindowSupport(tiers['99942'], { minC3Date: 'soon', minC3TofDays: 100 }), /Invalid UTC date/);
});

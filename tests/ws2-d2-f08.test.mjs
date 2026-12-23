// D2-F08: tools/slice16-harness/RUNBOOK.md must state the executed run counts (from the sealed ledgers) and must not
// leave "expect: # fail 0 (179 tests ...)" unannotated when the suite, run as the RUNBOOK's next lines say, disagrees.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const runbook = fs.readFileSync(path.join(repoRoot, 'tools/slice16-harness/RUNBOOK.md'), 'utf8');
const lines = (p) => fs.readFileSync(path.join(repoRoot, p), 'utf8').split('\n').filter(Boolean).length;
const fmt = (n) => n.toLocaleString('en-US');
test('D2-F08: the RUNBOOK states the executed primary, control and total runs from the ledgers', () => {
  const p = lines('tools/slice16-harness/runs/ledger-full-a12.jsonl'), c = lines('tools/slice16-harness/runs/ledger-control-a12.jsonl');
  for (const n of [p, c, p + c]) assert.ok(runbook.includes(fmt(n)), `RUNBOOK does not state ${fmt(n)}`);
});
test('D2-F08: the "expect: # fail 0" line is annotated with the suite\'s current count when they differ', () => {
  const dir = path.join(repoRoot, 'tools/slice16-harness/test');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.test.mjs')).map((f) => path.join(dir, f));
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', ...files], { cwd: repoRoot, encoding: 'utf8', env, timeout: 300_000 });
  const tests = Number(r.stdout.match(/ℹ tests (\d+)/)[1]), fail = Number(r.stdout.match(/ℹ fail (\d+)/)[1]);
  if (tests !== 179 || fail !== 0) assert.ok(runbook.includes(`${tests} tests`) && runbook.includes(`${fail} fail`), `suite today: ${tests} tests, ${fail} fail; RUNBOOK still says 179 tests, fail 0`);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';
// UI-R1 (Slice 21 ruling): no new propagation request while one is pending; on a reply, send the newest target time.
// A discrete-event model of the runtime's worker protocol (requests from frames or scrubs, a FIFO worker with a fixed
// job time, the reply-acceptance rule requestId === pending) driven by the production decision function.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-runtime-live-propagation');
let next;
test.before(async () => {
  fs.rmSync(outDir, { recursive: true, force: true });
  const r = runTsc(['--pretty', 'false', '--outDir', outDir, '--rootDir', path.join(repoRoot, 'src', 'v2'), '--module', 'NodeNext',
    '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
    path.join(repoRoot, 'src', 'v2', 'app', 'solar-system', 'runtime.ts')], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  ({ nextAsteroidPropagationTarget: next } = await import(pathToFileURL(path.join(outDir, 'app', 'solar-system', 'runtime.js')).href));
});
function simulate({ requestEveryMs, jobMs, durationMs, targetAt }) {
  let id = 0; let pending = -1; let wanted = null; let epoch = targetAt(0);
  const queue = []; let busyUntil = 0; let maxInFlight = 0; let accepted = 0; const lags = [];
  const post = (t, target) => { id += 1; pending = id; queue.push({ id, target, done: Math.max(t, busyUntil) + jobMs }); busyUntil = queue[queue.length - 1].done; maxInFlight = Math.max(maxInFlight, queue.length); };
  const request = (t, target) => { wanted = target; const send = next({ pendingRequestId: pending, positionsEpochTdbSeconds: epoch, wantedTdbSeconds: wanted }); if (send !== null) post(t, send); };
  for (let t = 0; t <= durationMs; t += 1) {
    while (queue.length && queue[0].done <= t) {
      const reply = queue.shift();
      if (reply.id !== pending) continue; // runtime.ts: a reply is dropped unless it answers the pending request
      epoch = reply.target; pending = -1; accepted += 1;
      if (wanted !== null) request(t, wanted); // UI-R1: on a reply, send the newest target
    }
    if (t % requestEveryMs === 0) { request(t, targetAt(t)); lags.push(targetAt(t) - epoch); }
  }
  return { accepted, maxInFlight, lastLag: lags[lags.length - 1], maxLag: Math.max(...lags) };
}
test('UI-R1: LIVE requests every frame (16 ms) with a 50 ms worker pass still get replies and track the clock', () => {
  const r = simulate({ requestEveryMs: 16, jobMs: 50, durationMs: 15000, targetAt: (t) => 1e9 + t / 1000 });
  assert.equal(r.maxInFlight, 1, 'more than one request in flight');
  assert.ok(r.accepted >= 15000 / 100, `only ${r.accepted} replies accepted in 15 s`);
  // Bound: the newest target waits for the pass in flight (<= 50 ms), is up to one request interval old when sent
  // (<= 16 ms), then takes one pass (50 ms): 116 ms. Today's code has no bound (replies are never accepted).
  assert.ok(r.maxLag <= 0.116 + 1e-9, `lag reached ${r.maxLag} s (bound 0.116 s)`);
});
test('UI-R1: fast scrubbing (a 30-min step every 5 ms, 200 ms passes) converges to the last target after release', () => {
  const r = simulate({ requestEveryMs: 5, jobMs: 200, durationMs: 12000, targetAt: (t) => 1e9 + Math.min(t, 10000) / 5 * 1800 });
  assert.equal(r.maxInFlight, 1);
  assert.ok(r.accepted >= 10000 / 400, `only ${r.accepted} replies accepted`);
  assert.equal(r.lastLag, 0, 'positions did not reach the final scrub target after release');
});
test('UI-R1: nothing is sent when the wanted target is already drawn or a request is pending', () => {
  assert.equal(next({ pendingRequestId: -1, positionsEpochTdbSeconds: 5, wantedTdbSeconds: 5 }), null);
  assert.equal(next({ pendingRequestId: 3, positionsEpochTdbSeconds: 5, wantedTdbSeconds: 9 }), null);
  assert.equal(next({ pendingRequestId: -1, positionsEpochTdbSeconds: 5, wantedTdbSeconds: null }), null);
  assert.equal(next({ pendingRequestId: -1, positionsEpochTdbSeconds: 5, wantedTdbSeconds: 9 }), 9);
});

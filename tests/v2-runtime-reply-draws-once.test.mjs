import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

// S21 UI-R1 frame time: a propagation reply stores the positions and asks for the newest target; the next frame draws
// them. Drawing in the reply too costs a second full pass per frame. These tests run the runtime's own compiled reply
// handler and frame function, cut out of the mount closure, with the rest of the closure replaced by recorders.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-runtime-reply-draws-once');
let source;

test.before(() => {
  fs.rmSync(outDir, { recursive: true, force: true });
  const r = runTsc(['--pretty', 'false', '--outDir', outDir, '--rootDir', path.join(repoRoot, 'src', 'v2'), '--module', 'NodeNext',
    '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
    path.join(repoRoot, 'src', 'v2', 'app', 'solar-system', 'runtime.ts')], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  source = fs.readFileSync(path.join(outDir, 'app', 'solar-system', 'runtime.js'), 'utf8').replace(/\r\n/g, '\n');
});

/** The text from the only occurrence of `start` to the first line that is exactly `end`. */
function cut(start, end) {
  assert.equal(source.split(start).length, 2, `expected one "${start}" in the compiled runtime`);
  const from = source.indexOf(start); const to = source.indexOf(`\n${end}\n`, from);
  assert.ok(to > from);
  return source.slice(from, to + end.length + 1);
}

function mountReplyHandler() {
  const handler = cut('asteroidWorker.onmessage = (event) => {', '    };');
  return new Function(`
    const calls = { draws: 0, written: [], requested: [] };
    const asteroidWorker = { postMessage() {} };
    let asteroidWorkerReady = true, asteroidWorkerRequestId = 7, asteroidPendingWorkerRequestId = 7;
    let asteroidRequestedTdbSeconds = 100, asteroidWantedTdbSeconds = 130;
    let asteroidPropagationRevision = 3, asteroidPositionsEpochTdbSeconds = 50;
    const asteroidCanonicalPositionsM = [];
    const updateVisibleState = () => { calls.draws += 1; };
    const writeAsteroidCanonicalPositionsFromBuffer = (values) => { calls.written.push([...values]); };
    const requestAsteroidPropagation = (t) => { calls.requested.push({ t, pending: asteroidPendingWorkerRequestId, epoch: asteroidPositionsEpochTdbSeconds }); };
    ${handler}
    return { calls, reply: (requestId) => asteroidWorker.onmessage({ data: { type: 'propagate-result', requestId, targetTdbSeconds: 100, positionsM: new Float64Array([1, 2, 3]).buffer } }),
      state: () => ({ revision: asteroidPropagationRevision, epoch: asteroidPositionsEpochTdbSeconds, pending: asteroidPendingWorkerRequestId }) };
  `)();
}

test('a reply stores the positions, asks for the newest target and does not draw', () => {
  const m = mountReplyHandler();
  m.reply(7);
  assert.deepEqual(m.calls.written, [[1, 2, 3]]);
  assert.deepEqual(m.state(), { revision: 4, epoch: 100, pending: -1 });
  assert.deepEqual(m.calls.requested, [{ t: 130, pending: -1, epoch: 100 }], 'UI-R1: the newest target goes out on the reply');
  assert.equal(m.calls.draws, 0, 'the reply drew a pass that the next frame repeats');
});

test('a reply that is not the pending one changes nothing', () => {
  const m = mountReplyHandler();
  m.reply(6);
  assert.deepEqual(m.calls, { draws: 0, written: [], requested: [] });
  assert.deepEqual(m.state(), { revision: 3, epoch: 50, pending: 7 });
});

test('every frame updates the scene before it renders, in LIVE and paused, so stored positions are drawn', () => {
  const frame = cut('function renderFrame(frameTimestampMs) {', '    }');
  for (const tracking of [true, false]) {
    const order = new Function('tracking', `
      const order = []; const disposed = false, pointerActive = false, hasPointerSample = false, bodyLabelsVisible = false;
      let currentTdbSeconds = 0, animationHandle = 0; const timeMin = 0, timeMax = 1, scene = {}, camera = {};
      const clamp = (v) => v, nowTdbSeconds = () => 1, updateVisibleState = () => order.push('update');
      const renderer = { render: () => order.push('render') }, axisTriad = { render() {} }, window = { requestAnimationFrame: () => order.push('next frame') };
      ${frame}
      renderFrame(16); return order;
    `)(tracking);
    assert.deepEqual(order, ['update', 'render', 'next frame']);
  }
});

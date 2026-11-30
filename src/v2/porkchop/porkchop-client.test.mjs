import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const tempOutDir = path.join(repoRoot, '.tmp-tests', 'v2-porkchop-client');

function compileModule() {
  fs.rmSync(tempOutDir, { recursive: true, force: true });
  fs.mkdirSync(tempOutDir, { recursive: true });
  const result = spawnSync(
    process.execPath,
    [
      path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
      '--pretty', 'false',
      '--outDir', tempOutDir,
      '--rootDir', path.join(repoRoot, 'src', 'v2'),
      '--module', 'NodeNext',
      '--target', 'ES2020',
      '--moduleResolution', 'NodeNext',
      '--isolatedModules', 'true',
      path.join(repoRoot, 'src', 'v2', 'porkchop', 'porkchop-client.ts'),
    ],
    { cwd: repoRoot, encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stderr || result.stdout || 'tsc failed');
}

let modulePromise;

async function loadModule() {
  if (!modulePromise) {
    compileModule();
    modulePromise = import(pathToFileURL(path.join(tempOutDir, 'porkchop', 'porkchop-client.js')).href);
  }
  return modulePromise;
}

class FakeWorker {
  static omitDirection = false;
  static responseDirection = 'outbound';

  constructor() {
    this.listeners = new Map();
  }

  addEventListener(type, listener) {
    this.listeners.set(type, listener);
  }

  postMessage(message) {
    if (message.type === 'init') {
      queueMicrotask(() => this.listeners.get('message')?.({ data: { type: 'ready', earthSampleCount: 1 } }));
      return;
    }
    queueMicrotask(() => {
      const result = {
        type: 'grid-result',
        ...(FakeWorker.omitDirection ? {} : { direction: FakeWorker.responseDirection }),
        bodyId: message.bodyId,
        M: message.M,
        cells: [],
        compute_ms: 0,
        ...(message.direction === 'return' ? { earthSpanRefusedCount: 0 } : {}),
      };
      this.listeners.get('message')?.({ data: result });
    });
  }

  terminate() {}
}

const earthStateSeries = [{
  frame: 'FRAME_HELIO_J2000_ICRF',
  tdbSeconds: 0,
  positionM: { x: 1, y: 2, z: 3 },
  velocityMps: { x: 4, y: 5, z: 6 },
}];
const bodyElements = {
  aM: 1,
  e: 0.1,
  iRad: 0,
  omRad: 0,
  wRad: 0,
  maRad: 0,
  epochTdbSeconds: 0,
};
const gridParams = {
  depStartJD: 2451545,
  depEndJD: 2451545,
  tofMinDays: 1,
  tofMaxDays: 1,
  nDep: 1,
  nTof: 1,
};

async function makeClient() {
  globalThis.Worker = FakeWorker;
  const { createPorkchopClient } = await loadModule();
  return createPorkchopClient(earthStateSeries);
}

test('porkchop client rejects absent and mismatched worker directions on both routes', async () => {
  FakeWorker.omitDirection = true;
  const missingDirectionClient = await makeClient();
  await assert.rejects(
    missingDirectionClient.computeGrid({
      direction: 'outbound',
      bodyId: 'asteroid-99942',
      bodyElements,
      gridParams,
      M: 0,
    }),
    /received undefined result for outbound compute/,
  );
  missingDirectionClient.dispose();

  FakeWorker.omitDirection = false;
  FakeWorker.responseDirection = 'return';
  const outboundMismatchClient = await makeClient();
  await assert.rejects(
    outboundMismatchClient.computeGrid({
      direction: 'outbound',
      bodyId: 'asteroid-99942',
      bodyElements,
      gridParams,
      M: 0,
    }),
    /received return result for outbound compute/,
  );
  outboundMismatchClient.dispose();

  FakeWorker.responseDirection = 'outbound';
  const returnMismatchClient = await makeClient();
  await assert.rejects(
    returnMismatchClient.computeReturnGrid({
      direction: 'return',
      bodyId: 'asteroid-99942',
      bodyElements,
      gridParams,
      M: 0,
    }),
    /received outbound result for return compute/,
  );
  returnMismatchClient.dispose();
});

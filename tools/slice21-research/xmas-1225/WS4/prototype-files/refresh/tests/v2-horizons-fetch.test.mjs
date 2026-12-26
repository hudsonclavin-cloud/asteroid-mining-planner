import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

// S21-R6 / LOCK-12: every Horizons request goes through tools/build/horizons-fetch.mjs. These tests drive the real
// module against a local HTTP server: what it sends, that it never runs two requests at once, how it backs off,
// and that a replay sends nothing.

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { createHorizonsFetcher, horizonsUserAgent, wantsOutput, HORIZONS_RETRY_DELAYS_MS } = await import(
  pathToFileURL(path.join(repoRoot, 'tools', 'build', 'horizons-fetch.mjs')).href
);
const packageVersion = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8')).version;

/** A server whose answers come from `plan(requestNumber, request)`: { status, body, headers, delayMs }. */
async function startServer(plan) {
  const seen = [];
  let inFlight = 0;
  let maxInFlight = 0;
  const server = http.createServer((request, response) => {
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    seen.push({ url: request.url, userAgent: request.headers['user-agent'] });
    const answer = plan(seen.length, request);
    setTimeout(() => {
      response.writeHead(answer.status ?? 200, answer.headers ?? {});
      response.end(answer.body ?? '{"result":"ok"}');
      inFlight -= 1;
    }, answer.delayMs ?? 0);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: (suffix = '') => `http://127.0.0.1:${server.address().port}/api/horizons.api${suffix}`,
    seen,
    maxInFlight: () => maxInFlight,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

/** A fetcher that records its waits instead of waiting. */
function quietFetcher(extra = {}) {
  const sleeps = [];
  const fetcher = createHorizonsFetcher({ sleep: async (ms) => { sleeps.push(ms); }, minIntervalMs: 0, ...extra });
  return { fetcher, sleeps };
}

test('the User-Agent names the application, its version and the repository, and no address', async () => {
  const server = await startServer(() => ({}));
  try {
    const { fetcher } = quietFetcher();
    const response = await fetcher(server.url('?COMMAND=399'));
    assert.equal(response.ok, true);
    assert.deepEqual(await response.json(), { result: 'ok' });
    assert.equal(server.seen.length, 1);
    assert.equal(
      server.seen[0].userAgent,
      `aster-mission-planner/${packageVersion} (+https://github.com/hudsonclavin-cloud/asteroid-mining-planner)`,
    );
    assert.equal(server.seen[0].userAgent, horizonsUserAgent());
    assert.ok(!server.seen[0].userAgent.includes('@'), 'no e-mail address in the header');
  } finally {
    await server.close();
  }
});

test('five calls made at once reach the server one at a time, in order', async () => {
  const server = await startServer(() => ({ delayMs: 25 }));
  try {
    const { fetcher } = quietFetcher();
    const responses = await Promise.all([1, 2, 3, 4, 5].map((n) => fetcher(server.url(`?n=${n}`))));
    assert.ok(responses.every((response) => response.status === 200));
    assert.equal(server.maxInFlight(), 1, 'never two requests in flight');
    assert.deepEqual(server.seen.map((entry) => entry.url.slice(-3)), ['n=1', 'n=2', 'n=3', 'n=4', 'n=5']);
  } finally {
    await server.close();
  }
});

test('a 503 is retried after 10 s and 30 s, and the good answer is returned', async () => {
  const server = await startServer((n) => (n <= 2 ? { status: 503, body: 'busy' } : { body: '{"result":"third"}' }));
  try {
    const { fetcher, sleeps } = quietFetcher();
    const response = await fetcher(server.url());
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { result: 'third' });
    assert.equal(server.seen.length, 3);
    assert.deepEqual(sleeps, [10_000, 30_000]);
  } finally {
    await server.close();
  }
});

test('a server that stays down is asked five times in all, then its last answer is handed back', async () => {
  const server = await startServer(() => ({ status: 503, body: 'down' }));
  try {
    const { fetcher, sleeps } = quietFetcher();
    const response = await fetcher(server.url());
    assert.equal(response.ok, false);
    assert.equal(response.status, 503);
    assert.equal(server.seen.length, HORIZONS_RETRY_DELAYS_MS.length + 1);
    assert.deepEqual(sleeps, [10_000, 30_000, 90_000, 270_000]);
  } finally {
    await server.close();
  }
});

test('HTTP 429 waits for Retry-After when it is longer than the step, and never more than ten minutes', async () => {
  const server = await startServer((n) => (n === 1 ? { status: 429, headers: { 'Retry-After': '120' } } : n === 2 ? { status: 429, headers: { 'Retry-After': '86400' } } : {}));
  try {
    const { fetcher, sleeps } = quietFetcher();
    const response = await fetcher(server.url());
    assert.equal(response.status, 200);
    assert.deepEqual(sleeps, [120_000, 600_000]);
  } finally {
    await server.close();
  }
});

test('a 404 is an answer, not an outage: it is not retried', async () => {
  const server = await startServer(() => ({ status: 404, body: 'no' }));
  try {
    const { fetcher, sleeps } = quietFetcher();
    const response = await fetcher(server.url());
    assert.equal(response.status, 404);
    assert.equal(response.ok, false);
    assert.equal(server.seen.length, 1);
    assert.deepEqual(sleeps, []);
  } finally {
    await server.close();
  }
});

test('a host that cannot be reached is retried with the same waits and then the call rejects', async () => {
  const server = await startServer(() => ({}));
  const deadUrl = server.url();
  await server.close();
  const { fetcher, sleeps } = quietFetcher();
  await assert.rejects(fetcher(deadUrl));
  assert.deepEqual(sleeps, [10_000, 30_000, 90_000, 270_000]);
});

test('with a minimum interval, the second request waits out the remainder', async () => {
  const server = await startServer(() => ({}));
  try {
    let clock = 1_000_000;
    const sleeps = [];
    const fetcher = createHorizonsFetcher({ now: () => clock, sleep: async (ms) => { sleeps.push(ms); clock += ms; }, minIntervalMs: 1_000 });
    await fetcher(server.url('?a'));
    clock += 400;
    await fetcher(server.url('?b'));
    assert.deepEqual(sleeps, [600]);
  } finally {
    await server.close();
  }
});

test('a recording holds the raw body, its sha256, the URL and the time; a replay returns it and sends nothing', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'horizons-fetch-test-'));
  const body = JSON.stringify({ signature: { version: '1.2' }, result: '$$SOE\n$$EOE' });
  const server = await startServer(() => ({ body }));
  try {
    const url = server.url('?COMMAND=499&STEP_SIZE=1d');
    const recorded = await createHorizonsFetcher({ recordDir: dir, minIntervalMs: 0, now: () => Date.parse('2027-01-02T06:17:00Z') })(url);
    assert.equal(await recorded.text(), body);
    const [head, line] = fs.readFileSync(path.join(dir, 'ledger.tsv'), 'utf8').trimEnd().split('\n');
    assert.equal(head, 'utc\tstatus\tbytes\tsha256\tfile\turl');
    const [utc, status, bytes, sha256, file, ledgerUrl] = line.split('\t');
    assert.equal(utc, '2027-01-02T06:17:00.000Z');
    assert.equal(status, '200');
    assert.equal(Number(bytes), Buffer.byteLength(body));
    assert.equal(sha256, createHash('sha256').update(body).digest('hex'));
    assert.equal(ledgerUrl, url);
    assert.equal(zlib.gunzipSync(fs.readFileSync(path.join(dir, file))).toString('utf8'), body);

    const requestsBefore = server.seen.length;
    const replayer = createHorizonsFetcher({ replayDir: dir });
    const replayed = await replayer(url);
    assert.equal(replayed.status, 200);
    assert.equal(await replayed.text(), body);
    assert.equal(server.seen.length, requestsBefore, 'a replay sends no request');
    await assert.rejects(replayer(server.url('?COMMAND=599')), /no recorded response/);
    assert.equal(server.seen.length, requestsBefore);

    fs.writeFileSync(path.join(dir, file), zlib.gzipSync('{"result":"edited"}'));
    await assert.rejects(replayer(url), /does not match its recorded sha256/);
  } finally {
    await server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('--only limits a fetcher to the named output files', () => {
  const argv = ['node', 'fetch-horizons.mjs', '2027-01-01', '2027-05-31', '--only=daily-earth.json,daily-mars.json'];
  assert.equal(wantsOutput('/x/data/2027-01-01_2027-05-31/daily-earth.json', argv), true);
  assert.equal(wantsOutput('/x/data/2027-01-01_2027-05-31/daily-mars.json', argv), true);
  assert.equal(wantsOutput('/x/data/2027-01-01_2027-05-31/truth-earth.json', argv), false);
  assert.equal(wantsOutput('/x/data/2027-01-01_2027-05-31/truth-earth.json', ['node', 'fetch-horizons.mjs']), true);
});

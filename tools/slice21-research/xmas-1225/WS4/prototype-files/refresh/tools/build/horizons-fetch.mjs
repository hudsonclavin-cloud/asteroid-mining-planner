// The one way this repository talks to JPL Horizons (S21-R6, LOCK-12).
//
//   - one request at a time: calls made through this module wait for the one before;
//   - back-off: a network error, HTTP 429 or HTTP 5xx is retried after 10 s, 30 s, 90 s and 270 s (a longer
//     Retry-After is honoured up to 10 minutes), then the last response or error is handed back;
//   - an application User-Agent with the package version and the repository URL, and no personal address
//     (JPL asks for an application-specific header, not a contact);
//   - optional record: with HORIZONS_RECORD_DIR set, every response's raw body is stored gzip beside a ledger line
//     (UTC time, status, bytes, sha256, file, URL);
//   - optional replay: with HORIZONS_REPLAY_DIR set, responses come from such a recording and NO request is sent;
//     a URL that was not recorded is an error.
//
// It is called from Node build tools only. No page calls a JPL API from a browser.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const REPOSITORY_URL = 'https://github.com/hudsonclavin-cloud/asteroid-mining-planner';
export const HORIZONS_RETRY_DELAYS_MS = [10_000, 30_000, 90_000, 270_000];
export const HORIZONS_MIN_INTERVAL_MS = 1_000;
const RETRY_AFTER_CAP_MS = 600_000;
const LEDGER_NAME = 'ledger.tsv';
const LEDGER_HEAD = 'utc\tstatus\tbytes\tsha256\tfile\turl';

export function horizonsUserAgent(version) {
  const packageVersion = version ?? JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8')).version;
  return `aster-mission-planner/${packageVersion} (+${REPOSITORY_URL})`;
}

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const shouldRetry = (status) => status === 429 || status >= 500;

function makeResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => body.toString('utf8'),
    json: async () => JSON.parse(body.toString('utf8')),
  };
}

function record(dir, url, status, body, now) {
  fs.mkdirSync(dir, { recursive: true });
  const ledger = path.join(dir, LEDGER_NAME);
  const lines = fs.existsSync(ledger) ? fs.readFileSync(ledger, 'utf8').trimEnd().split('\n') : [LEDGER_HEAD];
  const file = `${String(lines.length).padStart(4, '0')}-${sha256(Buffer.from(url)).slice(0, 12)}.body.gz`;
  fs.writeFileSync(path.join(dir, file), zlib.gzipSync(body, { level: 9 }));
  lines.push([new Date(now()).toISOString(), status, body.length, sha256(body), file, url].join('\t'));
  fs.writeFileSync(ledger, `${lines.join('\n')}\n`);
}

function replay(dir, url) {
  const ledger = path.join(dir, LEDGER_NAME);
  const lines = fs.existsSync(ledger) ? fs.readFileSync(ledger, 'utf8').trimEnd().split('\n').slice(1) : [];
  const match = lines.map((line) => line.split('\t')).filter((cells) => cells[5] === url && cells[1] === '200').at(-1);
  if (match === undefined) {
    throw new Error(`Horizons replay: no recorded response for ${url} in ${dir}`);
  }
  const body = zlib.gunzipSync(fs.readFileSync(path.join(dir, match[4])));
  if (sha256(body) !== match[3]) {
    throw new Error(`Horizons replay: ${match[4]} does not match its recorded sha256`);
  }
  return makeResponse(200, body);
}

/**
 * A fetcher with its own queue: calls made through one fetcher run one at a time, in the order they were made.
 * `defaults` exist for tests (a local server, a recorded sleep); build tools use `horizonsFetch` below.
 */
export function createHorizonsFetcher(defaults = {}) {
  let queue = Promise.resolve();
  let lastRequestEndedAt = null;

  async function fetchOne(url) {
    const {
      fetchImpl = globalThis.fetch,
      sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      now = Date.now,
      retryDelaysMs = HORIZONS_RETRY_DELAYS_MS,
      minIntervalMs = HORIZONS_MIN_INTERVAL_MS,
      userAgent = horizonsUserAgent(),
      recordDir = process.env.HORIZONS_RECORD_DIR || null,
      replayDir = process.env.HORIZONS_REPLAY_DIR || null,
    } = defaults;

    if (replayDir !== null) {
      return replay(replayDir, url);
    }
    for (let attempt = 0; ; attempt += 1) {
      if (lastRequestEndedAt !== null && now() - lastRequestEndedAt < minIntervalMs) {
        await sleep(minIntervalMs - (now() - lastRequestEndedAt));
      }
      let response = null;
      let body = null;
      let failure = null;
      try {
        response = await fetchImpl(url, { headers: { 'User-Agent': userAgent } });
        body = Buffer.from(await response.arrayBuffer());
      } catch (error) {
        failure = error;
      }
      lastRequestEndedAt = now();
      const lastAttempt = attempt >= retryDelaysMs.length;
      if (failure !== null) {
        if (lastAttempt) {
          throw failure;
        }
      } else {
        if (recordDir !== null) {
          record(recordDir, url, response.status, body, now);
        }
        if (!shouldRetry(response.status) || lastAttempt) {
          return makeResponse(response.status, body);
        }
      }
      const retryAfterSeconds = Number(response?.headers?.get?.('retry-after') ?? NaN);
      const retryAfterMs = Number.isFinite(retryAfterSeconds) ? Math.min(retryAfterSeconds * 1000, RETRY_AFTER_CAP_MS) : 0;
      await sleep(Math.max(retryDelaysMs[attempt], retryAfterMs));
    }
  }

  return function horizonsFetchQueued(url) {
    const run = () => fetchOne(url);
    const result = queue.then(run, run);
    queue = result.catch(() => {});
    return result;
  };
}

/**
 * GET one Horizons URL. Resolves to { ok, status, text(), json() }; rejects only when every attempt ended in a
 * network error. Every build tool of this repository shares this one queue.
 */
export const horizonsFetch = createHorizonsFetcher();

/**
 * `--only=a.json,b.json` on a fetcher's command line limits it to those output files. The refresh job uses it to
 * ask Horizons only for the series the rolling files are built from. Without the flag every output is wanted.
 */
export function wantsOutput(outputPath, argv = process.argv) {
  const flag = argv.find((argument) => argument.startsWith('--only='));
  if (flag === undefined) {
    return true;
  }
  return flag.slice('--only='.length).split(',').includes(path.basename(outputPath));
}

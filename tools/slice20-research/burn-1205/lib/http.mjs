// Paced, cached HTTP recorder for the burn-1205 research run.
// One JSONL record per real network call: {url, retrievedUtc, sha256, httpStatus, latencyMs, body}.
// sha256 is over the raw body bytes. Cache key is the exact URL; a cached URL is never re-fetched.
// JPL hosts are paced at >= 1100 ms between requests, with backoff on 429/503.
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, statSync } from 'node:fs';

const MAX_FILE_BYTES = 9.5 * 1024 * 1024;
const cache = new Map();
let lastJplCall = 0;

function shardPath(base, i) {
  return i === 0 ? `${base}.jsonl` : `${base}.${i}.jsonl`;
}

export function loadCache(base) {
  for (let i = 0; ; i++) {
    const p = shardPath(base, i);
    if (!existsSync(p)) break;
    for (const line of readFileSync(p, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      const rec = JSON.parse(line);
      if (rec.httpStatus === 200) cache.set(rec.url, rec);
    }
  }
  return cache.size;
}

function appendRecord(base, rec) {
  const line = JSON.stringify(rec) + '\n';
  for (let i = 0; ; i++) {
    const p = shardPath(base, i);
    const size = existsSync(p) ? statSync(p).size : 0;
    if (size + Buffer.byteLength(line) <= MAX_FILE_BYTES) {
      appendFileSync(p, line);
      return p;
    }
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isJpl = (url) => /\.jpl\.nasa\.gov/.test(url);

// Returns the record. Throws only on network errors after retries.
export async function fetchRecorded(url, base, { maxTries = 4, timeoutMs = 60000 } = {}) {
  if (cache.has(url)) return { ...cache.get(url), cached: true };
  let backoff = 5000;
  let lastErr;
  for (let attempt = 1; attempt <= maxTries; attempt++) {
    if (isJpl(url)) {
      const wait = lastJplCall + 1100 - Date.now();
      if (wait > 0) await sleep(wait);
      lastJplCall = Date.now();
    }
    const t0 = Date.now();
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { 'User-Agent': 'aster-research-client/1.0' },
      });
      const buf = Buffer.from(await res.arrayBuffer());
      const rec = {
        url,
        retrievedUtc: new Date().toISOString(),
        sha256: createHash('sha256').update(buf).digest('hex'),
        httpStatus: res.status,
        latencyMs: Date.now() - t0,
        body: buf.toString('utf8'),
      };
      appendRecord(base, rec);
      if (res.status === 429 || res.status === 503) {
        await sleep(backoff);
        backoff *= 2;
        continue;
      }
      if (res.status === 200) cache.set(url, rec);
      return rec;
    } catch (e) {
      lastErr = e;
      await sleep(backoff);
      backoff *= 2;
    }
  }
  throw lastErr ?? new Error(`gave up after ${maxTries} tries: ${url}`);
}

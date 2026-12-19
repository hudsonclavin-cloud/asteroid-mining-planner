#!/usr/bin/env node
// S21 C22 / INV-040: fetch JPL's NHATS list once, at build time, and store the response
// byte for byte with its request URL, retrieval time (UTC) and the sha256 of the bytes as
// received (hashed before any parsing, ruling R-c 2026-12-17). The legacy page reads the
// committed file; it never calls a JPL API at view time.
//
// Run from the repository root:  node tools/slice21-research/nhats-snapshot/fetch-nhats-snapshot.mjs
// Behind an HTTPS proxy (a cloud session) Node's fetch ignores HTTPS_PROXY unless NODE_USE_ENV_PROXY=1 is set.
// One GET request. Refuses (exit 1, nothing written) on any check below.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..');
const BODY_OUT = path.join(repoRoot, 'legacy', 'nhats-snapshot.json');
const PROV_OUT = path.join(repoRoot, 'legacy', 'nhats-snapshot.provenance.json');

// The same constraints the legacy worker sent through the proxy (legacy/physics.worker.js NHATS_DEFAULTS).
const REQUEST_URL = 'https://ssd-api.jpl.nasa.gov/nhats.api?dv=12&dur=450&stay=8';
// The application User-Agent the S21 rolling-data fetchers send (commit 1116cb1).
const USER_AGENT = 'aster-mission-planner (+https://github.com/hudsonclavin-cloud/asteroid-mining-planner)';
const MAX_BYTES = 5 * 1024 * 1024;

function refuse(reason) {
  console.error(`REFUSED: ${reason}. Nothing was written.`);
  process.exit(1);
}

let response;
try {
  response = await fetch(REQUEST_URL, {
    headers: { 'user-agent': USER_AGENT, accept: 'application/json', 'accept-encoding': 'identity' },
  });
} catch (err) {
  const proxyHint = process.env.HTTPS_PROXY && process.env.NODE_USE_ENV_PROXY !== '1' ? '; HTTPS_PROXY is set: re-run with NODE_USE_ENV_PROXY=1' : '';
  refuse(`request failed before a response (${err.cause?.code || err.message})${proxyHint}`);
}
const retrievedAtUtc = new Date().toISOString();
const contentEncoding = response.headers.get('content-encoding');
if (response.status !== 200) refuse(`HTTP ${response.status}`);
if (contentEncoding && contentEncoding.toLowerCase() !== 'identity') {
  refuse(`content-encoding ${contentEncoding}: the stored bytes would not be the bytes as sent`);
}
const body = Buffer.from(await response.arrayBuffer());
if (body.length === 0) refuse('empty body');
if (body.length > MAX_BYTES) refuse(`body is ${body.length} bytes, over the ${MAX_BYTES}-byte limit`);
if (body.includes(0x0d)) refuse('body contains a CR byte, which .gitattributes eol=lf would rewrite');
const sha256 = crypto.createHash('sha256').update(body).digest('hex');

let json;
try {
  json = JSON.parse(body.toString('utf8'));
} catch (err) {
  refuse(`body is not JSON (${err.message})`);
}
if (!Array.isArray(json.data) || json.data.length === 0) refuse('`data` is not a non-empty array');
const missing = json.data.findIndex((row) => !(row && (row.des ?? (Array.isArray(row) ? row[0] : undefined))));
if (missing !== -1) refuse(`row ${missing} has no designation`);

const provenance = {
  invariant: 'INV-040',
  item: 'S21 C22',
  source: 'NASA/JPL CNEOS NHATS API',
  requestUrl: REQUEST_URL,
  userAgent: USER_AGENT,
  retrievedAtUtc,
  viaHttpsProxy: Boolean(process.env.HTTPS_PROXY) && process.env.NODE_USE_ENV_PROXY === '1',
  httpStatus: response.status,
  contentType: response.headers.get('content-type'),
  contentEncoding: contentEncoding || null,
  bytes: body.length,
  sha256,
  rows: json.data.length,
  jplSignature: json.signature ?? null,
  generator: 'tools/slice21-research/nhats-snapshot/fetch-nhats-snapshot.mjs',
  generatorSha256: crypto.createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex'),
  note: 'legacy/nhats-snapshot.json holds the response body exactly as received, hashed before parsing. Not refreshed automatically.',
};

// Side files first, then rename into place, so a failed run never leaves a partial file at either path.
fs.writeFileSync(`${BODY_OUT}.tmp`, body);
fs.writeFileSync(`${PROV_OUT}.tmp`, `${JSON.stringify(provenance, null, 2)}\n`);
const check = fs.readFileSync(`${BODY_OUT}.tmp`);
if (check.length !== body.length || crypto.createHash('sha256').update(check).digest('hex') !== sha256) {
  fs.rmSync(`${BODY_OUT}.tmp`, { force: true });
  fs.rmSync(`${PROV_OUT}.tmp`, { force: true });
  refuse('side file does not match the received bytes');
}
fs.renameSync(`${BODY_OUT}.tmp`, BODY_OUT);
fs.renameSync(`${PROV_OUT}.tmp`, PROV_OUT);

console.log(`wrote ${path.relative(repoRoot, BODY_OUT)}: ${body.length} bytes, sha256 ${sha256}, ${json.data.length} rows`);
console.log(`wrote ${path.relative(repoRoot, PROV_OUT)}: retrieved ${retrievedAtUtc}`);

// For page-level tests that stub fetch: answers a request for the ephemeris chunk manifest or a chunk file with
// the committed file from src/v2/data/ephemeris-chunks, and returns null for any other URL so the stub goes on to
// its own routes (and its own "unexpected fetch" refusal).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const chunkDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'v2', 'data', 'ephemeris-chunks');

export function ephemerisChunkResponse(url) {
  const match = String(url).match(/\/ephemeris-chunks\/([A-Za-z0-9._-]+)$/);
  if (!match) {
    return null;
  }
  const file = path.join(chunkDir, match[1]);
  if (!fs.existsSync(file)) {
    return { ok: false, status: 404, statusText: 'Not Found' };
  }
  const bytes = fs.readFileSync(file);
  return {
    ok: true,
    status: 200,
    statusText: 'OK',
    json: async () => JSON.parse(bytes.toString('utf8')),
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  };
}

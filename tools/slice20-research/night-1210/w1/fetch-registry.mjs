// W1 manifest helper: fetch the two registry URLs the package reproduction relies on; record status, bytes, sha256, UTC time.
// Usage: node fetch-registry.mjs <store-dir> <out.json>
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const store = path.resolve(process.argv[2]);
const outPath = path.resolve(process.argv[3]);
const urls = [
  'https://registry.npmjs.org/aster-mission-mcp/0.1.0',
  'https://registry.npmjs.org/aster-mission-mcp/-/aster-mission-mcp-0.1.0.tgz',
];
const rows = [];
for (const url of urls) {
  const at = new Date().toISOString();
  const res = await fetch(url, { headers: { 'User-Agent': 'node-fetch' } });
  const buf = Buffer.from(await res.arrayBuffer());
  const row = { url, utc: at, status: res.status, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), sha1: crypto.createHash('sha1').update(buf).digest('hex') };
  if (buf.length > 1_000_000) { const f = path.join(store, path.basename(new URL(url).pathname)); fs.writeFileSync(f, buf); row.storedAt = f; }
  else row.body = JSON.parse(buf.toString('utf8'));
  rows.push(row);
  await new Promise((r) => setTimeout(r, 1100));
}
const meta = rows[0].body;
const summary = rows.map(({ body, ...rest }) => rest);
fs.writeFileSync(outPath, JSON.stringify({ requests: summary, metadata: { name: meta.name, version: meta.version, dist: meta.dist, gitHead: meta.gitHead ?? null } }, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(summary, null, 1));

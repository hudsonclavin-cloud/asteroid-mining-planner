// Fetch a PDF once; record {url, retrievedUtc, sha256 (raw bytes), httpStatus, bodyBase64} to raw-w2-pdf.jsonl
// and write the bytes to the scratch dir for reading.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const url = process.argv[2]; const outPdf = process.argv[3];
const jl = path.join(here, 'raw-w2-pdf.jsonl');
const have = fs.existsSync(jl) && fs.readFileSync(jl, 'utf8').split('\n').filter(Boolean).map(JSON.parse).find((x) => x.url === url);
let buf, rec;
if (have) { buf = Buffer.from(have.bodyBase64, 'base64'); rec = have; } else {
  const res = await fetch(url, { headers: { 'User-Agent': 'aster-research-client/1.0' }, signal: AbortSignal.timeout(120000) });
  buf = Buffer.from(await res.arrayBuffer());
  rec = { url, retrievedUtc: new Date().toISOString(), sha256: createHash('sha256').update(buf).digest('hex'), httpStatus: res.status, contentType: res.headers.get('content-type'), bodyBase64: buf.toString('base64') };
  fs.appendFileSync(jl, JSON.stringify(rec) + '\n');
}
fs.writeFileSync(outPdf, buf);
console.log(rec.httpStatus, rec.contentType, rec.sha256, buf.length);

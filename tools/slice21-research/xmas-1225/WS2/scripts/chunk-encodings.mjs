// node chunk-encodings.mjs [--fixture <path to horizons-inner-solar-system-2026-2040.json>] [--reps 15]
// WS2 step 2: for every body and span, every encoding: bytes raw, gzip -9 and brotli 11, the decode cost, and proof
// that decoding returns the stored grid bit for bit. Then the four-body identity against the committed fixture.
// Writes chunk-sizes.tsv, chunk-totals.tsv, fixture-identity.tsv next to the manifests; chunk files go to the store.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { BODIES, STORE } from './fetcher.mjs';
import { SPANS, sliceSpan, ENCODINGS } from './chunk-lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (n, d) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : d);
const fixturePath = path.resolve(opt('fixture', path.join(here, '..', '..', '..', '..', '..', 'src', 'v2', 'data', 'horizons-inner-solar-system-2026-2040.json')));
const reps = Number(opt('reps', '15'));
const chunkDir = path.join(STORE, 'ws2work', 'chunks');
const median = (v) => v.slice().sort((a, b) => a - b)[Math.floor(v.length / 2)];
const timeMs = (fn) => { const t = []; for (let i = 0; i < reps; i += 1) { const a = performance.now(); fn(); t.push(performance.now() - a); } return median(t); };
const same = (a, b) => a.length === b.length && a.every((r, i) => r.length === b[i].length && r.every((v, k) => Object.is(v, b[i][k])));

const sizes = [['body', 'span', 'records', 'encoding', 'raw_bytes', 'gzip9_bytes', 'brotli11_bytes', 'decode_ms_median', 'gunzip_ms_median', 'brotli_decompress_ms_median', 'round_trip_bit_identical'].join('\t')];
const totals = new Map(); const decoded = new Map(); let allIdentical = true;
for (const body of BODIES) {
  const grid = JSON.parse(fs.readFileSync(path.join(STORE, 'ws2work', 'grid', `${body.name}.json`), 'utf8'));
  for (const span of SPANS) {
    const records = sliceSpan(grid.records, span);
    for (const encoding of ENCODINGS) {
      const raw = encoding.encode(grid, records);
      const gz = zlib.gzipSync(raw, { level: 9 });
      const br = zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } });
      const back = encoding.decode(raw);
      const identical = same(back, records); allIdentical &&= identical;
      const dir = path.join(chunkDir, encoding.name); fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${body.name}-${span.key}.${encoding.ext}`), raw);
      sizes.push([body.name, span.key, records.length, encoding.name, raw.length, gz.length, br.length, timeMs(() => encoding.decode(raw)).toFixed(2), timeMs(() => zlib.gunzipSync(gz)).toFixed(2), timeMs(() => zlib.brotliDecompressSync(br)).toFixed(2), identical ? 'yes' : 'NO'].join('\t'));
      for (const key of [`${encoding.name}\tALL`, `${encoding.name}\t${body.name}`]) {
        const t = totals.get(key) ?? { raw: 0, gz: 0, br: 0, chunks: 0 }; t.raw += raw.length; t.gz += gz.length; t.br += br.length; t.chunks += 1; totals.set(key, t);
      }
      decoded.set(`${encoding.name}\t${body.name}\t${span.key}`, back);
    }
  }
}
fs.writeFileSync(path.join(here, '..', 'chunk-sizes.tsv'), sizes.join('\n') + '\n');
const totalRows = [['encoding', 'body', 'chunks', 'raw_bytes', 'gzip9_bytes', 'brotli11_bytes'].join('\t')];
for (const [key, t] of totals) totalRows.push([key, t.chunks, t.raw, t.gz, t.br].join('\t'));
fs.writeFileSync(path.join(here, '..', 'chunk-totals.tsv'), totalRows.join('\n') + '\n');

// Identity against the committed fixture: every record of the fixture's body, found by its JD in the decoded chunks.
const fixtureBytes = fs.readFileSync(fixturePath);
const fixture = JSON.parse(fixtureBytes.toString('utf8'));
const identity = [['encoding', 'body', 'fixture_records', 'found_in_chunks', 'bit_identical', 'differing', 'required_by_dispatch'].join('\t')];
let fourBodyOk = true;
for (const encoding of ENCODINGS) {
  for (const name of Object.keys(fixture.targets)) {
    const byJd = new Map();
    for (const span of SPANS) for (const r of decoded.get(`${encoding.name}\t${name}\t${span.key}`)) byJd.set(r[0], r);
    let found = 0; let identical = 0;
    for (const r of fixture.targets[name].records) { const mine = byJd.get(r[0]); if (!mine) continue; found += 1; if (r.every((v, i) => Object.is(v, mine[i]))) identical += 1; }
    const total = fixture.targets[name].records.length; const required = ['sun', 'venus', 'earth', 'mars'].includes(name);
    if (required && identical !== total) fourBodyOk = false;
    identity.push([encoding.name, name, total, found, identical, total - identical, required ? 'yes' : 'no (extra)'].join('\t'));
  }
}
fs.writeFileSync(path.join(here, '..', 'fixture-identity.tsv'), identity.join('\n') + '\n');
console.log(`fixture ${path.basename(fixturePath)} sha256 ${crypto.createHash('sha256').update(fixtureBytes).digest('hex')} bytes ${fixtureBytes.length}`);
console.log(totalRows.filter((r) => r.includes('\tALL\t') || r.startsWith('encoding')).map((r) => r.replace(/\t/g, '  ')).join('\n'));
console.log(identity.filter((r) => r.startsWith('float64-columns-delta') || r.startsWith('encoding')).map((r) => r.replace(/\t/g, '  ')).join('\n'));
console.log(`every chunk round-trips bit-identical: ${allIdentical}; four-body identity (sun, venus, earth, mars) in every encoding: ${fourBodyOk}`);
process.exitCode = allIdentical && fourBodyOk ? 0 : 2;

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';

const [inputPathArg, outputDirArg, commit] = process.argv.slice(2);
if (!inputPathArg || !outputDirArg || !commit) throw new Error('usage: node split-dataset.mjs <jsonl> <output-dir> <commit>');
const inputPath = path.resolve(inputPathArg);
const outputDir = path.resolve(outputDirArg);
const capBytes = 8_000_000;
const lines = fs.readFileSync(inputPath, 'utf8').split(/\r?\n/).filter(Boolean).map((line) => `${line}\n`);
const groups = [];
let group = [];
let bytes = 0;
for (const line of lines) {
  const size = Buffer.byteLength(line);
  if (group.length && bytes + size > capBytes) {
    groups.push(group);
    group = [];
    bytes = 0;
  }
  group.push(line);
  bytes += size;
}
if (group.length) groups.push(group);
const harnessSha256 = createHash('sha256').update(fs.readFileSync(new URL(import.meta.url))).digest('hex');
const provenance = {
  commit,
  host: os.hostname(),
  node: process.version,
  python: '3.12.10',
  poliastro: '0.17.0',
  numpy: '1.26.4',
  harnessSha256,
};
fs.mkdirSync(outputDir, { recursive: true });
for (const name of fs.readdirSync(outputDir)) {
  if (/^dataset\.part\d+of\d+\.jsonl\.gz$/.test(name)) fs.unlinkSync(path.join(outputDir, name));
}
for (const [index, part] of groups.entries()) {
  const name = `dataset.part${index + 1}of${groups.length}.jsonl.gz`;
  const header = JSON.stringify({ recordType: 'provenance', part: index + 1, parts: groups.length, provenance }) + '\n';
  fs.writeFileSync(path.join(outputDir, name), zlib.gzipSync(Buffer.from(header + part.join(''), 'utf8'), { level: 9 }));
}
console.log(JSON.stringify({ inputPath, outputDir, records: lines.length, parts: groups.length, capBytes }, null, 2));

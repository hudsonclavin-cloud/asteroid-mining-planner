// node cache-size-variants.mjs <regenerated cache> <committed cache> <out.tsv>
//
// WS4 step 1: what the four added fields cost in bytes, and what three other ways of storing the same information
// would cost. Nothing here is a proposal to change the format: the regenerated cache is variant A. The other rows
// are re-serialisations of the same rows, checked to round-trip to variant A before they are measured.
//   A  as generated: four fields on every body row
//   B  the four fields only where the supported window is not the best overall; elsewhere one flag
//   C  as B, and no fields at all on a body with no supported window (one flag instead)
//   D  as A with the JSON written on one line per body without the pretty-printing of the metadata block (control:
//      shows how much of the size is layout rather than fields)
// JSON.parse time is the median of 7 parses in this Node (CLOUD-RELATIVE).
import fs from 'node:fs';
import os from 'node:os';
import zlib from 'node:zlib';

const [regeneratedPath, committedPath, outPath] = process.argv.slice(2);
const regeneratedText = fs.readFileSync(regeneratedPath, 'utf8');
const committedText = fs.readFileSync(committedPath, 'utf8');
const cache = JSON.parse(regeneratedText);
const FIELDS = ['supportedMinC3', 'supportedMinC3Date', 'supportedMinC3TofDays', 'supportedMinC3AtGridEdge'];
const sameWindow = (row) => row.supportedMinC3 !== null && row.supportedMinC3Date === row.minC3Date && row.supportedMinC3TofDays === row.minC3TofDays && row.supportedMinC3 === row.minC3;

const serialise = (bodies) => `{"metadata":${JSON.stringify(cache.metadata)},"bodies":[\n${bodies.map((row) => JSON.stringify(row)).join(',\n')}\n]}\n`;
const withoutFields = (row) => Object.fromEntries(Object.entries(row).filter(([key]) => !FIELDS.includes(key)));
const variantB = cache.bodies.map((row) => (sameWindow(row) ? { ...withoutFields(row), supportedIsOverall: true, supportedMinC3AtGridEdge: row.supportedMinC3AtGridEdge } : row));
const variantC = variantB.map((row) => (row.supportedMinC3 === null && !row.supportedIsOverall ? { ...withoutFields(row), supportedNone: true } : row));
const restore = (row) => {
  if (row.supportedIsOverall) { const { supportedIsOverall, supportedMinC3AtGridEdge, ...rest } = row; return { ...rest, supportedMinC3: row.minC3, supportedMinC3Date: row.minC3Date, supportedMinC3TofDays: row.minC3TofDays, supportedMinC3AtGridEdge }; }
  if (row.supportedNone) { const { supportedNone, ...rest } = row; return { ...rest, supportedMinC3: null, supportedMinC3Date: null, supportedMinC3TofDays: null, supportedMinC3AtGridEdge: null }; }
  return row;
};
const canonical = (rows) => JSON.stringify(rows.map((row) => Object.fromEntries(Object.keys(row).sort().map((key) => [key, row[key]]))));
for (const [name, rows] of [['B', variantB], ['C', variantC]]) {
  if (canonical(rows.map(restore)) !== canonical(cache.bodies)) { console.error(`variant ${name} does not round-trip`); process.exit(1); }
}
// known-bad for the round-trip check: a variant that drops the edge flag must NOT round-trip
const lossy = variantB.map((row) => { if (!row.supportedIsOverall) return row; const { supportedMinC3AtGridEdge, ...rest } = row; return rest; });
if (canonical(lossy.map(restore)) === canonical(cache.bodies)) { console.error('CONTROL FAILED: a lossy variant passed the round-trip check'); process.exit(1); }

const median = (values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
const parseMs = (text) => median(Array.from({ length: 7 }, () => { const t = performance.now(); JSON.parse(text); return performance.now() - t; }));
const measure = (name, what, text) => {
  const bytes = Buffer.from(text);
  return [name, what, bytes.length, zlib.gzipSync(bytes, { level: 9 }).length, zlib.brotliCompressSync(bytes, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length, parseMs(text).toFixed(1)];
};
const rows = [
  measure('committed', 'the cache on origin/main (no supported window)', committedText),
  measure('A', 'as generated: four fields on every body row', regeneratedText),
  measure('B', 'four fields only where the supported window is not the best overall; elsewhere one flag and the edge flag', serialise(variantB)),
  measure('C', 'as B, and one flag instead of four nulls where there is no supported window', serialise(variantC)),
  measure('D', 'control: variant A re-serialised by this script (layout only)', serialise(cache.bodies)),
];
const base = rows[0];
const table = [['variant', 'what', 'bytes_raw', 'bytes_gzip9', 'bytes_brotli11', 'json_parse_ms_median_of_7', 'raw_vs_committed', 'gzip_vs_committed'],
  ...rows.map((row) => [...row, `${((row[2] / base[2] - 1) * 100).toFixed(1)} %`, `${((row[3] / base[3] - 1) * 100).toFixed(1)} %`])];
fs.writeFileSync(outPath, table.map((row) => row.join('\t')).join('\n') + `\n# host ${os.hostname()}, Node ${process.version}; bodies ${cache.bodies.length}; same window ${cache.bodies.filter(sameWindow).length}; round-trip of B and C checked, lossy control refused\n`);
console.log(table.map((row) => row.join(' | ')).join('\n'));

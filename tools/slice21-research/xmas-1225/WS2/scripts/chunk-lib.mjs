// Chunk layout and encodings for WS2 step 2 (LOCK-7: data split by body and by decade).
// A chunk holds one body over one span and INCLUDES both end nodes, so a chunk alone can interpolate any time in
// its span; neighbouring chunks share one node.
export const SPANS = [
  { key: '2026-2029', startJd: 2461041.5, endJd: 2462502.5 },   // 2026-01-01 .. 2030-01-01
  { key: '2030-2039', startJd: 2462502.5, endJd: 2466154.5 },   // 2030-01-01 .. 2040-01-01
  { key: '2040-2049', startJd: 2466154.5, endJd: 2469807.5 },   // 2040-01-01 .. 2050-01-01
  { key: '2050-2060', startJd: 2469807.5, endJd: 2473824.5 },   // 2050-01-01 .. 2060-12-31 (the data's last node)
];
export const sliceSpan = (records, span) => records.filter((r) => r[0] >= span.startJd && r[0] <= span.endJd);

const META = { source: 'NASA/JPL Horizons API', frame: 'ICRF/J2000', timeScale: 'TDB', units: { position: 'km', velocity: 'km/s', time: 'TDB Julian Date' } };

// E1. Today's JSON shape (the committed fixture's): { ...meta, targets: { <body>: { targetId, center, origin, records } } }.
export const jsonShape = {
  name: 'json-fixture-shape', ext: 'json',
  encode(grid, records) { return Buffer.from(JSON.stringify({ ...META, targets: { [grid.name]: { targetId: grid.targetId, center: grid.center, origin: grid.origin, records } } }), 'utf8'); },
  decode(buf) { const target = Object.values(JSON.parse(Buffer.from(buf).toString('utf8')).targets)[0]; return target.records; },
};

// Binary header shared by E2..E4: 32 bytes, little-endian:
//   0  uint32 magic 'ASV1'   4 uint32 record count   8 float64 first JD (TDB)   16 float64 step in days   24 uint32 columns (6)   28 uint32 layout id
// Time is not stored per record: jd(i) = firstJd + i * stepDays, exact for steps of 1 d, 0.5 d and 0.25 d.
const HEADER = 32; const MAGIC = 0x31565341;
function header(records, layout) {
  const h = Buffer.alloc(HEADER);
  h.writeUInt32LE(MAGIC, 0); h.writeUInt32LE(records.length, 4); h.writeDoubleLE(records[0][0], 8);
  h.writeDoubleLE(records.length > 1 ? records[1][0] - records[0][0] : 0, 16); h.writeUInt32LE(6, 24); h.writeUInt32LE(layout, 28);
  return h;
}
function readHeader(buf, layout) {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (view.getUint32(0, true) !== MAGIC || view.getUint32(28, true) !== layout) throw new Error('not this chunk layout');
  return { view, count: view.getUint32(4, true), firstJd: view.getFloat64(8, true), stepDays: view.getFloat64(16, true) };
}
const toRecords = (count, firstJd, stepDays, valueAt) => {
  const out = new Array(count);
  for (let i = 0; i < count; i += 1) out[i] = [firstJd + i * stepDays, valueAt(i, 0), valueAt(i, 1), valueAt(i, 2), valueAt(i, 3), valueAt(i, 4), valueAt(i, 5)];
  return out;
};

// E2. Plain Float64, row-major: record after record, 6 x 8 bytes.
export const f64Rows = {
  name: 'float64-rows', ext: 'bin',
  encode(grid, records) {
    const body = Buffer.alloc(records.length * 48);
    records.forEach((r, i) => { for (let c = 0; c < 6; c += 1) body.writeDoubleLE(r[c + 1], i * 48 + c * 8); });
    return Buffer.concat([header(records, 2), body]);
  },
  decode(buf) { const { view, count, firstJd, stepDays } = readHeader(buf, 2); return toRecords(count, firstJd, stepDays, (i, c) => view.getFloat64(HEADER + i * 48 + c * 8, true)); },
};

// E3. Float64, column-major, bytes transposed ("shuffle"): for each column, byte 7 of every value, then byte 6, ...
// Same 8 bytes per value, losslessly rearranged so that the sign, exponent and leading mantissa bytes of a smooth
// series sit next to each other; gzip and brotli then find the repetition. Decoding is one pass, no dependency.
function shuffle(columns, count) {
  const out = Buffer.alloc(count * 48); let o = 0;
  for (let c = 0; c < 6; c += 1) for (let b = 7; b >= 0; b -= 1) for (let i = 0; i < count; i += 1) { out[o] = columns[c][i * 8 + b]; o += 1; }
  return out;
}
function unshuffle(buf, offset, count) {
  const columns = [];
  for (let c = 0; c < 6; c += 1) {
    const bytes = new Uint8Array(count * 8); let o = offset + c * count * 8;
    for (let b = 7; b >= 0; b -= 1) for (let i = 0; i < count; i += 1) { bytes[i * 8 + b] = buf[o]; o += 1; }
    columns.push(bytes);
  }
  return columns;
}
const columnBytes = (records) => [0, 1, 2, 3, 4, 5].map((c) => { const b = Buffer.alloc(records.length * 8); records.forEach((r, i) => b.writeDoubleLE(r[c + 1], i * 8)); return b; });
export const f64Shuffled = {
  name: 'float64-columns-shuffled', ext: 'bin',
  encode(grid, records) { return Buffer.concat([header(records, 3), shuffle(columnBytes(records), records.length)]); },
  decode(buf) {
    const { count, firstJd, stepDays } = readHeader(buf, 3);
    const views = unshuffle(buf, HEADER, count).map((bytes) => new Float64Array(bytes.buffer));
    return toRecords(count, firstJd, stepDays, (i, c) => views[c][i]);
  },
};

// E4. As E3, after replacing each value's 64-bit pattern by its difference from the previous value's pattern
// (integer subtraction modulo 2^64, first value kept). Neighbouring samples of a smooth series differ in the low
// bytes only, so the high bytes of the differences are mostly 0x00 or 0xFF. Still exact: integer arithmetic.
export const f64DeltaShuffled = {
  name: 'float64-columns-delta-shuffled', ext: 'bin',
  encode(grid, records) {
    const columns = columnBytes(records).map((bytes) => {
      const words = new BigUint64Array(bytes.buffer, bytes.byteOffset, records.length); const out = new BigUint64Array(records.length);
      let previous = 0n; for (let i = 0; i < words.length; i += 1) { out[i] = BigInt.asUintN(64, words[i] - previous); previous = words[i]; }
      return Buffer.from(out.buffer);
    });
    return Buffer.concat([header(records, 4), shuffle(columns, records.length)]);
  },
  decode(buf) {
    const { count, firstJd, stepDays } = readHeader(buf, 4);
    const views = unshuffle(buf, HEADER, count).map((bytes) => {
      const words = new BigUint64Array(bytes.buffer); let running = 0n;
      for (let i = 0; i < words.length; i += 1) { running = BigInt.asUintN(64, running + words[i]); words[i] = running; }
      return new Float64Array(bytes.buffer);
    });
    return toRecords(count, firstJd, stepDays, (i, c) => views[c][i]);
  },
};
export const ENCODINGS = [jsonShape, f64Rows, f64Shuffled, f64DeltaShuffled];

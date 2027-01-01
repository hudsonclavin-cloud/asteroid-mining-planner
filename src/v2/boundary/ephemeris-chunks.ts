/**
 * Ephemeris chunks: body position data split by body and by span of years, so a page fetches only the bodies and
 * the years it draws.
 *
 * A chunk file holds one body over one span and includes BOTH end nodes of the span, so a chunk alone can
 * interpolate any time in its span; neighbouring chunks share one node. The values are the numbers JPL Horizons
 * printed, stored as IEEE-754 doubles and never rounded: decoding returns them bit for bit.
 *
 * Nothing here clamps. A request for a time range that is not wholly inside the data is refused with
 * EphemerisRangeRefusal before any chunk is fetched; the caller decides what to show.
 *
 * Chunk file layout (little-endian), encoding 'float64-columns-delta-shuffled-v1':
 *   header, 32 bytes: uint32 magic 'ASV1' | uint32 record count | float64 first JD (TDB) | float64 step in days |
 *                     uint32 columns (6: x y z km, vx vy vz km/s) | uint32 layout id (4)
 *   body: for each column, the 64-bit patterns of its values are replaced by their difference from the previous
 *         value's pattern (integer subtraction modulo 2^64, first value kept), then the bytes are transposed:
 *         byte 7 of every difference, then byte 6, ... byte 0. Both steps are exact and reversible.
 * Time is not stored per record: jd(i) = first JD + i * step, exact for steps of 1 d, 0.5 d and 0.25 d.
 */
import { ingestHorizonsTarget, type HorizonsTupleRecord } from './horizons.js';
import type { CanonicalState } from '../core/index.js';

export const EPHEMERIS_CHUNK_ENCODING = 'float64-columns-delta-shuffled-v1';
const HEADER_BYTES = 32;
const MAGIC = 0x31565341;
const LAYOUT_ID = 4;
const COLUMNS = 6;

export interface EphemerisChunkSpan {
  readonly key: string;
  readonly startJd: number;
  readonly endJd: number;
}

export interface EphemerisChunkFile {
  readonly file: string;
  readonly records: number;
  readonly bytes: number;
  readonly sha256: string;
}

export interface EphemerisChunkBody {
  readonly targetId: string;
  readonly center: string;
  readonly origin: string;
  readonly stepDays: number;
  readonly chunks: Readonly<Record<string, EphemerisChunkFile>>;
}

export interface EphemerisChunkManifest {
  readonly source: string;
  readonly frame: string;
  readonly timeScale: string;
  readonly units: { readonly position: string; readonly velocity: string; readonly time: string };
  readonly encoding: string;
  readonly spans: readonly EphemerisChunkSpan[];
  readonly bodies: Readonly<Record<string, EphemerisChunkBody>>;
}

export type EphemerisRefusalReason = 'unknown-body' | 'before-data' | 'after-data' | 'empty-range' | 'barycentric-origin';

export interface EphemerisRefusalDetail {
  readonly reason: EphemerisRefusalReason;
  readonly bodyId: string;
  readonly requestedStartJd: number;
  readonly requestedEndJd: number;
  /** First and last node of the body's data; null when the body is not in the manifest. */
  readonly dataStartJd: number | null;
  readonly dataEndJd: number | null;
}

/**
 * Thrown, never swallowed: the request cannot be served. The range is not wholly inside the data, the body is not in
 * it, or canonical states were asked of a body stored relative to the barycentre. Carries the data's own bounds.
 */
export class EphemerisRangeRefusal extends Error {
  readonly refusal: EphemerisRefusalDetail;

  constructor(refusal: EphemerisRefusalDetail) {
    super(`Ephemeris range refused (${refusal.reason}) for '${refusal.bodyId}'`);
    this.name = 'EphemerisRangeRefusal';
    this.refusal = refusal;
  }
}

export class EphemerisChunkIntegrityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EphemerisChunkIntegrityError';
  }
}

export interface DecodedEphemerisChunk {
  readonly firstJd: number;
  readonly stepDays: number;
  readonly records: HorizonsTupleRecord[];
}

/** Decodes one chunk file. The inverse of tools/ephemeris-chunks/build-chunks.mjs. */
export function decodeEphemerisChunk(bytes: Uint8Array): DecodedEphemerisChunk {
  if (bytes.byteLength < HEADER_BYTES) {
    throw new EphemerisChunkIntegrityError('Ephemeris chunk is shorter than its header');
  }
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (header.getUint32(0, true) !== MAGIC || header.getUint32(24, true) !== COLUMNS || header.getUint32(28, true) !== LAYOUT_ID) {
    throw new EphemerisChunkIntegrityError('Ephemeris chunk header is not the expected layout');
  }
  const count = header.getUint32(4, true);
  const firstJd = header.getFloat64(8, true);
  const stepDays = header.getFloat64(16, true);
  if (bytes.byteLength !== HEADER_BYTES + count * COLUMNS * 8) {
    throw new EphemerisChunkIntegrityError('Ephemeris chunk length does not match its record count');
  }

  const columns: Float64Array[] = [];
  for (let column = 0; column < COLUMNS; column += 1) {
    // Undo the byte transposition into little-endian 64-bit words, held as two 32-bit halves.
    const words = new Uint8Array(count * 8);
    let offset = HEADER_BYTES + column * count * 8;
    for (let byteIndex = 7; byteIndex >= 0; byteIndex -= 1) {
      for (let i = 0; i < count; i += 1) {
        words[i * 8 + byteIndex] = bytes[offset];
        offset += 1;
      }
    }
    // Undo the differences: a running 64-bit sum with carry from the low half into the high half.
    const halves = new Uint32Array(words.buffer);
    let low = 0;
    let high = 0;
    for (let i = 0; i < count; i += 1) {
      const sumLow = low + halves[i * 2];
      const carry = sumLow > 0xffffffff ? 1 : 0;
      low = sumLow >>> 0;
      high = (high + halves[i * 2 + 1] + carry) >>> 0;
      halves[i * 2] = low;
      halves[i * 2 + 1] = high;
    }
    columns.push(new Float64Array(words.buffer));
  }

  const records: HorizonsTupleRecord[] = new Array(count);
  for (let i = 0; i < count; i += 1) {
    records[i] = [
      firstJd + i * stepDays,
      columns[0][i],
      columns[1][i],
      columns[2][i],
      columns[3][i],
      columns[4][i],
      columns[5][i],
    ];
  }
  return { firstJd, stepDays, records };
}

/** The manifest's entry for a body. Own entries only, so a name such as 'constructor' is not a body. */
function bodyEntry(manifest: EphemerisChunkManifest, bodyId: string): EphemerisChunkBody | undefined {
  return Object.prototype.hasOwnProperty.call(manifest.bodies, bodyId) ? manifest.bodies[bodyId] : undefined;
}

/**
 * Refuses, before any chunk is asked for, a manifest this loader would misread: another frame, time scale, units or
 * encoding, spans that leave a gap, or a body that lacks a file for a span or names one that is not its own.
 */
function assertEphemerisManifest(manifest: EphemerisChunkManifest): void {
  const fail = (what: string): never => {
    throw new EphemerisChunkIntegrityError(`Ephemeris chunk manifest refused: ${what}`);
  };
  if (manifest.encoding !== EPHEMERIS_CHUNK_ENCODING) {
    throw new EphemerisChunkIntegrityError(`Unsupported ephemeris chunk encoding '${manifest.encoding}'`);
  }
  if (manifest.frame !== 'ICRF/J2000') fail(`frame '${manifest.frame}'`);
  if (manifest.timeScale !== 'TDB') fail(`time scale '${manifest.timeScale}'`);
  const units = manifest.units;
  if (units?.position !== 'km' || units.velocity !== 'km/s' || units.time !== 'TDB Julian Date') fail('units');
  const spans = manifest.spans;
  if (!Array.isArray(spans) || spans.length === 0) fail('no spans');
  spans.forEach((span, i) => {
    if (!(span.startJd < span.endJd)) fail(`span '${span.key}' is empty`);
    if (i > 0 && span.startJd !== spans[i - 1].endJd) fail(`a gap or overlap before span '${span.key}'`);
  });
  for (const [bodyId, body] of Object.entries(manifest.bodies ?? {})) {
    for (const span of spans) {
      if (body.chunks?.[span.key]?.file !== `${bodyId}-${span.key}.bin`) {
        fail(`'${bodyId}' has no file '${bodyId}-${span.key}.bin' for span '${span.key}'`);
      }
    }
  }
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

/** First and last node of a body's data, read from the manifest. */
export function ephemerisCoverage(
  manifest: EphemerisChunkManifest,
  bodyId: string,
): { readonly startJd: number; readonly endJd: number } | null {
  const body = bodyEntry(manifest, bodyId);
  if (!body) {
    return null;
  }
  const present = manifest.spans.filter((span) => body.chunks[span.key] !== undefined);
  if (present.length === 0) {
    return null;
  }
  return { startJd: present[0].startJd, endJd: present[present.length - 1].endJd };
}

/**
 * The spans whose chunks are needed to serve [startJd, endJd], and no others. Refuses, with the data's bounds,
 * when the range is not wholly inside the data. A range that ends exactly on a shared node does not pull in the
 * next span.
 */
export function ephemerisSpansForRange(
  manifest: EphemerisChunkManifest,
  bodyId: string,
  startJd: number,
  endJd: number,
): EphemerisChunkSpan[] {
  const coverage = ephemerisCoverage(manifest, bodyId);
  const refuse = (reason: EphemerisRefusalReason): never => {
    throw new EphemerisRangeRefusal({
      reason,
      bodyId,
      requestedStartJd: startJd,
      requestedEndJd: endJd,
      dataStartJd: coverage ? coverage.startJd : null,
      dataEndJd: coverage ? coverage.endJd : null,
    });
  };
  if (!coverage) {
    return refuse('unknown-body');
  }
  if (!(startJd <= endJd)) {
    return refuse('empty-range');
  }
  if (!(startJd >= coverage.startJd)) {
    return refuse('before-data');
  }
  if (!(endJd <= coverage.endJd)) {
    return refuse('after-data');
  }
  const body = manifest.bodies[bodyId];
  const present = manifest.spans.filter((span) => body.chunks[span.key] !== undefined);
  const overlapping = present.filter((span) => span.endJd > startJd && span.startJd < endJd);
  if (overlapping.length > 0) {
    return overlapping;
  }
  // A single instant: the first span that contains it.
  return [present.find((span) => startJd >= span.startJd && startJd <= span.endJd)!];
}

export interface EphemerisChunkSource {
  /** Fetches the manifest. Called at most once per loader. */
  loadManifest(): Promise<EphemerisChunkManifest>;
  /** Fetches one chunk file by the name the manifest gives it. Called at most once per file per loader. */
  loadChunk(file: string): Promise<Uint8Array>;
}

export interface EphemerisChunkLoader {
  manifest(): Promise<EphemerisChunkManifest>;
  /**
   * The body's records over [startJd, endJd] (TDB Julian dates): from the last node at or before startJd to the
   * first node at or after endJd. Rejects with EphemerisRangeRefusal when the range is not inside the data.
   */
  loadBodyRecords(bodyId: string, startJd: number, endJd: number): Promise<HorizonsTupleRecord[]>;
  /**
   * The same range as canonical states, converted by the boundary's own Horizons ingestion. Refused for a body whose
   * stored origin is the barycentre (the Sun): a canonical state would call it heliocentric. loadBodyRecords gives
   * its records.
   */
  loadBodyStates(bodyId: string, startJd: number, endJd: number): Promise<CanonicalState[]>;
}

/** The file's sha256 in hex, or null where the browser does not offer it (it does on https and on localhost). */
async function sha256Hex(bytes: Uint8Array): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    return null;
  }
  const digest = new Uint8Array(await subtle.digest('SHA-256', new Uint8Array(bytes)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function sameRecord(a: HorizonsTupleRecord, b: HorizonsTupleRecord): boolean {
  for (let i = 0; i < 7; i += 1) {
    if (!Object.is(a[i], b[i])) {
      return false;
    }
  }
  return true;
}

export function createEphemerisChunkLoader(source: EphemerisChunkSource): EphemerisChunkLoader {
  let manifestPromise: Promise<EphemerisChunkManifest> | null = null;
  const chunkPromises = new Map<string, Promise<DecodedEphemerisChunk>>();

  function manifest(): Promise<EphemerisChunkManifest> {
    if (manifestPromise === null) {
      const started = source.loadManifest().then((loaded) => {
        assertEphemerisManifest(loaded);
        return deepFreeze(loaded);
      });
      manifestPromise = started;
      started.catch(() => {
        if (manifestPromise === started) {
          manifestPromise = null;
        }
      });
    }
    return manifestPromise;
  }

  function chunk(span: EphemerisChunkSpan, entry: EphemerisChunkFile): Promise<DecodedEphemerisChunk> {
    const existing = chunkPromises.get(entry.file);
    if (existing) {
      return existing;
    }
    const started = source.loadChunk(entry.file).then(async (bytes) => {
      const decoded = decodeEphemerisChunk(bytes);
      const last = decoded.records[decoded.records.length - 1];
      // A chunk file does not name its body, and the shared-node check below cannot see damage in the last chunk of
      // a range. The manifest's sha256 covers both.
      const digest = await sha256Hex(bytes);
      if (
        decoded.records.length !== entry.records ||
        decoded.firstJd !== span.startJd ||
        last === undefined ||
        last[0] !== span.endJd ||
        (digest !== null && digest !== entry.sha256)
      ) {
        throw new EphemerisChunkIntegrityError(`Ephemeris chunk '${entry.file}' does not match its manifest entry`);
      }
      return decoded;
    });
    chunkPromises.set(entry.file, started);
    started.catch(() => {
      if (chunkPromises.get(entry.file) === started) {
        chunkPromises.delete(entry.file);
      }
    });
    return started;
  }

  async function loadBodyRecords(bodyId: string, startJd: number, endJd: number): Promise<HorizonsTupleRecord[]> {
    const loaded = await manifest();
    // Refusal happens here, before any chunk is requested.
    const spans = ephemerisSpansForRange(loaded, bodyId, startJd, endJd);
    const body = loaded.bodies[bodyId];
    const decoded = await Promise.all(spans.map((span) => chunk(span, body.chunks[span.key])));

    const merged: HorizonsTupleRecord[] = [];
    for (const part of decoded) {
      let from = 0;
      if (merged.length > 0) {
        // Neighbouring chunks share one node; it must be the same node, value for value.
        if (!sameRecord(merged[merged.length - 1], part.records[0])) {
          throw new EphemerisChunkIntegrityError(`Ephemeris chunks for '${bodyId}' disagree at their shared node`);
        }
        from = 1;
      }
      for (let i = from; i < part.records.length; i += 1) {
        merged.push(part.records[i]);
      }
    }

    let first = 0;
    while (first + 1 < merged.length && merged[first + 1][0] <= startJd) {
      first += 1;
    }
    let last = merged.length - 1;
    while (last - 1 >= 0 && merged[last - 1][0] >= endJd) {
      last -= 1;
    }
    // Copies: the decoded records are cached, and a caller's write must not reach the next caller.
    return merged.slice(first, last + 1).map((record) => record.slice() as HorizonsTupleRecord);
  }

  async function loadBodyStates(bodyId: string, startJd: number, endJd: number): Promise<CanonicalState[]> {
    const loaded = await manifest();
    ephemerisSpansForRange(loaded, bodyId, startJd, endJd);
    const body = loaded.bodies[bodyId];
    if (/^ssb$|barycent/i.test(body.origin)) {
      const coverage = ephemerisCoverage(loaded, bodyId);
      throw new EphemerisRangeRefusal({
        reason: 'barycentric-origin',
        bodyId,
        requestedStartJd: startJd,
        requestedEndJd: endJd,
        dataStartJd: coverage ? coverage.startJd : null,
        dataEndJd: coverage ? coverage.endJd : null,
      });
    }
    const records = await loadBodyRecords(bodyId, startJd, endJd);
    return ingestHorizonsTarget(
      bodyId,
      { targetId: body.targetId, center: body.center, origin: body.origin, records },
      { frame: loaded.frame },
    ).map((sample) => sample.state);
  }

  return { manifest, loadBodyRecords, loadBodyStates };
}

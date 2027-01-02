// Ephemeris chunks (Slice 21 LOCK-6, LOCK-7): the per-body, per-span position data and its loader.
//   1. All six bodies of the committed 2026-2040 fixture read from the chunks are the fixture, value for value (Mercury
//      and the Moon are stored at finer steps, so they are compared on the fixture's dates).
//   2. A range that is not inside the data is refused. It is never clamped to the data.
//   3. Only the chunks a range needs are fetched.
//   4. Each resource is fetched once.
//   5. A damaged chunk, or one that does not match its manifest entry, is an error, not a shorter series.
//   6. Every committed file is the one the manifest names (sha256), and the folder holds no other chunk.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-ephemeris-chunks');
const chunkDir = path.join(repoRoot, 'src', 'v2', 'data', 'ephemeris-chunks');

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const tsc = runTsc(
  [
    '--pretty', 'false',
    '--outDir', outDir,
    '--rootDir', path.join(repoRoot, 'src', 'v2'),
    '--module', 'NodeNext',
    '--target', 'ES2020',
    '--moduleResolution', 'NodeNext',
    '--isolatedModules', 'true',
    '--skipLibCheck', 'true',
    path.join(repoRoot, 'src', 'v2', 'boundary', 'ephemeris-chunks.ts'),
    path.join(repoRoot, 'src', 'v2', 'porkchop', 'earth-index.ts'),
    path.join(repoRoot, 'src', 'v2', 'core', 'units', 'utc-to-tdb.ts'),
  ],
  { cwd: repoRoot, encoding: 'utf8' },
);
assert.equal(tsc.status, 0, tsc.stdout || tsc.stderr);

const load = (relative) => import(pathToFileURL(path.join(outDir, relative)).href);
const chunks = await load('boundary/ephemeris-chunks.js');
const { ingestSlice2Fixture } = await load('boundary/horizons.js');
const { utcStringToTdbSeconds } = await load('core/units/utc-to-tdb.js');
const { interpolateIndexedBodyStateSeries } = await load('porkchop/earth-index.js');
const fixture = JSON.parse(
  fs.readFileSync(path.join(repoRoot, 'src', 'v2', 'data', 'horizons-inner-solar-system-2026-2040.json'), 'utf8'),
);
const FIXTURE_FIRST_JD = 2461041.5; // 2026-01-01 00:00 TDB
const FIXTURE_LAST_JD = 2466519.5; // 2040-12-31 00:00 TDB
const DATA_LAST_JD = 2473824.5; // 2060-12-31 00:00 TDB
const SHARED_NODE_JD = 2462502.5; // 2030-01-01: last node of 2026-2029, first node of 2030-2039

/** A chunk source over the committed chunk files that records every request. alter(file, bytes) may damage one. */
function recordingSource({ alter = null, alterManifest = null, failFirst = new Set() } = {}) {
  const log = { manifest: 0, chunks: [] };
  const failed = new Set();
  return {
    log,
    source: {
      async loadManifest() {
        log.manifest += 1;
        const manifest = JSON.parse(fs.readFileSync(path.join(chunkDir, 'manifest.json'), 'utf8'));
        return alterManifest ? alterManifest(manifest) : manifest;
      },
      async loadChunk(file) {
        log.chunks.push(file);
        if (failFirst.has(file) && !failed.has(file)) {
          failed.add(file);
          throw new Error(`test refusal of ${file}`);
        }
        const bytes = new Uint8Array(fs.readFileSync(path.join(chunkDir, file)));
        return alter ? alter(file, bytes) : bytes;
      },
    },
  };
}
const sameValues = (a, b) => a.length === b.length && a.every((value, i) => Object.is(value, b[i]));

test('Sun, Venus, Earth and Mars from the chunks are the committed 2026-2040 fixture, value for value', async () => {
  const { source } = recordingSource();
  const loader = chunks.createEphemerisChunkLoader(source);
  for (const bodyId of ['sun', 'venus', 'earth', 'mars']) {
    const expected = fixture.targets[bodyId].records;
    const records = await loader.loadBodyRecords(bodyId, FIXTURE_FIRST_JD, FIXTURE_LAST_JD);
    assert.equal(records.length, expected.length, `${bodyId}: record count`);
    assert.equal(expected.length, 5479);
    let differing = 0;
    for (let i = 0; i < expected.length; i += 1) {
      if (!sameValues(records[i], expected[i])) differing += 1;
    }
    assert.equal(differing, 0, `${bodyId}: ${differing} of ${expected.length} records differ from the fixture`);
  }
  // The states the pages compute with are the states the fixture gives, field for field.
  const fromFixture = ingestSlice2Fixture(fixture);
  // The Sun is stored relative to the barycentre, so it has records (above) and no states.
  await assert.rejects(loader.loadBodyStates('sun', FIXTURE_FIRST_JD, FIXTURE_LAST_JD), (error) => {
    assert.equal(error.refusal?.reason, 'barycentric-origin');
    return true;
  });
  for (const bodyId of ['venus', 'earth', 'mars']) {
    const states = await loader.loadBodyStates(bodyId, FIXTURE_FIRST_JD, FIXTURE_LAST_JD);
    assert.deepStrictEqual(states, fromFixture[bodyId].map((sample) => sample.state), `${bodyId}: canonical states`);
  }
});

test('Mercury and the Moon equal the fixture on its dates, although they are stored at finer steps', async () => {
  const { source } = recordingSource();
  const loader = chunks.createEphemerisChunkLoader(source);
  for (const [bodyId, perDay] of [['mercury', 4], ['moon', 2]]) {
    const expected = fixture.targets[bodyId].records;
    const records = await loader.loadBodyRecords(bodyId, FIXTURE_FIRST_JD, FIXTURE_LAST_JD);
    assert.equal(expected.length, 5479);
    assert.equal(records.length, (expected.length - 1) * perDay + 1, `${bodyId}: record count`);
    const byJd = new Map(records.map((record) => [record[0], record]));
    const differing = expected.filter((record) => !byJd.has(record[0]) || !sameValues(byJd.get(record[0]), record));
    assert.equal(differing.length, 0, `${bodyId}: ${differing.length} of ${expected.length} records differ from the fixture`);
    // The states at the fixture's dates are the fixture's states.
    const states = await loader.loadBodyStates(bodyId, FIXTURE_FIRST_JD, FIXTURE_LAST_JD);
    const fromFixture = ingestSlice2Fixture(fixture)[bodyId].map((sample) => sample.state);
    assert.deepStrictEqual(states.filter((_, i) => i % perDay === 0), fromFixture, `${bodyId}: canonical states`);
  }
});

test('every chunk file is the one the manifest names, and every chunk file is in the manifest', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(chunkDir, 'manifest.json'), 'utf8'));
  const listed = Object.values(manifest.bodies).flatMap((body) => Object.values(body.chunks));
  assert.equal(listed.length, 40);
  for (const entry of listed) {
    const bytes = fs.readFileSync(path.join(chunkDir, entry.file));
    assert.equal(bytes.length, entry.bytes, entry.file);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), entry.sha256, entry.file);
  }
  const onDisk = fs.readdirSync(chunkDir).filter((name) => name.endsWith('.bin')).sort();
  assert.deepEqual(onDisk, listed.map((entry) => entry.file).sort());
});

test('2060-12-30 00:00 UTC is served and 2060-12-31 00:00 UTC is refused with the data\'s last date', async () => {
  const { source } = recordingSource();
  const loader = chunks.createEphemerisChunkLoader(source);
  const jdOf = (utc) => 2451545.0 + utcStringToTdbSeconds(utc) / 86400;
  const served = jdOf('2060-12-30');
  for (const bodyId of Object.keys(JSON.parse(fs.readFileSync(path.join(chunkDir, 'manifest.json'), 'utf8')).bodies)) {
    const records = await loader.loadBodyRecords(bodyId, served, served);
    assert.ok(records[0][0] <= served && records[records.length - 1][0] >= served, bodyId);
    await assert.rejects(loader.loadBodyStates(bodyId, served, jdOf('2060-12-31')), (error) => {
      assert.ok(error instanceof chunks.EphemerisRangeRefusal, `${bodyId}: ${error}`);
      assert.equal(error.refusal.reason, 'after-data');
      assert.equal(error.refusal.dataEndJd, DATA_LAST_JD);
      return true;
    });
  }
});

test('a range that is not inside the data is refused, never clamped, and fetches no chunk', async () => {
  const { source, log } = recordingSource();
  const loader = chunks.createEphemerisChunkLoader(source);
  const refused = async (bodyId, startJd, endJd, reason) => {
    await assert.rejects(
      loader.loadBodyStates(bodyId, startJd, endJd),
      (error) => {
        assert.ok(error instanceof chunks.EphemerisRangeRefusal, `expected a refusal, got ${error}`);
        assert.equal(error.refusal.reason, reason);
        assert.equal(error.refusal.requestedStartJd, startJd);
        assert.equal(error.refusal.requestedEndJd, endJd);
        return true;
      },
      `${bodyId} ${startJd}..${endJd} must be refused (${reason})`,
    );
  };
  // Ends 76 days after the last node: a clamping loader would answer with a series that stops at the last node.
  await refused('earth', DATA_LAST_JD - 824, DATA_LAST_JD + 76, 'after-data');
  // One step past the end, and one step before the start.
  await refused('earth', FIXTURE_FIRST_JD, DATA_LAST_JD + 1, 'after-data');
  await refused('earth', FIXTURE_FIRST_JD - 1, FIXTURE_LAST_JD, 'before-data');
  await refused('earth', FIXTURE_LAST_JD, FIXTURE_FIRST_JD, 'empty-range');
  await refused('pluto', FIXTURE_FIRST_JD, FIXTURE_LAST_JD, 'unknown-body');
  assert.deepEqual(log.chunks, [], 'a refused request must not fetch any chunk');

  // The refusal carries the data's own bounds, so a page can say where the data ends without a constant.
  await assert.rejects(loader.loadBodyStates('earth', FIXTURE_FIRST_JD, DATA_LAST_JD + 1), (error) => {
    assert.equal(error.refusal.dataStartJd, FIXTURE_FIRST_JD);
    assert.equal(error.refusal.dataEndJd, DATA_LAST_JD);
    return true;
  });

  // The last node itself is inside the data and is served.
  const tail = await loader.loadBodyRecords('earth', DATA_LAST_JD - 2, DATA_LAST_JD);
  assert.deepEqual(tail.map((record) => record[0]), [DATA_LAST_JD - 2, DATA_LAST_JD - 1, DATA_LAST_JD]);
});

test('a series loaded for part of the data refuses a time outside that part', async () => {
  const { source } = recordingSource();
  const loader = chunks.createEphemerisChunkLoader(source);
  const part = await loader.loadBodyStates('earth', FIXTURE_FIRST_JD, FIXTURE_FIRST_JD + 400);
  const whole = ingestSlice2Fixture(fixture).earth.map((sample) => sample.state);
  const last = part[part.length - 1];
  assert.equal(part.length, 401);
  // Inside the loaded part: the same state the whole fixture gives.
  const inside = part[200].tdbSeconds + 3_600 * 7;
  assert.deepStrictEqual(
    interpolateIndexedBodyStateSeries('earth', part, inside),
    interpolateIndexedBodyStateSeries('earth', whole, inside),
  );
  // One second past the loaded part: refused by the product's own lookup, although the whole data covers it.
  assert.throws(() => interpolateIndexedBodyStateSeries('earth', part, last.tdbSeconds + 1), /outside available sample range/);
  assert.doesNotThrow(() => interpolateIndexedBodyStateSeries('earth', whole, last.tdbSeconds + 1));
  assert.throws(() => interpolateIndexedBodyStateSeries('earth', part, part[0].tdbSeconds - 1), /outside available sample range/);
});

test('only the chunks a range needs are fetched', async () => {
  const cases = [
    { range: [FIXTURE_FIRST_JD, FIXTURE_FIRST_JD + 400], files: ['earth-2026-2029.bin'] },
    { range: [FIXTURE_FIRST_JD, FIXTURE_LAST_JD], files: ['earth-2026-2029.bin', 'earth-2030-2039.bin', 'earth-2040-2049.bin'] },
    // A range that ends exactly on the node two chunks share does not pull in the later chunk,
    { range: [FIXTURE_FIRST_JD + 10, SHARED_NODE_JD], files: ['earth-2026-2029.bin'] },
    // and one that starts exactly on it does not pull in the earlier chunk.
    { range: [SHARED_NODE_JD, SHARED_NODE_JD + 30], files: ['earth-2030-2039.bin'] },
    { range: [DATA_LAST_JD - 30, DATA_LAST_JD], files: ['earth-2050-2060.bin'] },
    // A single instant needs one chunk.
    { range: [SHARED_NODE_JD + 0.25, SHARED_NODE_JD + 0.25], files: ['earth-2030-2039.bin'] },
  ];
  for (const { range, files } of cases) {
    const { source, log } = recordingSource();
    const loader = chunks.createEphemerisChunkLoader(source);
    const records = await loader.loadBodyRecords('earth', range[0], range[1]);
    assert.deepEqual(log.chunks.slice().sort(), files, `range ${range.join('..')}`);
    assert.ok(log.chunks.every((file) => file.startsWith('earth-')), 'no other body is fetched');
    // The series brackets the range: it starts at or before the start and ends at or after the end, by under one step.
    assert.ok(records[0][0] <= range[0] && range[0] - records[0][0] < 1);
    assert.ok(records[records.length - 1][0] >= range[1] && records[records.length - 1][0] - range[1] < 1);
  }
});

test('a range between nodes is served with the nodes that bracket it', async () => {
  const { source } = recordingSource();
  const loader = chunks.createEphemerisChunkLoader(source);
  const records = await loader.loadBodyRecords('earth', FIXTURE_FIRST_JD + 0.25, FIXTURE_FIRST_JD + 1.75);
  assert.deepEqual(records.map((record) => record[0]), [FIXTURE_FIRST_JD, FIXTURE_FIRST_JD + 1, FIXTURE_FIRST_JD + 2]);
});

test('the manifest and each chunk file are fetched once, and a failed fetch is tried again', async () => {
  const { source, log } = recordingSource();
  const loader = chunks.createEphemerisChunkLoader(source);
  await Promise.all([
    loader.loadBodyStates('earth', FIXTURE_FIRST_JD, FIXTURE_LAST_JD),
    loader.loadBodyStates('earth', FIXTURE_FIRST_JD, FIXTURE_FIRST_JD + 400),
    loader.loadBodyRecords('earth', SHARED_NODE_JD, SHARED_NODE_JD + 30),
  ]);
  await loader.loadBodyStates('earth', FIXTURE_FIRST_JD, FIXTURE_LAST_JD);
  assert.equal(log.manifest, 1, 'the manifest is fetched once');
  assert.deepEqual(log.chunks.slice().sort(), ['earth-2026-2029.bin', 'earth-2030-2039.bin', 'earth-2040-2049.bin']);

  const flaky = recordingSource({ failFirst: new Set(['earth-2030-2039.bin']) });
  const flakyLoader = chunks.createEphemerisChunkLoader(flaky.source);
  await assert.rejects(flakyLoader.loadBodyRecords('earth', SHARED_NODE_JD, SHARED_NODE_JD + 30), /test refusal/);
  const records = await flakyLoader.loadBodyRecords('earth', SHARED_NODE_JD, SHARED_NODE_JD + 30);
  assert.equal(records.length, 31);
  assert.deepEqual(flaky.log.chunks, ['earth-2030-2039.bin', 'earth-2030-2039.bin'], 'the failure was not remembered');
});

test('a damaged chunk or a chunk that does not match its manifest entry is an error, not a shorter series', async () => {
  const integrity = (error) => {
    assert.ok(error instanceof chunks.EphemerisChunkIntegrityError, `expected an integrity error, got ${error}`);
    return true;
  };
  // Truncated file.
  let damaged = recordingSource({ alter: (file, bytes) => bytes.subarray(0, bytes.length - 48) });
  await assert.rejects(chunks.createEphemerisChunkLoader(damaged.source).loadBodyRecords('earth', FIXTURE_FIRST_JD, FIXTURE_FIRST_JD + 5), integrity);
  // Manifest says one record more than the file holds.
  damaged = recordingSource({
    alterManifest: (manifest) => {
      manifest.bodies.earth.chunks['2026-2029'].records += 1;
      return manifest;
    },
  });
  await assert.rejects(chunks.createEphemerisChunkLoader(damaged.source).loadBodyRecords('earth', FIXTURE_FIRST_JD, FIXTURE_FIRST_JD + 5), integrity);
  // The later chunk's first node no longer equals the earlier chunk's last node, in a file the manifest does name.
  const altered = (bytes) => {
    const copy = bytes.slice();
    copy[32 + 7 * 3653] ^= 0x01; // lowest byte of the first x value
    return copy;
  };
  damaged = recordingSource({
    alter: (file, bytes) => (file === 'earth-2030-2039.bin' ? altered(bytes) : bytes),
    alterManifest: (manifest) => {
      const bytes = altered(new Uint8Array(fs.readFileSync(path.join(chunkDir, 'earth-2030-2039.bin'))));
      manifest.bodies.earth.chunks['2030-2039'].sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
      return manifest;
    },
  });
  await assert.rejects(
    chunks.createEphemerisChunkLoader(damaged.source).loadBodyRecords('earth', SHARED_NODE_JD - 5, SHARED_NODE_JD + 5),
    (error) => integrity(error) && /disagree at their shared node/.test(error.message),
  );
  // An unknown encoding is refused before any chunk is read.
  damaged = recordingSource({ alterManifest: (manifest) => ({ ...manifest, encoding: 'something-else' }) });
  await assert.rejects(chunks.createEphemerisChunkLoader(damaged.source).loadBodyRecords('earth', FIXTURE_FIRST_JD, FIXTURE_FIRST_JD + 5), integrity);
  assert.deepEqual(damaged.log.chunks, []);
});

test('a file that is not the one the manifest names is refused, even when its shape and its shared nodes fit', async () => {
  const notTheFile = (error) => {
    assert.ok(error instanceof chunks.EphemerisChunkIntegrityError, `expected an integrity error, got ${error}`);
    assert.match(error.message, /does not match its manifest entry/);
    return true;
  };
  const load = (options) => chunks.createEphemerisChunkLoader(recordingSource(options).source)
    .loadBodyRecords('earth', FIXTURE_FIRST_JD, FIXTURE_LAST_JD);
  // Control: the committed files load.
  assert.equal((await load({})).length, 5479);
  // One bit in the last chunk of the range moves Earth from 2040-07-19 on, and no later chunk is there to disagree.
  await assert.rejects(load({
    alter: (file, bytes) => {
      if (file !== 'earth-2040-2049.bin') return bytes;
      const copy = bytes.slice();
      copy[32 + 3 * 3654 + 200] ^= 0x01;
      return copy;
    },
  }), notTheFile);
  // Venus in every Earth file: same step, same dates, same record counts, and the shared nodes agree.
  await assert.rejects(load({
    alter: (file) => new Uint8Array(fs.readFileSync(path.join(chunkDir, file.replace('earth-', 'venus-')))),
  }), notTheFile);
});

test('one second before the first node is refused', async () => {
  const { source, log } = recordingSource();
  const loader = chunks.createEphemerisChunkLoader(source);
  await assert.rejects(loader.loadBodyRecords('earth', FIXTURE_FIRST_JD - 1 / 86_400, FIXTURE_FIRST_JD + 5), (error) => {
    assert.equal(error.refusal?.reason, 'before-data');
    return true;
  });
  assert.deepEqual(log.chunks, []);
});

test('a browser that offers no hash still loads the committed files', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true });
  try {
    assert.equal(globalThis.crypto.subtle, undefined);
    const loader = chunks.createEphemerisChunkLoader(recordingSource().source);
    await assert.doesNotReject(async () => {
      assert.equal((await loader.loadBodyRecords('earth', FIXTURE_FIRST_JD, FIXTURE_LAST_JD)).length, 5479);
    });
  } finally {
    Object.defineProperty(globalThis, 'crypto', descriptor);
  }
});

test('a manifest fetch that failed is tried again', async () => {
  const { source } = recordingSource();
  let calls = 0;
  const loader = chunks.createEphemerisChunkLoader({
    ...source,
    loadManifest: async () => {
      calls += 1;
      if (calls === 1) throw new Error('test refusal of the manifest');
      return source.loadManifest();
    },
  });
  await assert.rejects(loader.loadBodyRecords('earth', FIXTURE_FIRST_JD, FIXTURE_FIRST_JD + 5), /test refusal/);
  await assert.doesNotReject(loader.loadBodyRecords('earth', FIXTURE_FIRST_JD, FIXTURE_FIRST_JD + 5));
  assert.equal(calls, 2);
});

test('a manifest this loader would misread is refused before any data file is asked for', async () => {
  const cases = {
    'an ecliptic frame': (m) => { m.frame = 'ECLIPTIC/J2000'; },
    'another time scale': (m) => { m.timeScale = 'UTC'; },
    'positions in au': (m) => { m.units.position = 'au'; },
    'velocities in au/d': (m) => { m.units.velocity = 'au/d'; },
    'times that are not TDB Julian dates': (m) => { m.units.time = 'Unix seconds'; },
    'a missing middle span': (m) => { m.spans.splice(1, 1); },
    'a body without a file for a span': (m) => { delete m.bodies.earth.chunks['2030-2039']; },
    'a body that names another body\'s file': (m) => { m.bodies.earth.chunks['2030-2039'] = { ...m.bodies.venus.chunks['2030-2039'] }; },
  };
  for (const [label, alter] of Object.entries(cases)) {
    const { source, log } = recordingSource({ alterManifest: (manifest) => { alter(manifest); return manifest; } });
    await assert.rejects(
      chunks.createEphemerisChunkLoader(source).loadBodyRecords('earth', FIXTURE_FIRST_JD, FIXTURE_LAST_JD),
      (error) => error instanceof chunks.EphemerisChunkIntegrityError,
      label,
    );
    assert.deepEqual(log.chunks, [], `${label}: a data file was asked for`);
  }
});

test('a refused manifest is fetched again, and a name every object has is not a body', async () => {
  let bad = true;
  const { source, log } = recordingSource({ alterManifest: (manifest) => (bad ? { ...manifest, frame: 'ECLIPTIC' } : manifest) });
  const loader = chunks.createEphemerisChunkLoader(source);
  await assert.rejects(loader.loadBodyRecords('earth', FIXTURE_FIRST_JD, FIXTURE_FIRST_JD + 5), /frame/);
  bad = false;
  await assert.doesNotReject(loader.loadBodyRecords('earth', FIXTURE_FIRST_JD, FIXTURE_FIRST_JD + 5));
  assert.equal(log.manifest, 2);
  for (const name of ['constructor', '__proto__', 'toString']) {
    await assert.rejects(loader.loadBodyStates(name, FIXTURE_FIRST_JD, FIXTURE_FIRST_JD + 5), (error) => {
      assert.equal(error.refusal?.reason, 'unknown-body', `${name}: ${error}`);
      return true;
    });
  }
});

test('a caller\'s write into the records or the manifest does not reach the next caller', async () => {
  const loader = chunks.createEphemerisChunkLoader(recordingSource().source);
  const first = await loader.loadBodyRecords('earth', FIXTURE_FIRST_JD, FIXTURE_FIRST_JD + 5);
  const original = first.map((record) => record.slice());
  try {
    first[0][1] = 0;
    first.length = 1;
  } catch {
    // Frozen records would be as good as copies.
  }
  assert.deepEqual(await loader.loadBodyRecords('earth', FIXTURE_FIRST_JD, FIXTURE_FIRST_JD + 5), original);
  const manifest = await loader.manifest();
  assert.throws(() => { manifest.bodies.earth.origin = 'ssb'; }, TypeError);
});

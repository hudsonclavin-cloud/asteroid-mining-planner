// node tools/ephemeris-chunks/measure-errors.mjs [out file]
// The interpolation error of the committed chunks, per body: at the middle of every step, the distance between the
// position the product computes from the chunks and the position JPL Horizons gives for that instant.
// Product: the chunk loader, the boundary's Horizons ingestion and the porkchop lookup, compiled from src/v2.
// Truth: tools/slice21-research/xmas-1225/WS2/data/midpoint-truth/<body>.bin, pulled from Horizons apart from the grid.
// Writes src/v2/data/ephemeris-chunks/errors.json (or the file named), which the About page reads.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const chunkDir = path.join(repoRoot, 'src', 'v2', 'data', 'ephemeris-chunks');
const truthDir = path.join(repoRoot, 'tools', 'slice21-research', 'xmas-1225', 'WS2', 'data', 'midpoint-truth');
export const BODY_ORDER = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];

async function compileProduct(outDir) {
  fs.rmSync(outDir, { recursive: true, force: true });
  const sources = ['boundary/ephemeris-chunks.ts', 'boundary/horizons.ts', 'porkchop/earth-index.ts'];
  const result = spawnSync(process.execPath, [
    path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
    '--pretty', 'false', '--outDir', outDir, '--rootDir', path.join(repoRoot, 'src', 'v2'),
    '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
    '--skipLibCheck', 'true', ...sources.map((source) => path.join(repoRoot, 'src', 'v2', source)),
  ], { cwd: repoRoot, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`tsc failed: ${result.stdout}${result.stderr}`);
  const load = (file) => import(pathToFileURL(path.join(outDir, file)).href);
  return {
    chunks: await load('boundary/ephemeris-chunks.js'),
    horizons: await load('boundary/horizons.js'),
    index: await load('porkchop/earth-index.js'),
  };
}

const whenOf = (jd) => `${new Date(Math.round((jd - 2440587.5) * 86400000)).toISOString().slice(0, 16).replace('T', ' ')} TDB`;

/** The errors document, plus errorAt(body, date): the error at the midpoint a stored date names. */
export async function measureErrors() {
  const outDir = path.join(repoRoot, '.tmp-tests', `measure-errors-${process.pid}`);
  const { chunks, horizons, index } = await compileProduct(outDir);
  const loader = chunks.createEphemerisChunkLoader({
    loadManifest: async () => JSON.parse(fs.readFileSync(path.join(chunkDir, 'manifest.json'), 'utf8')),
    loadChunk: async (file) => new Uint8Array(fs.readFileSync(path.join(chunkDir, file))),
  });
  const manifest = await loader.manifest();
  const bodies = {};
  const byDate = new Map();
  for (const name of BODY_ORDER) {
    const body = manifest.bodies[name];
    const coverage = chunks.ephemerisCoverage(manifest, name);
    // The records, not loadBodyStates: that refuses the Sun, whose stored origin is the barycentre. The Sun's error is
    // still measured, against truth converted the same way.
    const records = await loader.loadBodyRecords(name, coverage.startJd, coverage.endJd);
    const target = { targetId: body.targetId, center: body.center, origin: body.origin, records };
    const states = horizons.ingestHorizonsTarget(name, target, { frame: manifest.frame }).map((sample) => sample.state);
    const truth = chunks.decodeEphemerisChunk(new Uint8Array(fs.readFileSync(path.join(truthDir, `${name}.bin`)))).records;
    if (truth.length !== states.length - 1) throw new Error(`${name}: ${truth.length} truth values for ${states.length - 1} steps`);
    let worst = { km: -1, at: '' };
    const errors = new Map();
    truth.forEach((record, i) => {
      if (record[0] !== coverage.startJd + (i + 0.5) * body.stepDays) throw new Error(`${name}: truth value ${i} is not at the middle of step ${i}`);
      const wanted = horizons.convertHorizonsRecord(name, record, { targetId: body.targetId, origin: body.origin, frame: manifest.frame }).state;
      const got = index.interpolateIndexedBodyStateSeries(name, states, wanted.tdbSeconds);
      if (got.frame !== wanted.frame) throw new Error(`${name}: frame ${got.frame} against ${wanted.frame}`);
      const km = Math.hypot(got.positionM.x - wanted.positionM.x, got.positionM.y - wanted.positionM.y, got.positionM.z - wanted.positionM.z) / 1000;
      errors.set(whenOf(record[0]), km);
      if (km > worst.km) worst = { km, at: whenOf(record[0]) };
    });
    bodies[name] = { stepHours: body.stepDays * 24, midpoints: truth.length, maxKm: worst.km, maxAt: worst.at };
    byDate.set(name, errors);
  }
  fs.rmSync(outDir, { recursive: true, force: true });
  return {
    document: {
      generator: 'tools/ephemeris-chunks/measure-errors.mjs',
      truth: path.relative(repoRoot, truthDir).split(path.sep).join('/'),
      what: 'Largest distance between the interpolated position and JPL Horizons at the middle of any step, km',
      bodies,
    },
    errorAt: (name, date) => byDate.get(name)?.get(date),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const out = process.argv[2] ? path.resolve(process.argv[2]) : path.join(chunkDir, 'errors.json');
  const { document } = await measureErrors();
  fs.writeFileSync(out, `${JSON.stringify(document, null, 2)}\n`);
  for (const [name, body] of Object.entries(document.bodies)) console.log(`${name}\t${body.midpoints}\t${body.maxKm}\t${body.maxAt}`);
}

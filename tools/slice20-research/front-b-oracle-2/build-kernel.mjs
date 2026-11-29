import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const [repoRootArg, outDirArg] = process.argv.slice(2);
if (!repoRootArg || !outDirArg) throw new Error('usage: node build-kernel.mjs <repo-root> <external-build-dir>');
const repoRoot = path.resolve(repoRootArg);
const outDir = path.resolve(outDirArg);
const entries = [
  'boundary/horizons.ts',
  'boundary/slice9-nea-catalog.ts',
  'core/constants/bodies.ts',
  'core/frames/ids.ts',
  'core/units.ts',
  'core/interpolators/hermite.ts',
  'core/propagators/keplerian.ts',
  'core/lambert/lambert-multi-rev.ts',
  'porkchop/earth-index.ts',
  'porkchop/grid-compute.ts',
  'porkchop/delta-v.ts',
  'porkchop/entry-speed.ts',
  'porkchop/support-boundary.ts',
  'porkchop/propagation-guard.ts',
];
const sha256File = (filePath) => createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
const harnessPath = new URL(import.meta.url);
const harnessSha256 = sha256File(harnessPath);
const gitCommit = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: repoRoot, encoding: 'utf8' }).stdout.trim();
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const tsc = spawnSync(process.execPath, [
  path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
  '--pretty', 'false',
  '--outDir', outDir,
  '--rootDir', path.join(repoRoot, 'src', 'v2'),
  '--module', 'NodeNext',
  '--target', 'ES2020',
  '--moduleResolution', 'NodeNext',
  '--isolatedModules', 'true',
  '--skipLibCheck', 'true',
  ...entries.map((entry) => path.join(repoRoot, 'src', 'v2', entry)),
], { cwd: repoRoot, encoding: 'utf8' });
const output = `${tsc.stdout ?? ''}${tsc.stderr ?? ''}`.trim();
const compiled = {};
for (const entry of entries) {
  const js = path.join(outDir, entry.replace(/\.ts$/, '.js'));
  if (fs.existsSync(js)) compiled[entry] = { bytes: fs.statSync(js).size, sha256: sha256File(js) };
}
const stamp = {
  schema: 'aster-s20-front-b-oracle-2-build/1',
  generatedAtUtc: new Date().toISOString(),
  repoRoot,
  node: process.version,
  tscStatus: tsc.status,
  tscOutput: output.split('\n').slice(0, 40),
  provenance: {
    commit: gitCommit,
    host: os.hostname(),
    node: process.version,
    python: '3.12.10',
    poliastro: '0.17.0',
    numpy: '1.26.4',
    harnessSha256,
  },
  sourceSha256: Object.fromEntries(entries.map((entry) => [entry, sha256File(path.join(repoRoot, 'src', 'v2', entry))])),
  compiled,
};
fs.writeFileSync(path.join(outDir, 'build-stamp.json'), `${JSON.stringify(stamp, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ outDir, tscStatus: tsc.status, compiled: Object.keys(compiled).length, stamp: path.join(outDir, 'build-stamp.json') }, null, 2));
if (tsc.status !== 0) process.exit(tsc.status ?? 1);

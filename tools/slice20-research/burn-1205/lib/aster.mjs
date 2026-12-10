// burn-1205: compile production src/v2 modules into a scratch dir OUTSIDE the repo, and load them.
// Written fresh for this run (pattern: AGENTS.md §2.2 tsc invocation). Scratch dir is never committed.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(here, '..', '..', '..', '..');
export const scratch = process.env.BURN_SCRATCH
  ?? 'C:/Users/hudso/AppData/Local/Temp/claude/s/858124940326/scratchpad/burn-build';
export const buildDir = path.join(scratch, 'js');

export const ENTRIES = [
  'boundary/slice9-nea-catalog.ts',
  'core/propagators/keplerian.ts',
  'core/lambert/lambert-multi-rev.ts',
  'core/units.ts',
  'core/constants/bodies.ts',
  'porkchop/support-boundary.ts',
  'porkchop/propagation-guard.ts',
  'porkchop/entry-speed.ts',
  'porkchop/delta-v.ts',
  'porkchop/compare-data.ts',
  'porkchop/grid-compute.ts',
  'porkchop/launch-vehicles.ts',
  'core/interpolators/hermite.ts',
  'boundary/horizons.ts',
];
export const DATA = {
  catalog: 'tests/fixtures/v2/nea-catalog-slice9.json',
  tiers: 'docs/tier-sizing-per-body.json',
};
export const sha256File = (p) => createHash('sha256').update(fs.readFileSync(p)).digest('hex');

export function build() {
  fs.rmSync(buildDir, { recursive: true, force: true });
  fs.mkdirSync(buildDir, { recursive: true });
  const r = spawnSync(process.execPath, [
    path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'), '--pretty', 'false',
    '--outDir', buildDir, '--rootDir', path.join(repoRoot, 'src', 'v2'),
    '--module', 'NodeNext', '--target', 'ES2022', '--moduleResolution', 'NodeNext',
    '--isolatedModules', 'true', '--skipLibCheck', 'true',
    ...ENTRIES.map((e) => path.join(repoRoot, 'src', 'v2', e)),
  ], { cwd: repoRoot, encoding: 'utf8' });
  const stamp = {
    builtUtc: new Date().toISOString(), node: process.version, tscStatus: r.status,
    tscOutput: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim().split('\n').slice(0, 20),
    sources: Object.fromEntries(ENTRIES.map((e) => [e, sha256File(path.join(repoRoot, 'src', 'v2', e))])),
    data: Object.fromEntries(Object.entries(DATA).map(([k, p]) => [k, { path: p, sha256: sha256File(path.join(repoRoot, p)) }])),
  };
  fs.writeFileSync(path.join(buildDir, 'build-stamp.json'), JSON.stringify(stamp, null, 2) + '\n');
  return stamp;
}

export const importV2 = (rel) => import(pathToFileURL(path.join(buildDir, rel)).href);

export async function loadAster() {
  const cat = await importV2('boundary/slice9-nea-catalog.js');
  const kep = await importV2('core/propagators/keplerian.js');
  const lam = await importV2('core/lambert/lambert-multi-rev.js');
  const units = await importV2('core/units.js');
  const sup = await importV2('porkchop/support-boundary.js');
  const guard = await importV2('porkchop/propagation-guard.js');
  const entry = await importV2('porkchop/entry-speed.js');
  const dv = await importV2('porkchop/delta-v.js');
  const fixture = cat.ingestSlice9Fixture(JSON.parse(fs.readFileSync(path.join(repoRoot, DATA.catalog), 'utf8')));
  const tiers = new Map(Object.entries(JSON.parse(fs.readFileSync(path.join(repoRoot, DATA.tiers), 'utf8')).records));
  return { cat, kep, lam, units, sup, guard, entry, dv, fixture, tiers };
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function quantile(sorted, q) {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q; const lo = Math.floor(pos); const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const s = build();
  console.log(JSON.stringify({ tscStatus: s.tscStatus, tscOutput: s.tscOutput, data: s.data }, null, 2));
}

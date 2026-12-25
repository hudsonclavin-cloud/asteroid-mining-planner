// node node-cost.mjs <clone> [--replies 240] [--step 0.2] [--view default|close] [--out file.json] [--diag]
//
// Second route for the cost of one accepted reply: the product's own renderer classes driven in Node (no browser, no
// GPU) with the real catalog positions, one "reply" every --step seconds of simulated time from 2026-12-25 TDB.
// For each reply it times what the page's handler does in script: the buffer copy into vectors, then
// AsteroidRenderer.update() with the revision bumped. With --diag the clone must be one that diag-instrument.mjs
// has instrumented; the pieces inside update() are then read from its timers.
// It also runs the two decisive checks of WS1 step 3 on the same inputs:
//   (i)  revision bumped, positions NOT changed  -> if the rebuild is the cost, the time is unchanged;
//   (ii) positions changed, revision NOT bumped  -> the rebuild is skipped; if the rebuild is the cost, it collapses.
// Controls in the same run: (good) an update with nothing changed; (bad) the unfixed bump-and-rebuild.
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { loadClone, quantiles, T0_TDB_SECONDS, AU_M } from './node-lib.mjs';

const argv = process.argv.slice(2);
const clonePath = argv[0];
const opt = (name, dflt) => { const i = argv.indexOf(`--${name}`); return i < 0 ? dflt : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const replies = Number(opt('replies', 240));
const step = Number(opt('step', 0.2));
const view = opt('view', 'default');
const diag = opt('diag', false) === true;

const lib = await loadClone(clonePath, `xmas-ws1-cost-${view}`);
if (diag) globalThis.__xmasDiag = { acc: {}, replies: [], frames: [], mode: null };
const hybrid = { partitionStrategy: 'slice9-hybrid', slice9HybridConfig: { coarseCellSizeAu: 1, fineCellSizeAu: 0.25, densityTrigger: 200 } };
const renderer = new lib.renderer.AsteroidRenderer(lib.bodies, { cellRenderer: hybrid });
const viewport = { width: 1440, height: 900 };

// 'default' is the page's load view (8 AU above the Sun). 'close' puts the camera 2,000 km from the first elliptic
// body with the anchor on that body, so nearby bodies are drawn as instanced spheres and the matrix loop has work.
let anchor = { x: 0, y: 0, z: 0 };
let camera = lib.defaultCamera();
const first = lib.propagate(T0_TDB_SECONDS);
let focusIndex = -1;
if (view === 'close') {
  focusIndex = lib.workerBodies.findIndex(lib.runtimeAsteroids.isSlice9RuntimeEllipticBody);
  camera = lib.defaultCamera(2_000_000, 1440 / 900);
}
const anchorAt = (positionsM) => (focusIndex < 0 ? anchor : { x: positionsM[focusIndex * 3], y: positionsM[focusIndex * 3 + 1], z: positionsM[focusIndex * 3 + 2] });

const vectors = lib.writeVectors(first, []);
let revision = 1;
const update = (positionsM, tdb) => renderer.update({ anchorPositionM: anchorAt(positionsM), camera, tdbSeconds: tdb, viewport, canonicalPositionsM: vectors, partitionRevision: revision });
update(first, T0_TDB_SECONDS);
for (let i = 0; i < 5; i += 1) update(first, T0_TDB_SECONDS); // warm-up, nothing changing

const rows = { unfixed: [], bumpOnly: [], skipRebuild: [], idle: [] };
const pieces = [];
const time = (fn) => { const t = performance.now(); fn(); return performance.now() - t; };
// Buffers are prepared before timing, as the worker prepares them off the main thread.
for (let k = 1; k <= replies; k += 1) {
  const tdb = T0_TDB_SECONDS + k * step;
  const buffer = lib.propagate(tdb);
  // bad control and the measurement itself: copy, bump, update (the unfixed handler path)
  const copyMs = time(() => lib.writeVectors(buffer, vectors));
  revision += 1;
  if (diag) globalThis.__xmasDiag.acc = {};
  const updateMs = time(() => update(buffer, tdb));
  rows.unfixed.push({ copyMs, updateMs, totalMs: copyMs + updateMs });
  if (diag) pieces.push({ copyMs, updateMs, ...globalThis.__xmasDiag.acc });
  // good control: the per-frame update with nothing new
  rows.idle.push({ totalMs: time(() => update(buffer, tdb)) });
  // check (i): bump only
  revision += 1;
  rows.bumpOnly.push({ totalMs: time(() => update(buffer, tdb)) });
  // check (ii): new positions, revision held (the next reply's positions, applied without a bump)
  const next = lib.propagate(tdb + step / 2);
  const c2 = time(() => lib.writeVectors(next, vectors));
  rows.skipRebuild.push({ copyMs: c2, totalMs: c2 + time(() => update(next, tdb + step / 2)) });
  lib.writeVectors(buffer, vectors); revision += 1; update(buffer, tdb); // restore the state the next reply starts from
}

const q = (list, key) => quantiles(list.map((r) => r[key]));
const summary = {
  host: { hostname: os.hostname(), platform: `${os.platform()} ${os.release()}`, cpus: os.cpus().length, cpuModel: os.cpus()[0]?.model, node: process.version },
  clone: lib.clone,
  commit: execFileSync('git', ['-C', lib.clone, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  bodies: lib.bodies.length, replies, stepSeconds: step, view, stats: renderer.getCellStats(),
  pointBodies: renderer.getPointBodyIds().length, instancedBodies: renderer.getInstancedBodyIds().length,
  unfixed: { copyMs: q(rows.unfixed, 'copyMs'), updateMs: q(rows.unfixed, 'updateMs'), totalMs: q(rows.unfixed, 'totalMs') },
  idleUpdateMs: q(rows.idle, 'totalMs'),
  checkI_bumpOnlyMs: q(rows.bumpOnly, 'totalMs'),
  checkII_skipRebuildMs: q(rows.skipRebuild, 'totalMs'),
  pieces: diag ? Object.fromEntries([...new Set(pieces.flatMap((p) => Object.keys(p)))].map((k) => [k, quantiles(pieces.map((p) => p[k]).filter((v) => typeof v === 'number'))])) : null,
};
// Harness control (rule 7.5): the known-bad path must be clearly slower than the known-good path, or the numbers
// are not reported as a result.
summary.control = {
  good_idle_p50: summary.idleUpdateMs.p50, bad_unfixed_p50: summary.unfixed.totalMs.p50,
  separates: summary.unfixed.totalMs.p50 > 2 * summary.idleUpdateMs.p50,
};
const out = opt('out', null);
if (out) fs.writeFileSync(out, JSON.stringify(summary, null, 1));
const f = (x) => (x === null ? 'n/a' : x.toFixed(2));
console.log(`view=${view} bodies=${summary.bodies} leaf cells=${summary.stats.occupiedCells} visible cells=${summary.stats.visibleCells} instanced=${summary.instancedBodies}`);
for (const [name, s] of [['applied reply total', summary.unfixed.totalMs], ['  copy', summary.unfixed.copyMs], ['  update', summary.unfixed.updateMs], ['idle update (good control)', summary.idleUpdateMs], ['check i  bump only', summary.checkI_bumpOnlyMs], ['check ii skip rebuild', summary.checkII_skipRebuildMs]]) {
  console.log(`${name.padEnd(28)} n=${s.count} p50 ${f(s.p50)} p95 ${f(s.p95)} max ${f(s.max)} ms`);
}
if (summary.pieces) for (const [k, s] of Object.entries(summary.pieces)) console.log(`  piece ${k.padEnd(18)} p50 ${f(s.p50)} p95 ${f(s.p95)} max ${f(s.max)}`);
console.log('an applied reply costs well over an idle update (true on the unfixed clone = known bad seen; false on a fixed clone):', summary.control.separates);

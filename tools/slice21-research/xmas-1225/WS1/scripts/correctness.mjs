// node correctness.mjs <unfixed clone> <prototype clone> [--bad-clone <clone with the P1 check>] [--out file.json]
//
// WS1 step 5: the prototype against the unfixed code on the same inputs, in Node, with the real catalog.
// Both clones' own AsteroidCellRenderer classes are driven through the same sequence of 20 sampled times (tiny LIVE
// steps and large synthetic jumps that move thousands of bodies across cell boundaries), the revision bumped at each
// one, with every body marked instanced so that culling decides what is drawn. At each time and for each camera:
//   - the drawn instance matrices of every visible cell mesh, as a sorted list: maximum absolute difference;
//   - occupied cells, visible cells, visible bodies;
//   - 200 pick rays: 100 fixed in space (aimed at 100 bodies' positions at the first time) and 100 re-aimed at the
//     same 100 bodies' current positions. Same body index and same distance required.
// Controls: (good) the unfixed code against a second copy of itself must score 0 differences; (bad-1) a prototype
// whose membership check always answers "unchanged" and (bad-2) one that never rebuilds after its first update
// must both be caught (differences > 0); the step at which each is first caught is printed.
import fs from 'node:fs';
import { loadClone, T0_TDB_SECONDS, AU_M } from './node-lib.mjs';

const argv = process.argv.slice(2);
const out = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : null;
const DAY = 86400;
const OFFSETS = [0, 0.2, 0.4, 1, 60, 600, 3600, 6 * 3600, DAY, 3 * DAY, 10 * DAY, 30 * DAY, 90 * DAY, 180 * DAY, 365 * DAY, 366 * DAY, 730 * DAY, 730 * DAY + 0.2, 1826 * DAY, 3652 * DAY];
const HYBRID = { partitionStrategy: 'slice9-hybrid', slice9HybridConfig: { coarseCellSizeAu: 1, fineCellSizeAu: 0.25, densityTrigger: 200 } };
const VIEWPORT = { width: 1440, height: 900 };

function drawnMatrices(lib, cellRenderer) {
  const rows = [];
  const m = new lib.THREE.Matrix4();
  for (const mesh of cellRenderer.getRootGroup().children) {
    if (!mesh.visible) continue;
    for (let i = 0; i < mesh.count; i += 1) { mesh.getMatrixAt(i, m); rows.push(Array.from(m.elements)); }
  }
  rows.sort((a, b) => { for (let k = 12; k < 15; k += 1) if (a[k] !== b[k]) return a[k] - b[k]; return a[0] - b[0]; });
  return rows;
}

function makeSide(lib, options = {}) {
  const cellRenderer = new lib.cell.AsteroidCellRenderer(lib.bodies, HYBRID);
  // Bad controls only. 'never': the check always answers "unchanged" (the cells stay as the constructor left them).
  // 'after-first': the real check runs for the first update, then always answers "unchanged" (a broken P1).
  if (options.neverRebuild === 'never') cellRenderer.hybridMembershipChanged = () => false;
  if (options.neverRebuild === 'after-first') {
    // The constructor already partitions at the catalog anchor positions, so "first" here means the first update().
    const real = Object.getPrototypeOf(cellRenderer).hybridMembershipChanged;
    let calls = 0;
    cellRenderer.hybridMembershipChanged = function (positions) { calls += 1; return calls === 1 ? real.call(this, positions) : false; };
  }
  cellRenderer.setInstancedBodyIndices(lib.bodies.map((_, i) => i));
  return { lib, cellRenderer, vectors: [], revision: 0 };
}

function cameras(lib, positionsM, focusIndex) {
  const focus = { x: positionsM[focusIndex * 3], y: positionsM[focusIndex * 3 + 1], z: positionsM[focusIndex * 3 + 2] };
  return [
    { name: 'overview-8AU', anchor: { x: 0, y: 0, z: 0 }, camera: lib.defaultCamera() },
    { name: 'oblique-3AU', anchor: { x: 0, y: 0, z: 0 }, camera: lib.defaultCamera(3 * AU_M, 1440 / 900, { x: 0.6, y: 0.3, z: 0.7416198487 }) },
    { name: 'near-body-0.05AU', anchor: focus, camera: lib.defaultCamera(0.05 * AU_M) },
    { name: 'near-body-2000km', anchor: focus, camera: lib.defaultCamera(2_000_000) },
  ];
}

function compare(reference, candidate, label) {
  const libA = reference.lib; const libB = candidate.lib;
  const targets = [];
  for (let i = 0; i < 100; i += 1) targets.push(Math.floor((i + 0.5) * libA.bodies.length / 100));
  const focusIndex = targets[37];
  let fixedRays = null;
  const rows = [];
  let worst = 0; let countMismatches = 0; let pickMismatches = 0; let picksCompared = 0; let pickHits = 0; let drawnTotal = 0;
  for (const [step, offset] of OFFSETS.entries()) {
    const tdb = T0_TDB_SECONDS + offset;
    const positionsM = libA.propagate(tdb);
    for (const side of [reference, candidate]) { side.lib.writeVectors(positionsM, side.vectors); side.revision += 1; }
    if (!fixedRays) {
      fixedRays = targets.map((b) => ({ px: positionsM[b * 3], py: positionsM[b * 3 + 1], pz: positionsM[b * 3 + 2] }));
    }
    for (const view of cameras(libA, positionsM, focusIndex)) {
      const cams = [view.camera, cameras(libB, positionsM, focusIndex).find((c) => c.name === view.name).camera];
      const sides = [reference, candidate];
      const results = sides.map((side, s) => {
        side.cellRenderer.setAnchorPositionM(view.anchor);
        side.cellRenderer.update(side.vectors, cams[s], VIEWPORT, side.revision);
        return { stats: side.cellRenderer.getCellStats(), matrices: drawnMatrices(side.lib, side.cellRenderer) };
      });
      const [a, b] = results;
      let maxAbs = 0;
      if (a.matrices.length === b.matrices.length) {
        for (let i = 0; i < a.matrices.length; i += 1) for (let k = 0; k < 16; k += 1) maxAbs = Math.max(maxAbs, Math.abs(a.matrices[i][k] - b.matrices[i][k]));
      } else { maxAbs = Infinity; }
      const statsEqual = a.stats.occupiedCells === b.stats.occupiedCells && a.stats.visibleCells === b.stats.visibleCells && a.stats.visibleBodies === b.stats.visibleBodies;
      if (!statsEqual) countMismatches += 1;
      worst = Math.max(worst, maxAbs);
      drawnTotal += a.matrices.length;
      // Picks: the ray is given relative to the anchor, as the page gives it.
      let picks = 0; let hits = 0; let mismatched = 0;
      const eye = cams[0].position;
      const shoot = (side, s, toCanonical) => {
        const THREE = side.lib.THREE;
        const dir = new THREE.Vector3(toCanonical.x - view.anchor.x - eye.x, toCanonical.y - view.anchor.y - eye.y, toCanonical.z - view.anchor.z - eye.z).normalize();
        return side.cellRenderer.raycastIntersectCells(new THREE.Ray(new THREE.Vector3(eye.x, eye.y, eye.z), dir));
      };
      for (let r = 0; r < 200; r += 1) {
        const b100 = targets[r % 100];
        const to = r < 100 ? { x: fixedRays[r].px, y: fixedRays[r].py, z: fixedRays[r].pz } : { x: positionsM[b100 * 3], y: positionsM[b100 * 3 + 1], z: positionsM[b100 * 3 + 2] };
        const ha = shoot(reference, 0, to); const hb = shoot(candidate, 1, to);
        picks += 1;
        if (ha) hits += 1;
        const same = (ha === null && hb === null) || (ha !== null && hb !== null && ha.bodyIndex === hb.bodyIndex && ha.distance === hb.distance);
        if (!same) mismatched += 1;
      }
      picksCompared += picks; pickHits += hits; pickMismatches += mismatched;
      rows.push({ label, step, offsetSeconds: offset, view: view.name, occupiedCells: a.stats.occupiedCells, visibleCells: a.stats.visibleCells, visibleBodies: a.stats.visibleBodies, candidateVisibleBodies: b.stats.visibleBodies, statsEqual, drawn: a.matrices.length, maxAbsDifference: maxAbs, picks, pickHits: hits, pickMismatches: mismatched });
    }
  }
  const firstBad = rows.find((r) => !r.statsEqual || r.maxAbsDifference !== 0 || r.pickMismatches > 0);
  return { label, rows, summary: { firstDifferingStep: firstBad ? firstBad.step : null, firstDifferingOffsetSeconds: firstBad ? firstBad.offsetSeconds : null, comparisons: rows.length, drawnInstancesCompared: drawnTotal, maxAbsDifference: worst, statsMismatches: countMismatches, picksCompared, pickHits, pickMismatches } };
}

const unfixedA = await loadClone(argv[0], 'xmas-ws1-corr-a');
const unfixedB = await loadClone(argv[0], 'xmas-ws1-corr-b');
const proto = await loadClone(argv[1], 'xmas-ws1-corr-p');
const badClonePath = argv.includes('--bad-clone') ? argv[argv.indexOf('--bad-clone') + 1] : argv[1];
const protoBad = await loadClone(badClonePath, 'xmas-ws1-corr-pb');
const protoBad2 = await loadClone(badClonePath, 'xmas-ws1-corr-pb2');

const good = compare(makeSide(unfixedA), makeSide(unfixedB), 'control-good: unfixed vs unfixed');
const hasCheck = typeof new protoBad.cell.AsteroidCellRenderer(protoBad.bodies.slice(0, 1), HYBRID).hybridMembershipChanged === 'function';
const bad = hasCheck ? compare(makeSide(unfixedA), makeSide(protoBad, { neverRebuild: 'never' }), 'control-bad-1: unfixed vs prototype with the membership check forced to "unchanged"') : null;
const bad2 = hasCheck ? compare(makeSide(unfixedA), makeSide(protoBad2, { neverRebuild: 'after-first' }), 'control-bad-2: unfixed vs prototype that never rebuilds after its first update') : null;
const real = compare(makeSide(unfixedA), makeSide(proto), 'prototype vs unfixed');
const caught = (c) => (c ? (c.summary.maxAbsDifference > 0 || c.summary.statsMismatches > 0 || c.summary.pickMismatches > 0) : null);
const badCaught = bad ? (caught(bad) && caught(bad2)) : null;
const goodClean = good.summary.maxAbsDifference === 0 && good.summary.statsMismatches === 0 && good.summary.pickMismatches === 0;
const result = {
  node: process.version, unfixed: unfixedA.clone, prototype: proto.clone, bodies: unfixedA.bodies.length, times: OFFSETS.length,
  badControlClone: protoBad.clone,
  controls: { goodClean, badCaught, badControlAvailable: hasCheck }, good: good.summary, bad: bad ? bad.summary : null, bad2: bad2 ? bad2.summary : null, prototypeVsUnfixed: real.summary,
  rows: [...good.rows, ...(bad ? bad.rows : []), ...(bad2 ? bad2.rows : []), ...real.rows],
};
if (out) fs.writeFileSync(out, JSON.stringify(result, (key, value) => (value === Infinity ? 'Infinity (different instance counts)' : value), 1));
for (const r of [good, bad, bad2, real]) if (r) console.log(`${r.label}: first differing step ${r.summary.firstDifferingStep} (offset ${r.summary.firstDifferingOffsetSeconds} s), comparisons ${r.summary.comparisons}, drawn instances compared ${r.summary.drawnInstancesCompared}, max abs difference ${r.summary.maxAbsDifference}, stats mismatches ${r.summary.statsMismatches}, picks ${r.summary.picksCompared} (hits ${r.summary.pickHits}), pick mismatches ${r.summary.pickMismatches}`);
console.log(`controls: known-good scores clean = ${goodClean}; known-bad is caught = ${badCaught}`);
if (!goodClean || badCaught === false) { console.log('CONTROL FAILED: the numbers above are not a result.'); process.exitCode = 2; }

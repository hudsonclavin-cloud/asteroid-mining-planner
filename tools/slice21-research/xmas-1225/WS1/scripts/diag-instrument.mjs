// node diag-instrument.mjs <throwaway clone>
// Adds TEMP DIAGNOSTIC timers to a THROWAWAY clone (never the run branch, never a patch that ships). Every line it
// adds or changes ends in "// TEMP DIAGNOSTIC". It works on the unfixed code and on the prototypes that keep the
// same anchors; an anchor that is not found exactly once stops the script before anything is written.
//
// What the page then exposes (only when the harness creates window.__xmasDiag before the page's scripts run):
//   __xmasDiag.replies[]  one row per ACCEPTED worker reply: copyMs (buffer into vectors), updateMs (the
//                         updateVisibleState() call inside the handler) and the pieces measured inside it
//   __xmasDiag.frames[]   one row per animation frame: updateMs, renderMs (renderer.render, where the first GL
//                         upload of new buffers happens), afterReply (a reply was accepted since the last frame)
//   __xmasDiag.mode       'bump-only'    the reply bumps the revision but its positions are NOT copied (check i)
//                         'skip-rebuild' the reply's positions are copied but the cell rebuild is skipped (check ii)
// Pieces (ms): pointsLoopMs (AsteroidRenderer per-body loop: world position, render mode, far-field point buffers),
//   removeMs, mapMs (the per-body {x,y,z} km objects), partitionMs, copyLastMs, meshCreateMs, matrixLoopMs,
//   cellUpdateMs (whole AsteroidCellRenderer.update), asteroidUpdateMs (whole AsteroidRenderer.update),
//   leafCells, leafChanges (bodies whose leaf-cell key changed in this rebuild), rebuilds.
import fs from 'node:fs';
import path from 'node:path';

const clone = process.argv[2];
function patchFile(rel, edits) {
  const file = path.join(clone, rel);
  let text = fs.readFileSync(file, 'utf8');
  for (const [from] of edits) {
    const n = text.split(from).length - 1;
    if (n !== 1) throw new Error(`${rel}: anchor found ${n} times: ${from.slice(0, 90)}`);
  }
  for (const [from, to] of edits) text = text.replace(from, () => to);
  for (const line of text.split('\n')) {
    if (line.includes('__x') && !line.trimEnd().endsWith('// TEMP DIAGNOSTIC')) throw new Error(`${rel}: unmarked diagnostic line: ${line}`);
  }
  fs.writeFileSync(file, text);
  console.log('instrumented', rel);
}

// The reply handler has two shapes: the unfixed one applies the reply inline (updateVisibleState() in the handler);
// with prototype P3 the handler only records the positions and the next frame applies them.
const COPY_BLOCK = `      writeAsteroidCanonicalPositionsFromBuffer(
        new Float64Array(message.positionsM),
        asteroidCanonicalPositionsM,
      );
      asteroidPositionsEpochTdbSeconds = message.targetTdbSeconds;`;
const handlerAppliesInline = /asteroidPropagationRevision \+= 1;\n\s*updateVisibleState\(\);/.test(
  fs.readFileSync(path.join(clone, 'src/v2/app/solar-system/runtime.ts'), 'utf8'),
);
const HANDLER_EDIT_INLINE =
  [
    `      writeAsteroidCanonicalPositionsFromBuffer(
        new Float64Array(message.positionsM),
        asteroidCanonicalPositionsM,
      );
      asteroidPositionsEpochTdbSeconds = message.targetTdbSeconds;
      asteroidRequestedTdbSeconds = null;
      asteroidPendingWorkerRequestId = -1;
      asteroidPropagationRevision += 1;
      updateVisibleState();`,
    `      const __xd = (globalThis as any).__xmasDiag; // TEMP DIAGNOSTIC
      const __x0 = performance.now(); // TEMP DIAGNOSTIC
      if (!(__xd && __xd.mode === 'bump-only')) // TEMP DIAGNOSTIC
      writeAsteroidCanonicalPositionsFromBuffer(
        new Float64Array(message.positionsM),
        asteroidCanonicalPositionsM,
      );
      const __x1 = performance.now(); // TEMP DIAGNOSTIC
      asteroidPositionsEpochTdbSeconds = message.targetTdbSeconds;
      asteroidRequestedTdbSeconds = null;
      asteroidPendingWorkerRequestId = -1;
      asteroidPropagationRevision += 1;
      if (__xd) { __xd.acc = {}; } // TEMP DIAGNOSTIC
      updateVisibleState();
      if (__xd) { __xd.replies.push({ t: __x0, target: message.targetTdbSeconds, copyMs: __x1 - __x0, updateMs: performance.now() - __x1, ...__xd.acc }); __xd.acc = {}; __xd.replySinceFrame = true; } // TEMP DIAGNOSTIC`,
  ];
const HANDLER_EDIT_DEFERRED = [
  COPY_BLOCK,
  `      const __xd = (globalThis as any).__xmasDiag; // TEMP DIAGNOSTIC
      const __x0 = performance.now(); // TEMP DIAGNOSTIC
      if (!(__xd && __xd.mode === 'bump-only')) // TEMP DIAGNOSTIC
      writeAsteroidCanonicalPositionsFromBuffer(
        new Float64Array(message.positionsM),
        asteroidCanonicalPositionsM,
      );
      if (__xd) { __xd.replies.push({ t: __x0, target: message.targetTdbSeconds, copyMs: performance.now() - __x0, updateMs: 0, deferred: 1 }); __xd.replySinceFrame = true; } // TEMP DIAGNOSTIC
      asteroidPositionsEpochTdbSeconds = message.targetTdbSeconds;`,
];
console.log('reply handler shape:', handlerAppliesInline ? 'applies inline (unfixed)' : 'deferred to the next frame (P3)');

patchFile('src/v2/app/solar-system/runtime.ts', [
  handlerAppliesInline ? HANDLER_EDIT_INLINE : HANDLER_EDIT_DEFERRED,
  [
    `    updateVisibleState(frameTimestampMs);
    if (!pointerActive && hasPointerSample) {
      updatePlanetHoverTooltip(lastPointerX, lastPointerY, frameTimestampMs);
    }
    renderer.render(scene, camera);`,
    `    const __xd = (globalThis as any).__xmasDiag; // TEMP DIAGNOSTIC
    if (__xd) { __xd.acc = {}; } // TEMP DIAGNOSTIC
    const __xf0 = performance.now(); // TEMP DIAGNOSTIC
    updateVisibleState(frameTimestampMs);
    const __xf1 = performance.now(); // TEMP DIAGNOSTIC
    if (!pointerActive && hasPointerSample) {
      updatePlanetHoverTooltip(lastPointerX, lastPointerY, frameTimestampMs);
    }
    const __xf2 = performance.now(); // TEMP DIAGNOSTIC
    renderer.render(scene, camera);
    if (__xd) { __xd.frames.push({ t: __xf0, updateMs: __xf1 - __xf0, renderMs: performance.now() - __xf2, afterReply: __xd.replySinceFrame === true, calls: renderer.info.render.calls, geometries: renderer.info.memory.geometries, ...__xd.acc }); __xd.acc = {}; __xd.replySinceFrame = false; } // TEMP DIAGNOSTIC`,
  ],
  [
    `    asteroidRenderer.update({
      anchorPositionM: anchorPosM,
      camera,
      tdbSeconds: currentTdbSeconds,
      viewport,
      canonicalPositionsM: asteroidCanonicalPositionsM,
      partitionRevision: asteroidPropagationRevision,
    });`,
    `    const __xu0 = performance.now(); // TEMP DIAGNOSTIC
    asteroidRenderer.update({
      anchorPositionM: anchorPosM,
      camera,
      tdbSeconds: currentTdbSeconds,
      viewport,
      canonicalPositionsM: asteroidCanonicalPositionsM,
      partitionRevision: asteroidPropagationRevision,
    });
    { const __xa = (globalThis as any).__xmasDiag?.acc; if (__xa) { __xa.asteroidUpdateMs = (__xa.asteroidUpdateMs ?? 0) + performance.now() - __xu0; } } // TEMP DIAGNOSTIC`,
  ],
]);

patchFile('src/v2/render/asteroid-renderer.ts', [
  [
    `    for (const [asteroidIndex, asteroid] of this.asteroids.entries()) {
      const propagated = canonicalPositionsM`,
    `    const __xp0 = performance.now(); // TEMP DIAGNOSTIC
    for (const [asteroidIndex, asteroid] of this.asteroids.entries()) {
      const propagated = canonicalPositionsM`,
  ],
  [
    `    this.cellRenderer.update(this.canonicalPositionsM, camera, viewport, partitionRevision);`,
    `    const __xp1 = performance.now(); // TEMP DIAGNOSTIC
    this.cellRenderer.update(this.canonicalPositionsM, camera, viewport, partitionRevision);
    { const __xa = (globalThis as any).__xmasDiag?.acc; if (__xa) { __xa.pointsLoopMs = (__xa.pointsLoopMs ?? 0) + __xp1 - __xp0; __xa.cellUpdateMs = (__xa.cellUpdateMs ?? 0) + performance.now() - __xp1; } } // TEMP DIAGNOSTIC`,
  ],
]);

const cellFile = 'src/v2/render/asteroid-cell-renderer.ts';
const cellText = fs.readFileSync(path.join(clone, cellFile), 'utf8');
const cellEdits = [
  [
    `    let visibleCells = 0;
    let visibleBodies = 0;

    for (const cell of this.occupiedCells) {
      cell.boundsRelativeM`,
    `    let visibleCells = 0;
    let visibleBodies = 0;

    const __xm0 = performance.now(); // TEMP DIAGNOSTIC
    for (const cell of this.occupiedCells) {
      cell.boundsRelativeM`,
  ],
  [
    `    this.visibleCells = visibleCells;
    this.visibleBodies = visibleBodies;
    this.root.updateMatrixWorld(true);`,
    `    this.visibleCells = visibleCells;
    this.visibleBodies = visibleBodies;
    this.root.updateMatrixWorld(true);
    { const __xa = (globalThis as any).__xmasDiag?.acc; if (__xa) { __xa.matrixLoopMs = (__xa.matrixLoopMs ?? 0) + performance.now() - __xm0; __xa.visibleBodies = visibleBodies; __xa.visibleCells = visibleCells; } } // TEMP DIAGNOSTIC`,
  ],
];
// The unfixed rebuild (same text on 125cdc5 and on the UI-R1 port). Prototypes that rewrite the rebuild carry their
// own counters and skip this block.
const unfixedRebuildHead = `  private rebuildSlice9HybridCells(positionsM: readonly THREE.Vector3[]): void {
    for (const cell of this.occupiedCells) {
      this.root.remove(cell.mesh);
    }
    this.cellsByKey.clear();
    this.occupiedCells.length = 0;

    const positionsKm = positionsM.map((position) => ({
      x: position.x / METERS_PER_KILOMETER,
      y: position.y / METERS_PER_KILOMETER,
      z: position.z / METERS_PER_KILOMETER,
    }));
    const hybrid = partitionSlice9HybridPositions(positionsKm, this.slice9HybridConfig!);

    for (let bodyIndex = 0; bodyIndex < positionsM.length; bodyIndex += 1) {
      this.lastCanonicalPositionsM[bodyIndex].copy(positionsM[bodyIndex]);
    }

    for (const leafCell of hybrid.leafCells) {`;
if (cellText.includes(unfixedRebuildHead)) {
  cellEdits.push([
    unfixedRebuildHead,
    `  private rebuildSlice9HybridCells(positionsM: readonly THREE.Vector3[]): void {
    const __xr0 = performance.now(); // TEMP DIAGNOSTIC
    for (const cell of this.occupiedCells) {
      this.root.remove(cell.mesh);
    }
    this.cellsByKey.clear();
    this.occupiedCells.length = 0;
    const __xr1 = performance.now(); // TEMP DIAGNOSTIC

    const positionsKm = positionsM.map((position) => ({
      x: position.x / METERS_PER_KILOMETER,
      y: position.y / METERS_PER_KILOMETER,
      z: position.z / METERS_PER_KILOMETER,
    }));
    const __xr2 = performance.now(); // TEMP DIAGNOSTIC
    const hybrid = partitionSlice9HybridPositions(positionsKm, this.slice9HybridConfig!);
    const __xr3 = performance.now(); // TEMP DIAGNOSTIC

    for (let bodyIndex = 0; bodyIndex < positionsM.length; bodyIndex += 1) {
      this.lastCanonicalPositionsM[bodyIndex].copy(positionsM[bodyIndex]);
    }
    const __xr4 = performance.now(); // TEMP DIAGNOSTIC
    let __xchg = 0; // TEMP DIAGNOSTIC
    if ((globalThis as any).__xmasDiag) { for (const __xleaf of hybrid.leafCells) { for (const __xbi of __xleaf.bodyIndices) { if (this.cellKeyByBodyIndex[__xbi] !== __xleaf.key) { __xchg += 1; } } } } // TEMP DIAGNOSTIC
    const __xr5 = performance.now(); // TEMP DIAGNOSTIC
    { const __xa = (globalThis as any).__xmasDiag?.acc; if (__xa) { __xa.removeMs = __xr1 - __xr0; __xa.mapMs = __xr2 - __xr1; __xa.partitionMs = __xr3 - __xr2; __xa.copyLastMs = __xr4 - __xr3; __xa.leafCells = hybrid.leafCells.length; __xa.leafChanges = __xchg; __xa.rebuilds = (__xa.rebuilds ?? 0) + 1; __xa.__xr5 = __xr5; } } // TEMP DIAGNOSTIC

    for (const leafCell of hybrid.leafCells) {`,
  ]);
  cellEdits.push([
    `      this.cellsByKey.set(cell.key, cell);
      this.occupiedCells.push(cell);
      this.root.add(mesh);
    }
  }

  private raycastHybridCells(`,
    `      this.cellsByKey.set(cell.key, cell);
      this.occupiedCells.push(cell);
      this.root.add(mesh);
    }
    { const __xa = (globalThis as any).__xmasDiag?.acc; if (__xa && typeof __xa.__xr5 === 'number') { __xa.meshCreateMs = performance.now() - __xa.__xr5; delete __xa.__xr5; } } // TEMP DIAGNOSTIC
  }

  private raycastHybridCells(`,
  ]);
  cellEdits.push([
    `      if (revisionChanged || this.occupiedCells.length === 0) {
        this.rebuildCells(propagatedPositionsM);`,
    `      if ((revisionChanged && (globalThis as any).__xmasDiag?.mode !== 'skip-rebuild') || this.occupiedCells.length === 0) { // was: if (revisionChanged || this.occupiedCells.length === 0) { // TEMP DIAGNOSTIC
        this.rebuildCells(propagatedPositionsM);`,
  ]);
} else {
  console.log('note: unfixed rebuild text not found in', cellFile, '- rebuild pieces are not instrumented here');
}
patchFile(cellFile, cellEdits);

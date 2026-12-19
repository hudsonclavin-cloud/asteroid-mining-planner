// Builds the THROWAWAY copy used for the scene route, the known-bad control and the Part B mocks.
// It copies the worktree to a folder OUTSIDE the repository and patches three files THERE.
// Nothing this script writes is inside the repository; the patched copy is never committed.
//
//   node make-throwaway.cjs <worktree> <target-folder-outside-repo>
//   then, in the target folder:  npm ci --ignore-scripts ; node node_modules/vite/bin/vite.js --port 5174 --strictPort
const fs = require('fs');
const path = require('path');

const [, , SRC, DST] = process.argv;
if (!SRC || !DST) throw new Error('usage: make-throwaway.cjs <worktree> <target>');
if (path.resolve(DST).startsWith(path.resolve(SRC))) throw new Error('target must be outside the worktree');

const SKIP = new Set(['.git', 'node_modules', 'docs', '.githooks']);
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (from === SRC && SKIP.has(entry.name)) continue;
    if (from === path.join(SRC, 'tools') && entry.name !== 'slice18-research') continue; // only the tier artifact is served
    const a = path.join(from, entry.name);
    const b = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(a, b);
    else if (entry.isFile()) fs.copyFileSync(a, b);
  }
}
copyDir(SRC, DST);

function patch(rel, edits) {
  const file = path.join(DST, rel);
  let text = fs.readFileSync(file, 'utf8');
  for (const [needle, replacement] of edits) {
    const count = text.split(needle).length - 1;
    if (count !== 1) throw new Error(`${rel}: expected exactly one match for ${JSON.stringify(needle.slice(0, 60))}, found ${count}`);
    text = text.replace(needle, () => replacement);
  }
  fs.writeFileSync(file, text, 'utf8');
}

// 1. vite.config: the copy is not a git repository, so the build id is a constant.
patch('vite.config.ts', [[
  "execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: __dirname }).toString().trim()",
  "'throwaway' /* TEMP DIAGNOSTIC */",
]]);

// 2. runtime.ts: a READ-ONLY handle on the running scene.
patch('src/v2/app/solar-system/runtime.ts', [[
  "  window.addEventListener('resize', onResize);",
  `  // TEMP DIAGNOSTIC — read-only handle for the S21 UI recon scene route. Never commit.
  (window as unknown as Record<string, unknown>).__asterDiag = {
    THREE, scene, camera, renderer, asteroidRenderer, asteroidBodies,
    canonical: () => asteroidCanonicalPositionsM,
    read: () => ({
      currentTdbSeconds, tracking, timeMin, timeMax,
      asteroidPositionsEpochTdbSeconds, asteroidRequestedTdbSeconds, asteroidPendingWorkerRequestId,
      asteroidPropagationRevision, asteroidWorkerReady,
      orbitRadius, orbitPolar, orbitAzimuth,
      currentFocusBody: String(currentFocusBody), targetFocusBody: String(targetFocusBody),
      pan: panOffsetM.toArray(), near: camera.near, far: camera.far, fov: camera.fov,
    }),
  };
  window.addEventListener('resize', onResize);`,
]]);

// 3. asteroid-renderer.ts: (a) known-bad control — shift the SELECTED body's drawn position by a
//    known vector; (b) Part B mocks — hide / dim / keep-near the other points while one is selected.
//    Both are inert unless a global is set from the harness.
patch('src/v2/render/asteroid-renderer.ts', [
  [
    `        : propagateAsteroidBodyState(asteroid, tdbSeconds);
      if (!this.canonicalPositionsM[asteroidIndex]) {`,
    `        : propagateAsteroidBodyState(asteroid, tdbSeconds);
      // TEMP DIAGNOSTIC (known-bad control): shift the selected body's drawn position.
      const diagShiftM = (globalThis as unknown as { __asterDiagShiftM?: { x: number; y: number; z: number } }).__asterDiagShiftM;
      if (diagShiftM && asteroid.bodyId === this.focusedAsteroidBodyId) {
        (propagated as { positionM: { x: number; y: number; z: number } }).positionM = {
          x: propagated.positionM.x + diagShiftM.x,
          y: propagated.positionM.y + diagShiftM.y,
          z: propagated.positionM.z + diagShiftM.z,
        };
      }
      if (!this.canonicalPositionsM[asteroidIndex]) {`,
  ],
  [
    `      if (nextMode === 'points') {
        const pointBase = pointCount * 3;`,
    `      if (nextMode === 'points') {
        // TEMP DIAGNOSTIC (Part B mocks): 'hide' | 'dim' | 'near' while a body is selected.
        const diag = globalThis as unknown as { __asterDiagOthers?: string; __asterDiagNearM?: number };
        let diagColorScale = 1;
        if (this.focusedAsteroidBodyId && diag.__asterDiagOthers) {
          if (diag.__asterDiagOthers === 'hide') { continue; }
          if (diag.__asterDiagOthers === 'dim') { diagColorScale = 0.1; }
          if (diag.__asterDiagOthers === 'near') {
            // world is relative to the anchor, which is the selected body once the transition ends.
            if (world.length() > (diag.__asterDiagNearM ?? 1.5e10)) { continue; }
          }
        }
        const pointBase = pointCount * 3;`,
  ],
  [
    `        this.pointColors[pointBase] = this.pointBaseColors[sourceBase];
        this.pointColors[pointBase + 1] = this.pointBaseColors[sourceBase + 1];
        this.pointColors[pointBase + 2] = this.pointBaseColors[sourceBase + 2];
        this.pointSizes[pointCount]`,
    `        this.pointColors[pointBase] = this.pointBaseColors[sourceBase] * diagColorScale;
        this.pointColors[pointBase + 1] = this.pointBaseColors[sourceBase + 1] * diagColorScale;
        this.pointColors[pointBase + 2] = this.pointBaseColors[sourceBase + 2] * diagColorScale;
        this.pointSizes[pointCount]`,
  ],
]);

console.log('throwaway copy written to', DST);

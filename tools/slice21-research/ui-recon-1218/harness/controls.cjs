// Controls and decisive tests for Part A, all on the throwaway (hooked) copy, port 5174.
//   1. known-bad: shift the selected body's drawn position by a known vector; both routes must report it
//   2. H4: orbit the camera with real mouse drags; does the drawn line jitter against the float64 prediction?
//   3. H6 / V4: sample the focus transition frame by frame (camera.far against the distance to the target)
//   4. V2: how many catalog points survive the near/far planes at each zoom while a body is selected
//   5. H3: how far the asteroid positions lag the displayed date, live and while scrubbing
const { launch, openPage, writeJson, OUT_DIR, HOOK_URL, DSF, summarize } = require('./lib.cjs');
const { selectBody, quietDisplay, keys, wheelRatio, frames, sceneMeasure, analysePixels, CLIP } = require('./part-a.cjs');
const { PNG } = require('pngjs');
const path = require('path');
const fs = require('fs');

const BODY = 'asteroid-101955';

function blueBlobCentroid(buf) { // the selected body is a Lambert sphere in the main-belt blue; catalog points are green
  const png = PNG.sync.read(buf); const { width: w, height: h, data } = png;
  let sw = 0, sx = 0, sy = 0, n = 0;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = (y * w + x) * 4; const r = data[i], g = data[i + 1], b = data[i + 2];
    if (b >= 60 && b >= g && r >= 0.4 * b) { n += 1; sw += b; sx += b * (x + 0.5); sy += b * (y + 0.5); }
  }
  return n ? { n, xCss: sx / sw / DSF + CLIP.x, yCss: sy / sw / DSF + CLIP.y } : { n: 0 };
}

const pointsInDepthRange = (page) => page.evaluate(() => {
  const d = window.__asterDiag; const r = d.asteroidRenderer; const cam = d.camera;
  const m = cam.matrixWorldInverse.elements; const pm = cam.projectionMatrix.elements;
  const pos = r.pointPositions; const n = r.pointsGeometry.drawRange.count;
  let inDepth = 0, inFrustum = 0, beyondFar = 0, behind = 0;
  for (let i = 0; i < n; i += 1) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const vz = m[2] * x + m[6] * y + m[10] * z + m[14];
    const depth = -vz;
    if (depth > cam.far) { beyondFar += 1; continue; }
    if (depth < cam.near) { behind += 1; continue; }
    inDepth += 1;
    const vx = m[0] * x + m[4] * y + m[8] * z + m[12], vy = m[1] * x + m[5] * y + m[9] * z + m[13];
    if (Math.abs(pm[0] * vx / depth) <= 1 && Math.abs(pm[5] * vy / depth) <= 1) inFrustum += 1;
  }
  const s = d.read();
  return { pointsDrawRange: n, inDepth, inFrustum, beyondFar, nearerThanNearOrBehind: behind, near: cam.near, far: cam.far, orbitRadius: s.orbitRadius };
});

(async () => {
  const out = {};
  const { browser, page } = await launch();
  await openPage(page, HOOK_URL);
  const shotDir = path.join(OUT_DIR, 'shots', 'controls'); fs.mkdirSync(shotDir, { recursive: true });

  // ---- 3. focus transition (V4 / H6): run first, from the default sun view, labels and stars as shipped
  await keys(page, 'Home', 1);
  await page.waitForTimeout(500);
  out.focusTransition = await page.evaluate(async ({ bodyId }) => {
    const d = window.__asterDiag; const r = d.asteroidRenderer; const cam = d.camera;
    const s = await import('/asteroid-mining-planner/src/v2/app/ui-store/store.ts');
    const samples = []; const t0 = performance.now();
    s.selectBody(bodyId); s.requestFocus();
    await new Promise((res) => {
      const tick = () => {
        const st = d.read(); const w = r.worldPositionByBodyId.get(bodyId);
        const m = cam.matrixWorldInverse.elements;
        const depth = -(m[2] * w.x + m[6] * w.y + m[10] * w.z + m[14]);
        const pos = r.pointPositions; const n = r.pointsGeometry.drawRange.count; let within = 0;
        for (let i = 0; i < n; i += 1) { const dp = -(m[2] * pos[i * 3] + m[6] * pos[i * 3 + 1] + m[10] * pos[i * 3 + 2] + m[14]); if (dp >= cam.near && dp <= cam.far) within += 1; }
        samples.push({ tMs: Math.round(performance.now() - t0), orbitRadiusM: st.orbitRadius, farM: cam.far, targetDistanceFromAnchorM: Math.hypot(w.x, w.y, w.z), targetDepthM: depth, targetBeyondFar: depth > cam.far, pointsWithinNearFar: within, pointsTotal: n, current: st.currentFocusBody, target: st.targetFocusBody });
        if (performance.now() - t0 < 1000) requestAnimationFrame(tick); else res();
      };
      requestAnimationFrame(tick);
    });
    return samples;
  }, { bodyId: BODY });
  {
    const tr = out.focusTransition; const clipped = tr.filter((x) => x.targetBeyondFar);
    console.log('transition frames', tr.length, 'target beyond far in', clipped.length, 'frames, last at', clipped.length ? clipped[clipped.length - 1].tMs : null, 'ms; min points within depth', Math.min(...tr.map((x) => x.pointsWithinNearFar)));
  }

  // ---- 4. V2: points surviving near/far at each zoom
  const d0 = 5161.18; // Bennu: max(20 R, R + 5 km), R = 161.18 m; re-read from the hook below
  const start = await page.evaluate(() => window.__asterDiag.read().orbitRadius);
  out.zoomSweep = [];
  let current = start;
  for (const target of [start, 1e6, 1e7, 1e8, 1e9, 1e10, 5.2e10, 1.5e11, 4.5e11]) {
    await wheelRatio(page, target / current); current = target; await frames(page, 4);
    const row = await pointsInDepthRange(page);
    row.shot = `sweep-${target.toExponential(1)}.png`;
    await page.screenshot({ path: path.join(shotDir, row.shot) });
    out.zoomSweep.push(row);
    console.log('sweep', (row.orbitRadius / 1000).toExponential(2), 'km far', (row.far / 1000).toExponential(2), 'km inDepth', row.inDepth, 'inFrustum', row.inFrustum);
  }
  await wheelRatio(page, start / current); current = start; await frames(page, 4);

  // ---- 1. known-bad control
  await quietDisplay(page);
  const camDist = start * 10;
  await wheelRatio(page, 10); await frames(page, 4);
  const right = await page.evaluate(() => { const e = window.__asterDiag.camera.matrixWorld.elements; return [e[0], e[1], e[2]]; });
  const kmPerCssPx = (2 * camDist * Math.tan(Math.PI / 8)) / 900 / 1000;
  out.knownBad = { cameraDistanceM: camDist, kmPerCssPx, cases: [] };
  let base = null;
  for (const shiftKm of [0, 5, 10, -10]) {
    await page.evaluate(({ right, shiftKm }) => {
      globalThis.__asterDiagShiftM = shiftKm === 0 ? undefined : { x: right[0] * shiftKm * 1000, y: right[1] * shiftKm * 1000, z: right[2] * shiftKm * 1000 };
    }, { right, shiftKm });
    await frames(page, 5);
    const scene = await sceneMeasure(page, BODY);
    const buf = await page.screenshot({ clip: CLIP });
    fs.writeFileSync(path.join(shotDir, `known-bad-shift-${shiftKm}km.png`), buf);
    const blob = blueBlobCentroid(buf);
    if (shiftKm === 0) base = blob;
    const c = {
      shiftKm, expectedCssPx: shiftKm / kmPerCssPx,
      sceneRouteCssPx: scene.dotScreenCss.x - 720, sceneRouteKm: Math.hypot(...scene.worldRelAnchorM) / 1000 * Math.sign(shiftKm || 1),
      pixelRouteCssPx: blob.n && base.n ? blob.xCss - base.xCss : null, pixelRouteDyCssPx: blob.n && base.n ? blob.yCss - base.yCss : null, blobPixels: blob.n,
    };
    c.routesDifferCssPx = c.pixelRouteCssPx === null ? null : Math.abs(c.pixelRouteCssPx - c.sceneRouteCssPx);
    out.knownBad.cases.push(c);
    console.log('known-bad', JSON.stringify(c));
  }
  await page.evaluate(() => { globalThis.__asterDiagShiftM = undefined; });
  await wheelRatio(page, 0.1); await frames(page, 3);

  // ---- 2. H4: camera drags at 0.001 AU; pixel route against float64 and Float32-emulated predictions
  await wheelRatio(page, 1.495978707e8 / start); await frames(page, 4);
  out.h4 = { cameraDistanceM: 1.495978707e8, samples: [] };
  for (let k = 0; k < 24; k += 1) {
    await page.mouse.move(720, 450); await page.mouse.down();
    await page.mouse.move(720 + 7 + (k % 5), 450 + ((k % 3) - 1) * 4, { steps: 2 }); await page.mouse.up();
    await frames(page, 4);
    const scene = await sceneMeasure(page, BODY);
    const pix = analysePixels(await page.screenshot({ clip: CLIP }), 0);
    out.h4.samples.push({ k, idealCssPx: scene.ideal.px, f32CssPx: scene.f32.px, pixelCssPx: pix.lineDistCssPx, lineFound: pix.lineFound, kmPerCssPx: scene.kmPerCssPx });
  }
  {
    const ok = out.h4.samples.filter((s) => s.lineFound && s.idealCssPx < 230);
    out.h4.pixelMinusIdealCssPx = summarize(ok.map((s) => Math.abs(s.pixelCssPx - s.idealCssPx)));
    out.h4.f32MinusIdealCssPx = summarize(ok.map((s) => Math.abs(s.f32CssPx - s.idealCssPx)));
    out.h4.usable = ok.length;
    console.log('H4', JSON.stringify({ usable: ok.length, pixelMinusIdeal: out.h4.pixelMinusIdealCssPx, f32MinusIdeal: out.h4.f32MinusIdealCssPx }));
  }

  // ---- 5. H3: lag of the asteroid positions behind the displayed date
  const sampleLag = (ms) => page.evaluate((ms) => new Promise((res) => {
    const d = window.__asterDiag; const lags = []; const t0 = performance.now();
    const tick = () => { const s = d.read(); lags.push(s.currentTdbSeconds - s.asteroidPositionsEpochTdbSeconds); if (performance.now() - t0 < ms) requestAnimationFrame(tick); else res(lags); };
    requestAnimationFrame(tick);
  }), ms);
  await keys(page, 'N', 1); await page.waitForTimeout(1500);
  out.h3 = { liveLagSeconds: summarize(await sampleLag(4000)) };
  // one ArrowRight (1800 s) per frame for 240 frames, as a held key would do
  out.h3.scrubLagSeconds = summarize(await page.evaluate(() => new Promise((res) => {
    const d = window.__asterDiag; const lags = []; let i = 0;
    const tick = () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      const s = d.read(); lags.push(s.currentTdbSeconds - s.asteroidPositionsEpochTdbSeconds);
      i += 1; if (i < 240) requestAnimationFrame(tick); else res(lags);
    };
    requestAnimationFrame(tick);
  })));
  const t0 = Date.now(); let settle = null;
  for (let i = 0; i < 400; i += 1) {
    const s = await page.evaluate(() => window.__asterDiag.read());
    if (s.asteroidPositionsEpochTdbSeconds === s.currentTdbSeconds) { settle = Date.now() - t0; break; }
    await page.waitForTimeout(50);
  }
  out.h3.msToCatchUpAfter240Steps = settle;
  out.h3.lineIsTimeIndependent = 'the focused line is built once from the elements (asteroid-renderer.ts:469-482) and is never rebuilt for a date';
  console.log('H3', JSON.stringify(out.h3));

  writeJson('part-a-controls.json', out);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

// Part A — is the selected asteroid on its orbit line?
//   node part-a.cjs hook   -> scene route + pixel route on the throwaway (hooked) copy, port 5174
//   node part-a.cjs local  -> pixel route only on the UNMODIFIED build, port 5173
// Both builds are driven by the same inputs: store selection, Home/ArrowRight keydowns, wheel events.
const { launch, openPage, writeJson, OUT_DIR, LOCAL_URL, HOOK_URL, VIEWPORT, DSF } = require('./lib.cjs');
const { PNG } = require('pngjs');
const path = require('path');
const fs = require('fs');

const MODE = process.argv[2] || 'hook';
const ONLY = process.argv[3] ? process.argv[3].split(',') : null;
const BASE = '/asteroid-mining-planner/src/v2';
const BODIES = [
  ['asteroid-101955', 'Bennu'],
  ['asteroid-99942', 'Apophis'],
  ['asteroid-2020 FK3', '2020 FK3'],
  ['asteroid-2015 A3', 'high inclination (i=172.5 deg)'],
  ['asteroid-2017 UR52', 'high eccentricity (e=0.996), a=353 AU'],
  ['asteroid-163693', 'Atira'],
  ['asteroid-2024 G8', 'large semi-major axis (a=141 AU)'],
  ['asteroid-100926', 'V1 body (1998 MQ)'],
  ['asteroid-433', 'Eros'],
  ['asteroid-3200', 'Phaethon (e=0.89)'],
  ['asteroid-1P', 'comet 1P/Halley'],
  ['asteroid-1036', 'Ganymed (largest NEA)'],
];
// Five dates across the 150-day scrub window. Each ArrowRight/ArrowLeft is one 1800 s step, and every
// step queues one whole-catalog job on the propagation worker (a 1800-step scrub left it ~65 s behind),
// so the dates are reached with Home / End plus short scrubs: day 0, 1.25, 13.75, 150 and 137.5.
const DATE_OPS = [
  { key: 'Home', n: 1, wait: 800, day: 0 },
  { key: 'ArrowRight', n: 60, wait: 8000, day: 1.25 },
  { key: 'ArrowRight', n: 600, wait: 45000, day: 13.75 },
  { key: 'End', n: 1, wait: 1500, day: 150 },
  { key: 'ArrowLeft', n: 600, wait: 45000, day: 137.5 },
];
const DATE_STEPS = DATE_OPS;
const ZOOM_TARGETS_M = [null, 1.495978707e8, 1.495978707e9, 1.495978707e10]; // default focus, 0.001, 0.01, 0.1 AU
const CLIP = { x: 480, y: 210, width: 480, height: 480 }; // CSS px; clear of the sidebar (<385) and HUD (>962)
const CENTRE_CSS = { x: VIEWPORT.width / 2 - CLIP.x, y: VIEWPORT.height / 2 - CLIP.y };

// ---------- in-page helpers ----------
async function store(page, fnBody, arg) {
  return page.evaluate(async ({ base, fnBody, arg }) => {
    const s = await import(`${base}/app/ui-store/store.ts`);
    return new Function('s', 'arg', fnBody)(s, arg);
  }, { base: BASE, fnBody, arg });
}
const selectBody = (page, bodyId) => store(page, 's.selectBody(arg); s.requestFocus();', bodyId);
const quietDisplay = (page) => store(page, 's.setStarfieldVisible(false); s.setBodyLabelsVisible(false);');

async function keys(page, key, count) {
  await page.evaluate(({ key, count }) => {
    for (let i = 0; i < count; i += 1) window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  }, { key, count });
}
async function wheelRatio(page, ratio) {
  if (Math.abs(ratio - 1) < 1e-12) return;
  await page.evaluate((dy) => {
    const canvas = document.querySelector('canvas');
    canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, clientX: 720, clientY: 450, bubbles: true, cancelable: true }));
  }, Math.log(ratio) / 0.0015);
}
const frames = (page, n = 3) => page.evaluate((n) => new Promise((res) => {
  let i = 0; const tick = () => { i += 1; if (i >= n) res(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}), n);
const hudText = (page) => page.evaluate(() => ({
  focus: document.querySelector('[data-testid="focus-readout-line"]')?.textContent,
  date: document.querySelector('[data-testid="date-hud"]')?.textContent?.split('\n')[0],
}));

// ---------- scene route (hook build only) ----------
async function sceneMeasure(page, bodyId) {
  return page.evaluate(async ({ base, bodyId }) => {
    const d = window.__asterDiag;
    const kep = await import(`${base}/core/propagators/keplerian.ts`);
    const s = d.read();
    const r = d.asteroidRenderer;
    const body = d.asteroidBodies.find((b) => b.bodyId === bodyId);
    const idx = d.asteroidBodies.indexOf(body);
    const el = body.elements;
    const out = { state: s, bodyId, mode: r.modeByBodyId.get(bodyId), focusedOrbitBodyId: r.focusedOrbitBodyId };
    const line = r.focusedOrbitLine;
    out.lineDrawn = !!line && line.visible;
    const W = d.renderer.domElement.clientWidth; const H = d.renderer.domElement.clientHeight;
    const anchor = line ? { x: -line.position.x, y: -line.position.y, z: -line.position.z } : null;
    const world = r.worldPositionByBodyId.get(bodyId); // drawn position relative to the anchor (float64)
    out.worldRelAnchorM = [world.x, world.y, world.z];
    out.anchorIsBody = Math.hypot(world.x, world.y, world.z);
    if (!anchor) return out;
    const P = { x: world.x + anchor.x, y: world.y + anchor.y, z: world.z + anchor.z }; // heliocentric drawn dot
    const heliocentricR = Math.hypot(P.x, P.y, P.z);
    out.heliocentricAu = heliocentricR / 149597870700;

    const segDist = (p, a, b) => {
      const abx = b.x - a.x, aby = b.y - a.y, abz = (b.z ?? 0) - (a.z ?? 0);
      const apx = p.x - a.x, apy = p.y - a.y, apz = (p.z ?? 0) - (a.z ?? 0);
      const len2 = abx * abx + aby * aby + abz * abz;
      const t = len2 > 0 ? Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / len2)) : 0;
      return Math.hypot(apx - t * abx, apy - t * aby, apz - t * abz);
    };

    // (1) dot -> analytic ellipse, kernel-sampled densely (cache per body)
    window.__diagDense = window.__diagDense || {};
    const DENSE = 65536;
    if (!window.__diagDense[bodyId]) window.__diagDense[bodyId] = kep.sampleOrbitEllipse(el, DENSE);
    const dense = window.__diagDense[bodyId];
    let best = Infinity; let bestJ = 0;
    for (let j = 0; j < DENSE; j += 1) {
      const q = dense[j]; const dd = (q.x - P.x) ** 2 + (q.y - P.y) ** 2 + (q.z - P.z) ** 2;
      if (dd < best) { best = dd; bestJ = j; }
    }
    out.dotToEllipseKm = Math.min(
      segDist(P, dense[(bestJ + DENSE - 1) % DENSE], dense[bestJ]),
      segDist(P, dense[bestJ], dense[(bestJ + 1) % DENSE]),
    ) / 1000;
    out.trueAnomalyDeg = dense[bestJ].trueAnomalyRad * 180 / Math.PI;
    // direct kernel check: the kernel's own position for the positions epoch
    const kp = kep.propagateKeplerianStateVectors(el, s.asteroidPositionsEpochTdbSeconds).positionM;
    out.dotToKernelPositionKm = Math.hypot(kp.x - P.x, kp.y - P.y, kp.z - P.z) / 1000;

    // (2) dot -> drawn polyline (Float32 vertices exactly as handed to the GPU)
    const arr = line.geometry.attributes.position.array;
    const nVert = arr.length / 3;
    out.segmentCount = nVert - 1;
    const V = (k) => ({ x: arr[k * 3], y: arr[k * 3 + 1], z: arr[k * 3 + 2] });
    let d3 = Infinity; let segK = 0;
    for (let k = 0; k < nVert - 1; k += 1) { const dd = segDist(P, V(k), V(k + 1)); if (dd < d3) { d3 = dd; segK = k; } }
    out.dotToPolylineKm = d3 / 1000;
    out.nearestSegment = segK;
    out.nearestSegmentLengthKm = Math.hypot(V(segK + 1).x - V(segK).x, V(segK + 1).y - V(segK).y, V(segK + 1).z - V(segK).z) / 1000;

    // screen projection, ideal (float64) and Float32-emulated
    const cam = d.camera; cam.updateMatrixWorld();
    const mvi = cam.matrixWorldInverse.elements; const pr = cam.projectionMatrix.elements;
    const near = cam.near; const far = cam.far;
    const toView = (h) => {
      const x = h.x - anchor.x, y = h.y - anchor.y, z = h.z - anchor.z;
      return { x: mvi[0] * x + mvi[4] * y + mvi[8] * z + mvi[12], y: mvi[1] * x + mvi[5] * y + mvi[9] * z + mvi[13], z: mvi[2] * x + mvi[6] * y + mvi[10] * z + mvi[14] };
    };
    const f = Math.fround;
    const mv32 = new d.THREE.Matrix4().multiplyMatrices(cam.matrixWorldInverse, line.matrixWorld).elements.map(f);
    const toView32 = (v) => ({
      x: f(f(f(f(mv32[0] * v.x) + f(mv32[4] * v.y)) + f(mv32[8] * v.z)) + mv32[12]),
      y: f(f(f(f(mv32[1] * v.x) + f(mv32[5] * v.y)) + f(mv32[9] * v.z)) + mv32[13]),
      z: f(f(f(f(mv32[2] * v.x) + f(mv32[6] * v.y)) + f(mv32[10] * v.z)) + mv32[14]),
    });
    const toScreen = (v) => {
      const cx = pr[0] * v.x + pr[8] * v.z, cy = pr[5] * v.y + pr[9] * v.z, cw = -v.z;
      return { x: (cx / cw + 1) / 2 * W, y: (1 - cy / cw) / 2 * H };
    };
    const clipSeg = (a, b) => { // keep the part with near <= -z <= far
      let A = a, B = b;
      const cut = (p, q, zc) => { const t = (zc - p.z) / (q.z - p.z); return { x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y), z: zc }; };
      for (const zc of [-near, -far]) {
        const inside = (p) => (zc === -near ? p.z <= zc : p.z >= zc);
        const ia = inside(A), ib = inside(B);
        if (!ia && !ib) return null;
        if (!ia) A = cut(A, B, zc); else if (!ib) B = cut(A, B, zc);
      }
      return [A, B];
    };
    const dotScreen = toScreen(toView(P));
    out.dotScreenCss = dotScreen;
    const measurePx = (viewOf) => {
      let bestPx = Infinity; let drawnSegs = 0; let inViewSegs = 0;
      for (let k = 0; k < nVert - 1; k += 1) {
        const c = clipSeg(viewOf(V(k)), viewOf(V(k + 1)));
        if (!c) continue;
        drawnSegs += 1;
        const a = toScreen(c[0]), b = toScreen(c[1]);
        if (Math.max(a.x, b.x) >= 0 && Math.min(a.x, b.x) <= W && Math.max(a.y, b.y) >= 0 && Math.min(a.y, b.y) <= H) inViewSegs += 1;
        const dd = segDist(dotScreen, a, b);
        if (dd < bestPx) bestPx = dd;
      }
      return { px: Number.isFinite(bestPx) ? bestPx : null, drawnSegs, inViewSegs };
    };
    out.ideal = measurePx((v) => toView(v));
    out.f32 = measurePx((v) => toView32(v));
    out.kmPerCssPx = (2 * s.orbitRadius * Math.tan(cam.fov * Math.PI / 360)) / H / 1000;
    out.float32UlpKm = (Math.fround(heliocentricR) === 0 ? 0 : (() => { const b = new Float32Array([heliocentricR]); const i = new Uint32Array(b.buffer); i[0] += 1; return b[0] - Math.fround(heliocentricR); })()) / 1000;
    out.apparentDiameterCssPx = 2 * Math.atan(body.estimatedRadiusM / s.orbitRadius) * (H / (cam.fov * Math.PI / 180));
    out.radiusM = body.estimatedRadiusM;

    // (3) drawn polyline -> analytic ellipse: worst sag over the whole orbit (once per body)
    window.__diagSag = window.__diagSag || {};
    if (!window.__diagSag[bodyId]) {
      const N = nVert - 1; let worst = 0; let worstNu = 0; let sum = 0;
      for (let j = 0; j < DENSE; j += 1) {
        const k = Math.min(N - 1, Math.floor(j * N / DENSE));
        const dd = segDist(dense[j], V(k), V(k + 1));
        sum += dd;
        if (dd > worst) { worst = dd; worstNu = dense[j].trueAnomalyRad; }
      }
      let vertexErr = 0;
      const samples = kep.sampleOrbitEllipse(el, N);
      for (let k = 0; k <= N; k += 1) vertexErr = Math.max(vertexErr, Math.hypot(samples[k].x - arr[k * 3], samples[k].y - arr[k * 3 + 1], samples[k].z - arr[k * 3 + 2]));
      window.__diagSag[bodyId] = {
        segmentCount: N, worstSagKm: worst / 1000, worstSagTrueAnomalyDeg: worstNu * 180 / Math.PI, meanSagKm: sum / DENSE / 1000,
        predictedCircleSagKm: el.aM * (1 - Math.cos(Math.PI / N)) / 1000,
        vertexFloat32ErrorKm: vertexErr / 1000,
        aAu: el.aM / 149597870700, e: el.e, iDeg: el.iRad * 180 / Math.PI,
      };
    }
    out.sag = window.__diagSag[bodyId];
    return out;
  }, { base: BASE, bodyId });
}

// ---------- pixel route ----------
function analysePixels(buf, expectedDotDiameterCss) {
  const png = PNG.sync.read(buf);
  const { width: w, height: h, data } = png;
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i += 1) lum[i] = Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  const cx = CENTRE_CSS.x * DSF, cy = CENTRE_CSS.y * DSF; // continuous device px
  const BRIGHT = 48;
  const bright = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) bright[i] = lum[i] >= BRIGHT ? 1 : 0;
  // "thin" pixels: bright, with few bright neighbours in a 7x7 window (a 1-2 px line gives <= 14, a point sprite far more)
  const thin = [];
  for (let y = 3; y < h - 3; y += 1) for (let x = 3; x < w - 3; x += 1) {
    if (!bright[y * w + x]) continue;
    let n = 0;
    for (let dy = -3; dy <= 3; dy += 1) for (let dx = -3; dx <= 3; dx += 1) n += bright[(y + dy) * w + x + dx];
    if (n <= 16) thin.push([x + 0.5, y + 0.5]);
  }
  // RANSAC straight lines (up to 3: a polygon kink can sit in the window)
  const lines = [];
  let pool = thin.slice();
  let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let pass = 0; pass < 3 && pool.length >= 80; pass += 1) {
    let bestIn = null; let bestLine = null;
    for (let it = 0; it < 400; it += 1) {
      const a = pool[Math.floor(rnd() * pool.length)], b = pool[Math.floor(rnd() * pool.length)];
      const dx = b[0] - a[0], dy = b[1] - a[1]; const len = Math.hypot(dx, dy);
      if (len < 40) continue;
      const nx = -dy / len, ny = dx / len; const c = -(nx * a[0] + ny * a[1]);
      let count = 0;
      for (const p of pool) if (Math.abs(nx * p[0] + ny * p[1] + c) <= 1.2) count += 1;
      if (!bestLine || count > bestIn) { bestIn = count; bestLine = { nx, ny, c }; }
    }
    if (!bestLine || bestIn < 80) break;
    const inl = pool.filter((p) => Math.abs(bestLine.nx * p[0] + bestLine.ny * p[1] + bestLine.c) <= 1.2);
    // least-squares refit (PCA)
    let mx = 0, my = 0; for (const p of inl) { mx += p[0]; my += p[1]; } mx /= inl.length; my /= inl.length;
    let sxx = 0, sxy = 0, syy = 0; for (const p of inl) { sxx += (p[0] - mx) ** 2; sxy += (p[0] - mx) * (p[1] - my); syy += (p[1] - my) ** 2; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy); const ux = Math.cos(th), uy = Math.sin(th);
    const nx = -uy, ny = ux; const c = -(nx * mx + ny * my);
    const ts = inl.map((p) => (p[0] - mx) * ux + (p[1] - my) * uy); const tMin = Math.min(...ts), tMax = Math.max(...ts);
    const span = tMax - tMin;
    if (span >= 150 && inl.length >= 0.35 * span) {
      const tC = (cx - mx) * ux + (cy - my) * uy; const perp = Math.abs(nx * cx + ny * cy + c);
      // distance from the centre to this drawn stretch (perpendicular if the foot falls on the stretch)
      const dist = tC >= tMin - 6 && tC <= tMax + 6 ? perp : Math.min(Math.hypot(perp, tC - tMin), Math.hypot(perp, tC - tMax));
      lines.push({ inliers: inl.length, spanDevicePx: span, distDevicePx: dist, angleDeg: th * 180 / Math.PI });
    }
    pool = pool.filter((p) => Math.abs(bestLine.nx * p[0] + bestLine.ny * p[1] + bestLine.c) > 1.2);
  }
  lines.sort((a, b) => a.distDevicePx - b.distDevicePx);
  // dot: bright, non-thin blob around the centre
  const rSearch = Math.max(6, expectedDotDiameterCss * DSF * 0.75 + 4);
  let sw = 0, sx = 0, sy = 0, n = 0;
  for (let y = Math.max(0, Math.floor(cy - rSearch)); y < Math.min(h, cy + rSearch); y += 1) {
    for (let x = Math.max(0, Math.floor(cx - rSearch)); x < Math.min(w, cx + rSearch); x += 1) {
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > rSearch || !bright[y * w + x]) continue;
      n += 1; sw += lum[y * w + x]; sx += lum[y * w + x] * (x + 0.5); sy += lum[y * w + x] * (y + 0.5);
    }
  }
  return {
    thinPixelCount: thin.length,
    lineFound: lines.length > 0,
    lineDistCssPx: lines.length ? lines[0].distDevicePx / DSF : null,
    lines: lines.map((l) => ({ ...l, distCssPx: l.distDevicePx / DSF })),
    centreBrightPixels: n,
    centreBlobOffsetCssPx: n > 0 ? Math.hypot(sx / sw - cx, sy / sw - cy) / DSF : null,
    centreBlobVector: n > 0 ? [(sx / sw - cx) / DSF, (sy / sw - cy) / DSF] : null,
  };
}

module.exports = { selectBody, quietDisplay, keys, wheelRatio, frames, hudText, sceneMeasure, analysePixels, store, BASE, CLIP, BODIES };

if (require.main === module) {
  (async () => {
    const hook = MODE === 'hook';
    const catalog = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'part-a-bodies.json'), 'utf8'));
    const { browser, page, consoleErrors } = await launch();
    await openPage(page, hook ? HOOK_URL : LOCAL_URL);
    await quietDisplay(page);
    const rows = [];
    const timing = [];
    const shotDir = path.join(OUT_DIR, 'shots', 'part-a');
    fs.mkdirSync(shotDir, { recursive: true });
    for (const [bodyId, why] of BODIES) {
      if (ONLY && !ONLY.some((o) => bodyId.includes(o))) continue;
      const meta = catalog[bodyId];
      const d0 = Math.max(20 * meta.radiusM, meta.radiusM + 5000);
      await keys(page, 'Home', 1);
      await selectBody(page, bodyId);
      await page.waitForTimeout(1100);
      for (let di = 0; di < DATE_STEPS.length; di += 1) {
        const t0 = Date.now();
        await keys(page, DATE_OPS[di].key, DATE_OPS[di].n);
        // wait for the propagation worker to catch up with the displayed date
        let caughtUpMs = null;
        if (hook) {
          for (let tries = 0; tries < 600; tries += 1) {
            const s = await page.evaluate(() => window.__asterDiag.read());
            if (s.asteroidPositionsEpochTdbSeconds === s.currentTdbSeconds && s.asteroidPendingWorkerRequestId < 0) { caughtUpMs = Date.now() - t0; break; }
            await page.waitForTimeout(100);
          }
          timing.push({ bodyId, dateIndex: di, scrubSteps: DATE_OPS[di].key.startsWith('Arrow') ? DATE_OPS[di].n : 0, workerCaughtUpMs: caughtUpMs });
        } else {
          await page.waitForTimeout(DATE_OPS[di].wait);
        }
        let current = d0;
        for (let zi = 0; zi < ZOOM_TARGETS_M.length; zi += 1) {
          const target = ZOOM_TARGETS_M[zi] ?? d0;
          await wheelRatio(page, target / current);
          current = target;
          await frames(page, 4);
          const row = { bodyId, why, dateIndex: di, day: DATE_OPS[di].day, zoomIndex: zi, targetCameraM: target, hud: await hudText(page) };
          if (hook) row.scene = await sceneMeasure(page, bodyId);
          const buf = await page.screenshot({ clip: CLIP });
          const expectedDiam = 2 * Math.atan(meta.radiusM / target) * (VIEWPORT.height / (Math.PI / 4));
          row.expectedDotDiameterCssPx = expectedDiam;
          row.pixel = analysePixels(buf, expectedDiam);
          rows.push(row);
          if (process.env.SAVE_SHOTS === '1' || (di === 2)) {
            fs.writeFileSync(path.join(shotDir, `${MODE}-${bodyId.replace(/[^\w]+/g, '_')}-d${di}-z${zi}.png`), buf);
          }
        }
        await wheelRatio(page, d0 / current);
        await frames(page, 2);
      }
      console.log(MODE, bodyId, 'done', rows.length);
    }
    writeJson(`part-a-${MODE}${ONLY ? '-subset' : ''}.json`, { mode: MODE, clip: CLIP, dateSteps: DATE_STEPS, zoomTargetsM: ZOOM_TARGETS_M, consoleErrors, timing, rows });
    await browser.close();
  })().catch((e) => { console.error(e); process.exit(1); });
}

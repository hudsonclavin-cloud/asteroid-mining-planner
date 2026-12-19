// Part B — the other asteroids cloud the view when one is selected.
// Throwaway (hooked) copy only, port 5174. Measures today's clutter and photographs four behaviours:
//   today | hide (all others hidden) | dim (others at 10 %) | near (only others within 0.1 AU of the selected body)
const { launch, openPage, writeJson, OUT_DIR, HOOK_URL, DSF } = require('./lib.cjs');
const { selectBody, keys, wheelRatio, frames, store } = require('./part-a.cjs');
const { PNG } = require('pngjs');
const path = require('path');
const fs = require('fs');

const AU = 149597870700;
const BODIES = ['asteroid-101955', 'asteroid-99942', 'asteroid-2020 FK3', 'asteroid-163693', 'asteroid-433', 'asteroid-3200'];
const SHOT_CLIP = { x: 420, y: 100, width: 900, height: 700 }; // CSS px, right of the sidebar; scene centre is (720,450)
const NEAR_M = 0.1 * AU;
const MODES = [['today', undefined], ['hide', 'hide'], ['dim', 'dim'], ['near', 'near']];

const sceneClutter = (page, bodyId) => page.evaluate(({ bodyId }) => {
  const d = window.__asterDiag; const r = d.asteroidRenderer; const cam = d.camera; const s = d.read();
  const W = d.renderer.domElement.clientWidth, H = d.renderer.domElement.clientHeight;
  const m = cam.matrixWorldInverse.elements, pm = cam.projectionMatrix.elements;
  const u = r.pointsMaterial.uniforms;
  const project = (x, y, z) => {
    const vz = m[2] * x + m[6] * y + m[10] * z + m[14]; const depth = -vz;
    if (depth < cam.near || depth > cam.far) return null;
    const vx = m[0] * x + m[4] * y + m[8] * z + m[12], vy = m[1] * x + m[5] * y + m[9] * z + m[13];
    return { x: (pm[0] * vx / depth + 1) / 2 * W, y: (1 - pm[5] * vy / depth) / 2 * H, depth };
  };
  const pos = r.pointPositions, sizes = r.pointSizes, n = r.pointsGeometry.drawRange.count;
  const pts = []; let within100 = 0, within50 = 0, onScreen = 0, inDepth = 0;
  for (let i = 0; i < n; i += 1) {
    const p = project(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    if (!p) continue;
    inDepth += 1;
    if (p.x < 0 || p.x > W || p.y < 0 || p.y > H) continue;
    onScreen += 1;
    const sizeCss = Math.min(u.uMaxPointSize.value, Math.max(u.uMinPointSize.value, sizes[i] * u.uScale.value / p.depth));
    pts.push([p.x, p.y, sizeCss / 2]);
    const dc = Math.hypot(p.x - W / 2, p.y - H / 2);
    if (dc <= 100) within100 += 1;
    if (dc <= 50) within50 += 1;
  }
  // geometric share of the selected orbit line covered by another body's sprite (1 CSS px samples)
  const line = r.focusedOrbitLine; let lineSamples = 0, covered = 0;
  if (line) {
    const a = line.geometry.attributes.position.array; const lp = line.position;
    const grid = new Map(); const CELL = 16;
    for (const p of pts) { const k = `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
    for (let k = 0; k < a.length / 3 - 1; k += 1) {
      const A = project(a[k * 3] + lp.x, a[k * 3 + 1] + lp.y, a[k * 3 + 2] + lp.z), B = project(a[k * 3 + 3] + lp.x, a[k * 3 + 4] + lp.y, a[k * 3 + 5] + lp.z);
      if (!A || !B) continue;
      const len = Math.hypot(B.x - A.x, B.y - A.y); const steps = Math.max(1, Math.ceil(len));
      for (let t = 0; t < steps; t += 1) {
        const x = A.x + (B.x - A.x) * t / steps, y = A.y + (B.y - A.y) * t / steps;
        if (x < 385 || x > W || y < 0 || y > H) continue; // visible canvas (not under the sidebar)
        lineSamples += 1;
        const gx = Math.floor(x / CELL), gy = Math.floor(y / CELL); let hit = false;
        for (let ox = -1; ox <= 1 && !hit; ox += 1) for (let oy = -1; oy <= 1 && !hit; oy += 1) {
          for (const p of grid.get(`${gx + ox},${gy + oy}`) || []) if (Math.hypot(p[0] - x, p[1] - y) <= p[2]) { hit = true; break; }
        }
        if (hit) covered += 1;
      }
    }
  }
  return {
    pointsDrawRange: n, pointsWithinNearFar: inDepth, pointsOnScreen: onScreen,
    othersWithin100Px: within100, othersWithin50Px: within50,
    lineSamplesOnScreen: lineSamples, lineSamplesUnderASprite: covered, lineShareUnderASprite: lineSamples ? covered / lineSamples : null,
    selectedMode: r.modeByBodyId.get(bodyId), orbitRadiusM: s.orbitRadius, farM: cam.far,
    selectedInPointsLayer: r.pointBodyIds.includes(bodyId),
  };
}, { bodyId });

function lineOverdrawByPixels(hideBuf, todayBuf) { // pixel route: line pixels (from 'hide') that change when the others are drawn
  const a = PNG.sync.read(hideBuf), b = PNG.sync.read(todayBuf);
  let linePx = 0, changed = 0;
  for (let i = 0; i < a.width * a.height; i += 1) {
    const la = Math.max(a.data[i * 4], a.data[i * 4 + 1], a.data[i * 4 + 2]);
    if (la < 48) continue;
    linePx += 1;
    const diff = Math.max(Math.abs(a.data[i * 4] - b.data[i * 4]), Math.abs(a.data[i * 4 + 1] - b.data[i * 4 + 1]), Math.abs(a.data[i * 4 + 2] - b.data[i * 4 + 2]));
    if (diff > 24) changed += 1;
  }
  return { litPixelsWithOthersHidden: linePx, changedWhenOthersDrawn: changed, share: linePx ? changed / linePx : null };
}
function litShare(buf) {
  const a = PNG.sync.read(buf); let lit = 0;
  for (let i = 0; i < a.width * a.height; i += 1) if (Math.max(a.data[i * 4], a.data[i * 4 + 1], a.data[i * 4 + 2]) >= 48) lit += 1;
  return lit / (a.width * a.height);
}

(async () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'part-a-bodies.json'), 'utf8'));
  const { browser, page } = await launch();
  await openPage(page, HOOK_URL);
  await store(page, 's.setStarfieldVisible(false);'); // stars off so that lit pixels are catalog points and the line; labels stay on as shipped
  const shotDir = path.join(OUT_DIR, 'shots', 'part-b'); fs.mkdirSync(shotDir, { recursive: true });
  await page.evaluate((m) => { globalThis.__asterDiagNearM = m; }, NEAR_M);
  const rows = [];
  for (const bodyId of BODIES) {
    const meta = catalog[bodyId];
    const d0 = Math.max(20 * meta.radiusM, meta.radiusM + 5000);
    const orbitView = Math.min(15 * AU, 5 * meta.elements.aM);
    await page.evaluate(() => { globalThis.__asterDiagOthers = undefined; });
    await keys(page, 'Home', 1);
    await selectBody(page, bodyId);
    await page.waitForTimeout(1200);
    const row = { bodyId, designation: meta.designation, zooms: [] };
    let current = d0;
    for (const [zoomName, target] of [['default-focus', d0], ['0.1au', 0.1 * AU], ['whole-orbit', orbitView]]) {
      await wheelRatio(page, target / current); current = target; await frames(page, 4);
      const z = { zoomName, targetCameraM: target, scene: await sceneClutter(page, bodyId), modes: {} };
      const bufs = {};
      for (const [modeName, value] of MODES) {
        await page.evaluate((v) => { globalThis.__asterDiagOthers = v; }, value);
        await frames(page, 4);
        const counts = await page.evaluate(() => { const r = window.__asterDiag.asteroidRenderer; return { pointsDrawRange: r.pointsGeometry.drawRange.count }; });
        const buf = await page.screenshot({ clip: SHOT_CLIP });
        bufs[modeName] = buf;
        z.modes[modeName] = { pointsDrawn: counts.pointsDrawRange, hiddenByMock: z.scene.pointsDrawRange - counts.pointsDrawRange, litPixelShare: litShare(buf) };
        if (zoomName !== 'default-focus') {
          z.modes[modeName].shot = `${bodyId.replace(/[^\w]+/g, '_')}-${zoomName}-${modeName}.png`;
          if (zoomName === 'whole-orbit' || bodyId === 'asteroid-101955') fs.writeFileSync(path.join(shotDir, z.modes[modeName].shot), buf);
          else delete z.modes[modeName].shot;
        }
      }
      await page.evaluate(() => { globalThis.__asterDiagOthers = undefined; });
      z.pixelLineOverdraw = lineOverdrawByPixels(bufs.hide, bufs.today);
      row.zooms.push(z);
      console.log(bodyId, zoomName, 'within100', z.scene.othersWithin100Px, 'onScreen', z.scene.pointsOnScreen, 'inDepth', z.scene.pointsWithinNearFar, 'lineShare scene', z.scene.lineShareUnderASprite?.toFixed(3), 'pixel', z.pixelLineOverdraw.share?.toFixed(3), 'nearKept', z.modes.near.pointsDrawn);
    }
    await wheelRatio(page, d0 / current);
    rows.push(row);
  }
  writeJson('part-b-clutter.json', { clip: SHOT_CLIP, nearRadiusAu: NEAR_M / AU, rows });
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

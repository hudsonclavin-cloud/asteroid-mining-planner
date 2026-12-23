// Part C — "super spread out": real distribution or drawing artifact?
// Offline analysis of the dump written by catalog-dump.cjs (hook build, default LIVE date, default view).
//   node part-c.cjs <dump.json>
const fs = require('fs');
const { writeJson, pct } = require('./lib.cjs');

const AU = 149597870700;
const OBLIQUITY = 84381.448 / 3600 * Math.PI / 180; // IAU 1976 J2000 mean obliquity (analysis only)
const dump = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const bodies = dump.bodies;
const PCTS = [1, 5, 25, 50, 75, 95, 99];

const r = (p) => Math.hypot(p[0], p[1], p[2]) / AU;
const zEcl = (p) => (-p[1] * Math.sin(OBLIQUITY) + p[2] * Math.cos(OBLIQUITY)) / AU;
function dist(values) {
  const v = values.slice().sort((a, b) => a - b);
  const o = { n: v.length, min: v[0] };
  for (const p of PCTS) o[`p${p}`] = pct(v, p);
  o.max = v[v.length - 1];
  return o;
}

const withKernel = bodies.filter((b) => b.kernel);
const drawnAll = bodies.filter((b) => b.drawn);
const out = {
  source: 'hook build, default view on load (LIVE clock)',
  state: dump.state, viewport: dump.viewport, pointUniforms: dump.pointUniforms,
  counts: {
    catalog: bodies.length, elliptic: bodies.filter((b) => b.elliptic).length,
    drawnAsPoints: drawnAll.length, pointsDrawRange: dump.pointsDrawn,
    orbitBatchBodies: dump.orbitBatch.bodies,
    byClass: bodies.reduce((m, b) => { m[b.cls] = (m[b.cls] || 0) + 1; return m; }, {}),
  },
  kernel: {
    heliocentricDistanceAu: dist(withKernel.map((b) => r(b.kernel))),
    absHeightAboveEclipticAu: dist(withKernel.map((b) => Math.abs(zEcl(b.kernel)))),
    signedHeightAboveEclipticAu: dist(withKernel.map((b) => zEcl(b.kernel))),
  },
  scene: {
    heliocentricDistanceAu: dist(drawnAll.map((b) => r(b.drawn))),
    absHeightAboveEclipticAu: dist(drawnAll.map((b) => Math.abs(zEcl(b.drawn)))),
    signedHeightAboveEclipticAu: dist(drawnAll.map((b) => zEcl(b.drawn))),
  },
};

// drawn vs kernel, body by body
const mismatches = [];
let worstRel = 0;
const relErrors = [];
for (const b of bodies) {
  if (!b.drawn) { mismatches.push({ bodyId: b.bodyId, cause: `not in the points layer (mode ${b.mode})` }); continue; }
  if (!b.kernel) {
    const sameAsAnchorState = Math.hypot(b.drawn[0] - b.anchorState[0], b.drawn[1] - b.anchorState[1], b.drawn[2] - b.anchorState[2]) / Math.hypot(...b.anchorState);
    mismatches.push({
      bodyId: b.bodyId, designation: b.designation, aAu: b.aM / AU, e: b.e,
      cause: 'not elliptic: the kernel refuses it, the page draws the catalog anchor-state position, which never moves',
      drawnVsAnchorStateRel: sameAsAnchorState, drawnAu: r(b.drawn),
    });
    continue;
  }
  const rel = Math.hypot(b.drawn[0] - b.kernel[0], b.drawn[1] - b.kernel[1], b.drawn[2] - b.kernel[2]) / Math.hypot(...b.kernel);
  relErrors.push(rel);
  if (rel > worstRel) worstRel = rel;
  if (rel > 1e-5) mismatches.push({ bodyId: b.bodyId, designation: b.designation, rel, cause: 'UNEXPLAINED' });
}
out.drawnVsKernel = {
  comparedBodies: relErrors.length, relativeError: dist(relErrors), threshold: 1e-5,
  float32Epsilon: 2 ** -24, bodiesOverThresholdOrNotComparable: mismatches,
};

// 20 farthest drawn bodies
out.farthest20 = drawnAll.slice().sort((p, q) => r(q.drawn) - r(p.drawn)).slice(0, 20).map((b) => ({
  bodyId: b.bodyId, designation: b.designation, name: b.name, cls: b.cls,
  drawnAu: +r(b.drawn).toFixed(3), heightAboveEclipticAu: +zEcl(b.drawn).toFixed(3),
  aAu: +(b.aM / AU).toFixed(3), e: +b.e.toFixed(4), iDeg: +(b.iRad * 180 / Math.PI).toFixed(2),
  aphelionAu: b.elliptic ? +((b.aM / AU) * (1 + b.e)).toFixed(2) : null,
  perihelionAu: +(Math.abs(b.aM) / AU * Math.abs(1 - b.e)).toFixed(3),
  elliptic: b.elliptic,
  verdict: !b.elliptic
    ? 'unpropagated: drawn at the catalog anchor position'
    : (Number.isFinite(r(b.drawn)) && r(b.drawn) <= (b.aM / AU) * (1 + b.e) * (1 + 1e-6) && r(b.drawn) >= (b.aM / AU) * (1 - b.e) * (1 - 1e-6)
      ? 'real orbit: drawn radius lies between perihelion and aphelion and matches the kernel'
      : 'CHECK'),
}));
out.nonFinite = bodies.filter((b) => b.drawn && !b.drawn.every(Number.isFinite)).map((b) => b.bodyId);
out.atOrigin = drawnAll.filter((b) => r(b.drawn) < 0.01).map((b) => b.bodyId);

// scale and default framing
const s = dump.state;
const fovRad = s.fov * Math.PI / 180;
const W = dump.viewport.w, H = dump.viewport.h;
const camDistAu = s.orbitRadius / AU;
const viewHeightAu = 2 * camDistAu * Math.tan(fovRad / 2);
const pxPerAu = H / viewHeightAu;
const SIDEBAR_CSS = 385;
const discPx = 1.5 * pxPerAu;
const shares = {};
for (const lim of [1.5, 2.5, 5, 10]) shares[`within${lim}Au`] = drawnAll.filter((b) => r(b.drawn) <= lim).length / drawnAll.length;
out.framing = {
  sceneUnit: '1 unit = 1 m (positions heliocentric ICRF, rebased to the focus anchor each frame)',
  defaultCameraDistanceAu: camDistAu, fovDeg: s.fov, viewHeightAuAtFocusPlane: viewHeightAu, viewWidthAuAtFocusPlane: viewHeightAu * W / H,
  cssPxPerAu: pxPerAu,
  discOf1p5AuRadiusCssPx: discPx,
  discAreaShareOfCanvas: Math.PI * discPx * discPx / (W * H),
  discAreaShareOfCanvasNotUnderSidebar: Math.PI * discPx * discPx / ((W - SIDEBAR_CSS) * H),
  discDiameterShareOfViewHeight: 2 * discPx / H,
  shareOfBodies: shares,
  note: 'top-down view along the ecliptic pole, so on-screen radius ~ in-plane heliocentric distance',
};
out.pointSize = {
  rule: 'gl_PointSize = clamp(aSize * uScale / depth, uMin, uMax) * uPixelRatio ; aSize = max(1, log10(radiusM + 10))',
  aSize: dist(drawnAll.map((b) => b.pointSizeAttr)),
  cssPxAtDefaultView: dist(drawnAll.map((b) => Math.min(dump.pointUniforms.uMaxPointSize, Math.max(dump.pointUniforms.uMinPointSize, b.pointSizeAttr * dump.pointUniforms.uScale / s.orbitRadius)))),
  radiusM: dist(bodies.map((b) => b.radiusM)),
  distinctColors: [...new Set(drawnAll.map((b) => b.color.map((c) => c.toFixed(3)).join(',')))].length,
  colorCounts: drawnAll.reduce((m, b) => { const k = b.color.map((c) => Math.round(c * 255)).join(','); m[k] = (m[k] || 0) + 1; return m; }, {}),
};
writeJson('part-c-distribution.json', out);
console.log(JSON.stringify({ kernel: out.kernel, scene: out.scene, drawnVsKernel: { ...out.drawnVsKernel, bodiesOverThresholdOrNotComparable: mismatches.length }, framing: out.framing, pointSize: out.pointSize }, null, 1));
console.log(mismatches.slice(0, 5));
for (const f of out.farthest20) console.log([f.designation, f.cls, f.drawnAu, f.aAu, f.e, f.iDeg, f.aphelionAu, f.verdict].join(' | '));

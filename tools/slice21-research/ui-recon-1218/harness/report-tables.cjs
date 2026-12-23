// Fills the <!--TABLE:name--> placeholders in REPORT.md from the measurement files, so no number is retyped.
const fs = require('fs');
const path = require('path');
const { OUT_DIR } = require('./lib.cjs');
const read = (n) => (fs.existsSync(path.join(OUT_DIR, n)) ? JSON.parse(fs.readFileSync(path.join(OUT_DIR, n), 'utf8')) : null);
const n0 = (v) => Math.round(v).toLocaleString('en-US');
const tables = {};

const a = read('part-a-summary.json');
if (a) {
  const rows = ['| Body | a (AU) | e | Chords N | Worst sag, line to ellipse (km) | a(1-cos(pi/N)) (km) | Body to its line, 5 dates (km) | px at 0.001 AU | px at 0.01 AU | px at 0.1 AU | Body to kernel position (km) |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const [id, b] of Object.entries(a.bodies)) {
    const z = (name) => `${n0(b.offsetCssPxByZoom[name].min)} to ${n0(b.offsetCssPxByZoom[name].max)}`;
    rows.push(`| ${id.replace('asteroid-', '')} (${b.why}) | ${b.aAu.toFixed(3)} | ${b.e.toFixed(3)} | ${b.segments} | ${n0(b.worstSagKm)} | ${n0(b.predictedCircleSagKm)} | ${n0(b.dotToPolylineKm.min)} to ${n0(b.dotToPolylineKm.max)} | ${z('0.001 AU')} | ${z('0.01 AU')} | ${z('0.1 AU')} | ${b.dotToKernelKmMax} |`);
  }
  tables.partA = rows.join('\n');
  const f = ['| Body | Float32 step at the body (km) | Worst vertex rounding (km) | Worst sag (km) | Sag / rounding |', '|---|---|---|---|---|'];
  for (const [id, b] of Object.entries(a.bodies)) f.push(`| ${id.replace('asteroid-', '')} | ${b.float32UlpKmAtBody.max.toFixed(1)} | ${b.vertexFloat32ErrorKm.toFixed(1)} | ${n0(b.worstSagKm)} | ${n0(b.worstSagKm / b.vertexFloat32ErrorKm)} |`);
  tables.partAFloat = f.join('\n');
}
const c = read('part-a-controls.json');
if (c) {
  const k = ['| Shift applied (km) | Expected (px) | Scene route (px) | Pixel route (px) | Routes differ (px) |', '|---|---|---|---|---|'];
  for (const x of c.knownBad.cases) k.push(`| ${x.shiftKm} | ${x.expectedCssPx.toFixed(2)} | ${x.sceneRouteCssPx.toFixed(2)} | ${x.pixelRouteCssPx.toFixed(2)} | ${x.routesDifferCssPx.toFixed(2)} |`);
  tables.knownBad = k.join('\n');
  const s = ['| Camera distance (km) | Far plane (km) | Catalog points between near and far | Of those, inside the view |', '|---|---|---|---|'];
  for (const x of c.zoomSweep) s.push(`| ${n0(x.orbitRadius / 1000)} | ${n0(x.far / 1000)} | ${n0(x.inDepth)} of ${n0(x.pointsDrawRange)} | ${n0(x.inFrustum)} |`);
  tables.zoomSweep = s.join('\n');
}
const b = read('part-b-clutter.json');
if (b) {
  const r = ['| Selected body | Zoom | Camera | Others between near and far | Others on screen | Others within 100 px | Line samples under another body\'s sprite | Kept by the 0.1 AU mock |', '|---|---|---|---|---|---|---|---|'];
  for (const row of b.rows) for (const z of row.zooms) {
    r.push(`| ${row.designation} | ${z.zoomName} | ${z.targetCameraM > 1e10 ? (z.targetCameraM / 149597870700).toFixed(2) + ' AU' : n0(z.targetCameraM / 1000) + ' km'} | ${n0(z.scene.pointsWithinNearFar)} | ${n0(z.scene.pointsOnScreen)} | ${n0(z.scene.othersWithin100Px)} | ${z.scene.lineShareUnderASprite === null ? 'line not in view' : (100 * z.scene.lineShareUnderASprite).toFixed(1) + ' %'} | ${n0(z.modes.near.pointsDrawn)} |`);
  }
  tables.partB = r.join('\n');
}
const d = read('part-c-distribution.json');
if (d) {
  const P = ['p1', 'p5', 'p25', 'p50', 'p75', 'p95', 'p99', 'max'];
  const line = (label, o) => `| ${label} | ${P.map((p) => o[p].toFixed(3)).join(' | ')} |`;
  tables.partC = ['| Quantity (AU) | p1 | p5 | p25 | p50 | p75 | p95 | p99 | max |', '|---|---|---|---|---|---|---|---|---|',
    line('Heliocentric distance, kernel', d.kernel.heliocentricDistanceAu), line('Heliocentric distance, as drawn', d.scene.heliocentricDistanceAu),
    line('Height above ecliptic (absolute), kernel', d.kernel.absHeightAboveEclipticAu), line('Height above ecliptic (absolute), as drawn', d.scene.absHeightAboveEclipticAu)].join('\n');
  const o = ['| Designation | Class | Drawn at (AU) | a (AU) | e | i (deg) | Aphelion (AU) | Verdict |', '|---|---|---|---|---|---|---|---|'];
  for (const x of d.farthest20) o.push(`| ${x.designation} | ${x.cls} | ${x.drawnAu} | ${x.aAu} | ${x.e} | ${x.iDeg} | ${x.aphelionAu ?? 'none (hyperbolic)'} | ${x.verdict} |`);
  tables.partCOutliers = o.join('\n');
}

const file = path.join(OUT_DIR, 'REPORT.md');
let text = fs.readFileSync(file, 'utf8');
for (const [name, body] of Object.entries(tables)) {
  const re = new RegExp(`<!--TABLE:${name}-->[\\s\\S]*?<!--/TABLE:${name}-->`);
  if (re.test(text)) text = text.replace(re, () => `<!--TABLE:${name}-->\n${body}\n<!--/TABLE:${name}-->`);
}
fs.writeFileSync(file, text.replace(/\r\n/g, '\n'), 'utf8');
console.log('filled', Object.keys(tables).join(', '));

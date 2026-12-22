// Part A — tables from part-a-hook.json (scene + pixel routes) and part-a-local.json (pixel route, unmodified build).
const fs = require('fs');
const path = require('path');
const { OUT_DIR, writeJson, summarize } = require('./lib.cjs');

const hook = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'part-a-hook.json'), 'utf8'));
const localFile = path.join(OUT_DIR, 'part-a-local.json');
const local = fs.existsSync(localFile) ? JSON.parse(fs.readFileSync(localFile, 'utf8')) : null;
const key = (r) => `${r.bodyId}|${r.dateIndex}|${r.zoomIndex}`;
const localBy = new Map((local ? local.rows : []).map((r) => [key(r), r]));
const ZOOM = ['default focus', '0.001 AU', '0.01 AU', '0.1 AU'];
const f = (v, d = 2) => (v === null || v === undefined || !Number.isFinite(v) ? '' : v.toFixed(d));

function outcome(r) {
  const s = r.scene;
  if (!s.lineDrawn) return 'no line drawn';
  const dotVisible = s.apparentDiameterCssPx >= 1;
  const lineInView = s.ideal.inViewSegs > 0;
  if (!lineInView && dotVisible) return 'dot drawn, line outside the view';
  if (!lineInView) return 'neither visible (dot sub-pixel, line outside the view)';
  if (!dotVisible) return 'line drawn, dot absent (sub-pixel)';
  return 'measured (dot and line both visible)';
}

const lines = [['body', 'why', 'a_AU', 'e', 'segments', 'day', 'zoom', 'camera_km', 'km_per_css_px', 'true_anomaly_deg',
  'dot_to_ellipse_km', 'dot_to_kernel_km', 'dot_to_polyline_km', 'scene_px_float64', 'scene_px_float32', 'pixel_px_hook', 'pixel_px_unmodified',
  'routes_differ_px', 'dot_diameter_css_px', 'dot_mode', 'outcome', 'dot_offset_from_canvas_centre_px', 'worst_sag_km', 'predicted_circle_sag_km'].join('\t')];
const perBody = {};
const routeDiffs = []; const buildDiffs = []; const routeDisagreements = [];
for (const r of hook.rows) {
  const s = r.scene; const lr = localBy.get(key(r));
  const pixHook = r.pixel.lineFound ? r.pixel.lineDistCssPx : null;
  const pixLocal = lr && lr.pixel.lineFound ? lr.pixel.lineDistCssPx : null;
  // the pixel route only sees the 480 px clip: compare where the predicted offset is inside it
  const comparable = pixHook !== null && s.ideal.px !== null && s.ideal.px < 220;
  const diff = comparable ? Math.abs(pixHook - s.ideal.px) : null;
  if (comparable) {
    routeDiffs.push(diff);
    if (diff > 2 && diff > 0.01 * s.ideal.px) routeDisagreements.push({ bodyId: r.bodyId, day: r.day, zoom: ZOOM[r.zoomIndex], scenePx: s.ideal.px, pixelPx: pixHook });
  }
  if (pixHook !== null && pixLocal !== null && s.ideal.px < 220) buildDiffs.push(Math.abs(pixHook - pixLocal));
  const centreOff = Math.hypot(s.dotScreenCss.x - 720, s.dotScreenCss.y - 450);
  lines.push([s.sag ? r.bodyId.replace('asteroid-', '') : r.bodyId, r.why, f(s.sag.aAu, 3), f(s.sag.e, 4), s.segmentCount, r.day, ZOOM[r.zoomIndex],
    f(s.state.orbitRadius / 1000, 1), s.kmPerCssPx.toExponential(3), f(s.trueAnomalyDeg, 1),
    s.dotToEllipseKm.toExponential(2), s.dotToKernelPositionKm.toExponential(2), f(s.dotToPolylineKm, 1), f(s.ideal.px), f(s.f32.px), f(pixHook), f(pixLocal),
    f(diff, 3), f(s.apparentDiameterCssPx, 2), s.mode, outcome(r), centreOff.toExponential(1), f(s.sag.worstSagKm, 0), f(s.sag.predictedCircleSagKm, 0)].join('\t'));
  const b = perBody[r.bodyId] || (perBody[r.bodyId] = { why: r.why, sag: s.sag, radiusM: s.radiusM, rows: [] });
  b.rows.push({ day: r.day, zoom: r.zoomIndex, polyKm: s.dotToPolylineKm, px: s.ideal.px, ellipseKm: s.dotToEllipseKm, kernelKm: s.dotToKernelPositionKm, outcome: outcome(r), ulpKm: s.float32UlpKm, centreOff, helioAu: s.heliocentricAu, f32Diff: s.f32.px !== null && s.ideal.px !== null ? Math.abs(s.f32.px - s.ideal.px) : null, lag: s.state.currentTdbSeconds - s.state.asteroidPositionsEpochTdbSeconds });
}
fs.writeFileSync(path.join(OUT_DIR, 'part-a-table.tsv'), lines.join('\n') + '\n', 'utf8');

const summary = { bodies: {}, zoomNames: ZOOM };
for (const [bodyId, b] of Object.entries(perBody)) {
  const byDay = b.rows.filter((x) => x.zoom === 0);
  const pxByZoom = {};
  for (let z = 0; z < 4; z += 1) pxByZoom[ZOOM[z]] = summarize(b.rows.filter((x) => x.zoom === z).map((x) => x.px));
  const outcomes = {}; for (const x of b.rows) outcomes[x.outcome] = (outcomes[x.outcome] || 0) + 1;
  summary.bodies[bodyId] = {
    why: b.why, aAu: b.sag.aAu, e: b.sag.e, iDeg: b.sag.iDeg, radiusM: b.radiusM, segments: b.sag.segmentCount,
    worstSagKm: b.sag.worstSagKm, meanSagKm: b.sag.meanSagKm, predictedCircleSagKm: b.sag.predictedCircleSagKm, worstSagTrueAnomalyDeg: b.sag.worstSagTrueAnomalyDeg,
    vertexFloat32ErrorKm: b.sag.vertexFloat32ErrorKm,
    dotToPolylineKm: summarize(byDay.map((x) => x.polyKm)), dotToPolylineKmByDay: Object.fromEntries(byDay.map((x) => [x.day, x.polyKm])),
    dotToEllipseKmMax: Math.max(...b.rows.map((x) => x.ellipseKm)), dotToKernelKmMax: Math.max(...b.rows.map((x) => x.kernelKm)),
    offsetCssPxByZoom: pxByZoom, outcomes,
    float32UlpKmAtBody: summarize(byDay.map((x) => x.ulpKm)), float32VsFloat64PxMax: Math.max(...b.rows.map((x) => x.f32Diff ?? 0)),
    dotOffsetFromCanvasCentrePxMax: Math.max(...b.rows.map((x) => x.centreOff)), pausedLagSecondsMax: Math.max(...b.rows.map((x) => Math.abs(x.lag))),
  };
}
summary.routeAgreement = {
  comparableSamples: routeDiffs.length, pixelMinusSceneCssPx: summarize(routeDiffs), disagreementsOver2pxAnd1pct: routeDisagreements,
  hookVsUnmodifiedPixelSamples: buildDiffs.length, hookVsUnmodifiedCssPx: summarize(buildDiffs),
};
summary.workerCatchUp = hook.timing.filter((t) => t.scrubSteps > 0).reduce((m, t) => { (m[t.scrubSteps] = m[t.scrubSteps] || []).push(t.workerCaughtUpMs); return m; }, {});
for (const k of Object.keys(summary.workerCatchUp)) summary.workerCatchUp[k] = summarize(summary.workerCatchUp[k]);
writeJson('part-a-summary.json', summary);

for (const [id, b] of Object.entries(summary.bodies)) {
  console.log([id.replace('asteroid-', ''), `a=${f(b.aAu, 2)}`, `e=${f(b.e, 3)}`, `N=${b.segments}`, `worstSag=${f(b.worstSagKm, 0)}`, `pred=${f(b.predictedCircleSagKm, 0)}`,
    `poly km ${f(b.dotToPolylineKm.min, 0)}..${f(b.dotToPolylineKm.max, 0)}`, `ell<=${b.dotToEllipseKmMax.toExponential(1)}`, `kern<=${b.dotToKernelKmMax.toExponential(1)}`,
    `px ${ZOOM.map((z) => `${f(b.offsetCssPxByZoom[z].min, 0)}-${f(b.offsetCssPxByZoom[z].max, 0)}`).join(' | ')}`, `f32d=${f(b.float32VsFloat64PxMax, 2)}`, `ctr=${b.dotOffsetFromCanvasCentrePxMax.toExponential(1)}`, JSON.stringify(b.outcomes)].join('  '));
}
console.log(JSON.stringify(summary.routeAgreement)); console.log(JSON.stringify(summary.workerCatchUp));

// Scene route, hook build: dump every body's elements, the position the scene draws, and the
// position Aster's own kernel computes for the same epoch. Feeds body selection (Part A) and Part C.
// Full dump goes to the path in argv[2] (outside the repository: it is ~10 MB); the committed
// outputs are the summaries written by part-c.cjs.
const { launch, openPage, HOOK_URL } = require('./lib.cjs');
const fs = require('fs');

(async () => {
  const outFile = process.argv[2];
  if (!outFile) throw new Error('usage: catalog-dump.cjs <full-dump-path-outside-repo>');
  const { browser, page } = await launch();
  await openPage(page, HOOK_URL);
  await page.waitForTimeout(1500);
  const dump = await page.evaluate(async () => {
    const d = window.__asterDiag;
    const kep = await import('/asteroid-mining-planner/src/v2/core/propagators/keplerian.ts');
    const state = d.read();
    const r = d.asteroidRenderer;
    const epoch = state.asteroidPositionsEpochTdbSeconds;
    const canonical = d.canonical();
    // what the GPU is handed: Float32 positions of the points layer, relative to the anchor
    const pointIds = r.pointBodyIds;
    const pointIndexById = new Map(pointIds.map((id, i) => [id, i]));
    const pos = r.pointPositions;
    const sizes = r.pointSizes;
    const colors = r.pointColors;
    const anchor = r.orbitBatch.lineSegments.position; // = -anchor
    const bodies = d.asteroidBodies.map((b, i) => {
      const e = b.elements;
      const elliptic = Number.isFinite(e.aM) && e.aM > 0 && Number.isFinite(e.e) && e.e >= 0 && e.e < 1;
      let kernel = null;
      let kernelError = null;
      if (elliptic) {
        try {
          const p = kep.propagateKeplerianStateVectors(e, epoch).positionM;
          kernel = [p.x, p.y, p.z];
        } catch (err) { kernelError = String(err); }
      }
      const pi = pointIndexById.get(b.bodyId);
      const drawn = pi === undefined ? null : [pos[pi * 3] - anchor.x, pos[pi * 3 + 1] - anchor.y, pos[pi * 3 + 2] - anchor.z];
      return {
        i, bodyId: b.bodyId, designation: b.designation, name: b.name, cls: b.class, H: b.H,
        radiusM: b.estimatedRadiusM, curated: b.isCuratedNea, hasOrbitLine: b.hasOrbitLine,
        eccentricityBand: b.eccentricityBand, elementsFrame: b.elementsFrame,
        aM: e.aM, e: e.e, iRad: e.iRad, omRad: e.omRad, wRad: e.wRad, maRad: e.maRad, epochTdbSeconds: e.epochTdbSeconds,
        elliptic, kernel, kernelError,
        canonical: [canonical[i].x, canonical[i].y, canonical[i].z],
        anchorState: [b.anchorState.positionM.x, b.anchorState.positionM.y, b.anchorState.positionM.z],
        mode: r.modeByBodyId.get(b.bodyId),
        drawn,
        pointSizeAttr: pi === undefined ? null : sizes[pi],
        color: pi === undefined ? null : [colors[pi * 3], colors[pi * 3 + 1], colors[pi * 3 + 2]],
      };
    });
    const m = r.pointsMaterial;
    return {
      state,
      viewport: { w: d.renderer.domElement.clientWidth, h: d.renderer.domElement.clientHeight, pixelRatio: d.renderer.getPixelRatio() },
      pointUniforms: Object.fromEntries(Object.entries(m.uniforms).map(([k, v]) => [k, v.value])),
      pointBlending: m.blending, pointsDrawn: r.pointsGeometry.drawRange.count,
      orbitBatch: { bodies: r.orbitBatch.rangesByBodyId.size, vertices: r.orbitBatch.geometry.attributes.position.count, opacity: r.orbitBatch.material.opacity },
      cameraPosition: d.camera.position.toArray(),
      bodies,
    };
  });
  fs.writeFileSync(outFile, JSON.stringify(dump), 'utf8');
  const b = dump.bodies;
  const AU = 149597870700;
  const find = (q) => b.filter((x) => `${x.designation} ${x.name} ${x.bodyId}`.toLowerCase().includes(q)).map((x) => `${x.bodyId}|${x.designation}|${x.name}|${x.cls}`);
  console.log('bodies', b.length, 'elliptic', b.filter((x) => x.elliptic).length, 'pointsDrawn', dump.pointsDrawn, 'orbitBatch', JSON.stringify(dump.orbitBatch));
  console.log('state', JSON.stringify(dump.state));
  console.log('uniforms', JSON.stringify(dump.pointUniforms), 'viewport', JSON.stringify(dump.viewport));
  const classes = {}; for (const x of b) classes[x.cls] = (classes[x.cls] || 0) + 1; console.log('classes', JSON.stringify(classes));
  console.log('bennu', find('bennu'), 'apophis', find('apophis'), 'fk3', find('2020 fk3'));
  const top = (key, n, f = (x) => x[key]) => b.filter((x) => x.elliptic).sort((p, q) => f(q) - f(p)).slice(0, n).map((x) => `${x.designation}|${x.cls}|a=${(x.aM / AU).toFixed(3)}|e=${x.e.toFixed(4)}|i=${(x.iRad * 180 / Math.PI).toFixed(1)}|orbitLine=${x.hasOrbitLine}`);
  console.log('top e', top('e', 4)); console.log('top i', top('iRad', 4)); console.log('top a', top('aM', 4));
  console.log('atira', b.filter((x) => /ati|ieo/i.test(x.cls)).slice(0, 5).map((x) => `${x.designation}|${x.cls}|a=${(x.aM / AU).toFixed(3)}|e=${x.e.toFixed(3)}`));
  console.log('non-elliptic', b.filter((x) => !x.elliptic).slice(0, 10).map((x) => `${x.designation}|a=${x.aM}|e=${x.e}`));
  console.log('frames', JSON.stringify([...new Set(b.map((x) => x.elementsFrame))]), 'hasOrbitLine', b.filter((x) => x.hasOrbitLine).length, 'curated', b.filter((x) => x.curated).length);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

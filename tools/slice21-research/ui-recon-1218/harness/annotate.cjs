// Annotated worst-case screenshots for Part A, taken on the UNMODIFIED build (port 5173) exactly as
// shipped (stars and labels on). The annotation is drawn afterwards over the PNG; the page is untouched.
//   node annotate.cjs            (cases are read from part-a-worst-cases.json)
const { launch, openPage, OUT_DIR, LOCAL_URL, VIEWPORT, DSF } = require('./lib.cjs');
const { selectBody, keys, wheelRatio, frames, hudText } = require('./part-a.cjs');
const path = require('path');
const fs = require('fs');

(async () => {
  const cases = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'part-a-worst-cases.json'), 'utf8'));
  const catalog = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'part-a-bodies.json'), 'utf8'));
  const { browser, context, page } = await launch();
  await openPage(page, LOCAL_URL);
  const shotDir = path.join(OUT_DIR, 'shots');
  for (const c of cases) {
    const meta = catalog[c.bodyId];
    const d0 = Math.max(20 * meta.radiusM, meta.radiusM + 5000);
    for (const op of c.dateOps) await keys(page, op.key, op.n);
    await selectBody(page, c.bodyId);
    await page.waitForTimeout(c.waitMs || 1500);
    await wheelRatio(page, c.targetCameraM / d0);
    await frames(page, 6);
    const hud = await hudText(page);
    const raw = await page.screenshot();
    // overlay page
    const overlay = await context.newPage();
    const cx = VIEWPORT.width / 2, cy = VIEWPORT.height / 2;
    const ang = (c.offsetDirectionDeg ?? -90) * Math.PI / 180;
    const ex = cx + Math.cos(ang) * c.offsetCssPx, ey = cy + Math.sin(ang) * c.offsetCssPx;
    const html = `<html><body style="margin:0;background:#000">
      <img src="data:image/png;base64,${raw.toString('base64')}" style="position:absolute;left:0;top:0;width:${VIEWPORT.width}px;height:${VIEWPORT.height}px">
      <svg width="${VIEWPORT.width}" height="${VIEWPORT.height}" style="position:absolute;left:0;top:0" font-family="Segoe UI, Arial" font-size="13">
        <circle cx="${cx}" cy="${cy}" r="9" fill="none" stroke="#ffd400" stroke-width="1.5"/>
        <line x1="${cx - 16}" y1="${cy}" x2="${cx - 4}" y2="${cy}" stroke="#ffd400" stroke-width="1.5"/>
        <line x1="${cx + 4}" y1="${cy}" x2="${cx + 16}" y2="${cy}" stroke="#ffd400" stroke-width="1.5"/>
        <line x1="${cx}" y1="${cy - 16}" x2="${cx}" y2="${cy - 4}" stroke="#ffd400" stroke-width="1.5"/>
        <line x1="${cx}" y1="${cy + 4}" x2="${cx}" y2="${cy + 16}" stroke="#ffd400" stroke-width="1.5"/>
        ${c.offsetCssPx > 6 ? `<line x1="${cx}" y1="${cy}" x2="${ex}" y2="${ey}" stroke="#ff5a5a" stroke-width="1.5" stroke-dasharray="4 3"/>` : ''}
        <rect x="${cx - 330}" y="${cy + 60}" width="660" height="${22 + 18 * c.notes.length}" rx="6" fill="rgba(0,0,0,0.82)" stroke="#ffd400"/>
        ${c.notes.map((n, i) => `<text x="${cx - 320}" y="${cy + 80 + 18 * i}" fill="${i === 0 ? '#ffd400' : '#fff'}">${n.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`).join('')}
      </svg></body></html>`;
    await overlay.setContent(html);
    await overlay.screenshot({ path: path.join(shotDir, c.file) });
    await overlay.close();
    console.log(c.file, JSON.stringify(hud));
    await keys(page, '=', 1); // back to the overview so the next selection starts from its default focus distance
    await page.waitForTimeout(900);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

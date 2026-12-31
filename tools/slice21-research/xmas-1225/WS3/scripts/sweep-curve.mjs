// XMAS_PW_DIR=<playwright folder> node sweep-curve.mjs <built clone> <expected.json> <out.json> <out.tsv>
//
// Second reading of the encounter curve only. The first reading (sweep-read.mjs) counts a column as "curve drawn"
// when a pixel within 2 px of the recomputed line has all three channels >= 215, with the DLA contours on as the
// page opens. On one page of 35 (469219, first 60 days) that reading found the curve on 14% of columns: the picture
// (out/curve-probe-469219-R3.png) shows the dashed curve there, nearly horizontal, crossed by DLA contour lines, and
// dimmed by anti-aliasing (a 1.5 px line at a fractional row never reaches 215 on a dark cell).
// This script repeats the measurement on every page that has a curve, four ways: DLA contours on and off, threshold
// 215 and 150. The control is unchanged: the same line moved 40 px in flight time must be dark.
// Verdict: with the DLA contours off and the threshold at 215, the curve is on >= 0.6 of the recomputed columns and
// on <= 0.2 of the moved line's. (A first run of this script judged at threshold 150; its own control then failed on
// 31 of 35 pages, because bright cells of the heat map exceed 150 on all three channels. That output is kept as
// truth-sweep-curve-recheck-first-criterion.tsv. Threshold 150 is still reported, as a column, not as the verdict.)
import fs from 'node:fs';
import path from 'node:path';
import { loadPlaywright, serveDocs } from '../../WS1/scripts/lib-serve.mjs';
import { runInfo } from './lib-run-info.mjs';

const [cloneArg, expectedFile, outFile, tsvFile] = process.argv.slice(2);
const expected = JSON.parse(fs.readFileSync(expectedFile, 'utf8'));
const { chromium } = loadPlaywright();
const site = await serveDocs(path.join(path.resolve(cloneArg), 'docs'));
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const BUSY = ['Loading screening data\u2026', 'Computing\u2026', 'Loading\u2026'];
async function settle(page, limitMs = 90_000) {
  const started = Date.now(); let previous = null; let stableSince = Date.now();
  while (Date.now() - started < limitMs) {
    await page.waitForTimeout(250);
    const text = await page.evaluate(() => document.body.innerText);
    if (text !== previous) { previous = text; stableSince = Date.now(); continue; }
    if (Date.now() - stableSince >= 1200 && !BUSY.some((m) => text.includes(m))) return true;
  }
  return false;
}
const measure = (page, points) => page.evaluate((pts) => {
  const canvas = [...document.querySelectorAll('canvas')].find((c) => c.width === 1000 && c.height === 500);
  const data = canvas.getContext('2d').getImageData(0, 0, 1000, 500).data;
  const brightest = (x, y) => {
    let best = 0;
    for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) {
      const px = Math.round(x) + dx; const py = Math.round(y) + dy;
      if (px < 0 || py < 0 || px >= 1000 || py >= 500) continue;
      const o = (py * 1000 + px) * 4;
      best = Math.max(best, Math.min(data[o], data[o + 1], data[o + 2]));
    }
    return best;
  };
  const out = { points: pts.length, controlPoints: 0, on215: 0, on150: 0, off215: 0, off150: 0, brightControlPoints: [] };
  for (const [x, y] of pts) {
    const b = brightest(x, y);
    if (b >= 215) out.on215 += 1;
    if (b >= 150) out.on150 += 1;
    const moved = y + 40 < 497 ? y + 40 : y - 40;
    if (moved > 3 && moved < 497) { out.controlPoints += 1; const c = brightest(x, moved); if (c >= 215) { out.off215 += 1; out.brightControlPoints.push([x, Math.round(moved * 10) / 10, c]); } if (c >= 150) out.off150 += 1; }
  }
  return out;
}, points);

const out = { run: await (async () => { const p = await context.newPage(); const i = await runInfo({ buildDir: cloneArg, browser, page: p, script: 'sweep-curve.mjs' }); await p.close(); return i; })(), clone: path.resolve(cloneArg), browser: browser.version(), pages: [] };
const rows = [['body', 'range', 'outcome', 'columns', 'on_line_dla_on_215', 'on_line_dla_on_150', 'on_line_dla_off_215', 'on_line_dla_off_150', 'moved_40px_dla_on_215', 'moved_40px_dla_off_215', 'moved_40px_dla_off_150', 'verdict (dla off, 215: on >= 0.6 and moved <= 0.2)'].join('\t')];
for (const want of expected.pages) {
  if (!want.grid?.curve) continue;
  const page = await context.newPage();
  await page.goto(`${site.url}v2/porkchop/${want.query}`, { waitUntil: 'load' });
  const settled = await settle(page);
  const record = { body: want.body, range: want.range, outcome: settled ? 'settled' : 'still-loading' };
  if (settled) {
    record.dlaOn = await measure(page, want.grid.curve.points);
    await page.evaluate(() => { const box = document.getElementById('porkchop-dla-contours'); if (box && box.checked) box.click(); });
    await page.waitForTimeout(500);
    record.dlaBoxChecked = await page.evaluate(() => document.getElementById('porkchop-dla-contours')?.checked ?? null);
    record.dlaOff = await measure(page, want.grid.curve.points);
    const f = (n, d) => (d === 0 ? '' : (n / d).toFixed(3));
    const on = record.dlaOff.on215 / record.dlaOff.points;
    const off = record.dlaOff.controlPoints === 0 ? 0 : record.dlaOff.off215 / record.dlaOff.controlPoints;
    record.verdict = on >= 0.6 && off <= 0.2 ? 'match' : 'MISMATCH';
    rows.push([want.body, want.range, record.outcome, record.dlaOn.points, f(record.dlaOn.on215, record.dlaOn.points), f(record.dlaOn.on150, record.dlaOn.points), f(record.dlaOff.on215, record.dlaOff.points), f(record.dlaOff.on150, record.dlaOff.points), f(record.dlaOn.off215, record.dlaOn.controlPoints), f(record.dlaOff.off215, record.dlaOff.controlPoints), f(record.dlaOff.off150, record.dlaOff.controlPoints), record.verdict].join('\t'));
  } else rows.push([want.body, want.range, record.outcome].join('\t'));
  out.pages.push(record);
  console.log(rows[rows.length - 1]);
  await page.close();
}
await browser.close(); await site.close();
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
fs.writeFileSync(tsvFile, rows.join('\n') + '\n');
console.log(`pages with a curve: ${out.pages.length}; match ${out.pages.filter((p) => p.verdict === 'match').length}; MISMATCH ${out.pages.filter((p) => p.verdict === 'MISMATCH').length}; not settled ${out.pages.filter((p) => p.outcome !== 'settled').length}`);

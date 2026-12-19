// Phase 0 step 5: repeat the Part A pixel measurement on the LIVE site (or on the local build with
// argv[2] = local) using only the real UI: search box, row click, Display buttons, Home/End keys, wheel.
const { launch, openPage, writeJson, glInfo, LOCAL_URL, LIVE_URL } = require('./lib.cjs');
const { keys, wheelRatio, frames, hudText, analysePixels, CLIP } = require('./part-a.cjs');

const D0 = Math.max(20 * 161.17951493773333, 161.17951493773333 + 5000); // Bennu default focus distance (radius from the catalog)
const CASES = [
  { name: 'Bennu, day 0, camera 0.01 AU', key: 'Home', targetM: 1.495978707e9, sceneRoutePx: 10.87 },
  { name: 'Bennu, day 0, camera 0.001 AU', key: 'Home', targetM: 1.495978707e8, sceneRoutePx: 128.01 },
  { name: 'Bennu, day 150, camera 0.01 AU', key: 'End', targetM: 1.495978707e9, sceneRoutePx: 29.97 },
  { name: 'Bennu, day 150, camera 0.001 AU', key: 'End', targetM: 1.495978707e8, sceneRoutePx: 213.05 },
];

(async () => {
  const which = process.argv[2] === 'local' ? 'local' : 'live';
  const { browser, page } = await launch();
  await openPage(page, which === 'local' ? LOCAL_URL : LIVE_URL);
  const info = await glInfo(page);
  const scripts = await page.evaluate(() => [...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src')));
  await page.getByRole('button', { name: 'Starfield on' }).click();
  await page.getByRole('button', { name: 'Labels on' }).click();
  await page.locator('input[aria-label="Search catalog by designation or name"]').fill('Bennu');
  await page.waitForTimeout(700);
  const rows = [];
  let current = null;
  for (const c of CASES) {
    await keys(page, c.key, 1);
    await page.waitForTimeout(2500);
    if (current === null) {
      await page.locator('button', { hasText: '101955 Bennu' }).first().click();
      await page.waitForTimeout(1500);
      current = D0;
    }
    await wheelRatio(page, c.targetM / current); current = c.targetM;
    await frames(page, 6);
    const pix = analysePixels(await page.screenshot({ clip: CLIP }), 0);
    rows.push({ ...c, hud: await hudText(page), pixelRoutePx: pix.lineDistCssPx, lineFound: pix.lineFound, differsFromLocalScenePx: pix.lineFound ? Math.abs(pix.lineDistCssPx - c.sceneRoutePx) : null });
    console.log(which, c.name, 'pixel', pix.lineDistCssPx, 'local scene route', c.sceneRoutePx, JSON.stringify(rows[rows.length - 1].hud));
  }
  writeJson(`part-a-${which}-ui-check.json`, { which, chrome: browser.version(), renderer: info.renderer, scripts, rows });
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

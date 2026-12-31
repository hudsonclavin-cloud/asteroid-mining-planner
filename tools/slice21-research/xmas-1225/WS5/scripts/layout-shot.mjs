// layout-shot.mjs <built docs dir> <out.png> <search text> <window width> [--json out.json]
// WS5: one screenshot of the catalog panel after a search, and the fonts the browser actually used for the row.
// Evidence for the eye beside layout-flag-rows.mjs. CLOUD-RELATIVE: the cloud machine has no Segoe UI or San Francisco.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const libPath = process.env.XMAS_LIB_SERVE ?? path.join(here, '..', '..', 'WS1', 'scripts', 'lib-serve.mjs');
const { loadPlaywright, serveDocs } = await import(pathToFileURL(path.resolve(libPath)).href);
const [docsDir, outPng, search, widthArg] = process.argv.slice(2);
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
const width = Number(widthArg);
const { chromium } = loadPlaywright();
const server = await serveDocs(docsDir);
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.goto(`${server.url}v2/solar-system/`, { waitUntil: 'domcontentloaded' });
  await page.locator('button.catalog-list-row').first().waitFor({ state: 'attached', timeout: 60_000 });
  await page.fill('#catalog-search', search);
  await page.waitForTimeout(1200);
  const info = await page.evaluate(() => {
    const row = document.querySelector('button.catalog-list-row');
    const box = row.getBoundingClientRect();
    const second = row.children[1];
    const chip = [...row.querySelectorAll('span')].find((s) => s.children.length === 0 && s.textContent === 'not certified');
    return {
      name: row.children[0]?.children[0]?.textContent, declaredFontFamily: getComputedStyle(row).fontFamily,
      rowBox: { top: box.top, bottom: box.bottom, width: box.width, clientHeight: row.clientHeight, scrollHeight: row.scrollHeight },
      overflowStyle: getComputedStyle(row).overflow, secondLineBottom: second?.getBoundingClientRect().bottom ?? null,
      flagBox: chip ? { top: chip.getBoundingClientRect().top, bottom: chip.getBoundingClientRect().bottom } : null,
      fontsLoaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
    };
  });
  // The font the browser really drew with (Chromium's own answer, through the devtools protocol).
  const client = await context.newCDPSession(page);
  await client.send('DOM.enable'); await client.send('CSS.enable');
  const { root } = await client.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'button.catalog-list-row' });
  const { fonts } = await client.send('CSS.getPlatformFontsForNode', { nodeId });
  info.platformFonts = fonts.map((f) => `${f.familyName} (${f.glyphCount} glyphs)`);
  info.browser = `Chromium ${browser.version()}`; info.width = width; info.search = search;
  const panelRight = Math.min(width, Math.ceil(info.rowBox.width) + 4);
  await page.screenshot({ path: outPng, clip: { x: 0, y: Math.max(0, info.rowBox.top - 60), width: panelRight, height: 220 } });
  if (jsonOut) writeFileSync(jsonOut, `${JSON.stringify(info, null, 1)}\n`);
  console.log(JSON.stringify(info));
} finally { await browser.close(); await server.close(); }

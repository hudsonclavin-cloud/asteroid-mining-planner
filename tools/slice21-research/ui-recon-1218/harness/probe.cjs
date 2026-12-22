// Phase 0 probe: Chrome version, WebGL renderer, a first screenshot, and the DOM controls present.
const { launch, openPage, glInfo, writeJson, OUT_DIR, LOCAL_URL, LIVE_URL } = require('./lib.cjs');
const path = require('path');

(async () => {
  const target = process.argv[2] === 'live' ? LIVE_URL : (process.argv[2] || LOCAL_URL);
  const tag = process.argv[2] === 'live' ? 'live' : 'local';
  const { browser, page, consoleErrors } = await launch();
  await openPage(page, target);
  const info = await glInfo(page);
  info.chromeVersion = browser.version();
  info.url = target;
  const dom = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('button, input, select, [role="button"], [data-testid]')) {
      const r = el.getBoundingClientRect();
      out.push({
        tag: el.tagName,
        type: el.getAttribute('type'),
        testid: el.getAttribute('data-testid'),
        aria: el.getAttribute('aria-label'),
        text: (el.textContent || '').trim().slice(0, 80),
        x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
      });
    }
    return out;
  });
  await page.screenshot({ path: path.join(OUT_DIR, 'shots', `00-default-${tag}.png`) });
  writeJson(`phase0-${tag}.json`, { info, consoleErrors, dom });
  console.log(JSON.stringify(info, null, 2));
  console.log('controls:', dom.length, 'errors:', consoleErrors.length);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

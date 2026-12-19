// Exploratory pass on the UNMODIFIED build: select a body through the real UI (search + row click),
// then zoom out with real wheel events and screenshot each step.
const { launch, openPage, OUT_DIR, LOCAL_URL, LIVE_URL } = require('./lib.cjs');
const path = require('path');

async function selectBody(page, query) {
  const input = page.locator('input[aria-label="Search catalog by designation or name"]');
  await input.fill(query);
  await page.waitForTimeout(600);
  const row = page.locator('button', { hasText: query }).first();
  await row.click();
  await page.waitForTimeout(1500); // 650 ms focus transition + settle
}

async function wheel(page, deltaY) {
  await page.evaluate((dy) => {
    const canvas = document.querySelector('canvas');
    const r = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new WheelEvent('wheel', {
      deltaY: dy, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true,
    }));
  }, deltaY);
  await page.waitForTimeout(250);
}

async function hud(page) {
  return page.evaluate(() => ({
    focus: document.querySelector('[data-testid="focus-readout-line"]')?.textContent,
    date: document.querySelector('[data-testid="date-hud"]')?.textContent,
    tracking: document.querySelector('[data-testid="time-tracking-status"]')?.textContent,
    asteroidHud: document.querySelector('[data-testid="focused-asteroid-hud"]')?.textContent,
  }));
}

module.exports = { selectBody, wheel, hud };

if (require.main === module) {
  (async () => {
    const live = process.argv[2] === 'live';
    const query = process.argv[3] || 'Bennu';
    const { browser, page } = await launch();
    await openPage(page, live ? LIVE_URL : LOCAL_URL);
    await selectBody(page, query);
    const tag = `${live ? 'live' : 'local'}-${query.replace(/\W+/g, '_')}`;
    for (let step = 0; step < 9; step += 1) {
      console.log(step, JSON.stringify(await hud(page)));
      await page.screenshot({ path: path.join(OUT_DIR, 'shots', 'explore', `${tag}-zoom${step}.png`) });
      await wheel(page, Math.log(10) / 0.0015); // x10 camera distance per step
    }
    await browser.close();
  })().catch((e) => { console.error(e); process.exit(1); });
}

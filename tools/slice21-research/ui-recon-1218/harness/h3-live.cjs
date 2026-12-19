// H3 follow-up (hook copy): in LIVE mode, do the asteroid positions keep up with the displayed date?
// Each frame requests a new whole-catalog propagation and discards any reply that is not the newest
// request (runtime.ts:1393), so if one job takes longer than one frame no reply is ever accepted.
const { launch, openPage, writeJson, HOOK_URL, summarize } = require('./lib.cjs');
const { keys } = require('./part-a.cjs');

const sample = (page, ms) => page.evaluate((ms) => new Promise((res) => {
  const d = window.__asterDiag; const rows = []; const t0 = performance.now(); let last = t0;
  const tick = (now) => {
    const s = d.read();
    rows.push({ t: now - t0, frameMs: now - last, lag: s.currentTdbSeconds - s.asteroidPositionsEpochTdbSeconds, revision: s.asteroidPropagationRevision, tracking: s.tracking });
    last = now;
    if (now - t0 < ms) requestAnimationFrame(tick); else res(rows);
  };
  requestAnimationFrame(tick);
}), ms);
const digest = (rows) => ({
  frames: rows.length, trackingAll: rows.every((r) => r.tracking), frameMs: summarize(rows.slice(1).map((r) => r.frameMs)),
  lagSeconds: summarize(rows.map((r) => r.lag)), firstLag: rows[0].lag, lastLag: rows[rows.length - 1].lag,
  repliesAccepted: rows[rows.length - 1].revision - rows[0].revision,
});

(async () => {
  const { browser, page } = await launch();
  await openPage(page, HOOK_URL);
  const out = {};
  out.freshLoadLive = digest(await sample(page, 15000));
  console.log('fresh load, LIVE, 15 s:', JSON.stringify(out.freshLoadLive));
  await keys(page, 'Home', 1); await page.waitForTimeout(1500);
  out.pausedAtWindowStart = digest(await sample(page, 2000));
  await keys(page, 'N', 1);
  out.liveAfterHome = digest(await sample(page, 15000));
  console.log('Home then N (LIVE), 15 s:', JSON.stringify(out.liveAfterHome));
  // worker job duration: one request, timed
  out.singleJobMs = await page.evaluate(async () => {
    const d = window.__asterDiag; const times = [];
    for (let i = 0; i < 5; i += 1) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      const t0 = performance.now();
      await new Promise((res) => { const poll = () => { const s = d.read(); if (s.asteroidPositionsEpochTdbSeconds === s.currentTdbSeconds) res(); else setTimeout(poll, 1); }; poll(); });
      times.push(performance.now() - t0);
    }
    return times;
  });
  console.log('single job ms:', JSON.stringify(out.singleJobMs));
  // backlog: stay LIVE for 30 s after a fresh load, then pause at the window start (Home) and time
  // how long the asteroid positions take to reach the displayed date.
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('canvas'); await page.waitForTimeout(30000);
  await keys(page, 'Home', 1);
  const t0 = Date.now(); let drained = null;
  while (Date.now() - t0 < 600000) {
    const s = await page.evaluate(() => window.__asterDiag.read());
    if (s.asteroidPositionsEpochTdbSeconds === s.currentTdbSeconds) { drained = Date.now() - t0; break; }
    await page.waitForTimeout(250);
  }
  out.backlog = { liveSecondsBeforePause: 30, msUntilPositionsMatchDisplayedDateAfterHome: drained, timedOutAt600s: drained === null };
  console.log('backlog:', JSON.stringify(out.backlog));
  writeJson('part-a-h3-live.json', out);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

// XMAS_PW_DIR=<playwright folder> node default-pages-read.mjs <built clone> <sweep-plan.json> <out.json>
//
// Step 4, the wider reading: everything the DEFAULT porkchop page says for each body of the sweep plan (no from,
// no to in the URL), once on load and once after each of the plan's probe cells is pinned. Per state: the page's
// visible text and a sha256 of every 2D canvas. The output has the shape WS2/scripts/page-numbers.mjs writes, so
// default-page.mjs compares two builds from it without change. The seven default pages of page-numbers.mjs are read
// by that script; this one adds the bodies and the pinned readouts.
// Outcomes are kept apart: page-error, still-changing at the time limit, settled. The wall clock is fixed.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlaywright, serveDocs } from '../../WS1/scripts/lib-serve.mjs';
import { runInfo } from './lib-run-info.mjs';

const [cloneArg, planFile, outFile] = process.argv.slice(2);
if (!outFile) { console.error('usage: default-pages-read.mjs <built clone> <sweep-plan.json> <out.json>'); process.exit(64); }
const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
const { chromium } = loadPlaywright();
const site = await serveDocs(path.join(path.resolve(cloneArg), 'docs'));
const browser = await chromium.launch({ headless: true });
const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');
const out = { clone: path.resolve(cloneArg), browser: browser.version(), fixedClock: '2026-12-26T12:00:00Z', pages: {} };
const snapshot = (page) => page.evaluate(() => ({
  text: document.body.innerText,
  canvases: [...document.querySelectorAll('canvas')].map((c) => { try { return `${c.width}x${c.height}:${c.toDataURL()}`; } catch (e) { return `unreadable: ${e.message}`; } }),
}));
async function settle(page, quietMs, limitMs) {
  let previous = null; let stableSince = Date.now(); const started = Date.now();
  while (Date.now() - started < limitMs) {
    await page.waitForTimeout(500);
    const now = await snapshot(page);
    const key = sha(now.text + now.canvases.join('|'));
    if (key !== previous) { previous = key; stableSince = Date.now(); } else if (Date.now() - stableSince >= quietMs) return { settled: true, final: now, seconds: (Date.now() - started) / 1000 };
  }
  return { settled: false, final: await snapshot(page), seconds: (Date.now() - started) / 1000 };
}
const record = (name, url, errors, result) => {
  out.pages[name] = {
    url, outcome: errors.length ? 'page-error' : result.settled ? 'settled' : 'still-changing', errors: [...errors], seconds: result.seconds,
    textSha256: sha(result.final.text), textLength: result.final.text.length,
    canvasSha256: result.final.canvases.map((c) => `${c.split(':')[0]} ${sha(c)}`), text: result.final.text,
  };
  console.log(`${name}: ${out.pages[name].outcome}, ${result.final.text.length} chars, ${out.pages[name].canvasSha256.length} canvases, ${result.seconds.toFixed(1)} s`);
};
let first = true;
for (const body of plan.bodies) {
  const id = typeof body === 'string' ? body : body.id;
  const url = `v2/porkchop/?body=${encodeURIComponent(id)}`;
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  if (first) { out.run = await runInfo({ buildDir: cloneArg, browser, page, script: 'default-pages-read.mjs' }); first = false; }
  await page.clock.setFixedTime(new Date(out.fixedClock));
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  await page.goto(site.url + url, { waitUntil: 'load', timeout: 180000 });
  record(`default ${id}`, url, errors, await settle(page, 3000, 150000));
  const plot = page.locator('canvas').first();
  if (await plot.count() === 0) { console.log(`default ${id}: no plot on this page (a refusal state); pins skipped`); await context.close(); continue; }
  for (const [i, j] of plan.pins) {
    await plot.scrollIntoViewIfNeeded();
    const box = await plot.boundingBox();
    await page.mouse.click(box.x + ((i + 0.5) / 200) * box.width, box.y + ((99 - j + 0.5) / 100) * box.height);
    record(`default ${id} pinned ${i},${j}`, url, errors, await settle(page, 1500, 60000));
  }
  await context.close();
}
await browser.close(); await site.close();
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(`wrote ${outFile}: ${Object.keys(out.pages).length} states`);

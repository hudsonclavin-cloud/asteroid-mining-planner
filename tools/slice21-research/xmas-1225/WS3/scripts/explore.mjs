// Exploratory: XMAS_PW_DIR=<pw> node explore.mjs <built clone> <query> <out prefix> [width]
import fs from 'node:fs';
import path from 'node:path';
import { loadPlaywright, serveDocs } from '../../WS1/scripts/lib-serve.mjs';
const [clone, query, prefix, width = '1440'] = process.argv.slice(2);
const { chromium } = loadPlaywright();
const site = await serveDocs(path.join(clone, 'docs'));
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: Number(width), height: 900 } });
const page = await context.newPage();
await page.clock.setFixedTime(new Date('2026-12-26T12:00:00Z'));
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 400)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
const t0 = Date.now();
await page.goto(site.url + 'v2/porkchop/' + query, { waitUntil: 'load', timeout: 180000 });
let prev = ''; let stable = 0;
while (Date.now() - t0 < 120000 && stable < 4) {
  await page.waitForTimeout(1000);
  const text = await page.evaluate(() => document.body.innerText);
  if (text === prev) stable += 1; else { stable = 0; prev = text; }
}
fs.writeFileSync(prefix + '.txt', prev);
await page.screenshot({ path: prefix + '.png', fullPage: true });
console.log(JSON.stringify({ seconds: (Date.now() - t0) / 1000, chars: prev.length, errors, url: page.url() }));
await browser.close(); await site.close();

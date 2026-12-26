// XMAS_PW_DIR=<pw> node curve-probe.mjs <built clone> <query> <y centre> <out.png>
// Diagnostic: brightest pixel (minimum of r,g,b) in each column within +-4 rows of a canvas row, and a picture.
import path from 'node:path';
import { loadPlaywright, serveDocs } from '../../WS1/scripts/lib-serve.mjs';
const [clone, query, yArg, png] = process.argv.slice(2);
const { chromium } = loadPlaywright();
const site = await serveDocs(path.join(path.resolve(clone), 'docs'));
const browser = await chromium.launch({ headless: true });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.goto(`${site.url}v2/porkchop/${query}`, { waitUntil: 'load' });
await page.waitForFunction(() => document.querySelector('canvas') && !/Computing|Loading/.test(document.body.innerText), null, { timeout: 120000 });
await page.waitForTimeout(1500);
const out = await page.evaluate((yc) => {
  const canvas = document.querySelector('canvas'); const ctx = canvas.getContext('2d');
  const scale = canvas.width / 1000;
  const rows = {};
  for (let dy = -4; dy <= 4; dy += 1) {
    const y = Math.round((yc + dy) * scale);
    const data = ctx.getImageData(0, y, canvas.width, 1).data;
    const mins = [];
    for (let x = 0; x < canvas.width; x += 1) mins.push(Math.min(data[x * 4], data[x * 4 + 1], data[x * 4 + 2]));
    rows[dy] = { max: Math.max(...mins), over215: mins.filter((v) => v >= 215).length, over150: mins.filter((v) => v >= 150).length, over100: mins.filter((v) => v >= 100).length };
  }
  return { width: canvas.width, height: canvas.height, rows };
}, Number(yArg));
console.log(JSON.stringify(out, null, 0));
await page.locator('canvas').first().screenshot({ path: png });
await browser.close(); await site.close();

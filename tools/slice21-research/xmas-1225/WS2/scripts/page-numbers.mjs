// XMAS_PW_DIR=<playwright folder> node page-numbers.mjs <built clone> --out <file.json> [--pages a,b] [--quiet 4]
// Everything a default page SAYS, for comparing two builds: the page's visible text once it has stopped changing,
// and a sha256 of every 2D canvas (the porkchop plot). The wall clock is fixed so "now" is the same in every run.
// Outcomes are kept apart: page error, still changing at the time limit, or settled (with the text).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadPlaywright, serveDocs } from '../../WS1/scripts/lib-serve.mjs';

const argv = process.argv.slice(2);
const clone = path.resolve(argv[0]);
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : fallback; };
const quietSeconds = Number(opt('quiet', '4'));
const limitSeconds = Number(opt('limit', '150'));
export const PAGES = {
  'solar-system': 'v2/solar-system/',
  porkchop: 'v2/porkchop/',
  'porkchop-99942': 'v2/porkchop/?body=99942',
  'porkchop-101955': 'v2/porkchop/?body=101955',
  'compare-2': 'v2/compare/?bodies=99942,101955',
  'compare-default': 'v2/compare/',
  about: 'v2/about/',
};
const wanted = opt('pages', Object.keys(PAGES).join(',')).split(',');
const { chromium } = loadPlaywright();
const site = await serveDocs(path.join(clone, 'docs'));
const browser = await chromium.launch({ headless: true });
const out = { clone, browser: browser.version(), fixedClock: '2026-12-26T12:00:00Z', pages: {} };
const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');
for (const name of wanted) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(out.fixedClock));
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  await page.goto(site.url + PAGES[name], { waitUntil: 'load', timeout: 180000 });
  const snapshot = () => page.evaluate(() => ({
    text: document.body.innerText,
    // toDataURL only: asking a canvas for a context it does not have yet would create one and break the page.
    canvases: [...document.querySelectorAll('canvas')].map((c) => { try { return `${c.width}x${c.height}:${c.toDataURL()}`; } catch (e) { return `unreadable: ${e.message}`; } }),
  }));
  let previous = null; let stableSince = Date.now(); let settled = false; const started = Date.now();
  while (Date.now() - started < limitSeconds * 1000) {
    await page.waitForTimeout(1000);
    const now = await snapshot();
    const key = sha(now.text + now.canvases.join('|'));
    if (key !== previous) { previous = key; stableSince = Date.now(); }
    else if (Date.now() - stableSince >= quietSeconds * 1000) { settled = true; break; }
  }
  const final = await snapshot();
  out.pages[name] = {
    url: PAGES[name], outcome: errors.length ? 'page-error' : settled ? 'settled' : 'still-changing', errors, seconds: (Date.now() - started) / 1000,
    textSha256: sha(final.text), textLength: final.text.length, numbersInText: (final.text.match(/-?\d[\d,]*\.?\d*/g) ?? []).length,
    canvasSha256: final.canvases.map((c) => `${c.split(':')[0]} ${sha(c)}`), text: final.text,
  };
  console.log(`${name}: ${out.pages[name].outcome}, ${final.text.length} chars, ${out.pages[name].numbersInText} numbers, canvases ${out.pages[name].canvasSha256.map((c) => c.slice(0, 18)).join(',') || 'none'}, ${out.pages[name].seconds.toFixed(0)} s`);
  await context.close();
}
await browser.close(); await site.close();
const outFile = opt('out', null);
if (outFile) fs.writeFileSync(outFile, JSON.stringify(out, null, 1));

// node sweep.mjs <built site dir> <out dir> <label> [widths] ; ASTER_PLAYWRIGHT_DIR = the playwright package folder (not in this repo)
// Renders every catalog row in the installed Chrome at 382, 1024 and 1440 px and measures it, plus screenshots.
// before = origin/main 125cdc5's docs/, after = s21-catalog-interim's docs/ (S21_NIGHT_C, 2026-12-24).
import { createReadStream, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
const [build, out, label, widths = '382,1024,1440'] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)(path.resolve(process.env.ASTER_PLAYWRIGHT_DIR));
mkdirSync(out, { recursive: true });
const BASE = '/asteroid-mining-planner/';
const root = path.resolve(build);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(BASE.length));
  try { if (statSync(f).isDirectory()) f = path.join(f, 'index.html'); statSync(f); } catch { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] ?? 'application/octet-stream' }); createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}${BASE}v2/solar-system/`;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const measure = async () => {
  const frame = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
  const scroller = document.querySelector('button.catalog-list-row').parentElement.parentElement.parentElement;
  const seen = new Map();
  for (let top = 0; ; top += scroller.clientHeight) {
    scroller.scrollTop = top; await frame(); await frame();
    for (const row of scroller.querySelectorAll('button.catalog-list-row')) {
      const wrap = row.parentElement;
      const name = row.children[0].children[0].textContent;
      if (seen.has(name)) continue;
      const box = row.getBoundingClientRect();
      const pc = wrap.children[1]?.getBoundingClientRect();
      const right = pc ? pc.left : box.right;
      let outside = 0, splitWord = 0;
      const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const isName = row.children[0].children[0].contains(n);
        for (const m of n.textContent.matchAll(/[^\s-]+-?/g)) {
          range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
          const rects = [...range.getClientRects()].filter((r) => r.width > 0);
          if (!isName) for (const r of rects) if (r.left < box.left - 0.5 || r.right > right + 0.5 || r.top < box.top - 0.5 || r.bottom > box.bottom + 0.5) outside += 1;
          if (new Set(rects.map((r) => Math.round(r.top))).size > 1) splitWord += 1;
        }
      }
      const chip = [...row.querySelectorAll('span')].find((s) => s.children.length === 0 && s.textContent === 'not certified');
      const texts = [...row.querySelectorAll('span')].filter((s) => s.children.length === 0).map((s) => s.textContent);
      seen.set(name, { fits: row.scrollHeight <= row.clientHeight + 1, over: row.scrollHeight - row.clientHeight, outside, splitWord, flag: !!chip, chipLines: chip ? chip.getClientRects().length : 0, title: chip?.title ?? null, low: texts.includes('low C3'), high: texts.includes('high C3') });
    }
    if (top + scroller.clientHeight >= scroller.scrollHeight) break;
  }
  return [...seen];
};
const result = {}; const rowsOut = {};
await Promise.all(widths.split(',').map(Number).map(async (width) => {
  const page = await (await browser.newContext({ viewport: { width, height: 9000 } })).newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.locator('button.catalog-list-row').first().waitFor({ timeout: 120000 });
  await page.waitForTimeout(1000);
  const rows = await page.evaluate(measure);
  const flagged = rows.filter(([, r]) => r.flag);
  const bad = rows.filter(([, r]) => !r.fits || r.outside || r.splitWord || r.chipLines > 1);
  rowsOut[width] = Object.fromEntries(rows);
  result[width] = { rows: rows.length, flagged: flagged.length, low: rows.filter(([, r]) => r.low).length, high: rows.filter(([, r]) => r.high).length, flaggedHigh: flagged.filter(([, r]) => r.high).length, flaggedNoTitle: flagged.filter(([, r]) => !r.title).length,
    notFitting: rows.filter(([, r]) => !r.fits).length, maxOver: Math.max(...rows.map(([, r]) => r.over)), outside: rows.filter(([, r]) => r.outside).length, splitWord: rows.filter(([, r]) => r.splitWord).length, badFlagged: bad.filter(([, r]) => r.flag).length, errors };
  await page.setViewportSize({ width, height: 900 });
  for (const [id, q] of [['99942', '99942'], ['2000-SG344', '2000 SG344'], ['2020-FK3', '2020 FK3'], ['1998-DK', '1998 DK']]) {
    await page.fill('#catalog-search', q); await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, `${label}-${id}-${width}.png`), clip: { x: 0, y: 0, width: Math.min(width, 700), height: 900 } });
  }
  await page.context().close();
}));
writeFileSync(path.join(out, `${label}.json`), JSON.stringify(result, null, 2));
writeFileSync(path.join(out, `${label}-rows.json`), JSON.stringify(rowsOut)); console.log(JSON.stringify(result));
await browser.close(); server.close();

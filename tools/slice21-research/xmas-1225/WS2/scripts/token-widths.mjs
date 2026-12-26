// XMAS_PW_DIR=<playwright folder> node token-widths.mjs <built clone> [--out file.tsv]
// For each place a WS2 copy token would be drawn: at a 382 px wide viewport, the width in pixels of the existing
// element in that place, its font size, how many lines its existing text takes there and how many characters fit
// on one line. Outcomes kept apart: element absent / present but empty / present with text.
import fs from 'node:fs';
import path from 'node:path';
import { loadPlaywright, serveDocs } from '../../WS1/scripts/lib-serve.mjs';

const clone = path.resolve(process.argv[2]);
const outFile = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null;
// needle: text the existing element in that place contains today. selector: used instead when given.
const PLACES = [
  { token: '[[COPY-WS2-01]]', place: 'porkchop page, tier card sentence', url: 'v2/porkchop/', needle: 'Aster has not measured the screening error for this object.' },
  { token: '[[COPY-WS2-01]]', place: 'porkchop page, tier card sentence (an L1 body)', url: 'v2/porkchop/?body=99942', needle: 'Screening for this object is supported through' },
  { token: '[[COPY-WS2-02]]', place: 'porkchop page, hidden-cells notice', url: 'v2/porkchop/?body=99942', needle: 'at or after the' },
  // The mission card exists only after a cell is pinned: the page is opened a second time and the middle of the plot is clicked.
  { token: '[[COPY-WS2-03]]', place: 'porkchop page, mission card after a cell is pinned (sample-return lines sit in it)', url: 'v2/porkchop/?body=101955', click: 'canvas', selector: '[data-sample-return="headline"], [data-sample-return], [data-eligibility]' },
  { token: '[[COPY-WS2-04]]', place: 'Compare page, note under a best window (filter off)', url: 'v2/compare/?bodies=99942&unsupported=show', needle: 'This window arrives' },
  { token: '[[COPY-WS2-04]]', place: 'Compare page, tier cell', url: 'v2/compare/?bodies=99942,101955', needle: 'supported through' },
  { token: '[[COPY-WS2-05]]', place: '3D page, time HUD coverage line', url: 'v2/solar-system/', selector: '[data-testid="ephemeris-coverage-line"]' },
  { token: '[[COPY-WS2-06]]', place: 'tier legend entry (catalog list panel of the 3D page)', url: 'v2/solar-system/', needle: 'supported only until a dated close approach' },
];
const { chromium } = loadPlaywright();
const site = await serveDocs(path.join(clone, 'docs'));
const browser = await chromium.launch({ headless: true });
const rows = [['token', 'place', 'url', 'outcome', 'element', 'width_px_at_382', 'font_px', 'existing_text_chars', 'lines', 'chars_per_line_about', 'overflows_sideways', 'existing_text_start'].join('\t')];
const byUrl = new Map(); for (const p of PLACES) { if (!byUrl.has(p.url)) byUrl.set(p.url, []); byUrl.get(p.url).push(p); }
for (const [url, places] of byUrl) {
  const context = await browser.newContext({ viewport: { width: 382, height: 800 } });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2026-12-26T12:00:00Z'));
  await page.goto(site.url + url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForTimeout(15000);
  if (places.some((p) => p.click === 'canvas')) {
    const box = await page.locator('canvas').first().boundingBox();
    if (box) { await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(4000); }
  }
  for (const p of places) {
    const found = await page.evaluate(({ needle, selector }) => {
      let el = null;
      if (selector) el = document.querySelector(selector);
      else {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let best = null;
        while (walker.nextNode()) { const node = walker.currentNode; if (node.textContent.includes(needle)) { best = node.parentElement; break; } }
        if (!best) { // the needle may span child elements: the smallest element whose text holds it
          for (const candidate of document.body.querySelectorAll('*')) { if (candidate.textContent.includes(needle) && ![...candidate.children].some((c) => c.textContent.includes(needle))) { best = candidate; break; } }
        }
        el = best;
      }
      if (!el) return { outcome: 'absent' };
      const text = el.textContent.trim();
      if (text === '') return { outcome: 'present but empty', element: el.tagName.toLowerCase() };
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      const range = document.createRange(); range.selectNodeContents(el);
      const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)));
      return { outcome: 'present with text', element: el.tagName.toLowerCase(), width: Math.round(rect.width), font: style.fontSize, chars: text.length, lines: tops.size,
        overflow: el.scrollWidth > el.clientWidth + 1 || rect.right > window.innerWidth + 1, start: text.slice(0, 60) };
    }, p);
    rows.push([p.token, p.place, url, found.outcome, found.element ?? '', found.width ?? '', found.font ?? '', found.chars ?? '', found.lines ?? '', found.lines ? Math.round(found.chars / found.lines) : '', found.overflow ?? '', found.start ?? ''].join('\t'));
  }
  await context.close();
}
await browser.close(); await site.close();
if (outFile) fs.writeFileSync(outFile, rows.join('\n') + '\n');
for (const r of rows) console.log(r.replace(/\t/g, '  ').slice(0, 220));

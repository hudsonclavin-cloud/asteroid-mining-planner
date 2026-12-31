// XMAS_PW_DIR=<playwright folder> node layout.mjs <built prototype clone> <built base clone> <out folder>
//
// Step 5: the control in a real browser at 382, 1024 and 1440 px. For each width and each state of the control it
// takes a screenshot and measures, from the laid-out boxes:
//   - fits:     the control's block and each of its parts lie inside the viewport's width;
//   - overlap:  no two parts of the control overlap, and the block overlaps neither neighbour;
//   - cut:      no part's text is wider than its box (scrollWidth > clientWidth);
//   - the page's horizontal overflow, beside the same number for the unmodified base build (the control must not
//     add any).
// Known-bad control in the same run: the same measurement after the block is forced to one unbreakable 900 px line
// must report "does not fit" at 382 px.
// It also writes token-widths.tsv: for each copy token, the width of the box its string will sit in at 382 px and
// how many characters of the page's own font fit on one line there.
import fs from 'node:fs';
import path from 'node:path';
import { loadPlaywright, serveDocs } from '../../WS1/scripts/lib-serve.mjs';
import { runInfo, buildStamp } from './lib-run-info.mjs';

const [protoArg, baseArg, outArg] = process.argv.slice(2);
const outDir = path.resolve(outArg);
fs.mkdirSync(outDir, { recursive: true });
const { chromium } = loadPlaywright();
const proto = await serveDocs(path.join(path.resolve(protoArg), 'docs'));
const base = await serveDocs(path.join(path.resolve(baseArg), 'docs'));
const browser = await chromium.launch({ headless: true });
const WIDTHS = [382, 1024, 1440];
const BUSY = ['Loading screening data\u2026', 'Computing\u2026', 'Loading\u2026'];

async function settle(page, limitMs = 90_000) {
  const started = Date.now(); let previous = null; let stableSince = Date.now();
  while (Date.now() - started < limitMs) {
    await page.waitForTimeout(250);
    const text = await page.evaluate(() => document.body.innerText);
    if (text !== previous) { previous = text; stableSince = Date.now(); continue; }
    if (Date.now() - stableSince >= 1200 && !BUSY.some((m) => text.includes(m))) return true;
  }
  return false;
}
async function setDate(page, id, value) {
  await page.evaluate(([inputId, v]) => {
    const input = document.getElementById(inputId);
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, v);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, [id, value]);
  await settle(page, 60_000);
}

/** Boxes of the control and its neighbours, and what does not fit. */
const measure = (page) => page.evaluate(() => {
  const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY, width: r.width, height: r.height }; };
  const viewport = document.documentElement.clientWidth;
  const block = document.querySelector('.porkchop-departure-range');
  if (!block) return { present: false, viewport, pageScrollWidth: document.documentElement.scrollWidth };
  const parts = [
    ...block.querySelectorAll('label, input, button'),
    ...document.querySelectorAll('.porkchop-departure-range-refusal > *, .porkchop-pin-cleared, .porkchop-range-refused > *'),
  ].filter((el) => el.getClientRects().length > 0);
  const named = parts.map((el) => ({ name: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}:${(el.textContent || el.value || '').slice(0, 40)}`, el, ...box(el) }));
  const outside = named.filter((p) => p.left < -0.5 || p.right > viewport + 0.5).map((p) => p.name);
  const cut = named.filter((p) => p.el.scrollWidth > p.el.clientWidth + 1 && p.el.tagName !== 'INPUT').map((p) => p.name);
  const overlaps = [];
  // Leaf parts only: a label holds its input, which is containment, not overlap.
  const leaves = named.filter((p) => !named.some((q) => q !== p && p.el.contains(q.el)));
  for (let i = 0; i < leaves.length; i += 1) {
    for (let j = i + 1; j < leaves.length; j += 1) {
      const a = leaves[i]; const b = leaves[j];
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 1 && h > 1) overlaps.push(`${a.name} x ${b.name}`);
    }
  }
  const blockBox = box(block);
  const before = block.previousElementSibling; const after = block.nextElementSibling;
  const neighbourOverlap = [before, after].filter(Boolean).filter((el) => el.getClientRects().length > 0).map(box)
    .filter((n) => Math.min(n.bottom, blockBox.bottom) - Math.max(n.top, blockBox.top) > 1 && Math.min(n.right, blockBox.right) - Math.max(n.left, blockBox.left) > 1).length;
  return {
    present: true, viewport, pageScrollWidth: document.documentElement.scrollWidth,
    block: blockBox, parts: named.map(({ el, ...rest }) => rest), outside, cut, overlaps, neighbourOverlap,
    fits: blockBox.left >= -0.5 && blockBox.right <= viewport + 0.5 && outside.length === 0,
  };
});

const STATES = [
  { id: 'default', query: '?body=99942', act: null },
  { id: 'custom-range', query: '?body=99942&from=2030-01-01&to=2032-01-01', act: null },
  { id: 'refused-edit-after-data', query: '?body=99942', act: async (page) => { await setDate(page, 'porkchop-departure-to', '2050-01-01'); } },
  { id: 'refused-edit-two-reasons', query: '?body=99942', act: async (page) => { await setDate(page, 'porkchop-departure-from', '2019-06-01'); await setDate(page, 'porkchop-departure-to', '2050-01-01'); } },
  { id: 'refused-url', query: '?body=99942&from=2032-01-01&to=2030-01-01', act: null },
  { id: 'refused-url-not-a-date', query: '?body=99942&from=2031-02-30', act: null },
  { id: 'refused-url-59-days', query: '?body=99942&from=2030-01-01&to=2030-03-01', act: null },
  { id: 'pin-cleared', query: '?body=99942&unsupported=show', act: async (page) => {
    const canvas = page.locator('canvas').first();
    await canvas.scrollIntoViewIfNeeded();
    const b = await canvas.boundingBox();
    await page.mouse.click(b.x + b.width * 0.9975, b.y + b.height * 0.5);
    await page.waitForTimeout(400);
    await setDate(page, 'porkchop-departure-to', '2035-01-01');
  } },
];

const rows = [];
const tokenRows = [];
for (const width of WIDTHS) {
  // Screenshots: 2 device pixels per CSS pixel at the phone width (small text), 1 at the two wide widths (file size).
  // Measurements are in CSS pixels and do not depend on it.
  const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: width <= 400 ? 2 : 1 });
  // The unmodified page's own horizontal overflow at this width.
  const basePage = await context.newPage();
  await basePage.goto(`${base.url}v2/porkchop/?body=99942`, { waitUntil: 'load' });
  await settle(basePage);
  const baseScroll = await basePage.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
  await basePage.close();
  for (const state of STATES) {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
    await page.goto(`${proto.url}v2/porkchop/${state.query}`, { waitUntil: 'load' });
    const settled = await settle(page);
    if (state.act) await state.act(page);
    const m = await measure(page);
    const shot = `layout-${width}-${state.id}.png`;
    // The control in the middle of the window (at 1024 and 1440 px the page scrolls inside its own container, so a
    // full-page clip does not reach it). A refusal shown in the plot's place gets a second picture.
    await page.evaluate(() => document.querySelector('.porkchop-departure-range')?.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(outDir, shot) });
    if (await page.evaluate(() => document.querySelector('.porkchop-range-refused') !== null)) {
      await page.evaluate(() => document.querySelector('.porkchop-range-refused').scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(outDir, `layout-${width}-${state.id}-in-the-plots-place.png`) });
    }
    rows.push({
      width, state: state.id, outcome: errors.length ? 'page-error' : settled ? 'settled' : 'still-loading', control_present: m.present,
      fits: m.present ? m.fits : '', parts_outside_viewport: (m.outside ?? []).length, parts_overlapping: (m.overlaps ?? []).length,
      overlaps_a_neighbour: m.neighbourOverlap ?? '', parts_with_cut_text: (m.cut ?? []).length,
      block_width_px: m.block ? m.block.width.toFixed(1) : '', block_height_px: m.block ? m.block.height.toFixed(1) : '',
      page_scroll_width_px: m.pageScrollWidth, base_page_scroll_width_px: baseScroll.scrollWidth, viewport_px: m.viewport,
      detail: [...(m.outside ?? []), ...(m.overlaps ?? []), ...(m.cut ?? [])].join(' | '), screenshot: shot,
    });
    console.log(`${width} ${state.id}: fits ${m.fits}, outside ${m.outside?.length}, overlaps ${m.overlaps?.length}, cut ${m.cut?.length}, page ${m.pageScrollWidth} px (base ${baseScroll.scrollWidth} px)`);
    if (width === 382) {
      // Where each token sits: the width of its box and the characters of its own font that fit on one line.
      const tokens = await page.evaluate(() => {
        const out = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const ruler = document.createElement('canvas').getContext('2d');
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const found = /\[\[COPY-(?:WS3|LOCK9)-\d+\]\]/.exec(node.textContent);
          if (!found) continue;
          const el = node.parentElement;
          const holder = el.closest('label, button, div') ?? el;
          const style = getComputedStyle(el);
          ruler.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          const sample = 'The quick brown fox jumps over the lazy dog 0123456789';
          const perChar = ruler.measureText(sample).width / sample.length;
          const pad = parseFloat(getComputedStyle(holder).paddingLeft) + parseFloat(getComputedStyle(holder).paddingRight);
          const inner = holder.getBoundingClientRect().width - pad;
          out.push({ token: found[0], text: node.textContent.trim().slice(0, 90), tag: holder.tagName.toLowerCase(), cls: holder.className || el.className || '', box_px: inner.toFixed(1), font_px: style.fontSize, chars_per_line: Math.floor(inner / perChar) });
        }
        return out;
      });
      for (const t of tokens) tokenRows.push({ state: state.id, ...t });
    }
    if (width === 382 && state.id === 'refused-edit-after-data') {
      // Known-bad control: one unbreakable 900 px line inside the block must be reported.
      await page.evaluate(() => { const el = document.createElement('div'); el.style.cssText = 'width:900px;white-space:nowrap;'; el.textContent = 'x'.repeat(200); el.className = 'ws3-layout-control'; document.querySelector('.porkchop-departure-range').appendChild(el); });
      const bad = await page.evaluate(() => { const block = document.querySelector('.porkchop-departure-range'); const el = block.querySelector('.ws3-layout-control'); const r = el.getBoundingClientRect(); return { right: r.right, viewport: document.documentElement.clientWidth, pageScrollWidth: document.documentElement.scrollWidth }; });
      rows.push({ width, state: 'KNOWN-BAD control (a 900 px line added to the block)', outcome: 'settled', control_present: true, fits: bad.right <= bad.viewport + 0.5, parts_outside_viewport: bad.right > bad.viewport + 0.5 ? 1 : 0, page_scroll_width_px: bad.pageScrollWidth, base_page_scroll_width_px: baseScroll.scrollWidth, viewport_px: bad.viewport, detail: `control's right edge at ${bad.right.toFixed(0)} px`, screenshot: '' });
      console.log(`382 known-bad control: fits ${bad.right <= bad.viewport + 0.5} (must be false)`);
    }
    await page.close();
  }
  await context.close();
}
const infoPage = await (await browser.newContext()).newPage();
const info = { ...(await runInfo({ buildDir: protoArg, browser, page: infoPage, script: 'layout.mjs' })), prototype: path.resolve(protoArg), base: path.resolve(baseArg), baseBuild: buildStamp(baseArg), widths: WIDTHS, deviceScaleFactor: '2 at 382 px, 1 at 1024 and 1440 px (screenshots only)' };
await browser.close(); await proto.close(); await base.close();
const tsv = (list) => { const cols = [...new Set(list.flatMap((r) => Object.keys(r)))]; return [cols.join('\t'), ...list.map((r) => cols.map((c) => String(r[c] ?? '').replace(/[\t\n]/g, ' ')).join('\t'))].join('\n') + '\n'; };
fs.writeFileSync(path.join(outDir, 'layout.tsv'), tsv(rows));
fs.writeFileSync(path.join(outDir, 'token-widths.tsv'), tsv(tokenRows));
fs.writeFileSync(path.join(outDir, 'layout-run.json'), JSON.stringify(info, null, 1));
console.log(JSON.stringify(info));

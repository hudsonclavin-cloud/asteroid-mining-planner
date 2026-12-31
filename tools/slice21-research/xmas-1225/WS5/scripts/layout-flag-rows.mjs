// layout-flag-rows.mjs <built docs dir> <label> --out <file.json> [--widths 382,1150] [--steps 200]
//
// WS5: what a real browser makes of the catalog rows that carry the "not certified" flag (S21-R2 on the
// branch s21-catalog-interim), for one build. Run once per build (the unmutated tip and each layout mutant)
// and compare the outputs with layout-compare.mjs.
//
// It opens v2/solar-system/ from the build, served under the Pages base path with caching off, and at each
// window width sweeps the catalog list through its scroll range, measuring every row it renders:
//   fits      the repository's own layout-gate rule: row.scrollHeight <= row.clientHeight + 1
//   overflow  scrollHeight - clientHeight, px
//   lines     the second line's height over its computed line height
//   flag      the flag's box: how many line boxes it has (2 = broken between its words), its width, font size,
//             whether it lies inside the row
// Then it searches for four named bodies and measures those rows again.
//
// Controls in the same run (rule 7.5): KNOWN-GOOD is every unflagged row of the sweep at the widest window (they
// must fit; at 382 px the base commit itself has rows that do not, so that width is a value, not a control); KNOWN-BAD
// is made in the page after measuring: one row's second line is given a 40px line height (must be reported as
// not fitting), and one flag's wrapper is allowed to wrap inside 30px (must be reported as broken).
// Outcomes are kept apart: "absent" (no list at this width), "empty" (a list with no rows), "value".
//
// Playwright lives outside the repository: XMAS_PW_DIR names its package folder. Numbers from the cloud
// machine use a software renderer and its fonts: CLOUD-RELATIVE.
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const libPath = process.env.XMAS_LIB_SERVE ?? path.join(here, '..', '..', 'WS1', 'scripts', 'lib-serve.mjs');
const { loadPlaywright, serveDocs, quantiles } = await import(pathToFileURL(path.resolve(libPath)).href);

const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(name); return i === -1 ? fallback : args[i + 1]; };
const [docsDir, label] = args;
const outFile = flag('--out');
const widths = String(flag('--widths', '382,1150')).split(',').map(Number);
const steps = Number(flag('--steps', 200));
if (!docsDir || !label || !outFile) { console.error('usage: layout-flag-rows.mjs <docs dir> <label> --out <file.json>'); process.exit(64); }
const NAMED = ['99942', '2000 SG344', '1998 DK', '3552'];

/** Runs in the page: every rendered row. */
function measureRows() {
  const px = (value) => Number.parseFloat(value) || 0;
  return [...document.querySelectorAll('button.catalog-list-row')].map((row) => {
    const box = row.getBoundingClientRect();
    const first = row.children[0];
    const second = row.children[1];
    const name = first?.children[0]?.textContent ?? '';
    const chip = [...row.querySelectorAll('span')].find((span) => span.children.length === 0 && span.textContent === 'not certified') ?? null;
    let secondLines = null;
    let secondHeight = null;
    if (second) {
      const style = getComputedStyle(second);
      const lineHeight = style.lineHeight === 'normal' ? px(style.fontSize) * 1.2 : px(style.lineHeight);
      secondHeight = second.getBoundingClientRect().height;
      secondLines = Math.round((secondHeight / lineHeight) * 100) / 100;
    }
    const out = {
      name,
      flagged: chip !== null,
      rowWidth: Math.round(box.width * 10) / 10,
      clientHeight: row.clientHeight,
      scrollHeight: row.scrollHeight,
      fits: row.scrollHeight <= row.clientHeight + 1,
      overflow: row.scrollHeight - row.clientHeight,
      secondHeight: secondHeight === null ? null : Math.round(secondHeight * 10) / 10,
      secondLines,
      secondBottomPastRow: second ? Math.round((second.getBoundingClientRect().bottom - box.bottom) * 10) / 10 : null,
    };
    if (chip !== null) {
      const rect = chip.getBoundingClientRect();
      out.flagLineBoxes = chip.getClientRects().length;
      out.flagWidth = Math.round(rect.width * 10) / 10;
      out.flagHeight = Math.round(rect.height * 10) / 10;
      out.flagFontPx = px(getComputedStyle(chip).fontSize);
      out.flagInsideRow = rect.left >= box.left - 0.5 && rect.right <= box.right + 0.5;
      out.flagBottomPastRow = Math.round((rect.bottom - box.bottom) * 10) / 10;
    }
    return out;
  });
}

function summarize(rows) {
  const flagged = rows.filter((row) => row.flagged);
  const plain = rows.filter((row) => !row.flagged);
  const dist = (values) => { const q = quantiles(values); return { count: values.length, p50: q.p50 ?? null, p95: q.p95 ?? null, max: values.length ? Math.max(...values) : null }; };
  return {
    rows: rows.length,
    flaggedRows: flagged.length,
    plainRows: plain.length,
    plainNotFitting: plain.filter((row) => !row.fits).length,
    flaggedNotFitting: flagged.filter((row) => !row.fits).length,
    flaggedOverflowPx: dist(flagged.map((row) => row.overflow)),
    flaggedSecondLines: dist(flagged.map((row) => row.secondLines ?? 0)),
    flaggedSecondBottomPastRowPx: dist(flagged.map((row) => row.secondBottomPastRow ?? 0)),
    plainSecondLines: dist(plain.map((row) => row.secondLines ?? 0)),
    flagBroken: flagged.filter((row) => row.flagLineBoxes > 1).length,
    flagOutsideRow: flagged.filter((row) => row.flagInsideRow === false).length,
    flagBottomPastRow: flagged.filter((row) => row.flagBottomPastRow > 0.5).length,
    flagWidthPx: dist(flagged.map((row) => row.flagWidth)),
    flagFontPx: [...new Set(flagged.map((row) => row.flagFontPx))],
    rowWidthPx: [...new Set(rows.map((row) => row.rowWidth))],
    worst: flagged.filter((row) => !row.fits || row.flagLineBoxes > 1 || row.flagInsideRow === false).slice(0, 5),
  };
}

const { chromium } = loadPlaywright();
const server = await serveDocs(docsDir);
const browser = await chromium.launch();
const result = {
  label, docsDir: path.resolve(docsDir), steps, widths, host: os.hostname(), node: process.version,
  browser: `Chromium ${browser.version()}`, renderer: null, startedUtc: new Date().toISOString(), byWidth: [], controls: {},
};
let exitCode = 0;
try {
  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${server.url}v2/solar-system/`, { waitUntil: 'domcontentloaded' });
    if (result.renderer === null) {
      result.renderer = await page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl');
        const ext = gl?.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
      });
    }
    const entry = { width, outcome: 'value', pageErrors: errors };
    try {
      await page.locator('button.catalog-list-row').first().waitFor({ state: 'attached', timeout: 60_000 });
    } catch {
      entry.outcome = (await page.locator('#catalog-search').count()) === 0 ? 'absent' : 'empty';
      result.byWidth.push(entry);
      await context.close();
      continue;
    }
    await page.waitForTimeout(1500);
    const firstRow = page.locator('button.catalog-list-row').first();
    entry.listVisible = await firstRow.isVisible();
    const scroller = firstRow.locator('xpath=../../..');
    const { scrollHeight, clientHeight } = await scroller.evaluate((el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight }));
    entry.scrollHeight = scrollHeight;
    entry.clientHeight = clientHeight;
    const seen = new Map();
    for (let step = 0; step <= steps; step += 1) {
      await scroller.evaluate((el, top) => { el.scrollTop = top; }, Math.round(((scrollHeight - clientHeight) * step) / steps));
      await page.waitForTimeout(90);
      for (const row of await page.evaluate(`(${measureRows.toString()})()`)) seen.set(row.name, row);
    }
    entry.sweep = summarize([...seen.values()]);
    // Row by row, so that two builds can be compared on the same rows (layout-compare.mjs).
    entry.sweepRows = [...seen.values()].map((row) => [row.name, row.flagged ? 1 : 0, row.fits ? 1 : 0, row.overflow, row.secondLines, row.flagLineBoxes ?? null, row.flagWidth ?? null]);
    entry.named = {};
    for (const term of NAMED) {
      await page.fill('#catalog-search', term);
      await page.waitForTimeout(700);
      await scroller.evaluate((el) => { el.scrollTop = 0; });
      await page.waitForTimeout(200);
      const rows = await page.evaluate(`(${measureRows.toString()})()`);
      entry.named[term] = rows.slice(0, 8);
    }
    // KNOWN-BAD, made in the page after the measurements above (the last search is still shown).
    const bad = await page.evaluate(`(() => {
      const rows = [...document.querySelectorAll('button.catalog-list-row')];
      const row = rows[0];
      if (!row || !row.children[1]) return { made: false };
      row.children[1].style.lineHeight = '40px';
      const chip = [...document.querySelectorAll('button.catalog-list-row span')].find((s) => s.children.length === 0 && s.textContent === 'not certified');
      if (chip) { chip.parentElement.style.whiteSpace = 'normal'; chip.parentElement.style.display = 'inline-block'; chip.parentElement.style.width = '30px'; chip.style.whiteSpace = 'normal'; }
      return { made: true, flagTouched: Boolean(chip) };
    })()`);
    const after = await page.evaluate(`(${measureRows.toString()})()`);
    entry.knownBad = {
      made: bad.made,
      tallLineReportedNotFitting: bad.made ? after[0].fits === false : null,
      wrappedFlagReportedBroken: bad.flagTouched ? after.some((row) => row.flagged && (row.flagLineBoxes > 1 || row.flagHeight > 20)) : null,
    };
    result.byWidth.push(entry);
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
result.endedUtc = new Date().toISOString();
const values = result.byWidth.filter((entry) => entry.outcome === 'value');
// KNOWN-GOOD: at the widest window measured every unflagged row must fit. (At 382 px the base commit itself has
// rows that do not fit in this browser, so that width is a value to compare between builds, not a control.)
const widest = values.reduce((best, entry) => (best === null || entry.width > best.width ? entry : best), null);
result.controls.knownGoodPlainRowsFitAtWidestWidth = widest !== null && widest.sweep.plainNotFitting === 0;
result.controls.knownBadTallLineCaught = values.length > 0 && values.every((entry) => entry.knownBad.tallLineReportedNotFitting === true);
result.controls.knownBadWrappedFlagCaught = values.length > 0 && values.every((entry) => entry.knownBad.wrappedFlagReportedBroken !== false);
result.controls.noPageErrors = result.byWidth.every((entry) => entry.pageErrors.length === 0);
if (values.length === 0 || !result.controls.knownGoodPlainRowsFitAtWidestWidth || !result.controls.knownBadTallLineCaught || !result.controls.knownBadWrappedFlagCaught) exitCode = 2;
writeFileSync(outFile, `${JSON.stringify(result, null, 1)}\n`);
for (const entry of result.byWidth) {
  if (entry.outcome !== 'value') { console.log(`${label} ${entry.width}px: ${entry.outcome}`); continue; }
  const s = entry.sweep;
  console.log(`${label} ${entry.width}px: rows ${s.rows}, flagged ${s.flaggedRows}, flagged not fitting ${s.flaggedNotFitting} (overflow max ${s.flaggedOverflowPx.max} px), second line lines p50 ${s.flaggedSecondLines.p50} max ${s.flaggedSecondLines.max}, past the row's bottom max ${s.flaggedSecondBottomPastRowPx.max} px, flag broken ${s.flagBroken}, flag outside row ${s.flagOutsideRow}, flag width max ${s.flagWidthPx.max} px, font ${s.flagFontPx.join('/')} px, row width ${s.rowWidthPx.join('/')} px, plain not fitting ${s.plainNotFitting}; known-bad caught: ${entry.knownBad.tallLineReportedNotFitting}/${entry.knownBad.wrappedFlagReportedBroken}`);
}
console.log(`controls: ${JSON.stringify(result.controls)}; browser ${result.browser}, renderer ${result.renderer}`);
process.exit(exitCode);

// XMAS_PW_DIR=<playwright folder> node sweep-read.mjs <built clone> <expected.json> <out.json> [--only body|range,...]
//
// Truth sweep, the FIRST route: what the built page says. For each (body, range) page of the plan it reads, in a
// real browser, every label that states the grid's span, step, dates or a number computed from the grid, and the
// plot itself (contour pixels, the encounter curve, pinned cells). It decides nothing: sweep-compare.mjs does.
// Outcomes are kept apart per page: settled, still loading at the time limit, or page error.
import fs from 'node:fs';
import path from 'node:path';
import { loadPlaywright, serveDocs } from '../../WS1/scripts/lib-serve.mjs';
import { runInfo } from './lib-run-info.mjs';

const argv = process.argv.slice(2);
const [cloneArg, expectedFile, outFile] = argv;
const onlyAt = argv.indexOf('--only');
const only = onlyAt >= 0 ? argv[onlyAt + 1].split(',') : null;
const expected = JSON.parse(fs.readFileSync(expectedFile, 'utf8'));
const { chromium } = loadPlaywright();
const site = await serveDocs(path.join(path.resolve(cloneArg), 'docs'));
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const out = { run: await (async () => { const p = await context.newPage(); const i = await runInfo({ buildDir: cloneArg, browser, page: p, script: 'sweep-read.mjs' }); await p.close(); return i; })(), clone: path.resolve(cloneArg), browser: browser.version(), fixedClock: '2026-12-26T12:00:00Z', pages: [] };

const BUSY = ['Loading screening data\u2026', 'Computing\u2026', 'Loading\u2026'];

async function settle(page, limitMs = 90_000) {
  const started = Date.now();
  let previous = null;
  let stableSince = Date.now();
  while (Date.now() - started < limitMs) {
    await page.waitForTimeout(250);
    const text = await page.evaluate(() => document.body.innerText);
    if (text !== previous) { previous = text; stableSince = Date.now(); continue; }
    if (Date.now() - stableSince >= 1200 && !BUSY.some((marker) => text.includes(marker))) return { settled: true, ms: Date.now() - started };
  }
  return { settled: false, ms: Date.now() - started };
}

/** Everything read from the DOM in one pass. */
const readLabels = (page) => page.evaluate(() => {
  const textOf = (selector) => document.querySelector(selector)?.textContent ?? null;
  const all = [...document.querySelectorAll('div,span,button,label')];
  const panelOf = (heading) => {
    const node = all.find((el) => el.childNodes.length === 1 && el.childNodes[0].nodeType === 3 && el.textContent === heading);
    return node ? node.parentElement : null;
  };
  const extremes = panelOf('Grid extremes');
  const pinned = panelOf('Pinned cell');
  const pinnedRows = {};
  if (pinned) {
    const spans = [...pinned.querySelectorAll(':scope > div > span')];
    for (let k = 0; k + 1 < spans.length; k += 2) {
      const label = spans[k].textContent;
      if (label !== '') pinnedRows[label] = spans[k + 1].textContent;
    }
  }
  const stackLabel = [...document.querySelectorAll('span')].find((el) => el.textContent === 'Pinned C3');
  const body = document.body.innerText;
  const caption = /(Dashed curve: arrival on the [^\n]*|Darkened cells arrive at or after the [^\n]*|No cell in this grid arrives at or after the [^\n]*)/.exec(body);
  return {
    url: location.href,
    spanSentence: textOf('.porkchop-span-sentence'),
    samplingGrid: textOf('.porkchop-sampling-grid'),
    lock9: textOf('.porkchop-lowest-c3-accuracy'),
    axis: (/(\d{4} [A-Z][a-z]{2} \d{2}) \u2192 (\d{4} [A-Z][a-z]{2} \d{2})/.exec(body) ?? []).slice(1, 3),
    tofUp: (/TOF \u2191 ([\d.]+) d/.exec(body) ?? [])[1] ?? null,
    tofDown: (/TOF \u2193 ([\d.]+) d/.exec(body) ?? [])[1] ?? null,
    caption: caption ? caption[1] : null,
    extremes: extremes ? extremes.innerText : null,
    extremesButtons: extremes ? [...extremes.querySelectorAll('button')].map((b) => b.innerText) : [],
    pinnedText: pinned ? pinned.innerText : null,
    pinnedRows,
    stackPinnedC3: stackLabel?.nextElementSibling?.textContent ?? null,
    rangeRefusal: textOf('.porkchop-departure-range-refusal'),
    pinCleared: textOf('.porkchop-pin-cleared'),
    canvases: document.querySelectorAll('canvas').length,
    fromInput: document.querySelector('#porkchop-departure-from')?.value ?? null,
    toInput: document.querySelector('#porkchop-departure-to')?.value ?? null,
  };
});

const snapshotCanvas = (page, name) => page.evaluate((key) => {
  const canvas = [...document.querySelectorAll('canvas')].find((c) => c.width === 1000 && c.height === 500);
  if (!canvas) return false;
  window[key] = canvas.getContext('2d').getImageData(0, 0, 1000, 500).data.slice();
  return true;
}, name);

async function setCheckbox(page, labelStart, checked) {
  const done = await page.evaluate(([start, want]) => {
    const label = [...document.querySelectorAll('label')].find((el) => el.textContent.trim().startsWith(start));
    const input = label?.querySelector('input[type=checkbox]');
    if (!input) return 'absent';
    if (input.checked !== want) input.click();
    return 'ok';
  }, [labelStart, checked]);
  await page.waitForTimeout(350);
  return done;
}

for (const want of expected.pages) {
  if (only && !only.includes(want.body) && !only.includes(want.range)) continue;
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(out.fixedClock));
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  const record = { body: want.body, range: want.range, query: want.query, errors };
  out.pages.push(record);
  const started = Date.now();
  await page.goto(`${site.url}v2/porkchop/${want.query}`, { waitUntil: 'load', timeout: 120_000 });
  const first = await settle(page);
  record.outcome = errors.length > 0 ? 'page-error' : first.settled ? 'settled' : 'still-loading';
  record.settleMs = first.ms;
  // A: the labels of the page as opened (the supported-windows filter is on by default).
  record.asOpened = await readLabels(page);

  if (record.outcome === 'settled' && record.asOpened.canvases > 0) {
    // B: contours. The pixels that change when "Show contours" is ticked are the contour lines.
    if (await snapshotCanvas(page, '__ws3Before')) {
      record.contourToggle = await setCheckbox(page, 'Show contours', true);
      record.contours = await page.evaluate(() => {
        const canvas = [...document.querySelectorAll('canvas')].find((c) => c.width === 1000 && c.height === 500);
        const after = canvas.getContext('2d').getImageData(0, 0, 1000, 500).data;
        const before = window.__ws3Before;
        const squares = new Map();
        let changed = 0;
        for (let y = 0; y < 500; y += 1) {
          for (let x = 0; x < 1000; x += 1) {
            const o = (y * 1000 + x) * 4;
            if (before[o] === after[o] && before[o + 1] === after[o + 1] && before[o + 2] === after[o + 2] && before[o + 3] === after[o + 3]) continue;
            changed += 1;
            // The square of four cell centres this pixel lies in (cells are 5 px; a centre is at 5 i + 2.5).
            const i = Math.floor((x + 0.5 - 2.5) / 5);
            const j = 98 - Math.floor((y + 0.5 - 2.5) / 5);
            const key = `${i},${j}`;
            squares.set(key, (squares.get(key) ?? 0) + 1);
          }
        }
        return { changedPixels: changed, squares: [...squares.entries()] };
      });
      await setCheckbox(page, 'Show contours', false);
    }
    // C: the encounter curve. Near-white pixels along the line the second route predicts, and along the same
    // line moved 40 px in flight time (the control: where no curve should be).
    if (want.grid?.curve) {
      record.curve = await page.evaluate((points) => {
        const canvas = [...document.querySelectorAll('canvas')].find((c) => c.width === 1000 && c.height === 500);
        const data = canvas.getContext('2d').getImageData(0, 0, 1000, 500).data;
        const white = (x, y) => {
          for (let dy = -2; dy <= 2; dy += 1) {
            for (let dx = -2; dx <= 2; dx += 1) {
              const px = Math.round(x) + dx; const py = Math.round(y) + dy;
              if (px < 0 || py < 0 || px >= 1000 || py >= 500) continue;
              const o = (py * 1000 + px) * 4;
              if (data[o] >= 215 && data[o + 1] >= 215 && data[o + 2] >= 215) return true;
            }
          }
          return false;
        };
        let on = 0; let off = 0; let offCount = 0;
        for (const [x, y] of points) {
          if (white(x, y)) on += 1;
          const moved = y + 40 < 497 ? y + 40 : y - 40;
          if (moved > 3 && moved < 497) { offCount += 1; if (white(x, moved)) off += 1; }
        }
        return { points: points.length, whiteOnLine: on, controlPoints: offCount, whiteOnMovedLine: off };
      }, want.grid.curve.points);
    }
    // E: the supported-windows filter, switched off with the notice's own control (bodies with an encounter only).
    const control = await page.evaluate(() => {
      const names = ['show them', 'show it', 'turn off the filter'];
      const button = [...document.querySelectorAll('button')].find((b) => names.includes(b.textContent.trim()));
      if (!button) return null;
      const name = button.textContent.trim();
      button.click();
      return name;
    });
    record.filterControl = control;
    if (control !== null) {
      await settle(page, 30_000);
      record.afterFilterSwitch = await readLabels(page);
    }
    // F: the near-zero-C3 filter's notice, read with every solved cell in the extremes.
    record.nearZeroToggle = await setCheckbox(page, 'Hide near-zero-C3 windows', true);
    record.nearZeroOn = await readLabels(page);
    await setCheckbox(page, 'Hide near-zero-C3 windows', false);
    // D: pinned cells, by a click on the plot at each probe cell's centre.
    record.pins = [];
    const canvas = page.locator('canvas').first();
    for (const pin of want.grid?.pins ?? []) {
      const box = await canvas.boundingBox();
      const x = box.x + ((pin.i + 0.5) / 200) * box.width;
      const y = box.y + ((99 - pin.j + 0.5) / 100) * box.height;
      await canvas.scrollIntoViewIfNeeded();
      const fresh = await canvas.boundingBox();
      await page.mouse.click(fresh.x + ((pin.i + 0.5) / 200) * fresh.width, fresh.y + ((99 - pin.j + 0.5) / 100) * fresh.height);
      await page.waitForTimeout(250);
      const labels = await readLabels(page);
      record.pins.push({ i: pin.i, j: pin.j, clickAt: [x, y], rows: labels.pinnedRows, stackPinnedC3: labels.stackPinnedC3, text: labels.pinnedText });
    }
  }
  record.seconds = (Date.now() - started) / 1000;
  console.log(`${want.body} ${want.range}: ${record.outcome} in ${record.settleMs} ms, total ${record.seconds.toFixed(1)} s${errors.length ? ` errors ${errors.length}` : ''}`);
  await page.close();
}
await browser.close();
await site.close();
fs.writeFileSync(outFile, JSON.stringify(out));
console.log(`wrote ${outFile}: ${out.pages.length} pages`);

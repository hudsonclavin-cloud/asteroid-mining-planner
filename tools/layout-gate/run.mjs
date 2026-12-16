// G1, the real-browser layout gate (SLICE_20_FOUNDING.md \u00a79.27 item 2.11). See README.md here.
//
//   node tools/layout-gate/run.mjs --playwright <playwright package dir> --build <built site dir>
//        --out <dir for screenshots and JSON> [--label <name>]
//
// It serves <built site dir> on 127.0.0.1 at the site's base path, drives the installed Chrome,
// prints one Markdown row per page, mode and width, and exits 0 only when every row passes.
// A layout failure exits 1; a usage error or a run that could not measure exits 2.
//
// It also measures the solar-system catalog list (SS9.29 N2): every rendered row's name element
// must be wider than 0, inside its row and readable.

import { createReadStream, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

const BASE_PATH = '/asteroid-mining-planner/';
const WIDTHS = [1150, 1400, 1900];
const HEIGHT = 2800;
const PANELS = ['card', 'stack', 'returnLeg'];
/** A catalog name is readable when it shows whole, or is at least this wide (a name wider than the row ellipsizes). */
const NAME_READABLE_PX = 96;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.bin': 'application/octet-stream',
};

function options(argv) {
  const found = {};
  for (let index = 0; index < argv.length; index += 2) {
    const name = argv[index]?.replace(/^--/, '');
    if (!['playwright', 'build', 'out', 'label'].includes(name) || argv[index + 1] === undefined) return null;
    found[name] = argv[index + 1];
  }
  return found.playwright && found.build && found.out ? { label: 'run', ...found } : null;
}

function serve(directory) {
  const root = path.resolve(directory);
  const server = createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    let file = pathname.startsWith(BASE_PATH) ? path.join(root, pathname.slice(BASE_PATH.length)) : null;
    try {
      if (file !== null && statSync(file).isDirectory()) file = path.join(file, 'index.html');
      if (file === null || !file.startsWith(root + path.sep) || !statSync(file).isFile()) throw new Error('not found');
    } catch {
      response.writeHead(404);
      response.end('not found');
      return;
    }
    response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    createReadStream(file).pipe(response);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// Runs in the page.
function measureInPage() {
  const TOLERANCE = 0.5;
  const describe = (element) => `${element.localName}${element.className ? '.' + element.className : ''} "${(element.textContent ?? '').replace(/\s+/g, ' ').slice(0, 60)}"`;

  /** Every text node and element under `panel` that reaches outside the panel's left or right edge. */
  function outside(panel) {
    const box = panel.getBoundingClientRect();
    const offenders = [];
    let measured = 0;
    const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      if (node.nodeType === 1 && (node.localName === 'option' || node.closest('option'))) continue;
      if (node.nodeType === 3 && (node.parentElement.closest('option, select') || node.textContent.trim() === '')) continue;
      let rects;
      if (node.nodeType === 3) {
        const range = document.createRange();
        range.selectNodeContents(node);
        rects = [...range.getClientRects()];
      } else {
        rects = [node.getBoundingClientRect()];
      }
      rects = rects.filter((rect) => rect.width > 0 && rect.height > 0);
      if (rects.length === 0) continue;
      measured += 1;
      const left = Math.min(...rects.map((rect) => rect.left));
      const right = Math.max(...rects.map((rect) => rect.right));
      if (left < box.left - TOLERANCE || right > box.right + TOLERANCE) {
        offenders.push({ what: node.nodeType === 3 ? `text "${node.textContent.slice(0, 60)}"` : describe(node), left: Math.round(left), right: Math.round(right), panelLeft: Math.round(box.left), panelRight: Math.round(box.right) });
      }
    }
    return { measured, offenders };
  }

  /** The number of value cells in the panel's two-column grids: every second cell of each pair. */
  function gridValueCount(panel) {
    let count = 0;
    for (const grid of panel.querySelectorAll('div')) {
      if (getComputedStyle(grid).display !== 'grid') continue;
      let column = 0;
      for (const child of grid.children) {
        if (getComputedStyle(child).gridColumnStart === '1' && getComputedStyle(child).gridColumnEnd === '-1') { column = 0; continue; }
        if (column % 2 === 1) count += 1;
        column += 1;
      }
    }
    return count;
  }

  return { outside, gridValueCount };
}

function measurePorkchop(page) {
  return page.evaluate(`(() => {
    const { outside, gridValueCount } = (${measureInPage.toString()})();
    const aside = document.querySelector('aside.porkchop-sidebar');
    const headingParent = (starts) => {
      const heading = [...aside.querySelectorAll('div')].find((node) => node.childNodes.length === 1 && node.childNodes[0].nodeType === 3 && node.textContent.startsWith(starts));
      return heading ? heading.parentElement : null;
    };
    const panels = { card: headingParent('Modeled delivered mass'), stack: headingParent('\\u0394V stack'), returnLeg: headingParent('Return leg') };
    const asideBox = aside.getBoundingClientRect();
    const result = { aside: { scrollWidth: aside.scrollWidth, clientWidth: aside.clientWidth, ok: aside.scrollWidth <= aside.clientWidth }, panels: {} };
    for (const [name, panel] of Object.entries(panels)) {
      if (panel === null) { result.panels[name] = null; continue; }
      const box = panel.getBoundingClientRect();
      const { measured, offenders } = outside(panel);
      const insideAside = box.left >= asideBox.left - 0.5 && box.right <= asideBox.right + 0.5;
      result.panels[name] = { measured, valueCells: gridValueCount(panel), offenders: offenders.slice(0, 6), offenderCount: offenders.length, insideAside, ok: measured > 0 && offenders.length === 0 && insideAside };
    }
    return result;
  })()`);
}

function pinnedReadout(page) {
  return page.evaluate(() => {
    const spans = [...document.querySelectorAll('main span')];
    const value = (label) => spans.find((span) => span.textContent === label)?.nextElementSibling?.textContent ?? null;
    return { status: value('Solver status'), departure: value('Departure'), arrival: value('Arrival') };
  });
}

/** Clicks the heatmap until a converged cell that arrives before a year, or departs after one, is pinned. */
async function pinByClick(page, want) {
  const canvas = page.locator('main canvas').first();
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  const xs = want.before !== undefined ? [0.05, 0.08, 0.11, 0.03] : [0.55, 0.62, 0.7, 0.45];
  for (const fx of xs) {
    for (const fy of [0.6, 0.75, 0.45, 0.3, 0.85]) {
      await canvas.click({ position: { x: box.width * fx, y: box.height * fy } });
      await page.waitForTimeout(150);
      const readout = await pinnedReadout(page);
      const year = Number((want.before !== undefined ? readout.arrival : readout.departure)?.slice(0, 4));
      if (readout.status === 'ok' && (want.before !== undefined ? year < want.before : year > want.after)) return readout;
    }
  }
  throw new Error(`no cell pinned for ${JSON.stringify(want)}`);
}

async function pinLowest(page) {
  await page.locator('button', { hasText: /^Lowest .*departure C3|^Lowest departure C3/ }).first().click({ timeout: 90_000 });
  await page.waitForTimeout(300);
  return pinnedReadout(page);
}

/** Waits for the page's text to stop changing and for the sidebar to carry no "computing" line. */
async function settle(page) {
  let previous = '';
  let same = 0;
  for (let round = 0; round < 360; round += 1) {
    await page.waitForTimeout(500);
    const text = await page.evaluate(() => document.body.innerText);
    const busy = /Computing|computing|Loading/.test(await page.evaluate(() => (document.querySelector('aside') ?? document.body).innerText));
    same = text === previous && !busy ? same + 1 : 0;
    previous = text;
    if (same >= 3) return;
  }
  throw new Error('page did not settle');
}

const PAGES = [
  { id: 'default-FK3', query: '', pins: [{ name: 'lowestC3', run: pinLowest }] },
  { id: '99942', query: '?body=99942', pins: [
    { name: 'supported', run: pinLowest },
    { name: 'pre-2028', run: (page) => pinByClick(page, { before: 2028 }) },
    { name: 'post-2030', run: (page) => pinByClick(page, { after: 2030 }) },
  ] },
  { id: '2018-LA', query: '?body=2018%20LA', pins: [{ name: 'lowestC3', run: pinLowest }] },
];

// The catalog list: each scenario sweeps the list's scroll range and measures every row it renders.
const CATALOG = [
  { id: 'default list', apply: async () => {} },
  { id: 'Atira filter', apply: async (page) => { await page.locator('button', { hasText: /^(Atira|IEO)$/ }).first().click(); } },
  { id: 'search "1998 DK"', apply: async (page) => { await page.fill('#catalog-search', '1998 DK'); } },
];

/** Runs in the page: the rendered rows' name elements against their rows. */
function measureCatalogRows(minReadable) {
  return [...document.querySelectorAll('button.catalog-list-row')].map((row) => {
    const name = row.children[0]?.children[0];
    if (!name) return { text: '(no name element)', width: 0, inside: false, readable: false, fitsHeight: false };
    const box = row.getBoundingClientRect();
    const rect = name.getBoundingClientRect();
    const inside = rect.left >= box.left - 0.5 && rect.right <= box.right + 0.5;
    const truncated = name.scrollWidth > name.clientWidth + 1;
    const readable = rect.width > 0 && (!truncated || rect.width >= minReadable);
    return { text: name.textContent, width: Math.round(rect.width * 10) / 10, rowWidth: Math.round(box.width), inside, readable, fitsHeight: row.scrollHeight <= row.clientHeight + 1 };
  });
}

async function measureCatalog(page, scenario) {
  await scenario.apply(page);
  await page.waitForTimeout(1500);
  const scroller = page.locator('button.catalog-list-row').first().locator('xpath=../../..');
  const { scrollHeight, clientHeight } = await scroller.evaluate((el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight }));
  const steps = Math.min(60, Math.max(1, Math.ceil(scrollHeight / (clientHeight * 0.7))));
  const seen = new Map();
  for (let step = 0; step <= steps; step += 1) {
    await scroller.evaluate((el, top) => { el.scrollTop = top; }, Math.round(((scrollHeight - clientHeight) * step) / steps));
    await page.waitForTimeout(150);
    for (const entry of await page.evaluate(`(${measureCatalogRows.toString()})(${NAME_READABLE_PX})`)) seen.set(entry.text, entry);
  }
  const rows = [...seen.values()];
  const failing = rows.filter((entry) => !(entry.width > 0 && entry.inside && entry.readable && entry.fitsHeight));
  const dk36 = rows.find((entry) => entry.text.includes('DK36')) ?? null;
  return { measured: rows.length, narrowest: rows.length === 0 ? 0 : Math.min(...rows.map((entry) => entry.width)), failing: failing.slice(0, 6), failingCount: failing.length, dk36 };
}

// The controls: pages with no known overflow, measured by the same function.
const CONTROLS = [
  { id: 'compare', path: 'v2/compare/?bodies=433,163693,99942', cells: 'td, th' },
  { id: 'about', path: 'v2/about/', cells: 'p, li, h1, h2, h3, td, th' },
];

async function run({ playwright, build, out, label }) {
  const { chromium } = createRequire(import.meta.url)(path.resolve(playwright));
  mkdirSync(out, { recursive: true });
  statSync(path.join(build, 'v2', 'porkchop', 'index.html'));
  const server = await serve(build);
  const base = `http://127.0.0.1:${server.address().port}${BASE_PATH}`;
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const rows = [];
  const errors = [];
  try {
    for (const width of WIDTHS) {
      for (const spec of PAGES) {
        const context = await browser.newContext({ viewport: { width, height: HEIGHT } });
        await context.addInitScript(() => localStorage.setItem('aster.fk3TourSeen', '1'));
        const page = await context.newPage();
        page.on('pageerror', (error) => errors.push(`${spec.id} ${width}: ${error.message}`));
        await page.goto(`${base}v2/porkchop/${spec.query}`);
        await page.locator('main canvas').first().waitFor({ timeout: 120_000 });
        await settle(page);
        for (const pin of spec.pins) {
          for (const mode of ['one-way', 'sample-return']) {
            await page.locator('aside label', { hasText: 'Mission mode' }).locator('select').selectOption(mode);
            const readout = await pin.run(page);
            await settle(page);
            await page.evaluate(() => { for (const details of document.querySelectorAll('aside details, main details')) details.open = true; });
            await page.waitForTimeout(200);
            const measured = await measurePorkchop(page);
            await page.locator('aside.porkchop-sidebar').screenshot({ path: path.join(out, `${label}-${spec.id}-${pin.name}-${width}-${mode}.png`) });
            const ok = measured.aside.ok && PANELS.every((name) => measured.panels[name]?.ok === true);
            rows.push({ page: `${spec.id} (${pin.name})`, width, mode, departure: readout.departure, arrival: readout.arrival, ok, ...measured });
          }
        }
        await context.close();
      }
      for (const scenario of CATALOG) {
        const context = await browser.newContext({ viewport: { width, height: 1000 } });
        const page = await context.newPage();
        page.on('pageerror', (error) => errors.push(`catalog ${scenario.id} ${width}: ${error.message}`));
        await page.goto(`${base}v2/solar-system/`);
        await page.locator('button.catalog-list-row').first().waitFor({ timeout: 120_000 });
        await page.waitForTimeout(3000);
        const measured = await measureCatalog(page, scenario);
        await page.screenshot({ path: path.join(out, `${label}-catalog-${scenario.id.replace(/\W+/g, '-')}-${width}.png`) });
        const ok = measured.measured > 0 && measured.failingCount === 0;
        rows.push({ page: `catalog: ${scenario.id}`, width, mode: 'catalog', ok, catalog: measured });
        await context.close();
      }
      for (const control of CONTROLS) {
        const context = await browser.newContext({ viewport: { width, height: HEIGHT } });
        const page = await context.newPage();
        page.on('pageerror', (error) => errors.push(`${control.id} ${width}: ${error.message}`));
        await page.goto(`${base}${control.path}`);
        await page.locator(control.cells).first().waitFor({ timeout: 120_000 });
        await settle(page);
        const measured = await page.evaluate(`(() => {
          const { outside } = (${measureInPage.toString()})();
          const cells = [...document.querySelectorAll(${JSON.stringify(control.cells)})].filter((cell) => cell.getBoundingClientRect().width > 0);
          const out = cells.filter((cell) => outside(cell).offenders.length > 0).map((cell) => cell.textContent.slice(0, 60));
          return { measured: cells.length, out, scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth };
        })()`);
        await page.screenshot({ path: path.join(out, `${label}-${control.id}-${width}.png`) });
        const ok = measured.measured > 0 && measured.out.length === 0 && measured.scrollWidth <= measured.clientWidth;
        rows.push({ page: control.id, width, mode: 'control', ok, control: measured });
        await context.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  // A panel whose grids never held a value in any row would pass without measuring a value.
  const unmeasured = PANELS.filter((name) => !rows.some((row) => (row.panels?.[name]?.valueCells ?? 0) > 0));
  const failed = rows.filter((row) => !row.ok).length;
  writeFileSync(path.join(out, `${label}.json`), JSON.stringify({ chrome: browser.version(), rows, errors, unmeasured }, null, 2));

  const verdict = (panel) => (panel === null ? 'FAIL(absent)' : panel.ok ? `pass (${panel.valueCells} values)` : `FAIL(${panel.offenderCount}${panel.insideAside ? '' : ', panel>aside'})`);
  console.log(`Chrome ${browser.version()}; page errors: ${errors.length}`);
  console.log('| Page | Width | Mode | Card | Stack | Return leg | aside scroll/client | Departure |');
  console.log('|---|---|---|---|---|---|---|---|');
  for (const row of rows) {
    if (row.catalog) {
      const c = row.catalog;
      const dk = c.dk36 === null ? 'not rendered' : `${c.dk36.width} px`;
      console.log(`| ${row.page} | ${row.width} | catalog | ${row.ok ? 'pass' : 'FAIL'} (${c.measured} rows, narrowest name ${c.narrowest} px, ${c.failingCount} failing, 1998 DK36 name: ${dk}) | | | | |`);
      for (const bad of c.failing) console.log(`|   failing row | | | "${bad.text}" width ${bad.width} px in a ${bad.rowWidth} px row; inside ${bad.inside}; readable ${bad.readable}; fits height ${bad.fitsHeight} | | | | |`);
      continue;
    }
    if (row.control) {
      console.log(`| ${row.page} | ${row.width} | control | ${row.ok ? 'pass' : 'FAIL'} (${row.control.measured} cells, document ${row.control.scrollWidth}/${row.control.clientWidth}) | | | | |`);
      continue;
    }
    console.log(`| ${row.page} | ${row.width} | ${row.mode} | ${PANELS.map((name) => verdict(row.panels[name])).join(' | ')} | ${row.aside.scrollWidth}/${row.aside.clientWidth} ${row.aside.ok ? 'pass' : 'FAIL'} | ${row.departure} |`);
  }
  for (const error of errors) console.log(`page error: ${error}`);
  if (unmeasured.length > 0) {
    console.log(`no grid value was measured in: ${unmeasured.join(', ')}`);
  }
  const passed = failed === 0 && errors.length === 0 && unmeasured.length === 0;
  console.log(passed ? `PASS: ${rows.length} rows` : `FAIL: ${failed} of ${rows.length} rows`);
  return passed ? 0 : 1;
}

const chosen = options(process.argv.slice(2));
if (chosen === null) {
  console.error('usage: node tools/layout-gate/run.mjs --playwright <dir> --build <dir> --out <dir> [--label <name>]');
  process.exit(2);
}
try {
  process.exitCode = await run(chosen);
} catch (error) {
  console.error(error);
  process.exit(2);
}

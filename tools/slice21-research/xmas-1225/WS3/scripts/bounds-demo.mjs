// XMAS_PW_DIR=<playwright folder> node bounds-demo.mjs <built clone> <label> <out.json>
//
// Step 2, "the bounds come from the loaded data's coverage, not from a constant". The same six probes on any build;
// run it on the prototype with today's data (ends 2040-12-31) and on the prototype over the 2060 data. Each probe
// records what the page shows; the comparison between the two builds is made by the caller (bounds-demo-compare).
//   P1  a URL whose `to` is one day past the last valid date of THIS build's data  -> refused, no plot;
//   P2  a URL whose `to` is the last valid date and whose range is 60 days         -> accepted, last column solved;
//   P3  a URL whose `from` is the day before the data                              -> refused;
//   P4  an edit of `to` far past the data on the default page                      -> refused beside the inputs,
//       the default grid, labels and URL stay;
//   P5  a 59-day range, P6 from after to, P7 a date that is not a date             -> refused;
//   P9  2045-01-01 to 2055-01-01, the same URL on every build: refused or computed according to the data;
//   P8  the default page with its last cell pinned (departure 2040-01-01, 1826.25 d): what the return-leg panel says.
// The last valid date is not passed in: it is read from the page's own refusal line of a first probe that asks for
// 2099-01-01 (known-bad for every build), and P1/P2 are then built from it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadPlaywright, serveDocs } from '../../WS1/scripts/lib-serve.mjs';
import { runInfo } from './lib-run-info.mjs';

const [cloneArg, label, outFile] = process.argv.slice(2);
const { chromium } = loadPlaywright();
const site = await serveDocs(path.join(path.resolve(cloneArg), 'docs'));
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const BUSY = ['Loading screening data\u2026', 'Computing\u2026', 'Loading\u2026'];
async function settle(page, limitMs = 120_000) {
  const started = Date.now(); let previous = null; let stableSince = Date.now();
  while (Date.now() - started < limitMs) {
    await page.waitForTimeout(250);
    const text = await page.evaluate(() => document.body.innerText);
    if (text !== previous) { previous = text; stableSince = Date.now(); continue; }
    if (Date.now() - stableSince >= 1500 && !BUSY.some((m) => text.includes(m))) return true;
  }
  return false;
}
const read = (page) => page.evaluate(() => {
  const q = (s) => document.querySelector(s)?.textContent ?? null;
  const lowest = [...document.querySelectorAll('button')].find((b) => b.textContent.startsWith('Lowest departure C3'))?.textContent ?? null;
  const text = document.body.innerText;
  return {
    url: location.search,
    spanSentence: (/Grid spans [^\n.]*\./.exec(q('.porkchop-span-sentence') ?? '') ?? [null])[0],
    samplingGrid: q('.porkchop-sampling-grid'),
    refusedInPlaceOfThePlot: [...document.querySelectorAll('.porkchop-range-refused > *')].map((el) => el.textContent),
    refusedBesideTheInputs: [...document.querySelectorAll('.porkchop-departure-range-refusal > *')].map((el) => el.textContent),
    plots: [...document.querySelectorAll('canvas')].filter((c) => c.width === 1000 && c.height === 500).length,
    lowest,
    fromInput: document.getElementById('porkchop-departure-from')?.value ?? null,
    toInput: document.getElementById('porkchop-departure-to')?.value ?? null,
    returnLines: text.split('\n').filter((line) => /return cells? refused|Every return in the search window|arrives at Earth after|Earth arrival|Return leg|return grid/i.test(line)).slice(0, 12),
  };
});
async function open(query) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await page.goto(`${site.url}v2/porkchop/${query}`, { waitUntil: 'load' });
  const settled = await settle(page);
  return { page, errors, settled };
}
async function setDate(page, id, value) {
  await page.evaluate(([inputId, v]) => {
    const input = document.getElementById(inputId);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, v);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, [id, value]);
  await settle(page, 60_000);
}
const shift = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const out = { run: await (async () => { const p = await context.newPage(); const i = await runInfo({ buildDir: cloneArg, browser, page: p, script: 'bounds-demo.mjs' }); await p.close(); return i; })(), label, clone: path.resolve(cloneArg), probes: {} };
async function probe(name, query, act) {
  const { page, errors, settled } = await open(query);
  if (act) await act(page);
  out.probes[name] = { query, outcome: errors.length ? 'page-error' : settled ? 'settled' : 'still-loading', errors, ...(await read(page)) };
  await page.close();
  console.log(`${label} ${name} ${query}: ${out.probes[name].outcome}; plots ${out.probes[name].plots}; ${[...out.probes[name].refusedInPlaceOfThePlot, ...out.probes[name].refusedBesideTheInputs].join(' / ') || out.probes[name].spanSentence}`);
  return out.probes[name];
}
// P0: ask for a date no build has; the refusal names the last valid date of the loaded data.
const p0 = await probe('P0-far-future', '?body=99942&to=2099-01-01');
const last = (/last=(\d{4}-\d{2}-\d{2})/.exec(p0.refusedInPlaceOfThePlot.join(' ')) ?? [])[1];
out.lastValidDateReadFromThePage = last ?? null;
if (last) {
  await probe('P1-one-day-past-the-data', `?body=99942&from=${shift(last, -400)}&to=${shift(last, 1)}`);
  await probe('P2-last-60-days', `?body=99942&unsupported=show&from=${shift(last, -60)}&to=${last}`);
}
const p3 = await probe('P3-day-before-the-data', '?body=99942&from=2025-12-31');
out.firstValidDateReadFromThePage = (/first=(\d{4}-\d{2}-\d{2})/.exec(p3.refusedInPlaceOfThePlot.join(' ')) ?? [])[1] ?? null;
await probe('P4-edit-past-the-data-on-the-default-page', '?body=99942', (page) => setDate(page, 'porkchop-departure-to', '2099-01-01'));
await probe('P5-59-days', '?body=99942&from=2030-01-01&to=2030-03-01');
await probe('P6-from-after-to', '?body=99942&from=2032-01-01&to=2030-01-01');
await probe('P7-not-a-date', '?body=99942&from=2031-02-30');
// P9: the same URL on every build. Refused where the data ends in 2040, computed where it reaches 2060.
await probe('P9-2045-to-2055', '?body=99942&from=2045-01-01&to=2055-01-01');
await probe('P8-default-page-last-cell-pinned', '?body=2020%20FK3', async (page) => {
  const canvas = page.locator('canvas').first();
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  await page.mouse.click(box.x + box.width * (997.5 / 1000), box.y + box.height * (2.5 / 500));
  await settle(page, 120_000);
});
await browser.close(); await site.close();
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));

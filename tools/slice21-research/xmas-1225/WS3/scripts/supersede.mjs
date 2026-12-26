// XMAS_PW_DIR=<playwright folder> node supersede.mjs <built clone> <out.json> [--repeats 12] [--label name]
//
// Superseding in a real browser, with the real worker. Two things are measured on the built page:
//   single  one change of the `to` date: time from the change to the new grid's lowest C3 on screen;
//   double  a change to range A and, `gap` ms later, a change to range B while A is still being computed:
//           time from B's change to B's lowest C3 on screen.
// Every label on the page is computed from the range in effect, so a replaced result cannot be recognised by its
// label: it would show the WRONG C3 VALUE under the RIGHT label. (The first version of this script looked for A's
// step label and scored a deliberately broken build as clean; that version and its output are kept under
// out/supersede-first-detector/.) This version classifies by value. The lowest-C3 number on screen is recorded
//   - at every DOM change (a MutationObserver: every state the document was in between tasks), and
//   - at every animation frame (what a frame could have painted).
// After B is asked for, each recorded lowest-C3 number is one of
//   new       equal to the number the page ends on (B's result);
//   previous  equal to the number on screen at the instant B was asked for (the grid of the range before A, or A's
//             own result when A had time to finish): the old grid shown under B's labels;
//   other     anything else: a result that belongs to neither, i.e. A's replaced result applied after B's request.
// Per trial: refused (the text "already has a compute in flight" appeared), other/previous seen in the document,
// other/previous seen at a frame and for how long, settled (B's number appeared) and when.
// Run it on the prototype (known good) and on three broken builds (known bad): no queue (refused), a replaced
// result applied (other), the old grid kept (previous). Numbers are from a cloud host with a software renderer:
// CLOUD-RELATIVE.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadPlaywright, serveDocs, quantiles } from '../../WS1/scripts/lib-serve.mjs';
import { runInfo } from './lib-run-info.mjs';

const argv = process.argv.slice(2);
const [cloneArg, outFile] = argv;
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : fallback; };
const repeats = Number(opt('repeats', '12'));
const { chromium } = loadPlaywright();
const site = await serveDocs(path.join(path.resolve(cloneArg), 'docs'));
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
const ready = () => page.waitForFunction(
  () => (/km\u00B2\/s\u00B2 \(/.test(document.body.innerText) && !document.body.innerText.includes('Loading screening data'))
    || document.body.innerText.includes('already has a compute in flight'), null, { timeout: 120_000 });
await page.goto(`${site.url}v2/porkchop/?body=99942&unsupported=show`, { waitUntil: 'load' });
await ready();

// Installed once per document (again after a reload).
const install = () => page.evaluate(() => {
  if (typeof window.__ws3SetTo === 'function') return;
  window.__ws3Log = [];
  window.__ws3Read = () => {
    const lowest = [...document.querySelectorAll('button')].find((b) => b.textContent.startsWith('Lowest departure C3'))?.textContent ?? '';
    return {
      c3: (/([\d.]+)\s*km\u00B2\/s\u00B2/.exec(lowest) ?? [])[1] ?? '',
      step: (/grid \u00B7 ([\d.]+) d \u00D7/.exec(lowest) ?? [])[1] ?? '',
      refused: document.body.innerText.includes('already has a compute in flight'),
    };
  };
  const push = (source) => { window.__ws3Log.push({ t: performance.now(), source, ...window.__ws3Read() }); };
  new MutationObserver(() => push('dom')).observe(document.body, { childList: true, subtree: true, characterData: true });
  const frame = () => { push('frame'); requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
  window.__ws3SetTo = (value) => {
    const input = document.getElementById('porkchop-departure-to');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return performance.now();
  };
});

// Ranges from 2026-01-01 to these dates; each has its own one-decimal step label.
const day = (n) => new Date(Date.UTC(2026, 0, 1) + n * 86_400_000).toISOString().slice(0, 10);
const stepLabel = (n) => (n / 199).toFixed(1);
const spans = [];
for (let n = 800; spans.length < 400; n += 37) if (!spans.some((s) => stepLabel(s) === stepLabel(n))) spans.push(n);
let next = 0;
const takeSpan = () => spans[next++ % spans.length];

async function trial(gapMs) {
  await install();
  const a = takeSpan(); const b = takeSpan();
  const result = await page.evaluate(async ([dateA, dateB, gap, stepB]) => {
    const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
    window.__ws3Log.length = 0;
    if (gap !== null) {
      window.__ws3SetTo(dateA);
      if (gap > 0) await sleep(gap);
    }
    // What is on screen at the instant B is asked for: the grid of the range before A, or A's own result when A
    // had time to finish (the 400 ms case). Either way it is "the old grid" for this request.
    const before = window.__ws3Read().c3;
    const asked = window.__ws3SetTo(dateB);
    const deadline = performance.now() + 30_000;
    while (performance.now() < deadline) {
      const now = window.__ws3Read();
      if (now.refused) break;
      // B's result is on screen when a lowest C3 with B's step label is shown and it no longer changes for 700 ms
      // (a replaced result that lands first is followed by B's).
      if (now.step === stepB && now.c3 !== '') {
        const seen = now.c3; const since = performance.now();
        let stable = true;
        while (performance.now() - since < 700) { await sleep(16); if (window.__ws3Read().c3 !== seen) { stable = false; break; } }
        if (stable) break;
      }
      await sleep(8);
    }
    const end = window.__ws3Read();
    const log = window.__ws3Log.filter((s) => s.t >= asked);
    const kind = (s) => (s.c3 === '' ? 'none' : s.c3 === end.c3 ? 'new' : s.c3 === before ? 'previous' : 'other');
    const firstNew = log.find((s) => kind(s) === 'new');
    const span = (source, k) => {
      const hits = log.filter((s) => s.source === source && kind(s) === k);
      return hits.length === 0 ? null : hits[hits.length - 1].t - hits[0].t;
    };
    const settled = !end.refused && end.step === stepB && end.c3 !== '';
    return {
      settled,
      ms: settled && firstNew ? firstNew.t - asked : null,
      refused: end.refused || log.some((s) => s.refused),
      otherInDocument: log.some((s) => s.source === 'dom' && kind(s) === 'other'),
      otherAtAFrame: log.some((s) => s.source === 'frame' && kind(s) === 'other'),
      otherFrameSpanMs: span('frame', 'other'),
      previousInDocument: log.some((s) => s.source === 'dom' && kind(s) === 'previous'),
      previousAtAFrame: log.some((s) => s.source === 'frame' && kind(s) === 'previous'),
      previousFrameSpanMs: span('frame', 'previous'),
      before, end: end.c3, distinctValues: [...new Set(log.map((s) => s.c3).filter((v) => v !== ''))],
      states: log.length,
    };
  }, [day(a), day(b), gapMs, stepLabel(b)]);
  if (!result.settled) { // stuck on an error: a clean document for the next trial
    await page.reload({ waitUntil: 'load' });
    await ready();
  }
  return { gapMs, a: day(a), b: day(b), ...result };
}

const out = {
  run: await runInfo({ buildDir: cloneArg, browser, page, script: 'supersede.mjs' }),
  label: opt('label', path.basename(path.resolve(cloneArg))), clone: path.resolve(cloneArg), host: os.hostname(), cpus: os.cpus().length, node: process.version,
  browser: browser.version(), renderer: await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl'); const ext = gl?.getExtension('WEBGL_debug_renderer_info'); return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'; }),
  build: 'production (vite build)', note: 'CLOUD-RELATIVE', repeats, trials: [], summary: [],
};
const count = (list, key) => list.filter((t) => t[key]).length;
for (const gap of [null, 0, 50, 150, 400]) {
  const list = [];
  for (let k = 0; k < repeats; k += 1) list.push(await trial(gap));
  out.trials.push(...list);
  const q = quantiles(list.map((t) => t.ms).filter((x) => x !== null));
  const prev = quantiles(list.map((t) => t.previousFrameSpanMs).filter((x) => x !== null));
  const other = quantiles(list.map((t) => t.otherFrameSpanMs).filter((x) => x !== null));
  const row = {
    case: gap === null ? 'single change' : `second change ${gap} ms after the first`, trials: list.length, settled: count(list, 'settled'),
    refused: count(list, 'refused'),
    other_result_in_document: count(list, 'otherInDocument'), other_result_at_a_frame: count(list, 'otherAtAFrame'),
    previous_grid_in_document: count(list, 'previousInDocument'), previous_grid_at_a_frame: count(list, 'previousAtAFrame'),
    previous_grid_frame_span_max_ms: prev.max ?? null, other_result_frame_span_max_ms: other.max ?? null,
    p50_ms: q.p50, p95_ms: q.p95, max_ms: q.max,
  };
  out.summary.push(row);
  console.log(`${out.label}: ${row.case}: settled ${row.settled}/${row.trials}, refused ${row.refused}, other result doc/frame ${row.other_result_in_document}/${row.other_result_at_a_frame}, previous grid doc/frame ${row.previous_grid_in_document}/${row.previous_grid_at_a_frame} (frame span max ${row.previous_grid_frame_span_max_ms?.toFixed(0)} ms), p50 ${row.p50_ms?.toFixed(0)} ms, p95 ${row.p95_ms?.toFixed(0)} ms, max ${row.max_ms?.toFixed(0)} ms`);
}
out.pageErrors = errors;
await browser.close(); await site.close();
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));

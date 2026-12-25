// node frames.mjs --clone <clone with a built docs/> --label <name> [--mode live|paused|scrub] [--seconds 60]
//                 [--viewport 1440x900] [--delay-replies <ms>] [--channel chrome] [--out <file.json>] [--heap]
//                 [--scrub-ms 33] [--diag [bump-only|skip-rebuild]] [--rows] [--focus-row <text of a catalog row>] [--wheel <total deltaY, positive zooms out>]
// --mode scrub   pauses, then sends a 30-minute ArrowRight key every --scrub-ms milliseconds for the whole window.
// --diag         for a clone instrumented by diag-instrument.mjs: collects its per-reply and per-frame timers.
//                With a value it also sets the decisive-check mode (see diag-instrument.mjs).
// --heap         JS heap after a forced collection, before and after the window, plus a count of live WebGL
//                buffers (createBuffer minus deleteBuffer, counted by the harness on the page's GL contexts).
// --rows         keep the per-reply rows in the output file.
//
// Measures the 3D page (v2/solar-system/) of a BUILT clone, served under /asteroid-mining-planner/ with caching
// disabled, in a fresh browser context (so every run starts from a reload). Nothing in the product is changed:
//   - frame intervals come from a requestAnimationFrame loop the harness adds to the page;
//   - worker traffic comes from a wrapper around window.Worker installed before the page's scripts run. A reply is
//     counted "accepted" by the page's own rule, restated here: its requestId equals the id of the newest request
//     posted before the reply was delivered (runtime.ts: `message.requestId !== asteroidPendingWorkerRequestId`);
//   - main-thread stalls come from the browser's own longtask entries (tasks over 50 ms).
// --delay-replies N delivers every worker reply N ms late (same order). It emulates a worker pass that is longer
// than a frame, the regime the laptop is in, without touching product code. It is a harness condition, not a fix.
// Outcome states are kept apart: 'no-worker' (absent), 'worker-not-ready' (still loading), 'no-replies' (present
// but empty), 'ok' (value).
import { execFileSync } from 'node:child_process';
import { readdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPlaywright, serveDocs, quantiles } from './lib-serve.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]);
  return acc;
}, []));
const clone = path.resolve(args.clone);
const mode = args.mode ?? 'live';
const seconds = Number(args.seconds ?? 60);
const [vw, vh] = String(args.viewport ?? '1440x900').split('x').map(Number);
const delayReplies = Number(args['delay-replies'] ?? 0);
const scrubMs = Number(args['scrub-ms'] ?? 33);
const diagMode = args.diag === undefined ? null : (args.diag === true ? 'on' : String(args.diag));

export async function measure() {
  const { chromium } = loadPlaywright();
  const site = await serveDocs(path.join(clone, 'docs'));
  const browser = await chromium.launch({
    headless: true,
    ...(args.channel ? { channel: args.channel } : {}),
    args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'],
  });
  const context = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });

  await page.addInitScript(({ delayMs, diagMode }) => {
    const rec = { frames: [], reqs: [], replies: [], longtasks: [], recording: false, workerSeen: false, ready: false, gl: { created: 0, deleted: 0, bufferDataBytes: 0 } };
    window.__xmas = rec;
    if (diagMode) window.__xmasDiag = { replies: [], frames: [], acc: {}, mode: diagMode === 'on' ? null : diagMode };
    for (const Ctx of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
      if (!Ctx) continue;
      const { createBuffer, deleteBuffer, bufferData } = Ctx.prototype;
      Ctx.prototype.createBuffer = function () { rec.gl.created += 1; return createBuffer.apply(this, arguments); };
      Ctx.prototype.deleteBuffer = function (b) { if (b) rec.gl.deleted += 1; return deleteBuffer.apply(this, arguments); };
      Ctx.prototype.bufferData = function (target, data) { if (data && data.byteLength) rec.gl.bufferDataBytes += data.byteLength; return bufferData.apply(this, arguments); };
    }
    const NativeWorker = window.Worker;
    let lastPostedId = -1;
    class RecWorker extends NativeWorker {
      constructor(url, opts) {
        super(url, opts);
        const isProp = String(url).includes('asteroid-propagation-worker');
        this.__isProp = isProp;
        if (isProp) rec.workerSeen = true;
        this.__handler = null;
      }
      postMessage(message, transfer) {
        if (this.__isProp && message && message.type === 'propagate') {
          lastPostedId = message.requestId;
          rec.reqs.push({ t: performance.now(), id: message.requestId, target: message.targetTdbSeconds, rec: rec.recording });
        }
        return super.postMessage(message, transfer);
      }
      set onmessage(handler) {
        this.__handler = handler;
        super.onmessage = (event) => {
          const m = event.data;
          if (!this.__isProp || !m || m.type !== 'propagate-result') {
            if (this.__isProp && m && m.type === 'ready') rec.ready = true;
            handler.call(this, event);
            return;
          }
          const deliver = () => {
            const accepted = m.requestId === lastPostedId;
            const t0 = performance.now();
            handler.call(this, event);
            rec.replies.push({ t: t0, id: m.requestId, target: m.targetTdbSeconds, accepted, handlerMs: performance.now() - t0, rec: rec.recording });
          };
          if (delayMs > 0) setTimeout(deliver, delayMs); else deliver();
        };
      }
      get onmessage() { return this.__handler; }
    }
    window.Worker = RecWorker;
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (rec.recording) rec.longtasks.push({ t: e.startTime, d: e.duration });
      }).observe({ entryTypes: ['longtask'] });
    } catch { /* longtask not supported: the list stays empty and the report says so */ }
    const tick = (t) => { if (rec.recording) rec.frames.push(t); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }, { delayMs: delayReplies, diagMode });

  const t0 = Date.now();
  await page.goto(`${site.url}v2/solar-system/`, { waitUntil: 'load', timeout: 180000 });
  let outcome = 'ok';
  try {
    await page.waitForFunction(() => window.__xmas.workerSeen, null, { timeout: 120000 });
  } catch { outcome = 'no-worker'; }
  if (outcome === 'ok') {
    try { await page.waitForFunction(() => window.__xmas.ready, null, { timeout: 180000 }); } catch { outcome = 'worker-not-ready'; }
  }
  if (outcome === 'ok') {
    try { await page.waitForFunction(() => window.__xmas.replies.length >= 1, null, { timeout: 120000 }); } catch { outcome = 'no-replies'; }
  }
  const readyMs = Date.now() - t0;

  if (mode === 'paused' || mode === 'scrub') {
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
  }
  let focused = null;
  if (args['focus-row']) {
    // Focus an asteroid the way a user does: click its row in the catalog list. Near a focused asteroid some
    // bodies are drawn as instanced cells, so this is the view in which the cell meshes have GPU buffers.
    const row = page.locator('button.catalog-list-row', { hasText: String(args['focus-row']) }).first();
    try { await row.click({ timeout: 20000 }); focused = (await row.textContent())?.trim().slice(0, 60) ?? null; } catch { focused = 'ROW NOT FOUND'; }
    await page.waitForTimeout(4000); // the camera transition
  }
  if (args.wheel) {
    // Zoom with the page's own wheel handler (radius *= exp(deltaY * 0.0015)). Zooming OUT from a focused asteroid
    // until it is under 32 px puts it on the instanced cell path, the only view where cell meshes reach the GPU.
    await page.mouse.move(Math.round(vw / 2), Math.round(vh / 2));
    const total = Number(args.wheel); const step = total >= 0 ? 100 : -100;
    for (let done = 0; Math.abs(done) < Math.abs(total); done += step) { await page.mouse.wheel(0, step); await page.waitForTimeout(60); }
    await page.waitForTimeout(1500);
  }
  await page.waitForTimeout(5000); // settle: first uploads, catalog and cache fetches
  const gl = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const g = c.getContext('webgl2') || c.getContext('webgl');
    if (!g) return null;
    const ext = g.getExtension('WEBGL_debug_renderer_info');
    return ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER);
  });
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    const m = await cdp.send('Performance.getMetrics').catch(() => null);
    const used = await page.evaluate(() => (performance.memory ? performance.memory.usedJSHeapSize : null));
    const gl = await page.evaluate(() => ({ ...window.__xmas.gl, live: window.__xmas.gl.created - window.__xmas.gl.deleted }));
    return { usedJSHeapSize: used, glBuffers: gl, metrics: m ? Object.fromEntries(m.metrics.filter((x) => /JSHeap|Nodes|Documents/.test(x.name)).map((x) => [x.name, x.value])) : null };
  };
  await cdp.send('Performance.enable').catch(() => {});
  const heapStart = args.heap ? await heap() : null;
  await page.evaluate((scrubEveryMs) => {
    const r = window.__xmas; r.frames.length = 0; r.longtasks.length = 0; r.recording = true; r.tStart = performance.now();
    if (window.__xmasDiag) { window.__xmasDiag.replies.length = 0; window.__xmasDiag.frames.length = 0; }
    if (scrubEveryMs > 0) r.scrubTimer = setInterval(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })), scrubEveryMs);
  }, mode === 'scrub' ? scrubMs : 0);
  await page.waitForTimeout(seconds * 1000);
  const raw = await page.evaluate(() => {
    const r = window.__xmas; r.recording = false; if (r.scrubTimer) clearInterval(r.scrubTimer);
    const d = window.__xmasDiag;
    return { frames: r.frames, reqs: r.reqs, replies: r.replies, longtasks: r.longtasks, tStart: r.tStart, tEnd: performance.now(), diag: d ? { replies: d.replies, frames: d.frames } : null };
  });
  const heapEnd = args.heap ? await heap() : null;
  const hud = await page.evaluate(() => document.title);
  await browser.close();
  await site.close();

  const intervals = raw.frames.slice(1).map((t, i) => t - raw.frames[i]);
  const reqs = raw.reqs.filter((r) => r.rec);
  const replies = raw.replies.filter((r) => r.rec);
  const accepted = replies.filter((r) => r.accepted);
  // LIVE lag: the HUD time minus the time of the positions drawn, in seconds. In LIVE a request's target is the HUD
  // time of the frame that posted it, so target - t/1000 is a constant offset; the lag at each frame is then
  // (frame time + offset) - (target of the newest accepted reply). Outside LIVE the lag is not defined here.
  let lag = null;
  if (mode === 'live' && raw.reqs.length > 0) {
    const offs = raw.reqs.map((r) => r.target - r.t / 1000).sort((a, b) => a - b);
    const offset = offs[Math.floor(offs.length / 2)];
    const acc = raw.replies.filter((r) => r.accepted);
    const lags = [];
    let k = -1;
    for (const f of raw.frames) {
      while (k + 1 < acc.length && acc[k + 1].t <= f) k += 1;
      if (k >= 0) lags.push(f / 1000 + offset - acc[k].target);
    }
    lag = quantiles(lags);
  }
  const gaps = accepted.slice(1).map((r, i) => r.t - accepted[i].t);
  const bundle = readdirSync(path.join(clone, 'docs', 'assets')).filter((f) => /^solarSystemV2-.*\.js$/.test(f));
  const git = (...a) => execFileSync('git', ['-C', clone, ...a], { encoding: 'utf8' }).trim();
  return {
    label: args.label ?? path.basename(clone), mode, seconds, viewport: `${vw}x${vh}`, delayRepliesMs: delayReplies,
    outcome, readyMs, errors,
    host: { hostname: os.hostname(), platform: `${os.platform()} ${os.release()}`, cpus: os.cpus().length, cpuModel: os.cpus()[0]?.model, node: process.version },
    browser: { channel: args.channel ?? 'bundled-chromium', version: browser.version(), renderer: gl, softwareRendered: /SwiftShader|llvmpipe|Software/i.test(gl ?? '') },
    build: { kind: 'production (vite build)', commit: git('rev-parse', 'HEAD'), dirty: git('status', '--porcelain', '--', 'src').length > 0, bundle },
    frames: { ...quantiles(intervals), fps: intervals.length ? 1000 / (intervals.reduce((s, x) => s + x, 0) / intervals.length) : null },
    longtasks: { ...quantiles(raw.longtasks.map((l) => l.d)), totalMs: raw.longtasks.reduce((s, l) => s + l.d, 0) },
    worker: {
      requests: reqs.length, replies: replies.length, accepted: accepted.length,
      acceptedPerSecond: accepted.length / seconds, acceptedGapMs: quantiles(gaps),
      handlerMs: quantiles(accepted.map((r) => r.handlerMs)), rejectedHandlerMs: quantiles(replies.filter((r) => !r.accepted).map((r) => r.handlerMs)),
    },
    lagSeconds: lag, heapStart, heapEnd, title: hud, focusedRow: focused,
    scrubMs: mode === 'scrub' ? scrubMs : null,
    diag: raw.diag ? summarizeDiag(raw.diag, diagMode, Boolean(args.rows)) : null,
    rawIntervals: args.raw ? intervals : undefined,
  };
}

function summarizeDiag(diag, diagMode, keepRows) {
  const keys = new Set();
  for (const row of diag.replies) for (const k of Object.keys(row)) if (k !== 't' && k !== 'target') keys.add(k);
  const replyPieces = Object.fromEntries([...keys].map((k) => [k, quantiles(diag.replies.map((r) => r[k]).filter((v) => typeof v === 'number'))]));
  const side = (rows) => {
    const ks = new Set();
    for (const row of rows) for (const k of Object.keys(row)) if (k !== 't' && k !== 'afterReply') ks.add(k);
    return Object.fromEntries([...ks].map((k) => [k, quantiles(rows.map((r) => r[k]).filter((v) => typeof v === 'number'))]));
  };
  return {
    mode: diagMode, acceptedReplies: diag.replies.length, replyPieces,
    framesAfterReply: side(diag.frames.filter((f) => f.afterReply)),
    framesNoReply: side(diag.frames.filter((f) => !f.afterReply)),
    leafChangesPerReply: diag.replies.map((r) => r.leafChanges).filter((v) => typeof v === 'number'),
    rows: keepRows ? diag.replies : undefined,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { // fileURLToPath: correct on Windows too
  const result = await measure();
  if (args.out) writeFileSync(args.out, JSON.stringify(result, null, 1));
  const f = result.frames, w = result.worker;
  console.log(`${result.label} ${result.mode} ${result.viewport} delay=${result.delayRepliesMs} outcome=${result.outcome}` +
    ` | frame ms p50 ${f.p50?.toFixed(1)} p95 ${f.p95?.toFixed(1)} max ${f.max?.toFixed(1)} n=${f.count}` +
    ` | replies accepted ${w.accepted}/${w.replies} handler p50 ${w.handlerMs.p50?.toFixed(1)} p95 ${w.handlerMs.p95?.toFixed(1)}` +
    ` | longtasks n=${result.longtasks.count} total ${result.longtasks.totalMs.toFixed(0)} ms` +
    (result.lagSeconds ? ` | lag s p50 ${result.lagSeconds.p50?.toFixed(2)} max ${result.lagSeconds.max?.toFixed(2)}` : '') +
    ` | ${result.browser.renderer}`);
}

// XMAS_PW_DIR=<playwright folder> node page-requests.mjs <built clone> [--out <file.json>] [--settle 15] [--pages a,b,..]
// Request log per page load on a BUILT page served locally (cache disabled, fresh browser context per page).
// Two independent counts per resource: the local server's own access log (every request that reached it, whoever
// sent it) and the browser's network events (which also name the initiating script). A resource fetched twice in
// one page load shows as count 2 in both.
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { loadPlaywright, serveDocs, BASE } from '../../WS1/scripts/lib-serve.mjs';

const argv = process.argv.slice(2);
const clone = path.resolve(argv[0]);
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : fallback; };
const settleSeconds = Number(opt('settle', '15'));
const PAGES = {
  'solar-system': 'v2/solar-system/',
  porkchop: 'v2/porkchop/',
  'porkchop-body': 'v2/porkchop/?body=99942',
  compare: 'v2/compare/',
  'compare-bodies': 'v2/compare/?bodies=99942,101955',
  about: 'v2/about/',
  'earth-moon': 'v2/earth-moon/',
  'inner-solar-system': 'v2/inner-solar-system/',
  'v2-index': 'v2/',
  root: '',
  legacy: 'legacy/',
};
const wanted = opt('pages', Object.keys(PAGES).join(',')).split(',');
const { chromium } = loadPlaywright();
const site = await serveDocs(path.join(clone, 'docs'));
const browser = await chromium.launch({ headless: true });
const out = { clone, commit: null, host: null, browser: browser.version(), settleSeconds, pages: {} };
try {
  out.commit = execFileSync('git', ['-C', clone, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  // docs/ is build output: what was served is the build of the newest commit that touched src/ or the build config.
  out.lastSourceCommit = execFileSync('git', ['-C', clone, 'log', '-1', '--format=%H', '--', 'src', 'index.html', 'vite.config.ts', 'package.json'], { encoding: 'utf8' }).trim();
  out.host = os.hostname(); out.node = process.version;
} catch { /* not a clone root */ }
for (const name of wanted) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const events = [];
  cdp.on('Network.requestWillBeSent', (e) => {
    const frame = e.initiator?.stack?.callFrames?.[0];
    events.push({ url: e.request.url, type: e.type, initiator: e.initiator?.type, script: frame ? `${frame.url.split('/').pop()}:${frame.lineNumber + 1}:${frame.columnNumber + 1}` : (e.initiator?.url ? e.initiator.url.split('/').pop() : '') });
  });
  const workerRequests = [];
  page.on('worker', (worker) => { workerRequests.push({ workerUrl: worker.url().split('/').pop() }); });
  site.log.length = 0;
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await page.goto(site.url + PAGES[name], { waitUntil: 'load', timeout: 180000 });
  await page.waitForLoadState('networkidle', { timeout: 180000 }).catch(() => {});
  await page.waitForTimeout(settleSeconds * 1000);
  const title = await page.title();
  // INV-040 (no view-time JPL request): every request the page made to a host other than the local server.
  const localHost = new URL(site.url).host;
  const otherHosts = events.filter((e) => /^https?:/.test(e.url) && new URL(e.url).host !== localHost).map((e) => e.url.slice(0, 200));
  // Known-bad control for that list, once per run: a request to a reserved name that cannot resolve (RFC 2606
  // ".invalid") must appear in the browser's request events. Never a real host, never JPL.
  if (out.otherHostControl === undefined) {
    const before = events.length;
    await page.evaluate(() => fetch('https://request-log-control.invalid/x').catch(() => null));
    await page.waitForTimeout(500);
    out.otherHostControl = { url: 'https://request-log-control.invalid/x', recorded: events.slice(before).some((e) => e.url.startsWith('https://request-log-control.invalid/')) };
  }
  const byPath = new Map();
  for (const hit of site.log) {
    const rel = hit.path.slice(BASE.length);
    let bytes = null;
    try { let f = path.join(clone, 'docs', rel); if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); bytes = fs.statSync(f).size; } catch { /* 404 */ }
    const row = byPath.get(rel) ?? { path: rel, serverCount: 0, bytes, browserCount: 0, types: new Set(), scripts: new Set() };
    row.serverCount += 1; byPath.set(rel, row);
  }
  for (const e of events) {
    const u = new URL(e.url); if (!u.pathname.startsWith(BASE)) continue;
    const rel = decodeURIComponent(u.pathname.slice(BASE.length));
    const row = byPath.get(rel) ?? { path: rel, serverCount: 0, bytes: null, browserCount: 0, types: new Set(), scripts: new Set() };
    row.browserCount += 1; row.types.add(e.type); if (e.script) row.scripts.add(`${e.initiator}:${e.script}`); byPath.set(rel, row);
  }
  const rows = [...byPath.values()].map((r) => ({ ...r, types: [...r.types], scripts: [...r.scripts] })).sort((a, b) => (b.bytes ?? 0) * b.serverCount - (a.bytes ?? 0) * a.serverCount);
  out.pages[name] = { url: PAGES[name], title, errors, workers: workerRequests, requests: rows.length, serverHits: site.log.length, otherHosts,
    bytesTotal: rows.reduce((s, r) => s + (r.bytes ?? 0) * r.serverCount, 0), rows };
  console.log(`${name}: ${site.log.length} requests, ${(out.pages[name].bytesTotal / 1e6).toFixed(1)} MB (uncompressed file bytes), fetched more than once: ${rows.filter((r) => r.serverCount > 1).map((r) => `${r.path} x${r.serverCount}`).join(', ') || 'none'}`);
  await context.close();
}
await browser.close(); await site.close();
const outFile = opt('out', null);
if (outFile) fs.writeFileSync(outFile, JSON.stringify(out, null, 1));

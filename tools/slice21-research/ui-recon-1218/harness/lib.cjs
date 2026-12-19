// S21 UI recon 2026-12-18 — shared harness helpers.
// Run with NODE_PATH pointing at a Playwright install OUTSIDE the repository:
//   $env:NODE_PATH = "$env:TEMP\aster-ui-recon-pw\node_modules"
//   node tools/slice21-research/ui-recon-1218/harness/<script>.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT_DIR = path.resolve(__dirname, '..');
const LOCAL_URL = 'http://localhost:5173/asteroid-mining-planner/v2/solar-system/';
const HOOK_URL = 'http://localhost:5174/asteroid-mining-planner/v2/solar-system/';
const LIVE_URL = 'https://hudsonclavin-cloud.github.io/asteroid-mining-planner/v2/solar-system/';
const VIEWPORT = { width: 1440, height: 900 };
const DSF = 2;

async function launch() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--ignore-gpu-blocklist', '--enable-gpu', '--window-position=0,0'],
  });
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: DSF });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  return { browser, context, page, consoleErrors };
}

async function openPage(page, url) {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('canvas', { timeout: 60000 });
  // "still loading" guard: the runtime mounts the canvas only after all fixtures resolve.
  await page.waitForTimeout(2500);
}

async function glInfo(page) {
  return page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return { renderer: 'NO WEBGL' };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
      version: gl.getParameter(gl.VERSION),
      pointSizeRange: Array.from(gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)),
      lineWidthRange: Array.from(gl.getParameter(gl.ALIASED_LINE_WIDTH_RANGE)),
      dpr: window.devicePixelRatio,
      userAgent: navigator.userAgent,
    };
  });
}

function writeJson(name, data) {
  const file = path.join(OUT_DIR, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2).replace(/\r\n/g, '\n') + '\n', 'utf8');
  return file;
}

function pct(sortedAsc, p) {
  if (sortedAsc.length === 0) return null;
  const idx = Math.min(sortedAsc.length - 1, Math.max(0, Math.round((p / 100) * (sortedAsc.length - 1))));
  return sortedAsc[idx];
}

function summarize(values) {
  const v = values.filter((x) => Number.isFinite(x)).slice().sort((a, b) => a - b);
  return {
    n: v.length,
    min: v[0] ?? null,
    p50: pct(v, 50),
    p95: pct(v, 95),
    max: v[v.length - 1] ?? null,
  };
}

module.exports = {
  launch, openPage, glInfo, writeJson, pct, summarize,
  OUT_DIR, LOCAL_URL, HOOK_URL, LIVE_URL, VIEWPORT, DSF,
};

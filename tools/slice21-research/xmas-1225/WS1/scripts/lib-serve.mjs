// Shared by the WS1 browser scripts: a static server for a built docs/ tree under the Pages base path, and the
// Playwright loader. Playwright lives outside the repository; its package folder is given in XMAS_PW_DIR
// (cloud: /opt/node-tools/node_modules/playwright; laptop: the folder under %TEMP% where it was installed).
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

export const BASE = '/asteroid-mining-planner/';
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream',
  '.wasm': 'application/wasm', '.txt': 'text/plain',
};

export function loadPlaywright() {
  const dir = process.env.XMAS_PW_DIR;
  if (!dir) throw new Error('Set XMAS_PW_DIR to the playwright package folder (outside the repository).');
  return createRequire(import.meta.url)(path.resolve(dir));
}

/** Serves <docsDir> at BASE with caching disabled. Resolves to { url, close, log } where log is the request list. */
export async function serveDocs(docsDir) {
  const root = path.resolve(docsDir);
  const log = [];
  const server = createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    log.push({ t: Date.now(), method: req.method, path: pathname });
    if (!pathname.startsWith(BASE)) { res.writeHead(404); res.end(); return; }
    let file = path.join(root, pathname.slice(BASE.length));
    if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
    let size = 0;
    try {
      if (statSync(file).isDirectory()) file = path.join(file, 'index.html');
      size = statSync(file).size;
    } catch { res.writeHead(404); res.end(); return; }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'Content-Length': size,
      'Cache-Control': 'no-store',
    });
    createReadStream(file).pipe(res);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return {
    url: `http://127.0.0.1:${server.address().port}${BASE}`,
    log,
    close: () => new Promise((ok) => server.close(ok)),
  };
}

export function quantiles(values) {
  const v = values.filter((x) => Number.isFinite(x)).slice().sort((a, b) => a - b);
  if (v.length === 0) return { count: 0, p50: null, p95: null, max: null, mean: null };
  const q = (p) => v[Math.min(v.length - 1, Math.max(0, Math.ceil(p * v.length) - 1))];
  return { count: v.length, p50: q(0.5), p95: q(0.95), max: v[v.length - 1], mean: v.reduce((s, x) => s + x, 0) / v.length };
}

export const round = (x, d = 2) => (x === null || x === undefined ? '' : Number(x).toFixed(d));

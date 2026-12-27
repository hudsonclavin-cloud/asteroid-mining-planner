// What every WS3 measurement records about itself (dispatch rule 7.5): host, Node, browser and renderer string, the
// commit the measured build was made from, and that it is a production build served from docs/.
// The commit comes from the stamp build-stamped.sh writes beside docs/ at build time (.xmas-build.json): the script
// that measures never guesses it from the clone's HEAD, which may have moved since the build.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function buildStamp(buildDir) {
  const file = path.join(path.resolve(buildDir), '.xmas-build.json');
  if (!fs.existsSync(file)) return { stamped: false, note: 'no .xmas-build.json beside docs/: build provenance not recorded' };
  return { stamped: true, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
}

export function headOf(dir) {
  try { return execFileSync('git', ['-C', path.resolve(dir), 'rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { return null; }
}

export async function runInfo({ buildDir, browser = null, page = null, script }) {
  const info = {
    script,
    measuredAtUtc: new Date().toISOString(),
    host: os.hostname(), cpus: os.cpus().length, platform: `${os.platform()} ${os.release()}`, node: process.version,
    buildDir: path.resolve(buildDir), build: buildStamp(buildDir),
    served: 'production build (vite build), served from docs/ under /asteroid-mining-planner/, cache disabled',
    timing: 'CLOUD-RELATIVE (cloud host, software renderer)',
  };
  if (browser) info.browser = `chromium ${browser.version()}`;
  if (page) {
    info.renderer = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
    });
    info.userAgent = await page.evaluate(() => navigator.userAgent);
  }
  return info;
}

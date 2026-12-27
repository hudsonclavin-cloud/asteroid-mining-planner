// node laptop-confirm.mjs <built clone> [--main <built clone of main>] [--bad <built clone of the unfixed branch>]
//                         [--seconds 60] [--viewport 1440x900] [--channel chrome] [--delay-replies 0] [--out file.json]
//
// One command for the laptop: LIVE and paused frame-time distributions of the 3D page of a built clone, in real
// Chrome (channel "chrome") on the machine's own GPU, with the WebGL renderer string printed so the reader can see
// which GPU drew it. The cloud numbers of this run are software-rendered and only relative; this script is how a
// frame-time number becomes a laptop number.
//
// Needs:  XMAS_PW_DIR = the folder of an installed "playwright" package OUTSIDE the repository
//         (PowerShell:  $env:XMAS_PW_DIR = "$env:TEMP\aster-pw\node_modules\playwright").
//         Each clone given must have been built:  npm ci ; npm run build   (in that clone, never in the canonical tree).
// It serves each clone's docs/ on 127.0.0.1 under /asteroid-mining-planner/ with caching off. It never opens the
// live site.
//
// Controls. Paused frames of the same clone are the in-run "no reply work" reference. --main adds main's LIVE and
// paused frames (what the thresholds are written against). --bad adds the unfixed branch (expected: LIVE slower
// than paused). The script says which of these were present; without --main the threshold lines are not scored.
//
// The three threshold lines at the end are Nova's PROPOSED thresholds (dispatch S21-XMAS-BURN-2026-12-25-A, WS1
// step 8). They are printed as "met / not met against the proposal". Hudson rules; this script does not.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const option = (name, fallback = null) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : fallback);
const candidate = argv[0] && !argv[0].startsWith('--') ? path.resolve(argv[0]) : null;
if (!candidate) {
  console.error('usage: node laptop-confirm.mjs <built clone> [--main <clone>] [--bad <clone>] [--seconds 60] [--channel chrome]');
  process.exit(64);
}
if (!process.env.XMAS_PW_DIR) {
  console.error('Set XMAS_PW_DIR to the folder of a playwright package installed outside the repository.');
  process.exit(64);
}
const seconds = option('seconds', '60');
const viewport = option('viewport', '1440x900');
const channel = option('channel', 'chrome');
const delay = option('delay-replies', '0');
const clones = [['candidate', candidate], ['main', option('main')], ['bad', option('bad')]].filter(([, p]) => p).map(([label, p]) => [label, path.resolve(p)]);
for (const [label, clonePath] of clones) {
  if (!existsSync(path.join(clonePath, 'docs', 'index.html'))) {
    console.error(`${label}: ${clonePath} has no built docs/. In that clone run: npm ci ; npm run build`);
    process.exit(66);
  }
}

const tmp = mkdtempSync(path.join(os.tmpdir(), 'xmas-laptop-confirm-'));
const runs = [];
for (const [label, clonePath] of clones) {
  for (const mode of ['live', 'paused']) {
    const outFile = path.join(tmp, `${label}-${mode}.json`);
    const args = [path.join(here, 'frames.mjs'), '--clone', clonePath, '--label', label, '--mode', mode, '--seconds', seconds, '--viewport', viewport, '--out', outFile];
    if (channel !== 'bundled') args.push('--channel', channel);
    if (mode === 'live' && delay !== '0') args.push('--delay-replies', delay);
    process.stderr.write(`measuring ${label} ${mode} for ${seconds} s ...\n`);
    const child = spawnSync(process.execPath, args, { encoding: 'utf8', env: process.env });
    if (child.status !== 0 || !existsSync(outFile)) {
      runs.push({ label, mode, outcome: 'harness-failed', error: (child.stderr || child.stdout || '').trim().split('\n').slice(-3).join(' | ') });
      continue;
    }
    runs.push(JSON.parse(readFileSync(outFile, 'utf8')));
  }
}

const find = (label, mode) => runs.find((r) => r.label === label && r.mode === mode && r.outcome === 'ok');
const fmt = (v, digits = 1) => (typeof v === 'number' ? v.toFixed(digits) : 'n/a');
console.log('');
console.log('label      mode    outcome            frames  p50 ms  p95 ms  max ms  replies accepted/all  handler p50/p95 ms  lag p50/max s');
for (const r of runs) {
  if (r.outcome !== 'ok') { console.log(`${r.label.padEnd(10)} ${r.mode.padEnd(7)} ${String(r.outcome).padEnd(18)} ${r.error ?? ''}`); continue; }
  console.log(`${r.label.padEnd(10)} ${r.mode.padEnd(7)} ${r.outcome.padEnd(18)} ${String(r.frames.count).padStart(6)}  ${fmt(r.frames.p50).padStart(6)}  ${fmt(r.frames.p95).padStart(6)}  ${fmt(r.frames.max).padStart(6)}  ${`${r.worker.accepted}/${r.worker.replies}`.padStart(20)}  ${`${fmt(r.worker.handlerMs.p50)}/${fmt(r.worker.handlerMs.p95)}`.padStart(18)}  ${r.lagSeconds ? `${fmt(r.lagSeconds.p50, 2)}/${fmt(r.lagSeconds.max, 2)}` : 'n/a'}`);
}
const first = runs.find((r) => r.outcome === 'ok');
if (first) {
  console.log('');
  console.log(`host      ${first.host.hostname}, ${first.host.platform}, ${first.host.cpus} x ${first.host.cpuModel}, Node ${first.host.node}`);
  console.log(`browser   channel ${first.browser.channel}; WebGL renderer: ${first.browser.renderer}`);
  console.log(`build     production (vite build) of each clone; viewport ${viewport}; ${seconds} s per run; reply delay ${delay} ms`);
  if (first.browser.softwareRendered) {
    console.log('WARNING   this renderer is software (no GPU). These are not laptop numbers; they are only relative to each other.');
  }
}

const candLive = find('candidate', 'live'); const candPaused = find('candidate', 'paused');
const mainLive = find('main', 'live'); const mainPaused = find('main', 'paused');
const badLive = find('bad', 'live'); const badPaused = find('bad', 'paused');
console.log('');
console.log(`controls  candidate paused: ${candPaused ? 'present' : 'ABSENT'}; main: ${mainLive && mainPaused ? 'present' : 'ABSENT'}; unfixed branch: ${badLive ? 'present' : 'ABSENT'}`);
if (badLive && badPaused) {
  const separates = badLive.frames.p50 > badPaused.frames.p50 * 1.25;
  console.log(`          known-bad check: unfixed LIVE p50 ${fmt(badLive.frames.p50)} ms against its paused p50 ${fmt(badPaused.frames.p50)} ms: ${separates ? 'the harness sees the slowdown' : 'NO slowdown seen on this machine, so a "met" below proves little'}`);
}
if (candLive && candLive.worker.accepted === 0) {
  console.log('          the candidate accepted 0 replies in LIVE: the asteroids did not move, so its LIVE frame time is not the fixed state.');
}
const verdicts = [];
if (candLive && mainLive) {
  const refresh = Math.min(...runs.filter((r) => r.outcome === 'ok').map((r) => r.frames.p50));
  const d50 = candLive.frames.p50 - mainLive.frames.p50;
  const tol = Math.max(1, 0.05 * mainLive.frames.p50);
  const mainNote = mainLive.worker.accepted > 0
    ? `; main accepted ${mainLive.worker.accepted} replies in LIVE on this machine, so main LIVE is not the frozen state Night B saw`
    : '; main accepted 0 replies in LIVE (its asteroids are frozen), as in Night B';
  verdicts.push({ threshold: 'LIVE frame p50 equals main LIVE frame p50', candidate: candLive.frames.p50, reference: mainLive.frames.p50,
    state: Math.abs(d50) <= tol ? 'met' : (d50 < 0 ? 'faster' : 'NOT met'),
    note: `difference ${fmt(d50)} ms; "equal" here means within 5% or 1 ms; smallest p50 seen ${fmt(refresh)} ms${mainNote}` });
  verdicts.push({ threshold: 'LIVE frame p95 at most 2 x main LIVE frame p95', candidate: candLive.frames.p95, reference: 2 * mainLive.frames.p95, state: candLive.frames.p95 <= 2 * mainLive.frames.p95 ? 'met' : 'NOT met', note: '' });
}
if (candLive) {
  verdicts.push({ threshold: 'script time in the reply handler at most 8 ms p95', candidate: candLive.worker.handlerMs.p95, reference: 8, state: typeof candLive.worker.handlerMs.p95 === 'number' && candLive.worker.handlerMs.p95 <= 8 ? 'met' : 'NOT met', note: `over ${candLive.worker.accepted} accepted replies; the frame after a reply also does work, see the paused comparison` });
}
if (candLive && candPaused) {
  console.log(`          candidate LIVE p50 ${fmt(candLive.frames.p50)} ms against its own paused p50 ${fmt(candPaused.frames.p50)} ms (difference ${fmt(candLive.frames.p50 - candPaused.frames.p50)} ms)`);
}
console.log('');
console.log("Against Nova's PROPOSED thresholds (not a ruling):");
if (verdicts.length === 0) console.log('  not scored: no successful candidate LIVE run');
for (const v of verdicts) console.log(`  ${v.state.padEnd(7)}  ${v.threshold}: ${fmt(v.candidate)} against ${fmt(v.reference)}${v.note ? ` (${v.note})` : ''}`);
if (!mainLive) console.log('  the two frame-time lines need --main <built clone of main> and were not scored');

const outFile = option('out');
if (outFile) writeFileSync(outFile, JSON.stringify({ runs, verdicts, proposedThresholdsOnly: true }, null, 1));
process.exitCode = runs.some((r) => r.outcome !== 'ok') ? 2 : 0;

// laptop-turns.mjs - lets two workers share one laptop. Written and tested by Nova, 2026-12-30.
// Two marker files in one signal folder, outside the repository:
//   QUIET  someone needs a quiet machine (written by quiet-on, removed by quiet-off)
//   IDLE   no mutant is running (written by the mutants loop between slices and at its end)
// The loop removes IDLE first and looks for QUIET second; quiet-on writes QUIET first and looks for IDLE second.
// In that order at least one of the two always sees the other, so a quiet turn never overlaps a slice.
//
//   node laptop-turns.mjs quiet-on  --signal <dir> [--max-minutes 60]     exit 0 quiet, exit 3 still busy at the limit
//   node laptop-turns.mjs quiet-off --signal <dir>
//   node laptop-turns.mjs mutants   --signal <dir> --runner <mutate-win.mjs> --mutants <f> --order <f>
//        --clones <c0,c1> --baselines <b0,b1> --out <dir> [--slice-seconds 600]
//        exit 0 every mutant has a result, exit 2 a stop condition (the reason is printed and logged)
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';

const command = process.argv[2];
const argv = process.argv.slice(3);
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : fallback; };
const need = (name) => { const v = opt(name); if (!v) { console.error(`missing --${name}`); process.exit(64); } return v; };
const signal = path.resolve(need('signal'));
fs.mkdirSync(signal, { recursive: true });
const QUIET = path.join(signal, 'QUIET');
const IDLE = path.join(signal, 'IDLE');
const stamp = () => new Date().toISOString();
const put = (file) => fs.writeFileSync(file, `${stamp()} pid ${process.pid}\n`);
const drop = (file) => fs.rmSync(file, { force: true });
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const POLL_MS = Number(opt('poll-ms', '15000'));

if (command === 'quiet-on') {
  const limit = Number(opt('max-minutes', '60')) * 60_000;
  const started = Date.now();
  put(QUIET);
  while (!fs.existsSync(IDLE)) {
    if (Date.now() - started > limit) { console.log(`STILL BUSY after ${Math.round((Date.now() - started) / 1000)} s; QUIET stays requested`); process.exit(3); }
    await sleep(POLL_MS);
  }
  console.log(`QUIET after ${Math.round((Date.now() - started) / 1000)} s`);
} else if (command === 'quiet-off') {
  drop(QUIET);
  console.log('quiet turn over');
} else if (command === 'mutants') {
  const clones = need('clones').split(',').map((p) => path.resolve(p));
  const baselines = need('baselines').split(',').map((p) => path.resolve(p));
  if (clones.length !== baselines.length) { console.error('one baseline per clone'); process.exit(64); }
  const runner = path.resolve(need('runner'));
  const mutants = path.resolve(need('mutants'));
  const order = path.resolve(need('order'));
  const out = path.resolve(need('out'));
  const slice = opt('slice-seconds', '600');
  const total = JSON.parse(fs.readFileSync(order, 'utf8')).length;
  const results = clones.map((_, k) => path.join(out, `results-w${k}.ndjson`));
  const say = (text) => { const line = `${stamp()} ${text}`; console.log(line); fs.appendFileSync(path.join(out, 'slices.log'), `${line}\n`); };
  const stop = (text) => { put(IDLE); say(`STOP ${text}`); process.exit(2); };
  const count = () => {
    const by = {}; const ids = new Set();
    for (const file of results) {
      if (!fs.existsSync(file)) continue;
      for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
        if (!line) continue;
        let r; try { r = JSON.parse(line); } catch { continue; }
        ids.add(r.id); by[r.outcome] = (by[r.outcome] ?? 0) + 1;
      }
    }
    return { done: ids.size, by };
  };
  // A killed run leaves its mutant in the file. Put every copy back before each slice.
  const restore = () => {
    for (const clone of clones) {
      const dirty = execFileSync('git', ['-C', clone, 'status', '--porcelain', '--', 'src/v2'], { encoding: 'utf8' }).trim();
      if (!dirty) continue;
      say(`restored ${path.basename(clone)}: ${dirty.replace(/\s+/g, ' ')}`);
      execFileSync('git', ['-C', clone, 'checkout', '--', 'src/v2']);
    }
  };
  const runSlice = (k) => new Promise((ok) => {
    const child = spawn(process.execPath, [runner, 'run', '--copy', clones[k], '--mutants', mutants, '--baseline', baselines[k],
      '--order', order, '--out', results[k], '--worker', String(k), '--of', String(clones.length), '--max-seconds', slice],
    { stdio: ['ignore', 'pipe', 'pipe'] });
    let text = '';
    child.stdout.on('data', (d) => { text += d; });
    child.stderr.on('data', (d) => { text += d; });
    child.on('close', (code) => {
      let state = null;
      try { state = JSON.parse(text.trim().split('\n').pop()).state; } catch { /* no summary line */ }
      ok({ k, code, state, text });
    });
  });
  let waiting = false;
  for (;;) {
    drop(IDLE);
    if (fs.existsSync(QUIET)) {
      put(IDLE);
      if (!waiting) { say('waiting: a quiet turn is on'); waiting = true; }
      await sleep(POLL_MS);
      continue;
    }
    if (waiting) { say('quiet turn over, going on'); waiting = false; }
    restore();
    const ran = await Promise.all(clones.map((_, k) => runSlice(k)));
    const { done, by } = count();
    say(`slice: ${ran.map((r) => `w${r.k} ${r.state ?? `exit ${r.code}`}`).join(', ')}; ${done} of ${total}; ${JSON.stringify(by)}`);
    const bad = ran.find((r) => r.code !== 0 || !r.state);
    if (bad) stop(`worker ${bad.k} exit ${bad.code}: ${bad.text.trim().slice(-600)}`);
    if (by.error) stop(`${by.error} mutant(s) no longer match the source text`);
    if (ran.every((r) => r.state === 'complete')) {
      if (done !== total) stop(`every worker says complete, but ${done} of ${total} have a result`);
      put(IDLE);
      say(`DONE ${done} of ${total}`);
      process.exit(0);
    }
  }
} else {
  console.error('usage: node laptop-turns.mjs <quiet-on|quiet-off|mutants> --signal <dir> ...');
  process.exit(64);
}

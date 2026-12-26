// S22 full catalog measurement (2026-12-26). Written by Nova. Plain Node, no packages, no network request of any kind.
//   node tools/slice22-research/full-pull-1226/measure.mjs            start, or go on where it stopped
// Options: --store DIR (default: aster-truth-full in the home folder; only read) | --out DIR (default: Downloads/s22-measure)
//          --workers N (default: half the processor's threads) | --limit N (first N checkpoints only)
// For every stored JPL answer: re-hash it, read it, and measure how far four methods end up from it.
// Each finished checkpoint is one file, so closing the window costs at most the checkpoints in progress.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { JD0, DAY, LAST_DAY, buildContext, makeIntegrator, kepler, parseVectors, pushTerms } from './measure-lib.mjs';

const N20 = 1044; // weekly epochs to 2045-12-28, as Night A
export const OUT_COLS = ['des', 'class', 'tier', 'catalog_source', 'min_c3', 'state', 'epochs', 'hash_ok', 'solution', 'solution_date', 'target', 'name_ok',
  'stale_km', 'catalog_epoch_jd', 'int20_km', 'int20_jd', 'int35_km', 'int35_jd', 'int_1y_km', 'int_5y_km', 'nopush20_km', 'nopush35_km',
  'snap20_km', 'anchor91_20_km', 'anchor91_35_km', 'earth_km', 'earth_jd', 'venus_km', 'mars_km', 'jupiter_km', 'mercury_km', 'moon_km',
  'A1', 'A2', 'A3', 'DT', 'AMRAT', 'comet_model', 'steps', 'ms', 'note'];
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const tsv = (text) => { const l = text.split('\n').filter(Boolean); const h = l[0].split('\t'); return l.slice(1).map((x) => { const v = x.split('\t'); return Object.fromEntries(h.map((k, i) => [k, v[i] ?? ''])); }); };

function measureBody(ctx, row, cat, file) {
  const o = Object.fromEntries(OUT_COLS.map((k) => [k, ''])); const t0 = process.hrtime.bigint();
  Object.assign(o, { des: row.des, class: cat?.cls ?? '', tier: cat?.tier ?? '', catalog_source: cat?.src ?? '', min_c3: cat?.c3 ?? '', state: row.state, solution: row.solution, solution_date: row.solution_date, target: row.target, name_ok: row.name_ok, catalog_epoch_jd: cat?.jd ?? '', note: row.note });
  if (row.state !== 'done') return o;
  const gz = fs.readFileSync(file); const raw = zlib.gunzipSync(gz); o.hash_ok = sha(gz) === row.sha256_gz && sha(raw) === row.sha256;
  const text = JSON.parse(raw).result; const { n, jd, s } = parseVectors(text); o.epochs = n;
  for (let i = 0; i < n; i += 1) if (jd[i] !== JD0 + 7 * i) throw new Error(`epoch ${i} is ${jd[i]}`);
  const push = pushTerms(text); if (push) Object.assign(o, { A1: push.A1, A2: push.A2, A3: push.A3, DT: push.DT, AMRAT: push.AMRAT, comet_model: push.comet });
  const pushed = push && (push.A1 || push.A2 || push.A3 || push.AMRAT); const off = (y, i) => Math.hypot(y[0] - s[6 * i], y[1] - s[6 * i + 1], y[2] - s[6 * i + 2]);
  const near = { km: new Float64Array(9).fill(Infinity), day: new Float64Array(9) };
  const forward = (p, watch) => {
    const it = makeIntegrator(ctx, p, { near: watch }); const y = Float64Array.from(s.subarray(0, 6)); const m = { a: 0, aj: 0, b: 0, bj: 0, y1: '', y5: '' };
    for (let i = 1; i < n; i += 1) { it.advance((i - 1) * 7 * DAY, i * 7 * DAY, y); const e = off(y, i); if (i < N20 && e > m.a) { m.a = e; m.aj = jd[i]; } if (e > m.b) { m.b = e; m.bj = jd[i]; } if (i === 52) m.y1 = e; if (i === 261) m.y5 = e; }
    m.steps = it.steps; return m;
  };
  const K = (x) => (x === '' || !Number.isFinite(x) ? '' : x.toFixed(3));
  const main = forward(push, near); Object.assign(o, { int20_km: K(main.a), int20_jd: main.aj, int35_km: K(main.b), int35_jd: main.bj, int_1y_km: K(main.y1), int_5y_km: K(main.y5), steps: main.steps });
  if (pushed) { const np = forward(null, null); o.nopush20_km = K(np.a); o.nopush35_km = K(np.b); }
  ['mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter'].forEach((k, i) => { o[`${k}_km`] = near.km[i].toFixed(0); }); o.earth_jd = (JD0 + near.day[2]).toFixed(2);
  const p = new Float64Array(3);
  if (cat) { // the catalog's own stored state: how far from JPL at its own date, and today's two-body path from it
    const day = cat.jd - JD0;
    if (day >= 0 && day <= 7 * (n - 1)) { const i = Math.floor(day / 7); const y = Float64Array.from(s.subarray(6 * i, 6 * i + 6)); if (day > 7 * i) makeIntegrator(ctx, push).advance(7 * i * DAY, day * DAY, y); o.stale_km = Math.hypot(y[0] - cat.s[0], y[1] - cat.s[1], y[2] - cat.s[2]).toFixed(1); }
    let m = 0; for (let i = 0; i < Math.min(n, N20); i += 1) { kepler(ctx.gmSun, cat.s, (jd[i] - cat.jd) * DAY, p); m = Math.max(m, off(p, i)); } o.snap20_km = m.toFixed(0);
  }
  let a = 0; let b = 0; for (let i = 0; i < n; i += 1) { const at = Math.min(13 * Math.round(i / 13), 13 * Math.floor((n - 1) / 13)); kepler(ctx.gmSun, s.subarray(6 * at, 6 * at + 6), (i - at) * 7 * DAY, p); const e = off(p, i); if (i < N20) a = Math.max(a, e); b = Math.max(b, e); }
  o.anchor91_20_km = a.toFixed(0); o.anchor91_35_km = b.toFixed(0); o.ms = (Number(process.hrtime.bigint() - t0) / 1e6).toFixed(0);
  return o;
}

if (!isMainThread) {
  const { ctx, store, out, catalog } = workerData;
  parentPort.on('message', (b) => {
    if (b === null) process.exit(0);
    const dir = path.join(store, 'batches', String(b).padStart(3, '0')); const rows = tsv(fs.readFileSync(path.join(dir, 'journal.tsv'), 'utf8')); const lines = [OUT_COLS.join('\t')]; let errors = 0;
    for (const row of rows) { let o; try { o = measureBody(ctx, row, catalog.get(row.des), path.join(dir, row.file || 'none')); } catch (e) { errors += 1; o = Object.fromEntries(OUT_COLS.map((k) => [k, ''])); o.des = row.des; o.state = 'measure-error'; o.note = e.message; } lines.push(OUT_COLS.map((k) => String(o[k] ?? '').replace(/[\t\r\n]+/g, ' ')).join('\t')); }
    const f = path.join(out, 'batches', `${String(b).padStart(3, '0')}.tsv.gz`); fs.writeFileSync(`${f}.part`, zlib.gzipSync(lines.join('\n') + '\n')); fs.renameSync(`${f}.part`, f);
    parentPort.postMessage({ b, n: rows.length, errors });
  });
} else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
  const here = path.dirname(fileURLToPath(import.meta.url)); const repo = path.resolve(here, '..', '..', '..');
  const store = path.resolve(opt('--store', path.join(os.homedir(), 'aster-truth-full'))); const out = path.resolve(opt('--out', path.join(os.homedir(), 'Downloads', 's22-measure')));
  const workers = Math.max(1, Number(opt('--workers', Math.max(1, Math.floor(os.cpus().length / 2))))); const started = Date.now();
  fs.mkdirSync(path.join(out, 'batches'), { recursive: true }); fs.mkdirSync(path.join(out, 'journals'), { recursive: true });
  const all = fs.readdirSync(path.join(store, 'batches')).filter((x) => /^\d{3}$/.test(x)).map(Number).sort((x, y) => x - y).slice(0, Number(opt('--limit', Infinity)));
  console.log(`Reading planets and integrating the 13 large asteroids. Store: ${store}`);
  const ctx = buildContext(repo); const read = (f) => JSON.parse(fs.readFileSync(path.join(repo, f), 'utf8'));
  const tier = read('docs/tier-sizing-per-body.json').records; const c3 = new Map(read('docs/lambert-screen-cache.json').bodies.map((b) => [b.designation, b.minC3]));
  const catalog = new Map(Object.values(read('tests/fixtures/v2/nea-catalog-slice9.json').asteroids).map((b) => [b.designation, { cls: b.orbitClass, tier: tier[b.designation]?.tier ?? '', src: b.anchorSource, c3: c3.get(b.designation) ?? '', jd: b.anchor.epochTdbJd, s: Float64Array.from([...b.anchor.positionKm, ...b.anchor.velocityKmPerS]) }]));
  for (const f of ['COMPLETE.json', 'control.json', 'order.json', 'sessions.jsonl', 'run.log']) if (fs.existsSync(path.join(store, f))) fs.writeFileSync(path.join(out, 'journals', `${f}.gz`), zlib.gzipSync(fs.readFileSync(path.join(store, f))));
  for (const b of all) { const id = String(b).padStart(3, '0'); fs.writeFileSync(path.join(out, 'journals', `${id}.journal.tsv.gz`), zlib.gzipSync(fs.readFileSync(path.join(store, 'batches', id, 'journal.tsv')))); }
  const todo = all.filter((b) => !fs.existsSync(path.join(out, 'batches', `${String(b).padStart(3, '0')}.tsv.gz`)));
  console.log(`${all.length} checkpoints, ${all.length - todo.length} already measured, ${workers} workers.`);
  let done = 0; let bodies = 0; let errors = 0; const t1 = Date.now(); const total = todo.length;
  await Promise.all(Array.from({ length: Math.min(workers, Math.max(1, total)) }, () => new Promise((resolve, reject) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { ctx, store, out, catalog } }); const next = () => w.postMessage(todo.length ? todo.shift() : null);
    w.on('message', (m) => { done += 1; bodies += m.n; errors += m.errors; const left = (Date.now() - t1) / done * (total - done) / 6e4; console.log(`${new Date().toLocaleTimeString('sv-SE')}  checkpoint ${m.b}: ${m.n} bodies${m.errors ? `, ${m.errors} ERRORS` : ''}   ${done} of ${total}, about ${Math.ceil(left)} min left`); next(); });
    w.on('error', reject); w.on('exit', resolve); next();
  })));
  let commit = ''; try { commit = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* recorded as unknown */ }
  fs.appendFileSync(path.join(out, 'sessions.jsonl'), JSON.stringify({ utc: new Date().toISOString(), host: os.hostname(), platform: `${os.platform()} ${os.arch()}`, cpu: os.cpus()[0]?.model, node: process.version, commit, workers, checkpoints: done, bodies, errors, seconds: Math.round((Date.now() - started) / 1000) }) + '\n');
  console.log(`MEASURED: ${done} checkpoints, ${bodies} bodies, ${errors} errors, ${Math.round((Date.now() - started) / 60000)} min. Results: ${out}`);
  if (errors) process.exitCode = 1;
}

// S22 full catalog pull (2026-12-26): JPL positions for every body in Aster's catalog, 2026-01-01 to 2060-12-27.
// Written by Nova. Plain Node, no packages. Start and resume are the same command:
//   node tools/slice22-research/full-pull-1226/run.mjs
// Options: --status (progress, safe while it runs) | --verify (re-hash every stored file) | --limit N (stop after
// N new bodies) | --store DIR (default: aster-truth-full in the home folder, outside the repository).
// Rules it keeps:
//   - one request at a time (JPL's API terms); a second copy refuses to start;
//   - every answer is on disk and hashed before its journal line is written, so a crash costs one body at most;
//   - every 500 bodies are a checkpoint: files re-hashed, SEALED.json written, never requested again;
//   - no network or a busy JPL: wait and try again, for as long as it takes;
//   - HTTP 401/403, ten bad answers in a row, or a full disk: stop and say so.
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { UA, HORIZONS, WINDOW, EXPECTED, sha256, safeId, urlOf, parseRecords, describe, judge, nameMatches, recordList, isRecordList, pickRecord, saveRaw, appendDurable } from './lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, '..', '..', '..');
const args = process.argv.slice(2);
const opt = (name, dflt) => (args.includes(name) ? args[args.indexOf(name) + 1] : dflt);
const STORE = path.resolve(opt('--store', path.join(os.homedir(), 'aster-truth-full')));
const LIMIT = Number(opt('--limit', Infinity));
const T = process.env.PULL_TEST ? JSON.parse(process.env.PULL_TEST) : null; // selftest.mjs only: a local fake JPL and short waits
if (T && !/^http:\/\/127\.0\.0\.1:\d+\//.test(T.base)) throw new Error('PULL_TEST only accepts a server on 127.0.0.1');
const BASE = T?.base ?? HORIZONS;
const BATCH = T?.batch ?? 500;
const GAP_MS = T?.gap ?? 250;            // pause between the end of one request and the start of the next
const TIMEOUT_MS = T?.timeout ?? 120_000;
const NET_WAIT = T?.netWait ?? [15_000, 300_000];   // first wait, longest wait (doubling)
const BUSY_WAIT = T?.busyWait ?? [60_000, 1_800_000];
const RETRY_BAD_MS = T?.retryBad ?? 30_000;
const PORT = T?.port ?? 47226;
const GZ_PER_BODY = 140_000;             // about 75 kB for Night A's 1,044 epochs, scaled to 1,827, rounded up
const COLS = ['seq', 'des', 'state', 'utc', 'seconds', 'attempts', 'status', 'bytes', 'sha256', 'sha256_gz', 'gz_bytes', 'block_sha256', 'file', 'command', 'target', 'name_ok', 'solution', 'solution_date', 'epoch_jd', 'note'];
const EXIT = { done: 0, needsHudson: 3, stoppedByUser: 10 };
class Stop extends Error {}

const STATUS = path.join(STORE, 'status.json');
const batchDir = (b) => path.join(STORE, 'batches', String(b).padStart(3, '0'));
const journalPath = (b) => path.join(batchDir(b), 'journal.tsv');
const sealedPath = (b) => path.join(batchDir(b), 'SEALED.json');
const log = (m) => { const line = `${new Date().toLocaleString('sv-SE')}  ${m}`; console.log(line); try { fs.appendFileSync(path.join(STORE, 'run.log'), line + '\n'); } catch { /* the log is a convenience */ } };
const hours = (s) => (s < 5400 ? `${Math.max(1, Math.round(s / 60))} min` : `${(s / 3600).toFixed(1)} h`);

/** Every catalog body, most interesting first: lowest cached C3, then the bodies with none, in catalog order. */
function buildOrder() {
  if (T?.order) return T.order;
  const read = (p) => JSON.parse(fs.readFileSync(path.join(REPO, p), 'utf8'));
  const c3 = new Map(read('docs/lambert-screen-cache.json').bodies.map((b) => [b.designation, b.minC3]));
  return Object.values(read('tests/fixtures/v2/nea-catalog-slice9.json').asteroids)
    .map((b, i) => ({ des: b.designation, epochJd: b.elements?.epochTdbJd ?? null, c3: Number.isFinite(c3.get(b.designation)) ? c3.get(b.designation) : Infinity, i }))
    .sort((a, b) => (a.c3 === b.c3 ? a.i - b.i : a.c3 - b.c3))
    .map(({ des, epochJd }) => ({ des, epochJd }));
}
/** Journal rows of one batch. A last line cut short by a crash is dropped, and its body is asked for again. */
function readJournal(b, repair = false) {
  const f = journalPath(b);
  if (!fs.existsSync(f)) return [];
  let text = fs.readFileSync(f, 'utf8');
  if (!text.endsWith('\n')) { text = text.slice(0, text.lastIndexOf('\n') + 1); if (repair) fs.writeFileSync(f, text); }
  return text.split('\n').filter(Boolean).slice(1).map((l) => { const v = l.split('\t'); return Object.fromEntries(COLS.map((k, i) => [k, v[i] ?? ''])); });
}
const batchCount = (n) => Math.ceil(n / BATCH);

// ---------------------------------------------------------------- worker
let stopping = false; let wake = null;
const sleep = (ms) => new Promise((r) => { if (stopping) return r(); const t = setTimeout(() => { wake = null; r(); }, ms); wake = () => { clearTimeout(t); wake = null; r(); }; });
let lastEnd = 0;

/** One answer from JPL. Waits out network trouble and a busy server. Returns {status, buf, json, seconds, attempts}. */
async function ask(url, label) {
  let net = NET_WAIT[0]; let busy = BUSY_WAIT[0]; let odd = 0;
  for (let attempts = 1; ; attempts++) {
    if (stopping) return null;
    const pause = lastEnd + GAP_MS - Date.now();
    if (pause > 0) await sleep(pause);
    if (stopping) return null;
    const t0 = performance.now(); let status = 0; let buf = null; let why = '';
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      status = res.status; buf = Buffer.from(await res.arrayBuffer());
    } catch (e) { why = String(e.cause?.code ?? e.cause?.message ?? e.name ?? e.message); }
    lastEnd = Date.now();
    const seconds = (performance.now() - t0) / 1000;
    if (why) { log(`no connection (${why}) at ${label}; trying again in ${hours(net / 1000)}`); await sleep(net); net = Math.min(net * 2, NET_WAIT[1]); continue; }
    if (status === 401 || status === 403) throw new Stop(`JPL answered HTTP ${status} at ${label}. Do not restart; tell Nova.`);
    if (status === 429 || status >= 500) { log(`JPL is busy (HTTP ${status}) at ${label}; trying again in ${hours(busy / 1000)}`); await sleep(busy); busy = Math.min(busy * 2, BUSY_WAIT[1]); continue; }
    let json = null;
    try { json = JSON.parse(buf.toString('utf8')); } catch { /* judged below */ }
    if (status === 200 && (!json || (json.result === undefined && json.error === undefined))) {
      // For example the sign-in page of a Wi-Fi network.
      if (++odd < 12) { log(`the answer at ${label} is not from Horizons; trying again in ${hours(net / 1000)}`); await sleep(net); net = Math.min(net * 2, NET_WAIT[1]); continue; }
    }
    return { status, buf, json, seconds, attempts };
  }
}
/** Ask once more before calling an answer bad; "no ephemeris" is JPL's real answer and is not asked twice. */
async function askJudged(command, des, label) {
  let r; let why;
  for (let round = 0; round < 2; round++) {
    r = await ask(urlOf(command, BASE), label);
    if (!r) return null;
    const text = typeof r.json?.result === 'string' ? r.json.result : '';
    if (r.json?.error) why = 'horizons error: ' + String(r.json.error).replace(/\s+/g, ' ').slice(0, 200);
    else if (r.status !== 200) why = `HTTP ${r.status}`;
    else if (!text) why = 'answer is not from Horizons';
    else if (isRecordList(text)) return { ...r, text, why: 'record list', list: true };
    else why = judge(text, des);
    if (!why || /^No ephemeris/.test(why)) return { ...r, text, why };
    if (round === 0) await sleep(RETRY_BAD_MS);
  }
  return { ...r, text: typeof r.json?.result === 'string' ? r.json.result : '', why };
}
async function pullBody(body, seq, b) {
  const label = `body ${seq} (${body.des})`;
  let command = `';${body.des}'`; let how = '';
  let r = await askJudged(command, body.des, label);
  if (!r) return null;
  if (r.list) {
    const list = recordList(r.text); const hit = pickRecord(list, body.des, body.epochJd);
    if (hit) {
      how = `record ${hit.record} (${hit.year}, ${hit.how}) of ${list.length}`; command = `${hit.record};`;
      r = await askJudged(command, body.des, label);
      if (!r) return null;
    } else r.why = `ambiguous: ${list.length} records, none chosen`;
  }
  const ok = !r.why; const file = `${safeId(body.des)}${ok ? '' : '.failed'}.txt.gz`;
  const s = saveRaw(path.join(batchDir(b), file), r.buf);
  const d = describe(r.text);
  const nameOk = r.text.includes('$$SOE') ? (nameMatches(r.text, body.des) ? 'yes' : 'no') : '';
  return { seq, des: body.des, state: ok ? 'done' : 'failed', utc: new Date().toISOString(), seconds: r.seconds.toFixed(3), attempts: r.attempts, status: r.status, bytes: r.buf.length, sha256: s.sha, sha256_gz: s.shaGz, gz_bytes: s.gzBytes, block_sha256: d.blockSha, file, command, target: d.target, name_ok: nameOk, solution: d.solution, solution_date: d.solutionDate, epoch_jd: d.epochJd, note: [r.why, how].filter(Boolean).join('; ') };
}
/** Known-good case: 433 Eros against the truth committed on 2026-09-05. Runs once, before the first body. */
async function control() {
  const f = path.join(STORE, 'control.json');
  if (fs.existsSync(f) || T?.skipControl) return;
  const fx = JSON.parse(fs.readFileSync(path.join(REPO, 'tests/fixtures/v2/nea-drift-truth-2026-2046.json'), 'utf8'));
  const known = fx.targets['433'].records; // [jdTdb, x, y, z, vx, vy, vz], km
  const r = await askJudged("';433'", '433', 'the control (433 Eros)');
  if (!r) return;
  if (r.why) throw new Stop(`the control body 433 failed: ${r.why}`);
  const got = new Map(parseRecords(r.text).map((x) => [x[0], x])); let max = 0; let n = 0;
  for (const k of known) { const g = got.get(k[0]); if (g) { n++; max = Math.max(max, Math.hypot(g[1] - k[1], g[2] - k[2], g[3] - k[3])); } }
  if (n < 1000 || max > 10_000) throw new Stop(`the control body 433 is off: ${n} shared epochs, largest difference ${max.toFixed(1)} km`);
  saveRaw(path.join(STORE, 'control-433.txt.gz'), r.buf);
  fs.writeFileSync(f, JSON.stringify({ utc: new Date().toISOString(), sharedEpochs: n, maxDifferenceKm: max, seconds: r.seconds, ...describe(r.text) }, null, 1) + '\n');
  log(`control passed: 433 Eros agrees with the committed truth within ${max.toFixed(3)} km at ${n} dates`);
}
function seal(b, expected) {
  const rows = readJournal(b); // from disk, not from memory: the checkpoint vouches for what a restart would read
  if (rows.length !== expected.length || new Set(rows.map((r) => r.des)).size !== expected.length || rows.some((r) => !expected.includes(r.des))) throw new Stop(`checkpoint ${b}: the journal holds ${rows.length} bodies, expected ${expected.length}`);
  for (const r of rows) {
    const gz = fs.readFileSync(path.join(batchDir(b), r.file));
    if (sha256(gz) !== r.sha256_gz || sha256(zlib.gunzipSync(gz)) !== r.sha256) throw new Stop(`checkpoint ${b}: ${r.file} no longer matches its hash`);
  }
  const s = { batch: b, bodies: rows.length, done: rows.filter((r) => r.state === 'done').length, failed: rows.filter((r) => r.state === 'failed').length, gzBytes: rows.reduce((a, r) => a + Number(r.gz_bytes), 0), journalSha256: sha256(fs.readFileSync(journalPath(b))), sealedUtc: new Date().toISOString() };
  fs.writeFileSync(sealedPath(b) + '.tmp', JSON.stringify(s, null, 1) + '\n'); fs.renameSync(sealedPath(b) + '.tmp', sealedPath(b));
  return s;
}
function checkDisk(left) {
  const st = fs.statfsSync(STORE); const free = st.bavail * st.bsize; const need = left * GZ_PER_BODY + (T ? 0 : 2e9);
  if (free < need) throw new Stop(`not enough disk space: ${(free / 1e9).toFixed(1)} GB free, about ${(need / 1e9).toFixed(1)} GB needed`);
}
async function worker() {
  // The process that sends the requests holds the lock; Windows and Linux free it when that process ends, however it ends.
  const lock = net.createServer();
  await new Promise((res, rej) => { lock.once('error', rej); lock.listen(PORT, '127.0.0.1', res); }).catch(() => { console.log('Another copy is already running. JPL allows one request at a time, so this one stops.'); process.exit(EXIT.needsHudson); });
  if (process.send) process.on('disconnect', () => { stopping = true; wake?.(); }); // the parent is gone: do not run on unseen
  fs.mkdirSync(path.join(STORE, 'batches'), { recursive: true });
  process.on('SIGINT', () => { if (stopping) process.exit(EXIT.stoppedByUser); stopping = true; log('stopping after the current body (Ctrl+C again to stop at once)'); wake?.(); });
  process.on('SIGTERM', () => { stopping = true; wake?.(); });
  const order = buildOrder(); const total = order.length; const B = batchCount(total);
  const git = (...a) => spawnSync('git', a, { cwd: REPO, encoding: 'utf8' }).stdout?.trim() ?? '';
  const cfg = { window: WINDOW, expected: EXPECTED, bodies: total, batch: BATCH, orderSha256: sha256(JSON.stringify(order)) };
  const cfgPath = path.join(STORE, 'run.json');
  if (fs.existsSync(cfgPath)) { const old = JSON.parse(fs.readFileSync(cfgPath, 'utf8')); for (const k of Object.keys(cfg)) if (JSON.stringify(old[k]) !== JSON.stringify(cfg[k])) throw new Stop(`this folder belongs to a different run (${k} differs). Use another --store.`); }
  else { fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 1) + '\n'); fs.writeFileSync(path.join(STORE, 'order.json'), JSON.stringify(order) + '\n'); }
  appendDurable(path.join(STORE, 'sessions.jsonl'), JSON.stringify({ startUtc: new Date().toISOString(), host: os.hostname(), platform: `${process.platform} ${os.release()}`, node: process.version, commit: git('rev-parse', 'HEAD'), dirty: git('status', '--porcelain', '--', 'tools/slice22-research/full-pull-1226') !== '', gapMs: GAP_MS }) + '\n');

  const c = { done: 0, failed: 0, sealed: 0 };
  const rowsOf = new Map();
  for (let b = 1; b <= B; b++) { const rows = readJournal(b, true); rowsOf.set(b, rows); for (const r of rows) c[r.state]++; if (fs.existsSync(sealedPath(b))) c.sealed++; }
  checkDisk(total - c.done - c.failed);
  log(c.done + c.failed ? `resuming: ${c.done + c.failed} of ${total} bodies already stored, ${c.sealed} of ${B} checkpoints complete` : `starting: ${total} bodies, ${B} checkpoints, saving to ${STORE}`);
  await control();
  let fresh = 0; let badRun = 0; let lastPrint = 0; const cycles = []; let tPrev = Date.now();
  const report = (force) => {
    const n = c.done + c.failed; const per = cycles.length ? cycles.reduce((a, x) => a + x, 0) / cycles.length : 0; const left = (total - n) * per;
    fs.writeFileSync(STATUS + '.tmp', JSON.stringify({ utc: new Date().toISOString(), total, ...c, checkpoints: B, secondsPerBody: Number(per.toFixed(2)), hoursLeft: Number((left / 3600).toFixed(1)) }) + '\n'); try { fs.renameSync(STATUS + '.tmp', STATUS); } catch { /* next minute */ }
    if (force || Date.now() - lastPrint > 60_000) { lastPrint = Date.now(); if (per) log(`${n} of ${total} (${((100 * n) / total).toFixed(1)}%), ${c.failed} without data, ${per.toFixed(1)} s each, about ${hours(left)} left`); }
  };
  for (let b = 1; b <= B && !stopping; b++) {
    if (fs.existsSync(sealedPath(b))) continue;
    const rows = rowsOf.get(b); const have = new Set(rows.map((r) => r.des));
    const bodies = order.slice((b - 1) * BATCH, b * BATCH);
    fs.mkdirSync(batchDir(b), { recursive: true });
    if (!fs.existsSync(journalPath(b)) || !fs.statSync(journalPath(b)).size) appendDurable(journalPath(b), COLS.join('\t') + '\n');
    for (let k = 0; k < bodies.length && !stopping; k++) {
      if (have.has(bodies[k].des)) continue;
      if (fresh >= LIMIT) { stopping = true; log(`limit of ${LIMIT} reached`); break; }
      const row = await pullBody(bodies[k], (b - 1) * BATCH + k + 1, b);
      if (!row) break;
      appendDurable(journalPath(b), COLS.map((x) => String(row[x] ?? '').replace(/[\t\r\n]+/g, ' ')).join('\t') + '\n');
      rows.push(Object.fromEntries(COLS.map((x) => [x, String(row[x] ?? '')]))); c[row.state]++; fresh++;
      if (row.state === 'failed') log(`no data for ${row.des}: ${row.note}`);
      badRun = row.state === 'failed' && !/^No ephemeris/.test(row.note) ? badRun + 1 : 0;
      if (badRun >= 10) throw new Stop(`ten bad answers in a row, the last for ${row.des}: ${row.note}`);
      cycles.push((Date.now() - tPrev) / 1000); tPrev = Date.now(); if (cycles.length > 200) cycles.shift();
      report(false);
    }
    if (rows.length === bodies.length) { const s = seal(b, bodies.map((x) => x.des)); c.sealed++; log(`checkpoint ${c.sealed} of ${B}: ${s.done} stored, ${s.failed} without data, all files re-checked`); checkDisk(total - c.done - c.failed); tPrev = Date.now(); }
  }
  report(true);
  if (c.sealed === B) {
    fs.writeFileSync(path.join(STORE, 'COMPLETE.json'), JSON.stringify({ utc: new Date().toISOString(), ...c, total, seals: Array.from({ length: B }, (_, i) => JSON.parse(fs.readFileSync(sealedPath(i + 1), 'utf8'))) }, null, 1) + '\n');
    log(`COMPLETE: ${c.done} bodies stored, ${c.failed} without data.`); return EXIT.done;
  }
  log('stopped. Nothing is lost: run the same command to go on.'); return EXIT.stoppedByUser;
}

// ---------------------------------------------------------------- the rest
function status() {
  if (!fs.existsSync(STATUS)) { console.log(`nothing stored yet in ${STORE}`); return; }
  const s = JSON.parse(fs.readFileSync(STATUS, 'utf8')); const age = (Date.now() - Date.parse(s.utc)) / 1000; const n = s.done + s.failed;
  console.log(`${n} of ${s.total} bodies (${((100 * n) / s.total).toFixed(1)}%), ${s.failed} without data, ${s.sealed} of ${s.checkpoints} checkpoints complete`);
  if (n < s.total) console.log(age < 600 ? `running, ${s.secondsPerBody} s each, about ${hours(s.hoursLeft * 3600)} left` : `last progress ${hours(age)} ago: not running, or waiting for the network (see run.log)`);
}
function verify() {
  let n = 0; let bad = 0;
  for (const d of fs.readdirSync(path.join(STORE, 'batches')).sort()) for (const r of readJournal(Number(d))) {
    n++; let ok = false;
    try { const gz = fs.readFileSync(path.join(batchDir(Number(d)), r.file)); ok = sha256(gz) === r.sha256_gz && sha256(zlib.gunzipSync(gz)) === r.sha256; } catch { /* missing or unreadable */ }
    if (!ok) { bad++; console.log(`BAD ${d}/${r.file}`); }
  }
  console.log(`${n} files checked, ${bad} bad`); return bad ? 1 : 0;
}
/** Ask Windows to stay awake while this process lives. It changes no setting and ends with the process. */
function keepAwake() {
  if (process.platform !== 'win32') return;
  const ps = `$k = Add-Type -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);' -Name Awake -Namespace Aster -PassThru; [void]$k::SetThreadExecutionState([uint32]2147483649); Wait-Process -Id ${process.pid}`;
  spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { stdio: 'ignore', windowsHide: true }).on('error', () => console.log('could not ask Windows to stay awake; set sleep to Never while this runs')).unref();
}
async function supervise() {
  fs.mkdirSync(STORE, { recursive: true });
  keepAwake();
  process.on('SIGINT', () => { /* the worker hears Ctrl+C too and stops cleanly */ });
  const count = () => { try { const s = JSON.parse(fs.readFileSync(STATUS, 'utf8')); return s.done + s.failed; } catch { return 0; } };
  for (let crashes = 0, before = count(); ;) {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--worker', ...args], { stdio: ['inherit', 'inherit', 'inherit', 'ipc'] });
    if (T) process.on('SIGTERM', () => child.kill('SIGTERM'));
    const code = await new Promise((r) => child.on('exit', (x) => r(x ?? 1)));
    if (Object.values(EXIT).includes(code)) process.exit(code);
    const now = count(); crashes = now > before ? 1 : crashes + 1; before = now;
    if (crashes >= 10) { log('ten crashes without progress. Stopped; send Nova the end of run.log.'); process.exit(EXIT.needsHudson); }
    const wait = T ? 50 : Math.min(30_000 * crashes, 300_000);
    log(`the worker ended unexpectedly (code ${code}); starting it again in ${hours(wait / 1000)}`);
    await new Promise((r) => setTimeout(r, wait));
  }
}

if (args.includes('--status')) status();
else if (args.includes('--verify')) process.exitCode = verify();
else if (args.includes('--worker')) worker().then((c) => process.exit(c)).catch((e) => { log(e instanceof Stop ? `STOPPED: ${e.message}` : `crash: ${e.stack}`); process.exit(e instanceof Stop ? EXIT.needsHudson : 1); });
else supervise();

// Self-test of run.mjs against a fake JPL on 127.0.0.1. No request leaves this machine.
//   node tools/slice22-research/full-pull-1226/selftest.mjs
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { EXPECTED, judge, nameMatches, recordList, pickRecord, sha256 } from './lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)); const REPO = path.resolve(here, '..', '..', '..');
const RUN = path.join(here, 'run.mjs'); const NIGHT = path.join(REPO, 'tools/slice22-research/validation-1224/raw');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fullpull-')); let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); };
const textOf = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(NIGHT, f)))).result;

// 1. The rules on JPL's real answers from Night A (1,044 epochs each).
{
  EXPECTED.records = 1044; let n = 0; let good = 0; let named = 0;
  for (const f of fs.readdirSync(NIGHT).filter((x) => x.startsWith('vec_') && x.endsWith('.gz'))) { const t = textOf(f); if (!t.includes('$$SOE')) continue; n++; const des = f.slice(4, -7).replace(/__rec.*/, '').replace(/_/g, ' '); if (!judge(t, des)) good++; if (nameMatches(t, des)) named++; }
  check('real answers accepted', n === 198 && good === 198 && named === 198, `${good} of ${n}, names ${named}`);
  const t = textOf('vec_433.txt.gz'.replace('433', fs.readdirSync(NIGHT).find((x) => x.startsWith('vec_2010_XB73')) ? '2010_XB73' : '433'));
  const breaks = { 'wrong frame': t.replace('Reference frame : ICRF', 'Reference frame : B1950'), 'wrong centre': t.replace('Center body name: Sun (10)', 'Center body name: Earth (399)'), 'wrong units': t.replace('Output units    : KM-S', 'Output units    : AU-D'), 'cut short': t.slice(0, t.indexOf('$$EOE') - 900) + '$$EOE', 'no end marker': t.slice(0, t.indexOf('$$EOE') - 900), 'bad number': t.replace(/ X =\s*\S+/, ' X = ********') };
  for (const [k, v] of Object.entries(breaks)) check(`refused: ${k}`, v !== t && judge(v, '2010 XB73') !== null, judge(v, '2010 XB73') ?? 'accepted');
  const p24 = pickRecord(recordList(textOf('vec_24P.txt.gz')), '24P', 2460190.5); const p73 = pickRecord(recordList(textOf('vec_73P_B.txt.gz')), '73P-B', 2453880.5);
  check('the two comets that failed on Night A now resolve', p24?.record === '90000356' && p73?.how !== undefined, `24P ${p24?.record} (${p24?.year}); 73P-B ${p73?.record} (${p73?.year}, match ${p73?.match})`);
  const p67 = pickRecord(recordList(textOf('vec_67P.txt.gz')), '67P', 2457247.5); check('67P picks the Night A record', p67?.record === '90000703', p67?.record);
  EXPECTED.records = 1827;
}

// 2. The fake JPL.
const fx = JSON.parse(fs.readFileSync(path.join(REPO, 'tests/fixtures/v2/nea-drift-truth-2026-2046.json'), 'utf8'));
const erosRec = fx.targets['433'].records;
const headOf = (name) => `Rec #:1 Soln.date: 2026-Dec-05_05:48:24\n  EPOCH=  2455533.5 !\nTarget body name: ${name}   {source: JPL#7}\nCenter body name: Sun (10)   {source: DE441}\nCenter-site name: BODY CENTER\nOutput units    : KM-S\nOutput type     : GEOMETRIC cartesian states\nReference frame : ICRF\n`;
function vectors(name, shift = 0, records = 1827) {
  const E = (x) => x.toExponential(15).toUpperCase(); let s = headOf(name) + '$$SOE\n'; const isEros = /Eros/.test(name);
  for (let i = 0; i < records; i++) { const k = isEros && erosRec[i] ? erosRec[i] : [0, 1e8 + i, 2e8, 3e7, 1, 2, 3]; s += `${(2461041.5 + 7 * i).toFixed(9)} = A.D. 2026-Jan-01 00:00:00.0000 TDB \n X = ${E(k[1] + shift)} Y =${E(k[2])} Z = ${E(k[3])}\n VX= ${E(k[4])} VY= ${E(k[5])} VZ= ${E(k[6])}\n`; }
  return s + '$$EOE\n';
}
function fakeJpl(trouble = {}) {
  const st = { requests: 0, active: 0, maxActive: 0, per: new Map(), ua: new Set() };
  const srv = http.createServer((req, res) => {
    st.requests++; st.active++; st.maxActive = Math.max(st.maxActive, st.active); st.ua.add(req.headers['user-agent']);
    const cmd = new URL(req.url, 'http://x').searchParams.get('COMMAND'); const des = cmd.replace(/[';]/g, ''); const k = (st.per.get(des) ?? 0) + 1; st.per.set(des, k);
    let closed = false; const end = () => { if (!closed) { closed = true; st.active--; } }; res.on('close', end);
    const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(body); };
    const ok = (text) => send(200, JSON.stringify({ signature: { version: '1.2' }, result: `Ephemeris / API_USER ${new Date().toISOString()}\n` + text }));
    setTimeout(() => {
      const t = trouble[des]; const first = Array.isArray(t) ? t[k - 1] : t;
      if (first === 'drop') return req.socket.destroy(); if (first === 'hang') return; if (first === 503) return send(503, 'busy'); if (first === 403) return send(403, 'no'); if (first === 'wifi') return send(200, '<html>Sign in to the network</html>'); if (first === 'short') return ok(vectors(`(${des})`, 0, 1500)); if (first === 'junk') return ok('something else');
      if (first === 'gone') return ok('No ephemeris for target "(gone)" after A.D. 2008-OCT-07 02:45:00.0000 TDB'); if (first === 'renamed') return ok(vectors('(1999 ZZ9)')); if (first === 'comets') return ok(textOf('vec_24P.txt.gz')); if (first === 'far') return ok(vectors('433 Eros (A898 PA)', 20000));
      return ok(vectors(des === '433' ? '433 Eros (A898 PA)' : /^9000/.test(des) ? '24P/Schaumasse' : `(${des})`));
    }, 3);
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ st, base: `http://127.0.0.1:${srv.address().port}/api`, close: () => { srv.closeAllConnections(); srv.close(); } })));
}
let port = 47300;
const cfg = (jpl, order, extra = {}) => ({ base: jpl.base, order, batch: 10, gap: 1, timeout: 400, netWait: [5, 20], busyWait: [5, 20], retryBad: 5, port: port++, ...extra });
const start = (store, c, more = []) => { const p = spawn(process.execPath, [RUN, '--store', store, ...more], { env: { ...process.env, PULL_TEST: JSON.stringify(c) }, stdio: ['ignore', 'pipe', 'pipe'], detached: true }); p.out = ''; p.stdout.on('data', (d) => { p.out += d; }); p.stderr.on('data', (d) => { p.out += d; }); p.finished = new Promise((r) => p.on('exit', (code) => r(code))); return p; };
const rowsIn = (store) => fs.readdirSync(path.join(store, 'batches')).flatMap((d) => { const f = path.join(store, 'batches', d, 'journal.tsv'); if (!fs.existsSync(f)) return []; const [h, ...l] = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean); const c = h.split('\t'); return l.map((x) => Object.fromEntries(x.split('\t').map((v, i) => [c[i], v]))); });
const verify = (store, c) => spawnSync(process.execPath, [RUN, '--store', store, '--verify'], { env: { ...process.env, PULL_TEST: JSON.stringify(c) }, encoding: 'utf8' });
const order = Array.from({ length: 45 }, (_, i) => ({ des: `2020 AB${i}`, epochJd: 2461160.5 })); order[7] = { des: '24P', epochJd: 2460190.5 };

{ // A whole run with every kind of trouble once.
  const jpl = await fakeJpl({ '2020 AB1': ['drop', 'drop'], '2020 AB2': [503], '2020 AB3': ['wifi', 'wifi'], '2020 AB4': ['short'], '2020 AB5': 'gone', '2020 AB6': 'renamed', '24P': 'comets', '2020 AB8': ['hang'], '2020 AB9': 'short' });
  const store = path.join(tmp, 'a'); const c = cfg(jpl, order); const p = start(store, c); const code = await p.finished; const rows = rowsIn(store); const by = Object.fromEntries(rows.map((r) => [r.des, r]));
  check('whole run completes', code === 0 && fs.existsSync(path.join(store, 'COMPLETE.json')), `exit ${code}`);
  check('every body exactly once', rows.length === 45 && new Set(rows.map((r) => r.des)).size === 45);
  check('never two requests at once', jpl.st.maxActive === 1, `max ${jpl.st.maxActive} of ${jpl.st.requests} requests`);
  check('Aster names itself to JPL', jpl.st.ua.size === 1 && /^aster-mission-planner/.test([...jpl.st.ua][0]));
  check('survives a dropped line, a busy server, a Wi-Fi page, a cut answer and a hang', ['1', '2', '3', '4', '8'].every((i) => by[`2020 AB${i}`].state === 'done'));
  check('a body JPL has no path for is recorded, not retried', by['2020 AB5'].state === 'failed' && jpl.st.per.get('2020 AB5') === 1, by['2020 AB5'].note);
  check('a lastingly cut answer is recorded as failed', by['2020 AB9'].state === 'failed', by['2020 AB9'].note);
  check('a renamed body is kept and flagged', by['2020 AB6'].state === 'done' && by['2020 AB6'].name_ok === 'no');
  check('comet apparition chosen and recorded', by['24P'].state === 'done' && by['24P'].command === '90000356;', by['24P'].note);
  check('control against the committed 433 truth ran and passed', JSON.parse(fs.readFileSync(path.join(store, 'control.json'))).maxDifferenceKm < 1e-3);
  check('--verify passes', verify(store, c).status === 0, verify(store, c).stdout.trim());
  const before = jpl.st.requests; check('running it again asks JPL for nothing', (await start(store, c).finished) === 0 && jpl.st.requests === before);
  const f = path.join(store, 'batches', '002', rows[12].file); const b = fs.readFileSync(f); b[b.length >> 1] ^= 1; fs.writeFileSync(f, b);
  check('--verify catches one flipped bit', verify(store, c).status === 1); jpl.close();
}
{ // Hard kills (power loss) at random moments, plus a journal line cut in half, then the same command again.
  const jpl = await fakeJpl(); const store = path.join(tmp, 'b'); const c = cfg(jpl, order); let kills = 0; let torn = 0; let code = null; let seed = 7;
  for (let i = 0; i < 60 && code !== 0; i++) {
    const p = start(store, { ...c, port: port++ }); seed = (seed * 48271) % 2147483647; const done = await Promise.race([p.finished, new Promise((r) => setTimeout(() => r('kill'), 90 + (seed % 260)))]);
    if (done !== 'kill') { code = done; break; }
    try { process.kill(-p.pid, 'SIGKILL'); } catch { /* already gone */ } await p.finished; kills++;
    if (kills % 3 === 0 && fs.existsSync(path.join(store, 'batches'))) for (const d of fs.readdirSync(path.join(store, 'batches'))) { const f = path.join(store, 'batches', d, 'journal.tsv'); if (fs.existsSync(f) && !fs.existsSync(path.join(store, 'batches', d, 'SEALED.json')) && fs.readFileSync(f, 'utf8').split('\n').length > 3) { fs.truncateSync(f, fs.statSync(f).size - 40); torn++; } }
  }
  const rows = rowsIn(store); const extra = jpl.st.requests - 46;
  check('killed over and over, still completes', code === 0 && kills >= 5, `${kills} kills, ${torn} torn journal lines`);
  check('no body lost or doubled after the kills', rows.length === 45 && new Set(rows.map((r) => r.des)).size === 45 && verify(store, c).status === 0);
  check('a kill costs at most one body', extra <= kills + torn + 1, `${extra} repeated requests for ${kills} kills and ${torn} torn lines`); jpl.close();
}
{ // A journal line cut in half by a crash: that body is asked for again, and nothing is glued onto the stump.
  const jpl = await fakeJpl(); const store = path.join(tmp, 't'); const c = cfg(jpl, order); await start(store, c, ['--limit', '5']).finished;
  const f = path.join(store, 'batches', '001', 'journal.tsv'); fs.truncateSync(f, fs.statSync(f).size - 40); const code = await start(store, { ...c, port: port++ }).finished; const rows = rowsIn(store);
  check('a torn journal line is repaired', code === 0 && rows.length === 45 && new Set(rows.map((r) => r.des)).size === 45 && jpl.st.per.get('2020 AB4') === 2 && jpl.st.per.get('2020 AB3') === 1); jpl.close();
}
{ // A worker that dies alone is started again by its parent.
  const jpl = await fakeJpl(); const store = path.join(tmp, 'c'); const p = start(store, cfg(jpl, order, { gap: 15 })); await new Promise((r) => setTimeout(r, 450));
  const kids = spawnSync('pgrep', ['-P', String(p.pid)], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean); for (const k of kids) process.kill(Number(k), 'SIGKILL');
  check('a dead worker is restarted without help', (await p.finished) === 0 && /starting it again/.test(p.out) && rowsIn(store).length === 45, `${kids.length} worker killed`); jpl.close();
}
{ // The parent dies alone: the worker must not run on unseen, and a new start must not overlap with it.
  const jpl = await fakeJpl(); const store = path.join(tmp, 'h'); const c = cfg(jpl, order, { gap: 15 }); const p = start(store, c); await new Promise((r) => setTimeout(r, 450));
  process.kill(p.pid, 'SIGKILL'); await new Promise((r) => setTimeout(r, 250)); const n = jpl.st.requests; await new Promise((r) => setTimeout(r, 250));
  check('a worker without its parent stops', jpl.st.requests === n && n < 46, `${n} requests, then none`);
  check('and the next start finishes the job', (await start(store, c).finished) === 0 && rowsIn(store).length === 45 && jpl.st.maxActive === 1); jpl.close();
}
{ // Things that must stop it.
  const j1 = await fakeJpl({ '2020 AB3': 403 }); const p1 = start(path.join(tmp, 'd'), cfg(j1, order)); check('HTTP 403 stops the run', (await p1.finished) === 3 && /Do not restart/.test(p1.out) && j1.st.per.get('2020 AB3') === 1); j1.close();
  const j2 = await fakeJpl(Object.fromEntries(order.map((o) => [o.des, 'junk']))); const p2 = start(path.join(tmp, 'e'), cfg(j2, order)); check('ten bad answers in a row stop the run', (await p2.finished) === 3 && rowsIn(path.join(tmp, 'e')).length === 10); j2.close();
  const j3 = await fakeJpl({ 433: 'far' }); const p3 = start(path.join(tmp, 'f'), cfg(j3, order)); check('a control that is 20,000 km off stops the run before the first body', (await p3.finished) === 3 && j3.st.requests === 1); j3.close();
  const j4 = await fakeJpl(); const c4 = cfg(j4, order, { gap: 30 }); const a = start(path.join(tmp, 'g'), c4); await new Promise((r) => setTimeout(r, 350)); const b = start(path.join(tmp, 'g'), c4); const bCode = await b.finished; check('a second copy refuses to start and sends nothing', bCode === 3 && /already running/.test(b.out) && j4.st.maxActive === 1 && [...j4.st.per.values()].every((n) => n === 1)); try { process.kill(-a.pid, 'SIGINT'); } catch { /* it already ended: the next check fails */ } check('Ctrl+C stops cleanly', (await a.finished) === 10 && /Nothing is lost/.test(a.out));
  const p5 = start(path.join(tmp, 'g'), { ...c4, port: port++, order: order.slice(1) }); check('a folder from a different run is refused', (await p5.finished) === 3 && /different run/.test(p5.out)); j4.close();
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED'); process.exit(failures ? 1 : 0);

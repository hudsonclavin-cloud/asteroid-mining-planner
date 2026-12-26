// node probe.mjs <absolute repo root with mcp built> <out.json>
import { spawn } from 'node:child_process'; import { readFileSync, writeFileSync } from 'node:fs'; import path from 'node:path';
const [root, out] = process.argv.slice(2);
const srv = spawn(process.execPath, [path.join(root, 'mcp/dist/mcp/src/index.js')], { cwd: root, stdio: ['pipe', 'pipe', 'inherit'] });
let buf = ''; const wait = new Map(); let id = 0;
srv.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); if (l.trim()) { const m = JSON.parse(l); wait.get(m.id)?.(m); } } });
const rpc = (method, params) => new Promise((ok, no) => { const n = ++id; const t = setTimeout(() => no(new Error('timeout ' + method)), 20000); wait.set(n, (m) => { clearTimeout(t); ok(m.result ?? { error: m.error }); }); srv.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
const res = {};
const init = await rpc('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'probe', version: '1' } });
res.initialize = init; srv.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
res['tools/list'] = await rpc('tools/list', {});
const rl = await rpc('resources/list', {}); res['resources/list'] = rl;
for (const r of rl.resources) res['resource ' + r.uri] = await rpc('resources/read', { uri: r.uri });
const pairs = JSON.parse(readFileSync(path.join(root, 'mcp/eval/slice15-eval-pairs.json'))).pairs;
const times = {};
const call = async (key, name, args) => { const t = performance.now(); res[key] = await rpc('tools/call', { name, arguments: args }); times[key] = Math.round(performance.now() - t); };
for (const p of pairs) await call('eval ' + p.id, p.tool_call.name, p.tool_call.arguments);
const cell = (d, o = {}) => ({ designation: d, departureDate: '2028-09-14', tofDays: 212, M: 0, ...o });
const V = 'falcon-heavy-expendable';
for (const d of ['99942', '433', '2020 FK3', '2018 LA', '2015 D1', '3552', '1862', 'nope']) {
  await call('get_body ' + d, 'get_body', { designation: d });
  await call('explain ' + d, 'explain_cell', cell(d));
  await call('explain vehicle ' + d, 'explain_cell', cell(d, { vehicleId: V, siteId: 'cape-canaveral' }));
  await call('explain vandenberg ' + d, 'explain_cell', cell(d, { vehicleId: V, siteId: 'vandenberg-sfb' }));
  await call('dla ' + d, 'dla_feasibility', cell(d, { siteId: 'cape-canaveral' }));
  await call('cost ' + d, 'estimate_mission_cost', cell(d, { vehicleId: V, siteId: 'cape-canaveral' }));
}
for (const a of [{}, { query: '2018 LA' }, { query: '99942' }, { query: 'zzzz' }, { orbitClass: 'ATE', limit: 5 }, { screeningStatus: 'high_departure_c3', limit: 200 }, { limit: 3, cursor: '100' }]) await call('search ' + JSON.stringify(a), 'search_bodies', a);
await call('scan', 'porkchop_scan', { designation: '99942', departureStart: '2028-01-01', departureEnd: '2029-01-01', tofMinDays: 100, tofMaxDays: 400 });
await call('scan incl', 'porkchop_scan', { designation: '99942', departureStart: '2028-01-01', departureEnd: '2029-01-01', tofMinDays: 100, tofMaxDays: 400, includeIneligible: true });
await call('report', 'get_validation_report', {});
for (const [n, a] of [['explain_cell', cell('99942', { tofDays: -1 })], ['explain_cell', cell('99942', { M: 5 })], ['explain_cell', cell('99942', { departureDate: 'x' })], ['get_body', {}], ['get_body', { designation: ' ' }], ['search_bodies', { limit: 0 }], ['search_bodies', { limit: 'a' }], ['search_bodies', { screeningStatus: 'x' }], ['search_bodies', { cursor: 'x' }], ['get_body', { designation: '99942', extra: 1 }]]) await call('bad ' + n + JSON.stringify(a), n, a);
writeFileSync(out, JSON.stringify(res, null, 1)); console.log(Object.keys(res).length, 'answers; explain ms', times['explain vehicle 99942'], 'get_body ms', times['get_body 433']);
srv.kill();

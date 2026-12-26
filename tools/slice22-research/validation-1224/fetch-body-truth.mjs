// S21-NIGHT-A (2026-12-24), WS2 step 2: fetch JPL truth for a list of catalog bodies, one body per request.
// Request shape and response verification are those of tools/slice18-research/fetch-nea-drift-truth.mjs:
// VECTORS, CENTER 500@10, REF_SYSTEM ICRF, REF_PLANE FRAME, TIME_TYPE TDB, OUT_UNITS KM-S, VEC_TABLE 2,
// 2026-01-01 .. 2046-01-01 at 7 d; COMMAND ';<designation>' (also the form of the catalog re-anchor,
// tools/slice9-ingestion/reanchor-stale-subset.mjs:67,115). Frame, centre, units and time scale are read from
// the RESPONSE (verifyResponse, copied from fetch-nea-drift-truth.mjs) and a failing header skips the body
// (dispatch tripwire (b)).
// A designation that Horizons answers with a list of records (comets with several apparitions) is resolved by
// the rule fetch-nea-drift-truth.mjs applied by hand to 12P, 3D and 323P: the record whose epoch-yr equals the
// year of the catalog's own element epoch; that record is requested as COMMAND '<record>;'. No unique match:
// the body fails with the reason.
// Queue: queue.tsv (des, stratum, state todo|done|failed, reason, request ids, records, updated). A restart
// resumes from the queue: done and failed bodies are not requested again. A checkpoint line goes to
// checkpoint.log at least every 5 minutes and after every body.
// Usage: node fetch-body-truth.mjs [--list sample.json] [--control]
//   --control: re-fetch 433, 2010 KD and 99942 into ids ctl_* for WS2 step 4 (no queue).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeStore, HORIZONS, TripwireA } from './jpl-request.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, '..', '..', '..');
const ROOT = process.env.WS2_ROOT ? path.resolve(process.env.WS2_ROOT) : here;
let store = null; // created only when this file runs as the fetcher (measure-body.mjs imports its parsers)
const QUEUE = path.join(ROOT, 'queue.tsv');
const CHECKPOINT = path.join(ROOT, 'checkpoint.log');
export const WINDOW = { start: '2026-01-01', stop: '2046-01-01', step: '7d' };
export const EXPECTED = { records: 1044, firstJd: 2461041.5, stepD: 7 };
export const safeId = (des) => des.replace(/[^A-Za-z0-9]+/g, '_');

export function horizonsParams(command) {
  return { format: 'json', COMMAND: command, CENTER: '500@10', EPHEM_TYPE: 'VECTORS', REF_SYSTEM: 'ICRF', REF_PLANE: 'FRAME', TIME_TYPE: 'TDB', OUT_UNITS: 'KM-S', VEC_TABLE: '2', START_TIME: WINDOW.start, STOP_TIME: WINDOW.stop, STEP_SIZE: WINDOW.step };
}
const urlOf = (command) => HORIZONS + '?' + new URLSearchParams(horizonsParams(command)).toString();

/** Copied from fetch-nea-drift-truth.mjs verifyResponse: frame, centre, time scale and units from the RESPONSE. */
export function verifyResponse(resultText) {
  const grab = (label) => {
    const match = resultText.match(new RegExp('^' + label + '\\s*:\\s*(.+)$', 'm'));
    return match ? match[1].trim() : null;
  };
  const soe = resultText.indexOf('$$SOE');
  const firstEpochLine = soe < 0 ? '' : resultText.slice(soe + 5).trim().split('\n')[0].trim();
  return {
    targetBodyName: grab('Target body name'),
    centerBodyName: grab('Center body name'),
    centerSiteName: grab('Center-site name'),
    referenceFrame: grab('Reference frame'),
    outputUnits: grab('Output units'),
    outputType: grab('Output type'),
    timeScaleFromEpochLine: /\sTDB\s*$/.test(firstEpochLine) ? 'TDB' : null,
    firstEpochLine,
  };
}
/** The values every fixture target carries (tests/fixtures/v2/nea-drift-truth-2026-2046.json responseVerification). */
export function headerProblem(v) {
  const bad = [];
  if (v.referenceFrame !== 'ICRF') bad.push(`frame ${v.referenceFrame}`);
  if (!/^Sun \(10\)/.test(v.centerBodyName ?? '')) bad.push(`centre ${v.centerBodyName}`);
  if (v.centerSiteName !== 'BODY CENTER') bad.push(`centre site ${v.centerSiteName}`);
  if (v.outputUnits !== 'KM-S') bad.push(`units ${v.outputUnits}`);
  if (v.outputType !== 'GEOMETRIC cartesian states') bad.push(`output type ${v.outputType}`);
  if (v.timeScaleFromEpochLine !== 'TDB') bad.push('time scale not TDB');
  return bad.length ? bad.join('; ') : null;
}
/** Copied from fetch-nea-drift-truth.mjs parseRecords. */
export function parseRecords(resultText) {
  const soe = resultText.indexOf('$$SOE');
  const eoe = resultText.indexOf('$$EOE');
  if (soe < 0 || eoe < 0 || eoe <= soe) throw new Error('response did not contain a $$SOE/$$EOE vectors block');
  const lines = resultText.slice(soe + 5, eoe).trim().split('\n').map((line) => line.trim()).filter(Boolean);
  const records = [];
  for (let i = 0; i + 2 < lines.length; i += 3) {
    const jd = Number(lines[i].split('=')[0].trim());
    const p = lines[i + 1].match(/X\s*=\s*(\S+)\s+Y\s*=\s*(\S+)\s+Z\s*=\s*(\S+)/);
    const v = lines[i + 2].match(/VX\s*=\s*(\S+)\s+VY\s*=\s*(\S+)\s+VZ\s*=\s*(\S+)/);
    if (!Number.isFinite(jd) || !p || !v) throw new Error('unparsable vector block near line ' + i);
    records.push([jd, Number(p[1]), Number(p[2]), Number(p[3]), Number(v[1]), Number(v[2]), Number(v[3])]);
  }
  return records;
}
/** Judge one vectors response: null when it is usable truth, else the reason. */
export function judge(resultText) {
  if (!resultText.includes('$$SOE')) {
    const t = resultText.match(/No ephemeris for target[^\n]*/);
    return t ? t[0].trim() : 'no vectors block: ' + resultText.slice(0, 160).replace(/\s+/g, ' ');
  }
  const hp = headerProblem(verifyResponse(resultText));
  if (hp) return 'header verification failed: ' + hp;
  let rec;
  try { rec = parseRecords(resultText); } catch (e) { return 'parse: ' + e.message; }
  if (rec.length !== EXPECTED.records) return `records ${rec.length} != ${EXPECTED.records}`;
  if (rec[0][0] !== EXPECTED.firstJd) return `first JD ${rec[0][0]} != ${EXPECTED.firstJd}`;
  for (let i = 1; i < rec.length; i++) if (Math.abs(rec[i][0] - rec[i - 1][0] - EXPECTED.stepD) > 1e-9) return `spacing at record ${i}`;
  return null;
}
/** Record list of an ambiguous small-body answer: [{record, epochYr, line}]. */
export function recordList(resultText) {
  const out = [];
  for (const line of resultText.split('\n')) {
    const m = line.match(/^\s*(\d{7,8})\s+(\d{4})\s+\S/);
    if (m) out.push({ record: m[1], epochYr: Number(m[2]), line: line.trim() });
  }
  return out;
}

const jdToYear = (jd) => new Date((jd - 2440587.5) * 86400000).getUTCFullYear();

/** Fetch one body. Returns {state, reason, ids, command, records}. */
async function fetchBody(des, idPrefix, catalogEpochJd) {
  const id = `${idPrefix}${safeId(des)}`;
  const r = await store.get(id, urlOf(`';${des}'`));
  if (!r.ok) return { state: 'failed', reason: r.note, ids: [id] };
  const text = String(r.json.result ?? '');
  if (!text.includes('$$SOE') && /Matching small-bodies|Record #/.test(text)) {
    const list = recordList(text);
    if (catalogEpochJd == null) return { state: 'failed', reason: `ambiguous designation, ${list.length} records, no catalog epoch`, ids: [id] };
    const y = jdToYear(catalogEpochJd);
    const hit = list.filter((x) => x.epochYr === y);
    if (hit.length !== 1) return { state: 'failed', reason: `ambiguous designation: ${list.length} records, ${hit.length} with epoch-yr ${y} (catalog element epoch JD ${catalogEpochJd})`, ids: [id] };
    const id2 = `${id}__rec${hit[0].record}`;
    const r2 = await store.get(id2, urlOf(`${hit[0].record};`));
    if (!r2.ok) return { state: 'failed', reason: r2.note, ids: [id, id2] };
    const why2 = judge(String(r2.json.result ?? ''));
    return { state: why2 ? 'failed' : 'done', reason: why2 ?? `apparition record ${hit[0].record} (epoch-yr ${y}) of ${list.length}`, ids: [id, id2], command: `${hit[0].record};` };
  }
  const why = judge(text);
  return { state: why ? 'failed' : 'done', reason: why ?? '', ids: [id], command: `';${des}'` };
}

const QHEAD = ['des', 'stratum', 'state', 'reason', 'ids', 'command', 'updated_utc'];
function readQueue() {
  if (!fs.existsSync(QUEUE)) return null;
  const [, ...rows] = fs.readFileSync(QUEUE, 'utf8').split('\n').filter(Boolean);
  return rows.map((l) => Object.fromEntries(l.split('\t').map((v, i) => [QHEAD[i], v])));
}
function writeQueue(q) {
  const tmp = QUEUE + '.tmp';
  fs.writeFileSync(tmp, [QHEAD.join('\t'), ...q.map((x) => QHEAD.map((k) => String(x[k] ?? '').replace(/[\t\n]/g, ' ')).join('\t'))].join('\n') + '\n');
  fs.renameSync(tmp, QUEUE);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  store = makeStore(path.join(ROOT, 'raw'), path.join(ROOT, 'manifest.tsv'));
  const catalog = JSON.parse(fs.readFileSync(path.join(REPO, 'tests/fixtures/v2/nea-catalog-slice9.json'), 'utf8'));
  const epochOf = new Map(Object.values(catalog.asteroids).map((b) => [b.designation, b.elements?.epochTdbJd ?? null]));
  if (args.includes('--control')) {
    const out = [];
    for (const des of ['433', '2010 KD', '99942']) { const r = await fetchBody(des, 'ctl_', epochOf.get(des)); out.push({ des, ...r }); console.log('control', des, r.state, r.reason); }
    fs.writeFileSync(path.join(ROOT, 'control-refetch.json'), JSON.stringify(out, null, 1) + '\n');
    process.exit(out.every((x) => x.state === 'done') ? 0 : 1);
  }
  const listFile = args.includes('--list') ? path.resolve(args[args.indexOf('--list') + 1]) : path.join(here, 'sample.json');
  let q = readQueue();
  if (!q) {
    const s = JSON.parse(fs.readFileSync(listFile, 'utf8'));
    q = s.strata.flatMap((st) => st.designations.map((des) => ({ des, stratum: st.subReason, state: 'todo', reason: '', ids: '', command: '', updated_utc: '' })));
    writeQueue(q);
  }
  const t0 = Date.now();
  const line = (msg) => { const c = { todo: 0, done: 0, failed: 0 }; for (const x of q) c[x.state]++; fs.appendFileSync(CHECKPOINT, `${new Date().toISOString()}\ttodo=${c.todo}\tdone=${c.done}\tfailed=${c.failed}\telapsed_s=${Math.round((Date.now() - t0) / 1000)}\t${msg}\n`); };
  line('start');
  const timer = setInterval(() => line('heartbeat'), 60_000);
  try {
    for (const x of q) {
      if (x.state !== 'todo') continue;
      const r = await fetchBody(x.des, 'vec_', epochOf.get(x.des));
      Object.assign(x, { state: r.state, reason: r.reason, ids: r.ids.join(','), command: r.command ?? '', updated_utc: new Date().toISOString() });
      writeQueue(q);
      line(`${x.des} ${r.state}${r.state === 'failed' ? ': ' + r.reason : ''}`);
    }
    line('queue finished');
  } catch (e) {
    if (e instanceof TripwireA) { line('TRIPWIRE ' + e.message); clearInterval(timer); console.log('TRIPWIRE', e.message); process.exit(3); }
    throw e;
  }
  clearInterval(timer);
  const c = { done: 0, failed: 0, todo: 0 }; for (const x of q) c[x.state]++;
  console.log(JSON.stringify(c));
}

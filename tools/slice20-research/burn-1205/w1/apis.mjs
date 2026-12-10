// W1: NHATS and Horizons query builders + parsers (written fresh for burn-1205).
import { fetchRecorded, loadCache } from '../lib/http.mjs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
export const RAW_NHATS = join(here, 'raw-nhats');
export const RAW_HORIZONS = join(here, 'raw-horizons');
export function initCaches() { return loadCache(RAW_NHATS) + loadCache(RAW_HORIZONS); }

export const nhatsDetailUrl = (des) => `https://ssd-api.jpl.nasa.gov/nhats.api?des=${encodeURIComponent(des)}`;

export async function nhatsDetail(des) {
  const r = await fetchRecorded(nhatsDetailUrl(des), RAW_NHATS);
  if (r.httpStatus !== 200) throw new Error(`NHATS ${des}: HTTP ${r.httpStatus}`);
  return { json: JSON.parse(r.body), rec: r };
}

// Horizons COMMAND for a designation: numbered -> "<n>;", provisional -> "DES=<des>;", Earth -> "399".
export function horizonsCommand(des) {
  if (des === 'earth') return '399';
  return /^\d+$/.test(des) ? `${des};` : `DES=${des};`;
}

export function horizonsUrl(des, jds) {
  const p = new URLSearchParams();
  p.set('format', 'json');
  p.set('COMMAND', `'${horizonsCommand(des)}'`);
  p.set('OBJ_DATA', `'YES'`);
  p.set('MAKE_EPHEM', `'YES'`);
  p.set('EPHEM_TYPE', `'VECTORS'`);
  p.set('CENTER', `'500@10'`);
  p.set('REF_SYSTEM', `'ICRF'`);
  p.set('REF_PLANE', `'ECLIPTIC'`);
  p.set('VEC_TABLE', `'2'`);
  p.set('VEC_CORR', `'NONE'`);
  p.set('OUT_UNITS', `'KM-S'`);
  p.set('TIME_TYPE', `'TDB'`);
  p.set('CSV_FORMAT', `'YES'`);
  p.set('TLIST_TYPE', `'JD'`);
  p.set('TLIST', jds.map((jd) => `'${jd.toFixed(6)}'`).join(' '));
  return `https://ssd.jpl.nasa.gov/api/horizons.api?${p.toString()}`;
}

// Returns Map<jdString(6dp), {jd, r:[x,y,z] km, v:[vx,vy,vz] km/s}> plus the JPL# solution id.
export function parseHorizons(body) {
  const j = JSON.parse(body);
  const text = j.result ?? '';
  const soe = text.indexOf('$$SOE'); const eoe = text.indexOf('$$EOE');
  if (soe < 0 || eoe < 0) throw new Error(`Horizons: no $$SOE block: ${text.slice(0, 300)}`);
  const states = new Map();
  for (const line of text.slice(soe + 5, eoe).split('\n')) {
    const f = line.split(',').map((s) => s.trim());
    if (f.length < 8 || !f[0]) continue;
    const jd = Number(f[0]);
    states.set(jd.toFixed(6), { jd, r: [Number(f[2]), Number(f[3]), Number(f[4])], v: [Number(f[5]), Number(f[6]), Number(f[7])] });
  }
  const soln = /soln ref\.\s*=\s*(?:JPL#)?([\w-]+)/.exec(text)?.[1] ?? null;
  const refPlane = /Reference frame\s*:\s*([^\n]+)/.exec(text)?.[1]?.trim() ?? null;
  const center = /Center body name\s*:\s*([^\n]+)/.exec(text)?.[1]?.trim() ?? null;
  return { states, soln, refPlane, center, apiVersion: j.signature?.version ?? null };
}

// Fetch states for des at jds, in batches of <= batch epochs. Returns merged Map + solution ids + urls.
export async function horizonsStates(des, jds, batch = 12) {
  const uniq = [...new Set(jds.map((x) => x.toFixed(6)))].map(Number).sort((a, b) => a - b);
  const states = new Map(); const solns = new Set(); const urls = [];
  let meta = null;
  for (let i = 0; i < uniq.length; i += batch) {
    const chunk = uniq.slice(i, i + batch);
    const url = horizonsUrl(des, chunk);
    const r = await fetchRecorded(url, RAW_HORIZONS);
    urls.push({ url, httpStatus: r.httpStatus, sha256: r.sha256 });
    if (r.httpStatus !== 200) throw new Error(`Horizons ${des}: HTTP ${r.httpStatus}`);
    const p = parseHorizons(r.body);
    for (const [k, v] of p.states) states.set(k, v);
    if (p.soln) solns.add(p.soln);
    meta = { refPlane: p.refPlane, center: p.center, apiVersion: p.apiVersion };
    for (const jd of chunk) if (!states.has(jd.toFixed(6))) throw new Error(`Horizons ${des}: missing epoch ${jd}`);
  }
  return { states, solns: [...solns], urls, meta };
}

// NHATS calendar date 'YYYY-MM-DD' -> JD at 0h (read as TDB; prior run N2 finding [Likely]).
export function calendarToJd0h(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  return ms / 86400000 + 2440587.5;
}

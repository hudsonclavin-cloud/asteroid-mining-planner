// S22 full catalog pull (2026-12-26): request, judge and store one JPL answer per body.
// Written by Nova. Parsing and header rules follow tools/slice22-research/validation-1224/fetch-body-truth.mjs.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

export const UA = 'aster-mission-planner (+https://github.com/hudsonclavin-cloud/asteroid-mining-planner)';
export const HORIZONS = 'https://ssd.jpl.nasa.gov/api/horizons.api';
// Same grid origin and step as Night A (2026-01-01, 7 d), so its first 1,044 epochs are the Night A epochs.
export const WINDOW = { start: '2026-01-01', stop: '2061-01-01', step: '7d' };
export const EXPECTED = { records: 1827, firstJd: 2461041.5, stepD: 7 };

export const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
export const safeId = (des) => des.replace(/[^A-Za-z0-9]+/g, '_');
const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
export const jdToYear = (jd) => new Date((jd - 2440587.5) * 86400000).getUTCFullYear();

export function urlOf(command, base = HORIZONS) {
  return base + '?' + new URLSearchParams({ format: 'json', COMMAND: command, CENTER: '500@10', EPHEM_TYPE: 'VECTORS', REF_SYSTEM: 'ICRF', REF_PLANE: 'FRAME', TIME_TYPE: 'TDB', OUT_UNITS: 'KM-S', VEC_TABLE: '2', START_TIME: WINDOW.start, STOP_TIME: WINDOW.stop, STEP_SIZE: WINDOW.step }).toString();
}

const grab = (text, label) => { const m = text.match(new RegExp('^' + label + '\\s*:\\s*(.+)$', 'm')); return m ? m[1].trim() : ''; };

export function parseRecords(text) {
  const soe = text.indexOf('$$SOE'); const eoe = text.indexOf('$$EOE');
  if (soe < 0 || eoe <= soe) throw new Error('no $$SOE/$$EOE block');
  const lines = text.slice(soe + 5, eoe).trim().split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length % 3) throw new Error(`block has ${lines.length} lines, not a multiple of 3`);
  const out = [];
  for (let i = 0; i < lines.length; i += 3) {
    const jd = Number(lines[i].split('=')[0].trim());
    const p = lines[i + 1].match(/^X\s*=\s*(\S+)\s+Y\s*=\s*(\S+)\s+Z\s*=\s*(\S+)$/);
    const v = lines[i + 2].match(/^VX\s*=\s*(\S+)\s+VY\s*=\s*(\S+)\s+VZ\s*=\s*(\S+)$/);
    const row = p && v ? [jd, ...p.slice(1, 4).map(Number), ...v.slice(1, 4).map(Number)] : [];
    if (row.length !== 7 || !row.every(Number.isFinite)) throw new Error(`unparsable record ${i / 3}`);
    out.push(row);
  }
  return out;
}

/** What the journal keeps from a vectors answer. */
export function describe(text) {
  const soe = text.indexOf('$$SOE'); const eoe = text.indexOf('$$EOE');
  const target = grab(text, 'Target body name');
  return {
    target: target.replace(/\s*\{source:.*$/, ''),
    solution: (target.match(/\{source:\s*(.+?)\}/) ?? [])[1] ?? '',
    solutionDate: (text.match(/Soln\.date:\s*(\S+)/) ?? [])[1] ?? '',
    epochJd: (text.match(/EPOCH=\s*([\d.]+)/) ?? [])[1] ?? '',
    // JPL stamps its clock into every header, so only the data block can be compared between two pulls.
    blockSha: soe >= 0 && eoe > soe ? sha256(text.slice(soe, eoe)) : '',
  };
}

/** null when the text is usable truth for this body, else the reason. */
export function judge(text, des) {
  if (!text.includes('$$SOE')) {
    const t = text.match(/No ephemeris for target[^\n]*/);
    return t ? t[0].trim() : 'no vectors block: ' + text.replace(/\*+/g, '').replace(/\s+/g, ' ').trim().slice(0, 160);
  }
  const bad = [];
  if (grab(text, 'Reference frame') !== 'ICRF') bad.push('frame ' + grab(text, 'Reference frame'));
  if (!/^Sun \(10\)/.test(grab(text, 'Center body name'))) bad.push('centre ' + grab(text, 'Center body name'));
  if (grab(text, 'Center-site name') !== 'BODY CENTER') bad.push('site ' + grab(text, 'Center-site name'));
  if (grab(text, 'Output units') !== 'KM-S') bad.push('units ' + grab(text, 'Output units'));
  if (grab(text, 'Output type') !== 'GEOMETRIC cartesian states') bad.push('type ' + grab(text, 'Output type'));
  if (!/\sTDB\s*$/.test(text.slice(text.indexOf('$$SOE') + 5).trim().split('\n')[0])) bad.push('time scale not TDB');
  if (bad.length) return 'header: ' + bad.join('; ');
  let rec;
  try { rec = parseRecords(text); } catch (e) { return 'parse: ' + e.message; }
  if (rec.length !== EXPECTED.records) return `records ${rec.length} != ${EXPECTED.records}`;
  if (rec[0][0] !== EXPECTED.firstJd) return `first JD ${rec[0][0]} != ${EXPECTED.firstJd}`;
  for (let i = 1; i < rec.length; i++) if (rec[i][0] - rec[i - 1][0] !== EXPECTED.stepD) return `spacing at record ${i}`;
  return null;
}
/** A target name that does not carry the designation is kept and flagged: JPL renames and renumbers bodies. */
export const nameMatches = (text, des) => norm(grab(text, 'Target body name')).includes(norm(des));

/** Rows of a "Matching small-bodies" answer. */
export function recordList(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const c = line.trim().split(/\s{2,}/);
    if (/^\d{7,8}$/.test(c[0] ?? '') && /^\d{4}$/.test(c[1] ?? '')) out.push({ record: c[0], year: Number(c[1]), match: c[2] ?? '' });
  }
  return out;
}
export const isRecordList = (text) => !text.includes('$$SOE') && /Matching small-bodies|Record #/.test(text);
/**
 * Which record of a body with several apparitions. The Night A rule first (one record whose year is the catalog
 * element epoch's year); then, among exact designation matches, the nearest year, later one on a tie.
 */
export function pickRecord(list, des, epochJd) {
  if (epochJd == null || !list.length) return null;
  const y = jdToYear(epochJd);
  const same = list.filter((r) => r.year === y);
  if (same.length === 1) return { ...same[0], how: 'epoch-year' };
  const exact = list.filter((r) => norm(r.match) === norm(des));
  if (!exact.length) return null;
  exact.sort((a, b) => Math.abs(a.year - y) - Math.abs(b.year - y) || b.year - a.year || Number(b.record) - Number(a.record));
  return { ...exact[0], how: 'nearest-epoch' };
}

export function gzipDeterministic(buf) {
  const g = zlib.gzipSync(buf, { level: 9 });
  g[9] = 3; // OS byte, so the file does not depend on the host
  return g;
}
/** Write, flush to disk, read back, compare, then rename into place. A crash leaves a .tmp, never a short file. */
export function saveRaw(file, buf) {
  const sha = sha256(buf); const gz = gzipDeterministic(buf); const tmp = file + '.tmp';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const fd = fs.openSync(tmp, 'w');
  try { fs.writeFileSync(fd, gz); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  if (sha256(zlib.gunzipSync(fs.readFileSync(tmp))) !== sha) throw new Error('read-back mismatch ' + file);
  // Windows: a virus scanner can hold a new file for a moment.
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, file); break; } catch (e) { if (i >= 20 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); }
  }
  return { sha, shaGz: sha256(gz), gzBytes: gz.length };
}
export function appendDurable(file, text) {
  const fd = fs.openSync(file, 'a');
  try { fs.writeFileSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
}

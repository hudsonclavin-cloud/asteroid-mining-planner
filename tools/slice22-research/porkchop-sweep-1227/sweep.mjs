// Every porkchop cell of every asteroid, the site's positions against JPL's (2026-12-27). Written by Nova.
//   node tools/slice22-research/porkchop-sweep-1227/sweep.mjs        start, or go on where it stopped
// Options: --store DIR (default: aster-truth-full in the home folder; only read) | --out DIR (default: Downloads/s22-porkchop)
//          --workers N (default: half the processor's threads) | --limit N (first N checkpoints only)
// Plain Node, no packages, no network request. The solver, the propagator and the planner grid are the site's own code.
//
// Per asteroid, three grids:
//   A  screening grid: a departure every 7 d, 55 flight times (182 to 1,802 d), to the end of the JPL data (2060).
//      Each cell twice: once with the site's two-body position, once with JPL's.
//   B  the planner page's own grid: 200 x 100 cells, departures 2026 to 2040, M = 0 and M = 1. Each cell twice.
//      Every arc found with JPL's position is flown by a separate two-body routine and must arrive at the asteroid.
//   C  fine grid, JPL's position only: a departure every day to 2040, a flight time every 10 d from 32 d.
//   D  the return leg the planner page would pick for its best supported cell, as the page does it today; the same leg
//      with JPL's positions; and the return leg the page would pick with JPL's positions and Earth data to 2060.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { parseVectors, JD0, DAY } from '../full-pull-1226/measure-lib.mjs';
import { lambert } from './product-js/core/lambert/izzo.js';
import { propagateKeplerianStateVectors } from './product-js/core/propagators/keplerian.js';
import { utcStringToTdbSeconds } from './product-js/core/units/utc-to-tdb.js';
import { computePorkchopGrid, computeReturnPorkchopGrid } from './product-js/porkchop/grid-compute.js';
import { selectPairedReturn } from './product-js/porkchop/supported-filter.js';
import { pairedReturnGridParams } from './product-js/porkchop/return-selection.js';
import { naturalEntrySpeedKmps } from './product-js/porkchop/entry-speed.js';
import { ingestSlice9Fixture } from './product-js/boundary/slice9-nea-catalog.js';

const PER_CHECKPOINT = 250; const MU = 1.32712440018e11; // the cache generator's value
const GM = 132712440041.27942; // DE440, for the truth interpolation and the arc check
const J2000 = 2451545; const T0 = utcStringToTdbSeconds('2026-01-01'); const T0_DAY = (T0 / DAY + J2000) - JD0; // 69.184 s after midnight TDB
const LAST_2040 = Math.floor((utcStringToTdbSeconds('2040-12-31') - T0) / DAY + 1e-9); // last departure day of the site's screening span
const TOFS = []; for (let d = 182; d <= 1826; d += 30) TOFS.push(d);
const PLAN = { depStartJD: T0 / DAY + J2000, depEndJD: utcStringToTdbSeconds('2040-01-01') / DAY + J2000, tofMinDays: 182.5, tofMaxDays: 1826.25, nDep: 200, nTof: 100 };
const EARTH_TODAY = 2466519.5; // the last Earth record the planner page has today (2040-12-31)
const LOW = 25; const USEFUL = 50; const BINS = [0.01, 0.1, 1, 3, 10, Infinity]; const TIERS = ['L0', 'L1', 'L2'];
const COLS = ['des', 'tier', 'boundary_jd', 'weeks', 'state',
  'cache_c3', 'a_site_c3', 'cache_rel', 'a_site_day', 'a_site_tof', 'a_site_real_c3', 'a_real_c3', 'a_real_day', 'a_real_tof', 'a_low_site', 'a_low_real', 'a_low_both', 'a_fail_site', 'a_fail_real',
  's_site_c3', 's_site_day', 's_site_tof', 's_site_real_c3', 's_real_c3', 's_low_site', 's_low_real', 's_low_both',
  'x_site_c3', 'x_site_day', 'x_site_real_c3', 'x_real_c3', 'x_real_day', 'x_real_tof', 'x_low_site', 'x_low_real', 'x_low_both',
  'b_site_c3', 'b_site_cell', 'b_site_m', 'b_site_real_c3', 'b_real_c3', 'b_real_cell', 'b_real_m', 'b_useful', 'b_within_01', 'b_within_1', 'b_low_site', 'b_low_real', 'b_low_both', 'b_vinf_site', 'b_vinf_real', 'b_arcs', 'b_arc_miss_km',
  'r_pin_cell', 'r_pin_m', 'r_today', 'r_today_dv', 'r_today_entry', 'r_same_dv', 'r_same_entry', 'r_next', 'r_next_dv', 'r_next_entry', 'r_next_arrive_jd',
  'c_c3', 'c_day', 'c_tof', 'c_any_c3', 'c_any_day', 'c_any_tof', 'solves', 'ms', 'note'];
const tsv = (text) => { const l = text.split('\n').filter(Boolean); const h = l[0].split('\t'); return l.slice(1).map((x) => { const v = x.split('\t'); return Object.fromEntries(h.map((k, i) => [k, v[i] ?? ''])); }); };

/** Two-body motion, universal variables. State s (km, km/s) moved by dt seconds into out (6 numbers). Shares no code with the site. */
function fly(s, dt, out) {
  const x = s[0]; const y = s[1]; const z = s[2]; const vx = s[3]; const vy = s[4]; const vz = s[5]; const r0 = Math.sqrt(x * x + y * y + z * z); const al = 2 / r0 - (vx * vx + vy * vy + vz * vz) / GM; const sm = Math.sqrt(GM); const sg = (x * vx + y * vy + z * vz) / sm; const sdt = sm * dt;
  if (dt === 0) { for (let k = 0; k < 6; k += 1) out[k] = s[k]; return; }
  const hx = y * vz - z * vy; const hy = z * vx - x * vz; const hz = x * vy - y * vx; const p = (hx * hx + hy * hy + hz * hz) / GM; const far = sdt / (p / (1 + Math.sqrt(Math.max(0, 1 - p * al)))); // time over the smallest distance: no solution lies beyond it
  let lo = Math.min(0, far); let hi = Math.max(0, far); let X = al > 0 ? sdt * al : sdt / r0; if (!(X > lo && X < hi)) X = (lo + hi) / 2; let c = 0; let ss = 0; let r = r0; let zz = 0; let d1 = hi - lo; let d2 = d1;
  // The bracket is halved whenever Newton does not close in. Without that, 3 of 835 million arcs cycled (2026-12-27).
  for (let n = 0; n < 400; n += 1) {
    zz = al * X * X; if (zz > 1e-3) { const q = Math.sqrt(zz); c = (1 - Math.cos(q)) / zz; ss = (q - Math.sin(q)) / (q * zz); } else if (zz < -1e-3) { const q = Math.sqrt(-zz); c = (1 - Math.cosh(q)) / zz; ss = (Math.sinh(q) - q) / (-zz * q); } else { c = 1 / 2 - zz / 24 + zz * zz / 720; ss = 1 / 6 - zz / 120 + zz * zz / 5040; }
    const F = sg * X * X * c + (1 - al * r0) * X * X * X * ss + r0 * X - sdt; r = sg * X * (1 - zz * ss) + (1 - al * r0) * X * X * c + r0; if (F > 0 || (!Number.isFinite(F) && dt > 0)) hi = X; else lo = X;
    let nx = X - F / r; const st = Math.abs(nx - X); if (!(nx > lo && nx < hi) || (st > d2 / 2 && st > 1e-9 * Math.max(1, Math.abs(X)))) nx = (lo + hi) / 2; d2 = d1; d1 = Math.abs(nx - X); if (Math.abs(nx - X) <= 1e-13 * Math.max(1, Math.abs(X))) { X = nx; break; } X = nx;
  }
  zz = al * X * X; const f = 1 - X * X / r0 * c; const g = dt - X * X * X / sm * ss; out[0] = f * x + g * vx; out[1] = f * y + g * vy; out[2] = f * z + g * vz;
  const R = Math.sqrt(out[0] * out[0] + out[1] * out[1] + out[2] * out[2]); const fd = sm / (R * r0) * X * (zz * ss - 1); const gd = 1 - X * X / R * c; out[3] = fd * x + gd * vx; out[4] = fd * y + gd * vy; out[5] = fd * z + gd * vz;
}

/** JPL's position between its weekly records: two-body motion from the record before, plus a cubic for the small rest. */
function truthOf(v) {
  const n = v.n; const S = v.s; const res = new Float64Array(6 * (n - 1)); const e = new Float64Array(6); const H = 7 * DAY; const seg = new Float64Array(6); let last = -1;
  for (let i = 0; i < n - 1; i += 1) { fly(S.subarray(6 * i, 6 * i + 6), H, e); for (let k = 0; k < 6; k += 1) res[6 * i + k] = S[6 * i + 6 + k] - e[k]; }
  return (day, out) => { // day counts from JD0
    let i = Math.floor(day / 7); if (i < 0 || day > 7 * (n - 1)) throw new Error(`day ${day} is outside the JPL data`); if (i > n - 2) i = n - 2; if (i !== last) { seg.set(S.subarray(6 * i, 6 * i + 6)); last = i; }
    const t = (day - 7 * i) * DAY; fly(seg, t, out); const u = t / H; const u2 = u * u; const a = (3 - 2 * u) * u2; const b = (u - 1) * u2 * H; const da = 6 * u * (1 - u) / H; const db = (3 * u - 2) * u;
    for (let k = 0; k < 3; k += 1) { const d = res[6 * i + k]; const dv = res[6 * i + k + 3]; out[k] += a * d + b * dv; out[k + 3] += da * d + db * dv; }
  };
}

function earthOf(E) { // Night A's daily JPL series, the site's cubic
  const S = E.s; const n = E.n; return (day, o) => { let i = Math.floor(day); if (i < 0 || day > n - 1) throw new Error('outside the Earth data'); if (i > n - 2) i = n - 2; const u = day - i; const u2 = u * u; const u3 = u2 * u; const h = DAY; const a = 6 * i;
    for (let k = 0; k < 3; k += 1) { const p0 = S[a + k]; const v0 = S[a + 3 + k]; const p1 = S[a + 6 + k]; const v1 = S[a + 9 + k]; o[k] = (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * v0 * h + (3 * u2 - 2 * u3) * p1 + (u3 - u2) * v1 * h; o[k + 3] = ((6 * u2 - 6 * u) * p0 + (3 * u2 - 4 * u + 1) * v0 * h + (6 * u - 6 * u2) * p1 + (3 * u2 - 2 * u) * v1 * h) / h; } };
}

function sweepBody(ctx, row, cat, file, hist) {
  const o = Object.fromEntries(COLS.map((k) => [k, ''])); const started = process.hrtime.bigint(); Object.assign(o, { des: row.des, tier: cat.tier, boundary_jd: cat.boundary ?? '', cache_c3: cat.c3 ?? '', state: row.state });
  if (row.state !== 'done') { o.note = row.note; return o; }
  const v = parseVectors(JSON.parse(zlib.gunzipSync(fs.readFileSync(file))).result); o.weeks = v.n; const truth = truthOf(v); const { earthDay } = ctx; const lastDay = Math.floor(7 * (v.n - 1) - T0_DAY); // whole days after T0 that JPL covers
  const real = new Float64Array(6 * (lastDay + 1)); const site = new Float64Array(3 * (lastDay + 1)); const b6 = new Float64Array(6);
  for (let d = 0; d <= lastDay; d += 1) { truth(T0_DAY + d, b6); real.set(b6, 6 * d); }
  let siteOk = true; try { for (let d = 0; d <= lastDay; d += 1) { const p = propagateKeplerianStateVectors(cat.elements, T0 + d * DAY).positionM; site[3 * d] = p.x / 1000; site[3 * d + 1] = p.y / 1000; site[3 * d + 2] = p.z / 1000; } } catch { siteOk = false; o.note = 'the site cannot move this body'; }
  let solves = 0; const rE = [0, 0, 0]; const pos = [0, 0, 0];
  const c3Of = (dep, tof, P, w, at) => { pos[0] = P[at]; pos[1] = P[at + 1]; pos[2] = P[at + 2]; const e = 6 * dep; rE[0] = earthDay[e]; rE[1] = earthDay[e + 1]; rE[2] = earthDay[e + 2]; solves += 1; const q = lambert(MU, rE, pos, tof * DAY); if (!q.ok) return NaN; const a = q.v1[0] - earthDay[e + 3]; const b = q.v1[1] - earthDay[e + 4]; const c = q.v1[2] - earthDay[e + 5]; const m = Math.sqrt(a * a + b * b + c * c); return m * m; };
  const best = () => ({ c: Infinity, day: '', tof: '', other: NaN }); const put = (b, c, day, tof, other) => { if (c < b.c) { b.c = c; b.day = day; b.tof = tof; b.other = other; } };
  const N = (x, k = 10) => (Number.isFinite(x) ? Number(x.toPrecision(k)) : '');
  // A: the screening grid. a = departures to 2040; s = the same, arriving before the close approach that ends the site's support; x = to 2060
  const A = { site: best(), real: best() }; const S = { site: best(), real: best() }; const X = { site: best(), real: best() }; const n = { a: [0, 0, 0], s: [0, 0, 0], x: [0, 0, 0], f: [0, 0] }; const lim = cat.boundary === null ? Infinity : cat.boundary - (T0 / DAY + J2000); const ti = TIERS.indexOf(cat.tier);
  for (let dep = 0; dep + TOFS[0] <= lastDay; dep += 7) for (const tof of TOFS) {
    const arr = dep + tof; if (arr > lastDay) break; const q = siteOk ? c3Of(dep, tof, site, 0, 3 * arr) : NaN; const p = c3Of(dep, tof, real, 0, 6 * arr); const in40 = dep <= LAST_2040; const sup = arr < lim && ti !== 0;
    if (Number.isNaN(q)) n.f[0] += 1; if (Number.isNaN(p)) n.f[1] += 1; const ql = q <= LOW; const pl = p <= LOW; const count = (z) => { if (ql) z[0] += 1; if (pl) z[1] += 1; if (ql && pl) z[2] += 1; };
    put(X.site, q, dep, tof, p); put(X.real, p, dep, tof, q); count(n.x); if (in40) { put(A.site, q, dep, tof, p); put(A.real, p, dep, tof, q); count(n.a); if (sup) { put(S.site, q, dep, tof, p); put(S.real, p, dep, tof, q); count(n.s); } }
    if (Math.min(q, p) <= USEFUL) { const e = Math.abs(q - p); let k = 0; while (e > BINS[k]) k += 1; const yr = Math.min(34, Math.floor(arr / 365.25)); hist[((ti * 2 + (sup ? 1 : 0)) * 35 + yr) * BINS.length + k] += 1; }
  }
  Object.assign(o, { a_site_c3: Number.isFinite(A.site.c) ? A.site.c : '', cache_rel: Number.isFinite(A.site.c) && cat.c3 !== null ? Math.abs(A.site.c - cat.c3) / cat.c3 : '', a_site_day: A.site.day, a_site_tof: A.site.tof, a_site_real_c3: N(A.site.other), a_real_c3: N(A.real.c), a_real_day: A.real.day, a_real_tof: A.real.tof, a_low_site: n.a[0], a_low_real: n.a[1], a_low_both: n.a[2], a_fail_site: n.f[0], a_fail_real: n.f[1],
    s_site_c3: N(S.site.c), s_site_day: S.site.day, s_site_tof: S.site.tof, s_site_real_c3: N(S.site.other), s_real_c3: N(S.real.c), s_low_site: n.s[0], s_low_real: n.s[1], s_low_both: n.s[2],
    x_site_c3: N(X.site.c), x_site_day: X.site.day, x_site_real_c3: N(X.site.other), x_real_c3: N(X.real.c), x_real_day: X.real.day, x_real_tof: X.real.tof, x_low_site: n.x[0], x_low_real: n.x[1], x_low_both: n.x[2] });
  // B: the planner page's grid, through the page's own function
  const st = new Float64Array(6); const wrap = () => ({ positionM: { x: st[0] * 1000, y: st[1] * 1000, z: st[2] * 1000 }, velocityMps: { x: st[3] * 1000, y: st[4] * 1000, z: st[5] * 1000 } });
  const getEarth = (t) => { ctx.earth(t / DAY + J2000 - JD0, st); return wrap(); }; const jpl = (_e, t) => { truth(t / DAY + J2000 - JD0, st); return wrap(); };
  const grids = (prop) => [0, 1].map((M) => computePorkchopGrid(cat.elements, PLAN, M, { getEarthStateAtTdbSeconds: getEarth, propagateTargetStateAtTdbSeconds: prop }).cells);
  const gr = grids(jpl); let gs = null; if (siteOk) try { gs = grids(propagateKeplerianStateVectors); } catch { gs = null; } solves += gs ? 80000 : 40000;
  const pick = (g, i) => { let r = null; for (const cells of g) { const c = cells[i]; if (c.selectedBranch !== null) { const b = c.branches[c.selectedBranch]; if (r === null || b.c3 < r.c3) r = { c3: b.c3, M: c.M, v: b.vInfArr }; } } return r; };
  let bs = null; let br = null; let useful = 0; let w01 = 0; let w1 = 0; const lb = [0, 0, 0]; let arcs = 0; let miss = 0; const s6 = new Float64Array(6); const e6 = new Float64Array(6); const t6 = new Float64Array(6);
  for (let i = 0; i < 20000; i += 1) {
    const r = pick(gr, i); const q = gs ? pick(gs, i) : null; if (r && (!br || r.c3 < br.c3)) br = { ...r, i }; if (q && (!bs || q.c3 < bs.c3)) bs = { ...q, i, real: r?.c3 ?? NaN };
    if (Math.min(r?.c3 ?? Infinity, q?.c3 ?? Infinity) <= USEFUL) { useful += 1; const e = r && q ? Math.abs(r.c3 - q.c3) : Infinity; if (e <= 0.1) w01 += 1; if (e <= 1) w1 += 1; } if (q && q.c3 <= LOW) lb[0] += 1; if (r && r.c3 <= LOW) lb[1] += 1; if (q && r && q.c3 <= LOW && r.c3 <= LOW) lb[2] += 1;
    if (r) { const c = gr[r.M][i]; const b = c.branches[c.selectedBranch]; const t = (c.depJD - J2000) * DAY; ctx.earth(t / DAY + J2000 - JD0, e6); s6[0] = e6[0]; s6[1] = e6[1]; s6[2] = e6[2]; s6[3] = b.v1[0]; s6[4] = b.v1[1]; s6[5] = b.v1[2]; fly(s6, c.tofDays * DAY, t6); truth((t + c.tofDays * DAY) / DAY + J2000 - JD0, e6); const m = Math.hypot(t6[0] - e6[0], t6[1] - e6[1], t6[2] - e6[2]); arcs += 1; if (!(m <= miss)) miss = m; }
  }
  Object.assign(o, { b_site_c3: N(bs?.c3), b_site_cell: bs?.i ?? '', b_site_m: bs?.M ?? '', b_site_real_c3: N(bs?.real), b_real_c3: N(br?.c3), b_real_cell: br?.i ?? '', b_real_m: br?.M ?? '', b_useful: useful, b_within_01: w01, b_within_1: w1, b_low_site: lb[0], b_low_real: lb[1], b_low_both: lb[2], b_vinf_site: N(bs?.v), b_vinf_real: N(br?.v), b_arcs: arcs, b_arc_miss_km: N(miss, 4) });
  // D: the return leg
  const bound = cat.boundary === null ? undefined : { encounterJd: cat.boundary, encounterDateLabel: '', encounterBody: '' };
  const ret = (prop, pin, supportBoundary, earthMax) => { const w = pairedReturnGridParams((pin.depJD + pin.tofDays - J2000) * DAY, { nDep: 200, nTof: 100 }); solves += 40000; const g = [0, 1].map((M) => computeReturnPorkchopGrid(cat.elements, { ...w, ...(supportBoundary ? { supportBoundary } : {}) }, M, { getEarthStateAtTdbSeconds: getEarth, propagateTargetStateAtTdbSeconds: prop }, earthMax)); return { g, sel: selectPairedReturn(g, true) }; };
  const leg = (q, sel) => { const c = q.g[sel.gridIndex].cells[sel.cellIndex]; const b = c.branches[sel.branchIndex]; return b?.converged ? { v: b.vInfAsteroidDepartureKmps, e: naturalEntrySpeedKmps(b.vInfEKmps), arr: c.earthArrivalTdbSeconds / DAY + J2000 } : null; };
  if (gs) { let pin = null; for (let i = 0; i < 20000; i += 1) { const q = pick(gs, i); const c = gs[0][i]; if (q && c.depJD + c.tofDays < (cat.boundary ?? Infinity) && (!pin || q.c3 < pin.c3)) pin = { ...q, i, depJD: c.depJD, tofDays: c.tofDays }; }
    if (!pin) o.r_today = 'no-supported-launch'; else { o.r_pin_cell = pin.i; o.r_pin_m = pin.M; const t = ret(propagateKeplerianStateVectors, pin, bound, (EARTH_TODAY - J2000) * DAY); o.r_today = t.sel.kind;
      if (t.sel.kind === 'selected') { const a = leg(t, t.sel); o.r_today_dv = N(a.v); o.r_today_entry = N(a.e); const b = leg(ret(jpl, pin, bound, (EARTH_TODAY - J2000) * DAY), t.sel); if (b) { o.r_same_dv = N(b.v); o.r_same_entry = N(b.e); } } } }
  if (br) { const c = gr[0][br.i]; const t = ret(jpl, c, undefined, (JD0 + ctx.earthLast - J2000) * DAY); o.r_next = t.sel.kind; if (t.sel.kind === 'selected') { const a = leg(t, t.sel); o.r_next_dv = N(a.v); o.r_next_entry = N(a.e); o.r_next_arrive_jd = N(a.arr, 9); } }
  // C: the fine grid
  const F = best(); const G = best(); for (let dep = 0; dep <= LAST_2040; dep += 1) for (let tof = 32; tof <= 1826; tof += 10) { const arr = dep + tof; if (arr > lastDay) break; const p = c3Of(dep, tof, real, 0, 6 * arr); put(G, p, dep, tof, NaN); if (tof >= 182) put(F, p, dep, tof, NaN); }
  Object.assign(o, { c_c3: N(F.c), c_day: F.day, c_tof: F.tof, c_any_c3: N(G.c), c_any_day: G.day, c_any_tof: G.tof, solves, ms: Math.round(Number(process.hrtime.bigint() - started) / 1e6) }); return o;
}

if (!isMainThread) {
  console.debug = () => {}; // the site's solver writes a line once per impossible multi-lap cell; those cells are counted instead
  const { store, out, E, earthDay, catalog } = workerData; const ctx = { earth: earthOf(E), earthDay, earthLast: E.n - 1 };
  parentPort.on('message', (job) => {
    if (job === null) process.exit(0); const hist = new Float64Array(TIERS.length * 2 * 35 * BINS.length); const lines = [COLS.join('\t')]; let errors = 0;
    for (const row of job.rows) { let o; try { o = sweepBody(ctx, row, catalog.get(row.des), path.join(store, 'batches', row.batch, row.file || 'none'), hist); } catch (e) { errors += 1; o = Object.fromEntries(COLS.map((k) => [k, ''])); o.des = row.des; o.state = 'sweep-error'; o.note = e.message; } lines.push(COLS.map((k) => String(o[k] ?? '').replace(/[\t\r\n]+/g, ' ')).join('\t')); parentPort.postMessage({ tick: 1 }); }
    const f = path.join(out, 'parts', `${job.id}.json.gz`); fs.writeFileSync(`${f}.part`, zlib.gzipSync(JSON.stringify({ table: lines.join('\n') + '\n', hist: Array.from(hist) }))); fs.renameSync(`${f}.part`, f); parentPort.postMessage({ id: job.id, n: job.rows.length, errors });
  });
} else {
  const args = process.argv.slice(2); const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d); const here = path.dirname(fileURLToPath(import.meta.url)); const repo = path.resolve(here, '..', '..', '..');
  const store = path.resolve(opt('--store', path.join(os.homedir(), 'aster-truth-full'))); const out = path.resolve(opt('--out', path.join(os.homedir(), 'Downloads', 's22-porkchop'))); const workers = Math.max(1, Number(opt('--workers', Math.max(1, Math.floor(os.cpus().length / 2))))); const started = Date.now();
  const source = JSON.parse(fs.readFileSync(path.join(here, 'product-js/SOURCE.json'), 'utf8')); for (const [f, h] of Object.entries(source.files)) { const p = path.join(repo, 'src/v2', f.replace(/\.js$/, '.ts')); if (crypto.createHash('sha256').update(fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n')).digest('hex') !== h) { console.error(`STOP: ${f} no longer matches the site's source. Nothing was run.`); process.exit(1); } }
  fs.mkdirSync(path.join(out, 'parts'), { recursive: true }); console.log(`Reading the catalog. JPL data: ${store}`); const read = (f) => JSON.parse(fs.readFileSync(path.join(repo, f), 'utf8'));
  const tiers = read('docs/tier-sizing-per-body.json').records; const cache = new Map(read('docs/lambert-screen-cache.json').bodies.map((b) => [b.designation, b.minC3]));
  const catalog = new Map(Object.values(ingestSlice9Fixture(read('tests/fixtures/v2/nea-catalog-slice9.json')).asteroids).map((b) => { const t = tiers[b.designation]; return [b.designation, { elements: b.elements, tier: t?.tier ?? '', boundary: t?.tier === 'L1' && Number.isFinite(t.encounter?.jd) ? t.encounter.jd : null, c3: cache.get(b.designation) ?? null }]; }));
  const sh = (x) => { const s = new Float64Array(new SharedArrayBuffer(8 * x.length)); s.set(x); return s; }; const ev = parseVectors(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(repo, 'tools/slice21-research/night-1224/WS1/raw/full_earth_2026-2060_1d.txt.gz')))).result);
  if (ev.jd[0] !== JD0 || ev.jd[1] - ev.jd[0] !== 1) throw new Error('unexpected Earth data'); const E = { s: sh(ev.s), n: ev.n }; const ed = earthOf(E); const earthDay = sh(new Float64Array(6 * (ev.n - 1))); { const t = new Float64Array(6); for (let d = 0; d < ev.n - 1; d += 1) { ed(T0_DAY + d, t); earthDay.set(t, 6 * d); } }
  const rows = []; for (const b of fs.readdirSync(path.join(store, 'batches')).filter((x) => /^\d{3}$/.test(x)).sort()) for (const r of tsv(fs.readFileSync(path.join(store, 'batches', b, 'journal.tsv'), 'utf8'))) rows.push({ des: r.des, state: r.state, file: r.file, note: r.note, batch: b });
  const missing = rows.filter((r) => !catalog.has(r.des)); if (missing.length) throw new Error(`${missing.length} bodies are not in the catalog`);
  let jobs = []; for (let i = 0; i < rows.length; i += PER_CHECKPOINT) jobs.push({ id: String(i / PER_CHECKPOINT + 1).padStart(3, '0'), rows: rows.slice(i, i + PER_CHECKPOINT) }); jobs = jobs.slice(0, Number(opt('--limit', Infinity))); const todo = jobs.filter((j) => !fs.existsSync(path.join(out, 'parts', `${j.id}.json.gz`)));
  const all = todo.reduce((a, j) => a + j.rows.length, 0); console.log(`${rows.length} asteroids in ${jobs.length} checkpoints, ${jobs.length - todo.length} already done, ${workers} workers. You can close this window at any time and run the same command again.`);
  let ticks = 0; let done = 0; let errors = 0; const t1 = Date.now(); const total = todo.length; const say = () => { const s = (Date.now() - t1) / 1000; const left = ticks ? s / ticks * (all - ticks) / 60 : 0; return `${ticks} of ${all} asteroids, about ${left >= 90 ? `${(left / 60).toFixed(1)} h` : `${Math.ceil(left)} min`} left`; };
  const clock = setInterval(() => console.log(`${new Date().toLocaleTimeString('sv-SE')}  ${say()}`), 60000);
  await Promise.all(Array.from({ length: Math.min(workers, Math.max(1, total)) }, () => new Promise((resolve, reject) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { store, out, E, earthDay, catalog } }); const next = () => w.postMessage(todo.length ? todo.shift() : null); w.on('message', (m) => { if (m.tick) { ticks += 1; return; } done += 1; errors += m.errors; console.log(`${new Date().toLocaleTimeString('sv-SE')}  checkpoint ${m.id} saved${m.errors ? `, ${m.errors} ERRORS` : ''}   ${done} of ${total}   ${say()}`); next(); }); w.on('error', reject); w.on('exit', (c) => (c ? reject(new Error(`worker stopped with code ${c}`)) : resolve())); next(); })));
  clearInterval(clock); let commit = ''; try { commit = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* recorded as unknown */ }
  fs.appendFileSync(path.join(out, 'sessions.jsonl'), JSON.stringify({ utc: new Date().toISOString(), host: os.hostname(), platform: `${os.platform()} ${os.arch()}`, cpu: os.cpus()[0]?.model, node: process.version, commit, product: source.commit, workers, checkpoints: done, bodies: ticks, errors, seconds: Math.round((Date.now() - started) / 1000) }) + '\n');
  if (jobs.every((j) => fs.existsSync(path.join(out, 'parts', `${j.id}.json.gz`)))) {
    let n = 0; let repro = 0; let worst = 0; let arcs = 0; let arcWorst = 0; let ne = 0; const today = [0, 0]; const next = [0, 0]; const off = [];
    for (const j of jobs) for (const r of tsv(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(out, 'parts', `${j.id}.json.gz`)))).table)) { if (r.state === 'sweep-error') ne += 1; if (r.state !== 'done') continue; n += 1; if (r.cache_rel !== '') { repro += Number(r.cache_rel) < 1e-8 ? 1 : 0; worst = Math.max(worst, Number(r.cache_rel)); } arcs += Number(r.b_arcs); arcWorst = Math.max(arcWorst, Number(r.b_arc_miss_km)); if (r.tier === 'L1') { today[0] += 1; today[1] += r.r_today === 'selected' ? 0 : 1; next[0] += 1; next[1] += r.r_next === 'selected' ? 0 : 1; } if (r.a_site_c3 !== '' && r.a_site_real_c3 !== '') off.push(Math.abs(r.a_site_c3 - r.a_site_real_c3)); }
    off.sort((a, b) => a - b); const at = (p) => off[Math.min(off.length - 1, Math.floor(p * off.length))]?.toPrecision(3);
    console.log(`CONTROL 1, the site's published best C3 reproduced: ${repro} of ${n} (worst relative difference ${worst.toExponential(1)})\nCONTROL 2, ${arcs} arcs flown by separate code: the worst one misses its asteroid by ${arcWorst.toPrecision(3)} km\nFIRST LOOK, error in C3 at the best window the site shows: median ${at(0.5)}, 90% under ${at(0.9)}, 99% under ${at(0.99)} km2/s2\nFIRST LOOK, L1 bodies without a supported return: ${today[1]} of ${today[0]} today, ${next[1]} of ${next[0]} with JPL positions and Earth data to 2060`); if (ne) errors = ne;
  }
  console.log(`SWEPT: ${done} checkpoints, ${ticks} asteroids, ${errors} errors, ${((Date.now() - started) / 3.6e6).toFixed(2)} h. Results: ${out}`); if (errors) process.exitCode = 1;
}

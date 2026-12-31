// lib.mjs  (xmas-1225 WS6: Slice 22 feasibility, numerical integration against JPL's trajectories)
// Data loading, perturber interpolation, the force ladder and two integrators. Research only: nothing here is
// product code, and nothing here sends a network request.
//
// Units: km, km/s, seconds. Time t is seconds since JD0 = 2461041.5 TDB (2026-01-01), the first truth epoch
// and the first node of every WS2 chunk. Frame: heliocentric ICRF (Sun body centre), as the truth fixture.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const JD0 = 2461041.5;
export const SPD = 86400;
export const jdToIso = (jd) => new Date((jd - 2440587.5) * 86400000).toISOString().slice(0, 10);

// ---------------------------------------------------------------- inputs
export function parseArgs(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--')) { const k = argv[i].slice(2); const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true'; a[k] = v; } else a._.push(argv[i]);
  }
  return a;
}

/** The repository's own constants and Kepler propagator, imported from a compiled copy of src/v2/core (not restated). */
export async function loadProduct(productDir) {
  const imp = (rel) => import(pathToFileURL(path.join(path.resolve(productDir), rel)).href);
  const kep = await imp('core/propagators/keplerian.js');
  const phys = await imp('core/constants/physical.js');
  const compiledFrom = JSON.parse(fs.readFileSync(path.join(productDir, 'COMPILED-FROM.json'), 'utf8'));
  let earthRadiusKm = null;
  try { earthRadiusKm = (await imp('core/constants/bodies.js')).BODY_CONSTANTS.earth.radiusM / 1000; } catch { earthRadiusKm = null; }
  return {
    gmSun: kep.GM_SUN_M3_S2 / 1e9,          // km^3/s^2
    gmEarth: phys.GM_EARTH_M3_S2 / 1e9,
    c: phys.SPEED_OF_LIGHT_M_PER_S / 1000,  // km/s
    earthRadiusKm,
    propagateKeplerianStateVectors: kep.propagateKeplerianStateVectors,
    compiledFrom,
  };
}

/** GM values (km^3/s^2) from the NAIF kernel stored in the repository (tools/slice20-research/front-b-entry/raw/gm_de440.tpc). */
export function loadGmTable(repoRoot) {
  const file = path.join(repoRoot, 'tools/slice20-research/front-b-entry/raw/gm_de440.tpc');
  const text = fs.readFileSync(file, 'utf8');
  const gm = new Map();
  for (const m of text.matchAll(/BODY(\d+)_GM\s*=\s*\(\s*([0-9.+\-ED]+)\s*\)/g)) gm.set(Number(m[1]), Number(m[2].replace('D', 'E')));
  return { file: 'tools/slice20-research/front-b-entry/raw/gm_de440.tpc', gm };
}

export function loadTruth(repoRoot) {
  const f = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tests/fixtures/v2/nea-drift-truth-2026-2046.json'), 'utf8'));
  const bodies = Object.entries(f.targets).map(([key, t]) => ({ key, band: t.band, records: t.records, closeApproaches: t.closeApproaches || [], source: t.responseVerification?.targetBodyName || '' }));
  for (const b of bodies) {
    if (b.records[0][0] !== JD0) throw new Error(`${b.key}: first truth epoch is not JD0`);
    for (let i = 1; i < b.records.length; i += 1) if (b.records[i][0] - b.records[i - 1][0] !== 7) throw new Error(`${b.key}: truth step is not 7 days at ${i}`);
  }
  return { fixture: f, bodies };
}

// The ten bodies of WS2 as stored: nine heliocentric (Sun body centre) or geocentric (Moon) series on fixed steps.
export const PLANETS = [
  { key: 'mercury', gmId: 199, center: 'sun' },
  { key: 'venus', gmId: 299, center: 'sun' },
  { key: 'earth', gmId: 399, center: 'sun' },
  { key: 'moon', gmId: 301, center: 'earth' },
  { key: 'mars', gmId: 4, center: 'sun', planetOnlyGmId: 499 },
  { key: 'jupiter', gmId: 5, center: 'sun', planetOnlyGmId: 599 },
  { key: 'saturn', gmId: 6, center: 'sun', planetOnlyGmId: 699 },
  { key: 'uranus', gmId: 7, center: 'sun', planetOnlyGmId: 799 },
  { key: 'neptune', gmId: 8, center: 'sun', planetOnlyGmId: 899 },
];

/** Reads one WS2 body (all spans) from the committed chunks into flat arrays. */
export async function loadWs2Body(runRoot, key, untilJd) {
  const ws2 = path.join(runRoot, 'tools/slice21-research/xmas-1225/WS2');
  const lib = await import(pathToFileURL(path.join(ws2, 'scripts/chunk-lib.mjs')).href);
  let rows = [];
  for (const span of lib.SPANS) {
    if (span.startJd > untilJd + 40) break;
    const rec = lib.f64DeltaShuffled.decode(fs.readFileSync(path.join(ws2, 'data/grid-chunks', `${key}-${span.key}.bin`)));
    rows = rows.length ? rows.concat(rec.slice(1)) : rec;      // neighbouring chunks share one node
  }
  const stepDays = rows[1][0] - rows[0][0];
  if (rows[0][0] !== JD0) throw new Error(`${key}: first node is not JD0`);
  for (let i = 1; i < rows.length; i += 1) if (rows[i][0] - rows[i - 1][0] !== stepDays) throw new Error(`${key}: uneven step at ${i}`);
  return tableFromRows(key, rows, stepDays);
}

export function tableFromRows(key, rows, stepDays) {
  const n = rows.length; const pos = new Float64Array(3 * n); const vel = new Float64Array(3 * n);
  for (let i = 0; i < n; i += 1) { pos[3 * i] = rows[i][1]; pos[3 * i + 1] = rows[i][2]; pos[3 * i + 2] = rows[i][3]; vel[3 * i] = rows[i][4]; vel[3 * i + 1] = rows[i][5]; vel[3 * i + 2] = rows[i][6]; }
  return { key, n, stepDays, stepSec: stepDays * SPD, pos, vel };
}

// ---------------------------------------------------------------- interpolation of a stored series
const LAG_W = [1, -7, 21, -35, 35, -21, 7, -1];   // barycentric weights of 8 equally spaced nodes
const lagScratch = new Float64Array(8);
/** 8-node Lagrange on positions only (degree 7). out[o..o+2] = position at t (seconds since JD0). */
export function interpLagrange8(tab, t, out, o) {
  const u = t / tab.stepSec;
  let i0 = Math.floor(u) - 3; if (i0 < 0) i0 = 0; else if (i0 > tab.n - 8) i0 = tab.n - 8;
  const s = u - i0; const p = tab.pos;
  const sr = Math.round(s);
  if (s === sr && sr >= 0 && sr <= 7) { const b = 3 * (i0 + sr); out[o] = p[b]; out[o + 1] = p[b + 1]; out[o + 2] = p[b + 2]; return; }
  let den = 0;
  for (let j = 0; j < 8; j += 1) { const q = LAG_W[j] / (s - j); lagScratch[j] = q; den += q; }
  let x = 0; let y = 0; let z = 0;
  for (let j = 0; j < 8; j += 1) { const b = 3 * (i0 + j); const q = lagScratch[j]; x += q * p[b]; y += q * p[b + 1]; z += q * p[b + 2]; }
  out[o] = x / den; out[o + 1] = y / den; out[o + 2] = z / den;
}
/** Two-node cubic Hermite on position and velocity: the product's own interpolation rule. */
export function interpHermite3(tab, t, out, o) {
  const u = t / tab.stepSec;
  let i = Math.floor(u); if (i < 0) i = 0; else if (i > tab.n - 2) i = tab.n - 2;
  const s = u - i; const s2 = s * s; const s3 = s2 * s; const h = tab.stepSec;
  const h00 = 2 * s3 - 3 * s2 + 1; const h10 = (s3 - 2 * s2 + s) * h; const h01 = -2 * s3 + 3 * s2; const h11 = (s3 - s2) * h;
  const a = 3 * i; const b = a + 3; const p = tab.pos; const v = tab.vel;
  out[o] = h00 * p[a] + h10 * v[a] + h01 * p[b] + h11 * v[b];
  out[o + 1] = h00 * p[a + 1] + h10 * v[a + 1] + h01 * p[b + 1] + h11 * v[b + 1];
  out[o + 2] = h00 * p[a + 2] + h10 * v[a + 2] + h01 * p[b + 2] + h11 * v[b + 2];
}

// ---------------------------------------------------------------- force model
/**
 * model = { gmSun, perturbers: [{ key, gm, tab, center }], relativity: bool, c, interp: 'lagrange8' | 'hermite3',
 *           earthJ2: optional { j2, radiusKm, pole: [x,y,z] } (sensitivity only),
 *           nongrav: optional { a1, a2, r0Km } (diagnostic only): (r0/r)^2 [a1 r^ + a2 t^], km/s^2, t^ in the orbit plane along the motion }
 * Returns f(t, y, dy) for y = [x,y,z,vx,vy,vz] in the heliocentric frame:
 *   a = -gmSun r/|r|^3 + sum_i gm_i [ (p_i - r)/|p_i - r|^3 - p_i/|p_i|^3 ]  (+ the Sun's relativistic term)
 * The second term in the brackets is the acceleration of the Sun itself by perturber i (the frame is not inertial).
 */
export function makeForce(model) {
  const { gmSun, perturbers, relativity, c } = model;
  const interp = model.interp === 'hermite3' ? interpHermite3 : interpLagrange8;
  const np = perturbers.length; const P = new Float64Array(3 * np);
  const gm = Float64Array.from(perturbers.map((p) => p.gm));
  const tabs = perturbers.map((p) => p.tab);
  const earthIndex = perturbers.findIndex((p) => p.key === 'earth');
  const geocentric = perturbers.map((p) => p.center === 'earth');
  if (geocentric.some(Boolean) && earthIndex < 0) throw new Error('a geocentric perturber needs earth in the list before it');
  const c2 = c * c; const j2 = model.earthJ2 || null; const ng = model.nongrav || null;
  let calls = 0;
  const f = (t, y, dy) => {
    calls += 1;
    const x = y[0]; const yy = y[1]; const z = y[2]; const vx = y[3]; const vy = y[4]; const vz = y[5];
    const r2 = x * x + yy * yy + z * z; const r = Math.sqrt(r2); const k = -gmSun / (r2 * r);
    let ax = k * x; let ay = k * yy; let az = k * z;
    for (let i = 0; i < np; i += 1) {
      const o = 3 * i; interp(tabs[i], t, P, o);
      if (geocentric[i]) { const e = 3 * earthIndex; P[o] += P[e]; P[o + 1] += P[e + 1]; P[o + 2] += P[e + 2]; }
      const px = P[o]; const py = P[o + 1]; const pz = P[o + 2];
      const dx = px - x; const dyv = py - yy; const dz = pz - z;
      const d2 = dx * dx + dyv * dyv + dz * dz; const d3 = d2 * Math.sqrt(d2);
      const p2 = px * px + py * py + pz * pz; const p3 = p2 * Math.sqrt(p2);
      const g = gm[i];
      ax += g * (dx / d3 - px / p3); ay += g * (dyv / d3 - py / p3); az += g * (dz / d3 - pz / p3);
      if (j2 && i === earthIndex) {
        // Earth's oblateness (J2) acting on the body; the back-reaction on Earth is ignored. s = body minus Earth.
        const sx = -dx; const sy = -dyv; const sz = -dz; const s2 = d2; const s = Math.sqrt(s2);
        const zp = (sx * j2.pole[0] + sy * j2.pole[1] + sz * j2.pole[2]); const q = zp / s;
        const kk = 1.5 * j2.j2 * g * j2.radiusKm * j2.radiusKm / (s2 * s2 * s);
        const radial = kk * (5 * q * q - 1); const axial = -2 * kk * zp;
        ax += radial * sx + axial * j2.pole[0]; ay += radial * sy + axial * j2.pole[1]; az += radial * sz + axial * j2.pole[2];
      }
    }
    if (relativity) {
      const v2 = vx * vx + vy * vy + vz * vz; const rv = x * vx + yy * vy + z * vz;
      const q = gmSun / (c2 * r2 * r); const a1 = 4 * gmSun / r - v2; const a2 = 4 * rv;
      ax += q * (a1 * x + a2 * vx); ay += q * (a1 * yy + a2 * vy); az += q * (a1 * z + a2 * vz);
    }
    if (ng) {
      const hx = yy * vz - z * vy; const hy = z * vx - x * vz; const hz = x * vy - yy * vx; const hn = Math.sqrt(hx * hx + hy * hy + hz * hz);
      const tx = (hy * z - hz * yy) / (hn * r); const ty = (hz * x - hx * z) / (hn * r); const tz = (hx * yy - hy * x) / (hn * r);
      const g = (ng.r0Km * ng.r0Km) / r2;
      ax += g * (ng.a1 * x / r + ng.a2 * tx); ay += g * (ng.a1 * yy / r + ng.a2 * ty); az += g * (ng.a1 * z / r + ng.a2 * tz);
    }
    dy[0] = vx; dy[1] = vy; dy[2] = vz; dy[3] = ax; dy[4] = ay; dy[5] = az;
  };
  f.calls = () => calls;
  f.resetCalls = () => { calls = 0; };
  return f;
}

// ---------------------------------------------------------------- integrator 1: Gragg-Bulirsch-Stoer extrapolation
// Modified midpoint with n = 2, 4, 6, ... substeps over one step H, extrapolated to zero substep in h^2
// (Aitken-Neville). No tabulated coefficients. The step is accepted when two successive diagonal entries agree
// to tol, measured as max(|d position| / |r|, |d velocity| / |v|). The work is done on the INCREMENT y(t+H) - y(t),
// so that the rounding of the large position components does not enter the extrapolation.
const NSEQ = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24];
export function makeGbs(f, opts = {}) {
  const tol = opts.tol ?? 1e-13; const kTarget = opts.kTarget ?? 7; const hMax = opts.hMax ?? 7 * SPD; const KMAX = NSEQ.length;
  const T = Array.from({ length: KMAX }, () => new Float64Array(6)); const row = new Float64Array(6);
  const zm = new Float64Array(6); const zn = new Float64Array(6); const yt = new Float64Array(6); const dy = new Float64Array(6); const f0 = new Float64Array(6);
  const stats = { steps: 0, rejects: 0, rowsSum: 0, hMin: Infinity, floorHits: 0 };
  let hNext = opts.h0 ?? hMax;
  function midpoint(t0, y0, H, n, out) {
    const h = H / n;
    for (let i = 0; i < 6; i += 1) { zm[i] = 0; zn[i] = h * f0[i]; }
    for (let m = 1; m < n; m += 1) {
      for (let i = 0; i < 6; i += 1) yt[i] = y0[i] + zn[i];
      f(t0 + m * h, yt, dy);
      for (let i = 0; i < 6; i += 1) { const nx = zm[i] + 2 * h * dy[i]; zm[i] = zn[i]; zn[i] = nx; }
    }
    for (let i = 0; i < 6; i += 1) yt[i] = y0[i] + zn[i];
    f(t0 + H, yt, dy);
    for (let i = 0; i < 6; i += 1) out[i] = 0.5 * (zm[i] + zn[i] + h * dy[i]);
  }
  /** Advances y in place from t0 to t1 (either direction). comp: optional Float64Array(6) of compensation terms. */
  function advance(t0, t1, y, comp) {
    const dir = t1 >= t0 ? 1 : -1; let t = t0;
    while ((t1 - t) * dir > 0) {
      const left = Math.abs(t1 - t); const want = Math.min(Math.abs(hNext), hMax);
      let H = want >= left ? t1 - t : (t1 - t) / Math.ceil(left / want);   // equal sub-steps, never a short last one
      f(t, y, f0);
      const sr = Math.hypot(y[0], y[1], y[2]); const sv = Math.hypot(y[3], y[4], y[5]);
      for (;;) {
        let accepted = -1; let err = Infinity;
        for (let j = 0; j < KMAX; j += 1) {
          midpoint(t, y, H, NSEQ[j], row);
          // Aitken-Neville in place: T[k] holds the previous row's entry of column k before it is overwritten.
          let prev = 0; let dp = 0; let dv = 0;
          for (let i = 0; i < 6; i += 1) {
            let cur = row[i]; let last = cur;
            for (let k = 0; k <= j; k += 1) {
              const old = T[k][i]; T[k][i] = cur; last = cur;
              if (k < j) { const ratio = NSEQ[j] / NSEQ[j - k - 1]; cur = cur + (cur - old) / (ratio * ratio - 1); }
            }
            prev = j > 0 ? T[j - 1][i] : 0;
            const d = last - prev;
            if (i < 3) dp += d * d; else dv += d * d;
          }
          if (j > 0) {
            err = Math.max(Math.sqrt(dp) / sr, Math.sqrt(dv) / sv);
            if (err <= tol) { accepted = j; break; }
          }
        }
        if (accepted >= 0) {
          const best = T[accepted];
          if (comp) { for (let i = 0; i < 6; i += 1) { const a = best[i] - comp[i]; const s = y[i] + a; comp[i] = (s - y[i]) - a; y[i] = s; } } else for (let i = 0; i < 6; i += 1) y[i] += best[i];
          t = H === t1 - t ? t1 : t + H; stats.steps += 1; stats.rowsSum += accepted + 1; if (Math.abs(H) < stats.hMin) stats.hMin = Math.abs(H);
          if (stats.steps > 5e6) throw new Error('gbs: more than five million steps; the orbit has run away');
          if (accepted <= kTarget - 2) hNext = Math.abs(H) * 1.6; else if (accepted >= kTarget + 1) hNext = Math.abs(H) * 0.7; else hNext = Math.abs(H);
          break;
        }
        stats.rejects += 1; H *= 0.5;
        if (!Number.isFinite(err) && !Number.isFinite(y[0] + T[0][0])) throw new Error('gbs: the state is not a number');
        if (Math.abs(H) < 1) {   // under one second: accept the last diagonal entry and count it; never silent
          const best = T[KMAX - 1]; for (let i = 0; i < 6; i += 1) y[i] += best[i];
          t += H * 2; stats.floorHits += 1; hNext = Math.abs(H) * 2; break;
        }
      }
    }
  }
  return { advance, stats, name: `gbs(tol=${tol},kTarget=${kTarget})` };
}

// ---------------------------------------------------------------- integrator 2: Dormand-Prince 5(4)
// A different method family (embedded explicit Runge-Kutta, order 5 with an order-4 error estimate), used as the
// second route. Coefficients: Dormand and Prince 1980 (the pair behind ode45 and scipy's RK45).
export function makeDopri5(f, opts = {}) {
  const tol = opts.tol ?? 1e-13; const hMax = opts.hMax ?? 7 * SPD;
  const k1 = new Float64Array(6); const k2 = new Float64Array(6); const k3 = new Float64Array(6); const k4 = new Float64Array(6);
  const k5 = new Float64Array(6); const k6 = new Float64Array(6); const k7 = new Float64Array(6); const yt = new Float64Array(6); const yn = new Float64Array(6);
  const stats = { steps: 0, rejects: 0, hMin: Infinity };
  let hNext = opts.h0 ?? 0.05 * SPD;
  function advance(t0, t1, y, comp) {
    const dir = t1 >= t0 ? 1 : -1; let t = t0; let haveK1 = false;
    while ((t1 - t) * dir > 0) {
      const left = Math.abs(t1 - t); const want = Math.min(Math.abs(hNext), hMax);
      let h = want >= left ? t1 - t : (t1 - t) / Math.ceil(left / want);
      if (!haveK1) { f(t, y, k1); haveK1 = true; }
      const sr = Math.hypot(y[0], y[1], y[2]); const sv = Math.hypot(y[3], y[4], y[5]);
      for (;;) {
        for (let i = 0; i < 6; i += 1) yt[i] = y[i] + h * (k1[i] / 5);
        f(t + h / 5, yt, k2);
        for (let i = 0; i < 6; i += 1) yt[i] = y[i] + h * (3 / 40 * k1[i] + 9 / 40 * k2[i]);
        f(t + 3 * h / 10, yt, k3);
        for (let i = 0; i < 6; i += 1) yt[i] = y[i] + h * (44 / 45 * k1[i] - 56 / 15 * k2[i] + 32 / 9 * k3[i]);
        f(t + 4 * h / 5, yt, k4);
        for (let i = 0; i < 6; i += 1) yt[i] = y[i] + h * (19372 / 6561 * k1[i] - 25360 / 2187 * k2[i] + 64448 / 6561 * k3[i] - 212 / 729 * k4[i]);
        f(t + 8 * h / 9, yt, k5);
        for (let i = 0; i < 6; i += 1) yt[i] = y[i] + h * (9017 / 3168 * k1[i] - 355 / 33 * k2[i] + 46732 / 5247 * k3[i] + 49 / 176 * k4[i] - 5103 / 18656 * k5[i]);
        f(t + h, yt, k6);
        for (let i = 0; i < 6; i += 1) yn[i] = h * (35 / 384 * k1[i] + 500 / 1113 * k3[i] + 125 / 192 * k4[i] - 2187 / 6784 * k5[i] + 11 / 84 * k6[i]);
        for (let i = 0; i < 6; i += 1) yt[i] = y[i] + yn[i];
        f(t + h, yt, k7);
        let dp = 0; let dv = 0;
        for (let i = 0; i < 6; i += 1) {
          const e = h * ((35 / 384 - 5179 / 57600) * k1[i] + (500 / 1113 - 7571 / 16695) * k3[i] + (125 / 192 - 393 / 640) * k4[i] + (-2187 / 6784 + 92097 / 339200) * k5[i] + (11 / 84 - 187 / 2100) * k6[i] - k7[i] / 40);
          if (i < 3) dp += e * e; else dv += e * e;
        }
        const err = Math.max(Math.sqrt(dp) / sr, Math.sqrt(dv) / sv);
        const factor = err === 0 ? 5 : Math.min(5, Math.max(0.2, 0.9 * Math.pow(tol / err, 0.2)));
        if (err <= tol) {
          if (comp) { for (let i = 0; i < 6; i += 1) { const a = yn[i] - comp[i]; const s = y[i] + a; comp[i] = (s - y[i]) - a; y[i] = s; } } else for (let i = 0; i < 6; i += 1) y[i] += yn[i];
          t = h === t1 - t ? t1 : t + h; stats.steps += 1; if (Math.abs(h) < stats.hMin) stats.hMin = Math.abs(h);
          for (let i = 0; i < 6; i += 1) k1[i] = k7[i];   // first-same-as-last
          hNext = Math.abs(h) * factor; break;
        }
        stats.rejects += 1; h *= factor;
        if (Math.abs(h) < 1e-3) throw new Error('dopri5: step under a millisecond');
      }
    }
  }
  return { advance, stats, name: `dopri5(tol=${tol})` };
}

// ---------------------------------------------------------------- small helpers
export const quantile = (sorted, q) => { if (!sorted.length) return NaN; const i = (sorted.length - 1) * q; const a = Math.floor(i); const b = Math.ceil(i); return sorted[a] + (sorted[b] - sorted[a]) * (i - a); };
export function dist(count, values) { const s = [...values].sort((x, y) => x - y); return { count: s.length, p50: quantile(s, 0.5), p95: quantile(s, 0.95), max: s[s.length - 1] }; }
export const sig = (x, n = 4) => (Number.isFinite(x) ? Number(x.toPrecision(n)) : x);
export function hostFacts() {
  return { host: fs.existsSync('/etc/hostname') ? fs.readFileSync('/etc/hostname', 'utf8').trim() : 'unknown', node: process.version, platform: `${process.platform} ${process.arch}` };
}

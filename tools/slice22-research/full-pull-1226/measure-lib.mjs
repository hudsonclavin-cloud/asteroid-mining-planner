// S22 full catalog measurement (2026-12-26): the physics. Written by Nova. Plain Node, no packages, no network.
// Force: Sun, 8 planets, Moon, 13 large asteroids, relativity (Schwarzschild), and JPL's own small push terms when a
// body has them. A JavaScript port of ../integrator-198-1226/independent.c with the large asteroids added.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export const JD0 = 2461041.5; export const DAY = 86400; export const AU = 149597870.7; export const CL = 299792.458;
export const PLANETS = ['mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const PLANET_GM_ID = [1, 2, 399, 301, 4, 5, 6, 7, 8];
const LARGE = [1, 2, 3, 4, 7, 10, 15, 16, 31, 52, 88, 511, 704];
export const LAST_DAY = 12783; // 2060-12-31

export function parseVectors(text) {
  const a = text.indexOf('$$SOE'); const b = text.indexOf('$$EOE'); if (a < 0 || b < a) throw new Error('no vectors block');
  const lines = text.slice(a + 5, b).trim().split('\n'); const csv = lines[0].includes(','); const n = csv ? lines.length : lines.length / 3;
  if (!Number.isInteger(n)) throw new Error('torn vectors block');
  const jd = new Float64Array(n); const s = new Float64Array(6 * n);
  if (csv) for (let i = 0; i < n; i += 1) { const c = lines[i].split(','); jd[i] = +c[0]; for (let k = 0; k < 6; k += 1) s[6 * i + k] = +c[2 + k]; }
  else for (let i = 0; i < n; i += 1) {
    jd[i] = parseFloat(lines[3 * i]);
    for (let r = 0; r < 2; r += 1) { const l = lines[3 * i + 1 + r]; const x = l.indexOf('=') + 1; const y = l.indexOf('=', x) + 1; const z = l.indexOf('=', y) + 1; s[6 * i + 3 * r] = parseFloat(l.slice(x)); s[6 * i + 3 * r + 1] = parseFloat(l.slice(y)); s[6 * i + 3 * r + 2] = parseFloat(l.slice(z)); }
  }
  for (let i = 0; i < 6 * n; i += 1) if (!Number.isFinite(s[i])) throw new Error('unreadable number in the vectors block');
  return { n, jd, s };
}

/** JPL's push terms from the header of an answer, or null. */
export function pushTerms(text) {
  const head = text.slice(0, text.indexOf('$$SOE')); const at = head.search(/non-gravitational force model/); if (at < 0) return null;
  const comet = /Comet non-gravitational/.test(head); const block = head.slice(at, at + 700);
  const num = (label) => { const m = block.match(new RegExp(`(?:^|\\s)${label}=\\s*([-+]?[\\d.]+(?:E[-+]?\\d+)?)`)); return m ? Number(m[1]) : null; };
  const d = comet ? { ALN: 0.1112620426, NM: 2.15, NN: 5.093, NK: 4.6142, R0: 2.808 } : { ALN: 1, NM: 2, NN: 5.093, NK: 0, R0: 1 };
  const p = { comet, A1: num('A1') ?? 0, A2: num('A2') ?? 0, A3: num('A3') ?? 0, DT: num('DT') ?? 0, AMRAT: num('AMRAT') ?? 0 };
  for (const k of Object.keys(d)) p[k] = num(k) ?? d[k];
  return p;
}

const shared = (n) => new Float64Array(new SharedArrayBuffer(8 * n));

/** Reads planets and masses from the repository and integrates the 13 large asteroids. Everything lands in shared memory. */
export function buildContext(repo) {
  const raw = path.join(repo, 'tools/slice21-research/night-1224/WS1/raw'); const files = fs.readdirSync(raw);
  const gmText = fs.readFileSync(path.join(repo, 'tools/slice20-research/front-b-entry/raw/gm_de440.tpc'), 'utf8');
  const gm = new Map([...gmText.matchAll(/BODY(\d+)_GM\s*=\s*\(\s*([0-9.+\-ED]+)\s*\)/g)].map((m) => [Number(m[1]), Number(m[2].replace('D', 'E'))]));
  const tabs = [];
  PLANETS.forEach((name, i) => {
    const rows = new Map();
    for (const f of files.filter((x) => x.startsWith(`full_${name}_`)).sort()) { const v = parseVectors(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(raw, f)))).result); for (let k = 0; k < v.n; k += 1) rows.set(v.jd[k], v.s.subarray(6 * k, 6 * k + 6)); }
    const jds = [...rows.keys()].sort((x, y) => x - y); const step = jds[1] - jds[0];
    if (jds[0] !== JD0 || jds.at(-1) !== JD0 + LAST_DAY) throw new Error(`${name}: data does not span 2026-01-01 to 2060-12-31`);
    const s = shared(6 * jds.length); jds.forEach((jd, k) => { if (Math.abs(jd - JD0 - k * step) > 1e-9) throw new Error(`${name}: gap at ${jd}`); s.set(rows.get(jd), 6 * k); });
    const g = gm.get(PLANET_GM_ID[i]); if (!(g > 0)) throw new Error(`no mass for ${name}`);
    tabs.push({ name, gm: g, h: step * DAY, n: jds.length, s });
  });
  const ctx = { tabs, gmSun: gm.get(10), rk: JSON.parse(fs.readFileSync(new URL('./rk853.json', import.meta.url), 'utf8')) };
  const slice8 = new Map(Object.values(JSON.parse(fs.readFileSync(path.join(repo, 'tests/fixtures/v2/asteroid-catalog-slice8.json'), 'utf8')).asteroids).map((b) => [b.designation, b]));
  const large = LARGE.map((id) => {
    const b = slice8.get(String(id)); const g = gm.get(2000000 + id); if (!b || !(g > 0)) throw new Error(`large asteroid ${id}: no state or mass`);
    const start = b.anchor.epochTdbJd - JD0; if (!Number.isInteger(start)) throw new Error(`large asteroid ${id}: epoch not on the day grid`);
    const s = shared(6 * (LAST_DAY + 1)); const y0 = Float64Array.from([...b.anchor.positionKm, ...b.anchor.velocityKmPerS]); s.set(y0, 6 * start);
    for (const dir of [1, -1]) { const it = makeIntegrator(ctx, null); const y = Float64Array.from(y0); for (let d = start + dir; d >= 0 && d <= LAST_DAY; d += dir) { it.advance((d - dir) * DAY, d * DAY, y); s.set(y, 6 * d); } }
    return { name: `asteroid-${id}`, gm: g, h: DAY, n: LAST_DAY + 1, s };
  });
  ctx.tabs = [...tabs, ...large];
  return ctx;
}

/** Adaptive Dormand-Prince 8(5,3), forward or backward. `near` collects the closest pass per planet (km, day). */
export function makeIntegrator(ctx, push, { near = null, gmSun = ctx.gmSun, tol = 1e-13 } = {}) {
  const { tabs, rk } = ctx; const np = tabs.length; const q = new Float64Array(3 * np);
  const A = rk.A.map((r) => Float64Array.from(r)); const { C, B, E3, E5 } = rk;
  const k = Array.from({ length: 13 }, () => new Float64Array(6)); const w = new Float64Array(6); const z = new Float64Array(6); let step = 3600; let record = false;
  // Solar radiation pressure at 1 au on 1 m2 per kg, km/s2 (1361 W/m2 over the speed of light, fully absorbed).
  const srp = push?.AMRAT ? push.AMRAT * (1361 / 299792458) * 1e-3 : 0; const on = push && (push.A1 || push.A2 || push.A3 || srp);
  function radiusBefore(y, dt) { // two-body distance dt seconds earlier (JPL's DT delay for comets)
    const n = 60; const h = -dt / n; const u = Float64Array.from(y); const v = new Float64Array(6); const a = [0, 1, 2, 3].map(() => new Float64Array(6));
    for (let s = 0; s < n; s += 1) { for (let p = 0; p < 4; p += 1) { const c = p === 0 ? 0 : p === 3 ? h : h / 2; for (let i = 0; i < 6; i += 1) v[i] = u[i] + (p ? c * a[p - 1][i] : 0); const r = Math.hypot(v[0], v[1], v[2]); const m = -gmSun / (r * r * r); for (let j = 0; j < 3; j += 1) { a[p][j] = v[j + 3]; a[p][j + 3] = m * v[j]; } } for (let i = 0; i < 6; i += 1) u[i] += h / 6 * (a[0][i] + 2 * a[1][i] + 2 * a[2][i] + a[3][i]); }
    return Math.hypot(u[0], u[1], u[2]);
  }
  function f(t, y, d) {
    const x = y[0]; const Y = y[1]; const Z = y[2]; const r2 = x * x + Y * Y + Z * Z; const r = Math.sqrt(r2); const m = -gmSun / (r2 * r);
    let ax = m * x; let ay = m * Y; let az = m * Z;
    for (let p = 0; p < np; p += 1) {
      const T = tabs[p]; const u = t / T.h; let i = Math.floor(u); if (i < 0) i = 0; else if (i > T.n - 2) i = T.n - 2;
      const s = u - i; const s2 = s * s; const s3 = s2 * s; const h0 = 2 * s3 - 3 * s2 + 1; const h1 = (s3 - 2 * s2 + s) * T.h; const h2 = 3 * s2 - 2 * s3; const h3 = (s3 - s2) * T.h; const S = T.s; const a = 6 * i;
      q[3 * p] = h0 * S[a] + h1 * S[a + 3] + h2 * S[a + 6] + h3 * S[a + 9]; q[3 * p + 1] = h0 * S[a + 1] + h1 * S[a + 4] + h2 * S[a + 7] + h3 * S[a + 10]; q[3 * p + 2] = h0 * S[a + 2] + h1 * S[a + 5] + h2 * S[a + 8] + h3 * S[a + 11];
    }
    q[9] += q[6]; q[10] += q[7]; q[11] += q[8]; // the Moon's table is relative to Earth
    for (let p = 0; p < np; p += 1) {
      const qx = q[3 * p]; const qy = q[3 * p + 1]; const qz = q[3 * p + 2]; const ex = qx - x; const ey = qy - Y; const ez = qz - Z;
      const e2 = ex * ex + ey * ey + ez * ez; if (e2 < 1) continue; // a large asteroid does not pull on itself
      const e = Math.sqrt(e2); if (record && p < 9 && e < near.km[p]) { near.km[p] = e; near.day[p] = t / DAY; }
      const c1 = tabs[p].gm / (e2 * e); const b2 = qx * qx + qy * qy + qz * qz; const c2 = tabs[p].gm / (b2 * Math.sqrt(b2));
      ax += c1 * ex - c2 * qx; ay += c1 * ey - c2 * qy; az += c1 * ez - c2 * qz;
    }
    const vx = y[3]; const vy = y[4]; const vz = y[5]; const v2 = vx * vx + vy * vy + vz * vz; const rv = x * vx + Y * vy + Z * vz; const c = gmSun / (CL * CL * r2 * r); const g1 = c * (4 * gmSun / r - v2); const g2 = c * 4 * rv;
    ax += g1 * x + g2 * vx; ay += g1 * Y + g2 * vy; az += g1 * Z + g2 * vz;
    if (on) {
      let hx = Y * vz - Z * vy; let hy = Z * vx - x * vz; let hz = x * vy - Y * vx; const hn = Math.hypot(hx, hy, hz); hx /= hn; hy /= hn; hz /= hn;
      const Rx = x / r; const Ry = Y / r; const Rz = Z / r; const tx = hy * Rz - hz * Ry; const ty = hz * Rx - hx * Rz; const tz = hx * Ry - hy * Rx;
      const rr = (push.DT ? radiusBefore(y, push.DT * DAY) : r) / AU / push.R0; const g = push.ALN * rr ** -push.NM * (push.NK ? (1 + rr ** push.NN) ** -push.NK : 1) * AU / (DAY * DAY);
      const a1 = push.A1 * g + srp * (AU / r) ** 2; const a2 = push.A2 * g; const a3 = push.A3 * g;
      ax += a1 * Rx + a2 * tx + a3 * hx; ay += a1 * Ry + a2 * ty + a3 * hy; az += a1 * Rz + a2 * tz + a3 * hz;
    }
    d[0] = vx; d[1] = vy; d[2] = vz; d[3] = ax; d[4] = ay; d[5] = az;
  }
  return {
    steps: 0,
    advance(t0, t1, y) {
      const dir = t1 > t0 ? 1 : -1; let t = t0; let h = step; f(t, y, k[0]);
      for (let guard = 0; ; guard += 1) {
        if (guard > 200000) throw new Error('step count');
        const clip = Math.abs(t1 - t) <= h; const H = clip ? t1 - t : dir * h;
        for (let s = 1; s < 12; s += 1) { const As = A[s]; for (let i = 0; i < 6; i += 1) { let a = 0; for (let j = 0; j < s; j += 1) a += As[j] * k[j][i]; w[i] = y[i] + H * a; } f(t + C[s] * H, w, k[s]); }
        for (let i = 0; i < 6; i += 1) { let a = 0; for (let j = 0; j < 12; j += 1) a += B[j] * k[j][i]; z[i] = y[i] + H * a; }
        record = near !== null; f(t + H, z, k[12]); record = false; this.steps += 1;
        const sp = tol * Math.hypot(z[0], z[1], z[2]); const sv = tol * Math.hypot(z[3], z[4], z[5]); let e5 = 0; let e3 = 0;
        for (let i = 0; i < 6; i += 1) { let a = 0; let b = 0; for (let j = 0; j < 13; j += 1) { a += E5[j] * k[j][i]; b += E3[j] * k[j][i]; } const s = i < 3 ? sp : sv; e5 += a * a / (s * s); e3 += b * b / (s * s); }
        const err = e5 === 0 ? 0 : Math.abs(H) * e5 / Math.sqrt((e5 + 0.01 * e3) * 6); if (!Number.isFinite(err)) throw new Error('not finite');
        const fac = Math.min(5, Math.max(0.2, err === 0 ? 5 : 0.9 * err ** -0.125));
        if (err <= 1) { for (let i = 0; i < 6; i += 1) y[i] = z[i]; if (clip) { if (fac < 1) step = Math.abs(H) * fac; return; } t += H; const sw = k[0]; k[0] = k[12]; k[12] = sw; h = Math.abs(H) * fac; step = h; } else { h = Math.abs(H) * fac; step = h; }
      }
    },
  };
}

/** Two-body motion (universal variables): the position dt seconds after state s. */
export function kepler(gm, s, dt, out) {
  const r0 = Math.hypot(s[0], s[1], s[2]); const v2 = s[3] * s[3] + s[4] * s[4] + s[5] * s[5]; const rv = s[0] * s[3] + s[1] * s[4] + s[2] * s[5]; const al = 2 / r0 - v2 / gm; const sm = Math.sqrt(gm); const sg = rv / sm;
  if (al > 0) { const P = 2 * Math.PI / (sm * al ** 1.5); dt -= Math.round(dt / P) * P; }
  const F = (X) => { const zz = al * X * X; let c; let ss; if (zz > 1e-6) { const q = Math.sqrt(zz); c = (1 - Math.cos(q)) / zz; ss = (q - Math.sin(q)) / (q * q * q); } else if (zz < -1e-6) { const q = Math.sqrt(-zz); c = (Math.cosh(q) - 1) / -zz; ss = (Math.sinh(q) - q) / (q * q * q); } else { c = 0.5 - zz / 24; ss = 1 / 6 - zz / 120; } return [c, ss, sg * X * X * c + (1 - al * r0) * X * X * X * ss + r0 * X - sm * dt, sg * X * (1 - zz * ss) + (1 - al * r0) * X * X * c + r0]; };
  let lo = 0; let hi = 0; let X = al > 0 ? sm * al * dt : Math.sign(dt) * Math.min(Math.abs(sm * dt / r0), 1e5);
  let span = Math.max(Math.abs(X), 1); lo = -span; hi = span; while (F(lo)[2] > 0) lo *= 2; while (F(hi)[2] < 0) hi *= 2;
  let v; for (let n = 0; n < 200; n += 1) { v = F(X); if (v[2] > 0) hi = X; else lo = X; let nx = X - v[2] / v[3]; if (!(nx > lo && nx < hi)) nx = (lo + hi) / 2; if (Math.abs(nx - X) <= 1e-14 * Math.max(1, Math.abs(X))) { X = nx; break; } X = nx; }
  v = F(X); const f = 1 - X * X / r0 * v[0]; const g = dt - X * X * X / sm * v[1]; for (let i = 0; i < 3; i += 1) out[i] = f * s[i] + g * s[i + 3];
}

// lib-ladder.mjs  (xmas-1225 WS6)  Builds the force ladder from stored inputs only and runs one body through it.
import fs from 'node:fs';
import path from 'node:path';
import { loadProduct, loadGmTable, loadTruth, loadWs2Body, tableFromRows, PLANETS, makeForce, makeGbs, makeDopri5, JD0, SPD } from './lib.mjs';

// The large asteroids that have BOTH a GM in the repository's stored NAIF kernel and a stored Horizons state in
// tests/fixtures/v2/asteroid-catalog-slice8.json. The kernel lists 16 main-belt asteroids (and 433 Eros);
// 65 Cybele, 87 Sylvia and 107 Camilla have a GM but no stored state, so they are left out. Eros is left out too
// (GM 4.5e-4 km^3/s^2, and it is one of the truth bodies).
export const ASTEROIDS = [1, 2, 3, 4, 7, 10, 15, 16, 31, 52, 88, 511, 704];
export const ASTEROIDS_WITHOUT_A_STORED_STATE = [65, 87, 107];

export const ROUTES = {
  gbs13: { label: 'GBS extrapolation, tolerance 1e-13 (the first run\'s primary; kept for the cost comparison)', make: (f) => makeGbs(f, { tol: 1e-13, kTarget: 7 }) },
  gbs14: { label: 'GBS extrapolation, tolerance 1e-14 (primary)', make: (f) => makeGbs(f, { tol: 1e-14, kTarget: 7 }) },
  gbs15: { label: 'GBS extrapolation, tolerance 1e-15 (tightened tenfold)', make: (f) => makeGbs(f, { tol: 1e-15, kTarget: 7 }) },
  dp15: { label: 'Dormand-Prince 5(4), tolerance 1e-15 (a different integrator)', make: (f) => makeDopri5(f, { tol: 1e-15 }) },
};
export const PRIMARY = 'gbs14';

export async function prepare(args) {
  const repo = path.resolve(args.repo); const runRoot = path.resolve(args.run);
  const product = await loadProduct(args.product); const gmTable = loadGmTable(repo); const truth = loadTruth(repo);
  const lastJd = truth.bodies[0].records[truth.bodies[0].records.length - 1][0];
  const ws2 = {}; for (const p of PLANETS) ws2[p.key] = await loadWs2Body(runRoot, p.key, lastJd);
  const gmDe440Sun = gmTable.gm.get(10);
  const catalog8 = JSON.parse(fs.readFileSync(path.join(repo, 'tests/fixtures/v2/asteroid-catalog-slice8.json'), 'utf8'));
  const catalog9 = JSON.parse(fs.readFileSync(path.join(repo, 'tests/fixtures/v2/nea-catalog-slice9.json'), 'utf8'));
  const cat9 = new Map(Object.values(catalog9.asteroids).map((b) => [b.designation, b]));
  for (const b of truth.bodies) { const c = cat9.get(b.key); b.orbitClass = c?.orbitClass ?? ''; b.conditionCode = c?.conditionCode ?? ''; }
  const ctx = { repo, runRoot, product, gmTable, truth, ws2, lastJd, gmDe440Sun, asteroidTabs: null, asteroidBuild: null };

  /** variant: { gmSun: 'repo' | 'de440', giants: 'system' | 'planetOnly', interp, earthJ2: bool } */
  ctx.buildModel = (rung, variant = {}) => {
    const gmSun = variant.gmSun === 'de440' ? gmDe440Sun : product.gmSun;
    const perturbers = [];
    if (rung >= 2) {
      for (const p of PLANETS) {
        const id = variant.giants === 'planetOnly' && p.planetOnlyGmId ? p.planetOnlyGmId : p.gmId;
        const gm = p.key === 'earth' ? product.gmEarth : gmTable.gm.get(id);
        if (!(gm > 0)) throw new Error(`no GM for ${p.key}`);
        perturbers.push({ key: p.key, gm, tab: ws2[p.key], center: p.center, gmId: id });
      }
    }
    if (rung >= 4) {
      if (!ctx.asteroidTabs) throw new Error('asteroid tables not built');
      for (const a of ctx.asteroidTabs) perturbers.push({ key: a.key, gm: a.gm, tab: a.tab, center: 'sun', gmId: a.gmId });
    }
    const model = { gmSun, perturbers, relativity: rung >= 3, c: product.c, interp: variant.interp || 'lagrange8' };
    if (variant.earthJ2) model.earthJ2 = variant.earthJ2;
    return model;
  };

  /** Integrates the large asteroids themselves with the rung-3 model from their stored state, onto a 1-day grid. */
  ctx.buildAsteroids = () => {
    const started = process.hrtime.bigint();
    const byDes = new Map(Object.values(catalog8.asteroids).map((b) => [b.designation, b]));
    const nodes = Math.round(lastJd - JD0) + 2; const tabs = []; let calls = 0;
    for (const id of ASTEROIDS) {
      const b = byDes.get(String(id)); const gm = gmTable.gm.get(2000000 + id);
      if (!b || !(gm > 0)) throw new Error(`asteroid ${id}: no stored state or GM`);
      const anchorDay = b.anchor.epochTdbJd - JD0; if (!Number.isInteger(anchorDay)) throw new Error(`asteroid ${id}: anchor not on the day grid`);
      const f = makeForce(ctx.buildModel(3)); const rows = new Array(nodes);
      for (const dir of [1, -1]) {
        const integ = makeGbs(f, { tol: 1e-13, kTarget: 7, hMax: SPD }); const y = Float64Array.from([...b.anchor.positionKm, ...b.anchor.velocityKmPerS]); const comp = new Float64Array(6);
        rows[anchorDay] = [JD0 + anchorDay, ...y];
        for (let d = anchorDay + dir; d >= 0 && d < nodes; d += dir) { integ.advance((d - dir) * SPD, d * SPD, y, comp); rows[d] = [JD0 + d, ...y]; }
      }
      calls += f.calls();
      tabs.push({ key: `asteroid-${id}`, name: b.name, gmId: 2000000 + id, gm, tab: tableFromRows(`asteroid-${id}`, rows, 1), anchorJd: b.anchor.epochTdbJd });
    }
    ctx.asteroidTabs = tabs;
    ctx.asteroidBuild = { bodies: tabs.length, forceCalls: calls, ms: Number(process.hrtime.bigint() - started) / 1e6, gridStepDays: 1, nodes };
    return ctx.asteroidBuild;
  };
  return ctx;
}

/** One body, one model, one route: forward through every truth epoch. Returns positions and counters. */
export function runForward(body, model, route, { timeOnly = false } = {}) {
  const rec = body.records; const n = rec.length; const f = makeForce(model); const integ = route.make(f);
  const y = Float64Array.from(rec[0].slice(1)); const comp = new Float64Array(6); const pos = timeOnly ? null : new Float64Array(3 * n);
  if (pos) { pos[0] = y[0]; pos[1] = y[1]; pos[2] = y[2]; }
  const started = process.hrtime.bigint();
  for (let i = 1; i < n; i += 1) {
    integ.advance((rec[i - 1][0] - JD0) * SPD, (rec[i][0] - JD0) * SPD, y, comp);
    if (pos) { pos[3 * i] = y[0]; pos[3 * i + 1] = y[1]; pos[3 * i + 2] = y[2]; }
  }
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  return { pos, ms, forceCalls: f.calls(), stats: { ...integ.stats }, end: Float64Array.from(y), integ, f, comp };
}

/** Forward to the last epoch and back to the first: distance from the starting state. */
export function closure(body, model, route) {
  const rec = body.records; const n = rec.length; const f = makeForce(model); const integ = route.make(f);
  const y = Float64Array.from(rec[0].slice(1)); const comp = new Float64Array(6);
  for (let i = 1; i < n; i += 1) integ.advance((rec[i - 1][0] - JD0) * SPD, (rec[i][0] - JD0) * SPD, y, comp);
  for (let i = n - 1; i >= 1; i -= 1) integ.advance((rec[i][0] - JD0) * SPD, (rec[i - 1][0] - JD0) * SPD, y, comp);
  return { km: Math.hypot(y[0] - rec[0][1], y[1] - rec[0][2], y[2] - rec[0][3]), mmPerS: Math.hypot(y[3] - rec[0][4], y[4] - rec[0][5], y[5] - rec[0][6]) * 1e6 };
}

export function errorsAgainstTruth(body, pos) {
  const rec = body.records; const out = new Float64Array(rec.length);
  for (let i = 0; i < rec.length; i += 1) out[i] = Math.hypot(pos[3 * i] - rec[i][1], pos[3 * i + 1] - rec[i][2], pos[3 * i + 2] - rec[i][3]);
  return out;
}
export function maxDistance(a, b) { let m = 0; let at = 0; for (let i = 0; i < a.length / 3; i += 1) { const d = Math.hypot(a[3 * i] - b[3 * i], a[3 * i + 1] - b[3 * i + 1], a[3 * i + 2] - b[3 * i + 2]); if (d > m) { m = d; at = i; } } return { km: m, index: at }; }

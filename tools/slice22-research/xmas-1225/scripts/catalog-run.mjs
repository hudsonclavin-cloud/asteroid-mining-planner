// catalog-run.mjs --repo <clone> --product <compiled> --run <run clone root> --out <folder> [--shard i --of n]
//                 [--rung 3] [--designations a,b,c] [--name file.tsv]
// The whole stored near-Earth catalog, integrated from each body's own stored state to 2045-12-28 with one force
// model (rung 3 by default: Sun, eight planets, Moon, the Sun's relativistic term), with the primary route.
// It measures two things the 20-body ladder cannot: the cost on the real catalog, and how many bodies pass close
// to Earth, the Moon or a planet inside the window (the class where the ladder shows one state is not enough).
// There is NO truth for these bodies: nothing here says how close each one stays to JPL. No network request.
// Output grid is one day (the ladder's is seven), so the cost per body-year here is higher than the ladder's.
// Closest passes: local minima of the daily distance, refined by a parabola through the squared distance; a pass
// of Earth or the Moon estimated under 2 million km is re-integrated over those two days in 15-minute steps.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, jdToIso, JD0, SPD, makeForce, interpLagrange8, hostFacts } from './lib.mjs';
import { prepare, ROUTES, PRIMARY } from './lib-ladder.mjs';
const args = parseArgs(process.argv.slice(2)); const out = path.resolve(args.out); fs.mkdirSync(out, { recursive: true });
const ctx = await prepare(args); const rung = Number(args.rung || 3); if (rung === 4) ctx.buildAsteroids();
const model = ctx.buildModel(rung); const route = ROUTES[PRIMARY];
const catalogFile = 'tests/fixtures/v2/nea-catalog-slice9.json';
const catalog = JSON.parse(fs.readFileSync(path.join(ctx.repo, catalogFile), 'utf8')); const all = Object.values(catalog.asteroids);
const nDays = Math.round(ctx.lastJd - JD0);
const eligible = all.filter((b) => b.anchor && b.anchor.epochTdbJd >= JD0 && b.anchor.epochTdbJd < ctx.lastJd && Number.isInteger(b.anchor.epochTdbJd - JD0));
const shard = Number(args.shard || 0); const of = Number(args.of || 1); const wanted = args.designations ? new Set(args.designations.split(',')) : null;
const mine = wanted ? eligible.filter((b) => wanted.has(String(b.designation))) : eligible.filter((_, i) => i % of === shard);
const TARGETS = ['earth', 'moon', 'venus', 'mars', 'jupiter', 'mercury']; const E = new Float64Array(3); const P = new Float64Array(3);
function targetAt(key, t, o) { interpLagrange8(ctx.ws2[key], t, o, 0); if (key === 'moon') { interpLagrange8(ctx.ws2.earth, t, E, 0); o[0] += E[0]; o[1] += E[1]; o[2] += E[2]; } }
const grid = {}; for (const key of TARGETS) { const g = new Float64Array(3 * (nDays + 1)); for (let d = 0; d <= nDays; d += 1) { targetAt(key, d * SPD, P); g[3 * d] = P[0]; g[3 * d + 1] = P[1]; g[3 * d + 2] = P[2]; } grid[key] = g; }
const REFINE_UNDER_KM = { earth: 2e6, moon: 2e6 }; const fine = route.make(makeForce(model)); const FINE_STEPS = 192;
function refine(state, comp, tStart, key) {   // two days from tStart in 15-minute steps
  const y = Float64Array.from(state); const c = Float64Array.from(comp); const h = (2 * SPD) / FINE_STEPS; const d2 = new Float64Array(FINE_STEPS + 1);
  const at = (j) => { targetAt(key, tStart + j * h, P); const dx = y[0] - P[0]; const dy = y[1] - P[1]; const dz = y[2] - P[2]; d2[j] = dx * dx + dy * dy + dz * dz; };
  at(0); for (let j = 1; j <= FINE_STEPS; j += 1) { fine.advance(tStart + (j - 1) * h, tStart + j * h, y, c); at(j); }
  let m = 0; for (let j = 1; j <= FINE_STEPS; j += 1) if (d2[j] < d2[m]) m = j;
  if (m === 0 || m === FINE_STEPS) return { km: Math.sqrt(d2[m]), t: tStart + m * h };
  const a = d2[m - 1]; const b = d2[m]; const cc = d2[m + 1]; const x = 0.5 * (a - cc) / (a - 2 * b + cc);
  return { km: Math.sqrt(Math.max(b - 0.25 * (a - cc) * x, 0)), t: tStart + (m + x) * h };
}
const head = ['designation', 'orbit_class', 'anchor_source', 'condition_code', 'anchor_epoch', 'status', 'integrated_until', 'ms_integration', 'force_calls', 'steps',
  'min_earth_km', 'min_earth_date', 'earth_passes_under_1e6_km', 'min_moon_km', 'min_moon_date', 'min_venus_km', 'min_venus_date', 'min_mars_km', 'min_mars_date', 'min_jupiter_km', 'min_jupiter_date', 'min_mercury_km', 'min_mercury_date', 'min_sun_km', 'max_sun_km'];
const name = args.name || `catalog-run-shard-${shard}-of-${of}.tsv`; const fd = fs.openSync(path.join(out, name), 'w'); fs.writeSync(fd, head.join('\t') + '\n');
const wall0 = Date.now(); let done = 0; let failed = 0; let msSum = 0;
for (const b of mine) {
  const k0 = Math.round(b.anchor.epochTdbJd - JD0); const y = Float64Array.from([...b.anchor.positionKm, ...b.anchor.velocityKmPerS]); const comp = new Float64Array(6);
  const f = makeForce(model); const integ = route.make(f); let status = 'ok'; let until = k0; let ns = 0n;
  const sA = new Float64Array(6); const cA = new Float64Array(6); const sB = new Float64Array(6); const cB = new Float64Array(6);   // states one and two days back
  const dist = (key, d) => { const g = grid[key]; return Math.hypot(y[0] - g[3 * d], y[1] - g[3 * d + 1], y[2] - g[3 * d + 2]); };
  const best = {}; const d1 = {}; const d2 = {}; for (const key of TARGETS) { const v = dist(key, k0); best[key] = { km: v, t: k0 * SPD }; d1[key] = v; d2[key] = Infinity; }
  let passes = 0; let minSun = Math.hypot(y[0], y[1], y[2]); let maxSun = minSun; sB.set(y); cB.set(comp); sA.set(y); cA.set(comp);
  try {
    for (let d = k0 + 1; d <= nDays; d += 1) {
      const s = process.hrtime.bigint(); integ.advance((d - 1) * SPD, d * SPD, y, comp); ns += process.hrtime.bigint() - s; until = d;
      const r = Math.hypot(y[0], y[1], y[2]); if (r < minSun) minSun = r; if (r > maxSun) maxSun = r;
      for (const key of TARGETS) {
        const now = dist(key, d); const mid = d1[key]; const before = d2[key];
        if (now < best[key].km) best[key] = { km: now, t: d * SPD };
        if (before !== Infinity && mid <= before && mid < now) {   // a local minimum near day d-1
          const a = before * before; const bb = mid * mid; const c = now * now; const x = 0.5 * (a - c) / (a - 2 * bb + c);
          let est = { km: Math.sqrt(Math.max(bb - 0.25 * (a - c) * x, 0)), t: (d - 1 + x) * SPD };
          if (REFINE_UNDER_KM[key] && est.km < REFINE_UNDER_KM[key]) est = refine(sA, cA, (d - 2) * SPD, key);
          if (est.km < best[key].km) best[key] = est;
          if (key === 'earth' && est.km < 1e6) passes += 1;
        }
        d2[key] = mid; d1[key] = now;
      }
      sA.set(sB); cA.set(cB); sB.set(y); cB.set(comp);
    }
  } catch (err) { status = `failed: ${String(err.message).slice(0, 80)}`; failed += 1; }
  const ms = Number(ns) / 1e6; msSum += ms; const cell = (key) => [best[key].km.toFixed(0), jdToIso(JD0 + best[key].t / SPD)];
  fs.writeSync(fd, [b.designation, b.orbitClass, b.anchorSource, b.conditionCode ?? '', jdToIso(b.anchor.epochTdbJd), status, jdToIso(JD0 + until), ms.toFixed(2), f.calls(), integ.stats.steps,
    ...cell('earth'), passes, ...cell('moon'), ...cell('venus'), ...cell('mars'), ...cell('jupiter'), ...cell('mercury'), minSun.toFixed(0), maxSun.toFixed(0)].join('\t') + '\n');
  done += 1; if (done % 1000 === 0) console.log(`${new Date().toISOString()} shard ${shard}/${of}: ${done} of ${mine.length} bodies, ${failed} failed, ${(msSum / done).toFixed(1)} ms per body`);
}
fs.closeSync(fd);
const meta = { ...hostFacts(), compiledFrom: ctx.product.compiledFrom, catalogFile, catalogBodies: all.length, eligibleBodies: eligible.length, notEligible: all.length - eligible.length, shard, of, bodiesInThisShard: mine.length, failed, rung, route: route.label,
  window: `${jdToIso(JD0)} (each body from its own anchor epoch) to ${jdToIso(ctx.lastJd)}`, outputGridDays: 1, msIntegrationSum: msSum, wallSeconds: (Date.now() - wall0) / 1000 };
fs.writeFileSync(path.join(out, name.replace(/\.tsv$/, '.meta.json')), JSON.stringify(meta, null, 1));
console.log(`${new Date().toISOString()} shard ${shard}/${of} done: ${done} bodies, ${failed} failed, integration ${(msSum / 1000).toFixed(1)} s, wall ${meta.wallSeconds.toFixed(1)} s`);

// from-catalog-anchor.mjs --repo <clone> --product <compiled> --run <run clone root> --out <folder> [--gm-sun de440]
// (--gm-sun de440 is the sensitivity of constants.tsv; its files carry the suffix -sun-gm-de440)
// The product-shaped variant of the question. The stored near-Earth catalog (tests/fixtures/v2/nea-catalog-slice9.json,
// 41,906 bodies) already holds one state per body. Start the rung-4 integration from THAT stored state (not from
// the truth's first record), carry it back to 2026-01-01 and forward to 2045-12-28, and compare with the truth.
// Known-good, same run: the truth's own record of 2026-04-30 carried one day to the anchor epoch and used as the
// start must give the ladder's numbers back. Known-bad: the stored state used one day early must be far off.
// No network request. The catalog and the truth were pulled from JPL on different days; where JPL revised an
// orbit in between, the difference shows here as a distance at the anchor epoch and is not an integration error.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, jdToIso, JD0, SPD, sig, makeForce, hostFacts } from './lib.mjs';
import { prepare, errorsAgainstTruth, ROUTES, PRIMARY } from './lib-ladder.mjs';
const args = parseArgs(process.argv.slice(2)); const out = path.resolve(args.out); const ctx = await prepare(args); ctx.buildAsteroids();
const catalogFile = 'tests/fixtures/v2/nea-catalog-slice9.json';
const catalog = JSON.parse(fs.readFileSync(path.join(ctx.repo, catalogFile), 'utf8')); const all = Object.values(catalog.asteroids);
const byDes = new Map(all.map((a) => [String(a.designation), a]));
const sources = {}; for (const a of all) sources[a.anchorSource] = (sources[a.anchorSource] || 0) + 1;
/** Positions at every truth epoch from a state given at any time inside the window. */
function runFrom(tStart, state, body, model, route) {
  const rec = body.records; const n = rec.length; const t = (i) => (rec[i][0] - JD0) * SPD; const pos = new Float64Array(3 * n);
  let k = -1; for (let i = 0; i < n; i += 1) if (t(i) <= tStart) k = i;
  const put = (i, y) => { pos[3 * i] = y[0]; pos[3 * i + 1] = y[1]; pos[3 * i + 2] = y[2]; };
  { const integ = route.make(makeForce(model)); const y = Float64Array.from(state); const comp = new Float64Array(6); let from = tStart;
    for (let i = k; i >= 0; i -= 1) { if (t(i) !== from) integ.advance(from, t(i), y, comp); put(i, y); from = t(i); } }
  { const integ = route.make(makeForce(model)); const y = Float64Array.from(state); const comp = new Float64Array(6); let from = tStart;
    for (let i = k + 1; i < n; i += 1) { integ.advance(from, t(i), y, comp); put(i, y); from = t(i); } }
  return pos;
}
const de440 = args['gm-sun'] === 'de440'; const suffix = de440 ? '-sun-gm-de440' : '';
const model = ctx.buildModel(4, de440 ? { gmSun: 'de440' } : {}); const route = ROUTES[PRIMARY];
const rec0 = ctx.truth.bodies[0].records; const N = rec0.length; const IDX = { y1: Math.round(365.25 / 7), y5: Math.round(5 * 365.25 / 7), end: N - 1 };
const lines = [['body', 'band', 'catalog_anchor_source', 'anchor_epoch', 'stored_state_minus_truth_carried_to_the_anchor_epoch_km', 'same_in_mm_per_s', 'start', 'max_km', 'max_at', 'km_at_2026-01-01', 'km_at_1y', 'km_at_5y', 'km_at_last_sample'].join('\t')];
const summary = { sunGm: de440 ? 'DE440 kernel (sensitivity)' : 'repository constant', host: hostFacts(), compiledFrom: ctx.product.compiledFrom, route: route.label, catalogFile, catalogBodies: all.length, catalogAnchorSources: sources, bodies: [] };
const maxOf = (e) => { let m = 0; for (let i = 1; i < e.length; i += 1) if (e[i] > e[m]) m = i; return m; };
const tally = { catalog: [], truthAtAnchor: [], dayEarly: [] };
for (const b of ctx.truth.bodies) {
  const c = byDes.get(b.key); if (!c) { lines.push([b.key, b.band, 'NOT IN THE CATALOG'].join('\t')); continue; }
  const tA = (c.anchor.epochTdbJd - JD0) * SPD; const inWindow = c.anchor.epochTdbJd >= b.records[0][0] && c.anchor.epochTdbJd <= b.records[N - 1][0];
  if (!inWindow) { lines.push([b.key, b.band, c.anchorSource, jdToIso(c.anchor.epochTdbJd), 'anchor epoch outside the truth window; not run'].join('\t')); continue; }
  const stored = [...c.anchor.positionKm, ...c.anchor.velocityKmPerS];
  // the truth carried to the anchor epoch (from the nearest truth record at or before it)
  let k = 0; for (let i = 0; i < N; i += 1) if (b.records[i][0] <= c.anchor.epochTdbJd) k = i;
  const yT = Float64Array.from(b.records[k].slice(1)); if (b.records[k][0] !== c.anchor.epochTdbJd) route.make(makeForce(model)).advance((b.records[k][0] - JD0) * SPD, tA, yT, new Float64Array(6));
  const dPos = Math.hypot(stored[0] - yT[0], stored[1] - yT[1], stored[2] - yT[2]); const dVel = Math.hypot(stored[3] - yT[3], stored[4] - yT[4], stored[5] - yT[5]) * 1e6;
  const row = (label, e) => { const m = maxOf(e); lines.push([b.key, b.band, c.anchorSource, jdToIso(c.anchor.epochTdbJd), dPos.toFixed(4), dVel.toFixed(4), label, e[m].toFixed(3), jdToIso(b.records[m][0]), e[0].toFixed(3), e[IDX.y1].toFixed(3), e[IDX.y5].toFixed(3), e[IDX.end].toFixed(3)].join('\t')); return e[m]; };
  const eC = errorsAgainstTruth(b, runFrom(tA, stored, b, model, route)); const mC = row('the catalog\'s stored state', eC);
  const eT = errorsAgainstTruth(b, runFrom(tA, yT, b, model, route)); const mT = row('known-good: the truth carried to the anchor epoch', eT);
  const eB = errorsAgainstTruth(b, runFrom(tA - SPD, stored, b, model, route)); const mB = row('known-bad: the stored state used one day early', eB);
  tally.catalog.push({ key: b.key, band: b.band, max: mC }); tally.truthAtAnchor.push({ key: b.key, band: b.band, max: mT }); tally.dayEarly.push({ key: b.key, band: b.band, max: mB });
  summary.bodies.push({ body: b.key, band: b.band, anchorSource: c.anchorSource, anchorEpoch: c.anchor.epochTdbJd, storedMinusTruthKm: dPos, storedMinusTruthMmS: dVel, maxKmFromCatalogState: mC, maxKmKnownGood: mT, maxKmKnownBad: mB });
  console.log(`${b.key.padEnd(10)} ${b.band.padEnd(5)} ${c.anchorSource.padEnd(17)} stored vs truth at the anchor ${sig(dPos, 3)} km ${sig(dVel, 3)} mm/s | max from the stored state ${sig(mC, 3)} km | known-good ${sig(mT, 3)} | known-bad ${sig(mB, 3)}`);
}
const count = (list, band, t) => list.filter((x) => x.band === band && x.max < t).length;
const cl = [['start', 'band', 'bodies', 'under_1e5_km', 'under_1e4_km', 'under_1e3_km', 'under_100_km', 'median_max_km', 'largest_max_km'].join('\t')];
for (const [label, list] of [['the catalog\'s stored state', tally.catalog], ['known-good: the truth carried to the anchor epoch', tally.truthAtAnchor], ['known-bad: the stored state used one day early', tally.dayEarly]]) for (const band of ['nea', 'comet']) {
  const xs = list.filter((x) => x.band === band).map((x) => x.max).sort((a, c) => a - c); if (!xs.length) continue;
  cl.push([label, band, xs.length, count(list, band, 1e5), count(list, band, 1e4), count(list, band, 1e3), count(list, band, 100), xs[Math.floor((xs.length - 1) / 2)].toFixed(2), xs[xs.length - 1].toFixed(1)].join('\t'));
}
console.log(cl.map((l) => l.split('\t').join(' | ')).join('\n')); console.log(`catalog anchor sources over all ${all.length} bodies: ${JSON.stringify(sources)}`);
const caught = count(tally.dayEarly, 'nea', 1e5) === 0; console.log(`known-bad (one day early): NEAs under 1e5 km ${count(tally.dayEarly, 'nea', 1e5)} -> ${caught ? 'caught' : 'NOT CAUGHT'}`);
fs.writeFileSync(path.join(out, `from-catalog-anchor${suffix}.tsv`), lines.join('\n') + '\n'); fs.writeFileSync(path.join(out, `from-catalog-anchor-counts${suffix}.tsv`), cl.join('\n') + '\n');
fs.writeFileSync(path.join(out, `from-catalog-anchor${suffix}.json`), JSON.stringify(summary, null, 1));
if (!caught) process.exit(1);

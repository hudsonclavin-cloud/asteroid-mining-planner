// node route2.mjs <kernel|primitives|kernel-izzo|primitives-jd> <base clone with mcp built> <regenerated cache.json> <n> <seed> <out.json> <out.tsv> [designation ...] [--against <another route's out.json>]
//
// Two routes, chosen by the first argument:
//   kernel      the product's porkchop grid kernel (lambertMultiRev, M=0) as the MCP server wires it. The most
//               independent route: another Lambert routine, another date arithmetic (Julian dates).
//   primitives  the generator's own primitives (izzo lambert, Kepler propagator, Hermite Earth) in a loop written
//               here, as the 2026-12-19 route did. Less independent; it isolates the loop, the support rule and the
//               edge rule from the choice of Lambert routine.
//
// WS4 step 1, the SECOND route. For a seeded random sample of n bodies (plus any designation named on the command
// line) it recomputes the screening grid without the generator and compares with the regenerated cache:
//   - the grid comes from the product's porkchop grid kernel as the MCP server wires it in Node (mcp/dist of an
//     unmodified base clone: its own body lookup, its own Earth series load, M=0), on the grid the cache's metadata
//     states (start, 7 d, 783 columns; 182 d, 30 d, last sampled TOF);
//   - support comes from the product's orbitSupportPart called on EVERY cell (mcp/dist), with the tier record of the
//     MCP's own trimmed copy (mcp/data/tier-support.json), not the tier artifact the generator reads;
//   - the edge flag is re-derived here from the winning cell's indexes.
// Shared with the generator: the Lambert kernel, the Kepler propagator, the catalog fixture and the Earth fixture.
// Not shared: the generator's loop, its date arithmetic, its support rule per body, its tier input, its edge rule.
// Expected (dispatch): displayed values exact (date, TOF, flags, C3 as shown), minC3 within 1e-12 relative.
// Known-bad in the same run: the cache with one supported window moved by one cell and one edge flag flipped
// must be reported as a disagreement.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const againstAt = argv.indexOf('--against');
const againstPath = againstAt === -1 ? null : argv.splice(againstAt, 2)[1];
const [route, clone, cachePath, nArg, seedArg, outJson, outTsv, ...forced] = argv;
if (!outTsv || !['kernel', 'primitives', 'kernel-izzo', 'primitives-jd'].includes(route)) { console.error('usage: node route2.mjs <kernel|primitives|kernel-izzo|primitives-jd> <base clone> <cache.json> <n> <seed> <out.json> <out.tsv> [designation ...]'); process.exit(2); }
const TOLERANCE = 1e-12; // the dispatch's expectation for minC3, relative
const imp = (file) => import(pathToFileURL(path.join(clone, 'mcp/dist', file)).href);
const shared = await imp('mcp/src/tools/compute-shared.js');
const eligibilityShared = await imp('mcp/src/tools/eligibility-shared.js');
const { orbitSupportPart, isFailing } = await imp('src/v2/porkchop/eligibility.js');
const git = (...args) => execFileSync('git', ['-C', clone, ...args], { encoding: 'utf8' }).trim();

const cache = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
const md = cache.metadata;
const DAY_MS = 86_400_000;
const startMs = Date.parse(`${md.screeningWindow.startUtc}T00:00:00Z`);
const endMs = Date.parse(`${md.screeningWindow.endUtc}T00:00:00Z`);
const nDep = Math.floor((endMs - startMs) / (md.departureGridSpacingDays * DAY_MS)) + 1;
const lastDepartureDate = new Date(startMs + (nDep - 1) * md.departureGridSpacingDays * DAY_MS).toISOString().slice(0, 10);
const nTof = (md.tofMaxDays - md.tofMinDays) / md.tofGridSpacingDays + 1;
if (!Number.isInteger(nTof)) { console.error(`tofMaxDays ${md.tofMaxDays} is not on the TOF lattice`); process.exit(1); }
const params = {
  depStartJD: shared.utcMidnightToJdTdb(md.screeningWindow.startUtc),
  depEndJD: shared.utcMidnightToJdTdb(lastDepartureDate),
  tofMinDays: md.tofMinDays, tofMaxDays: md.tofMaxDays, nDep, nTof,
};

// the primitives route: the generator's primitives, compiled in mcp/dist of the same base clone
const DAY_S = 86_400;
const MU_SUN = 1.32712440018e11;
const UNIX_TO_J2000_SECONDS = 946_728_000;
// the kernel-izzo route: the product's grid kernel, with only its Lambert routine replaced by the generator's
// (izzo.ts). It exists to tell where the kernel route's differences come from: if they vanish here, they are the
// other Lambert routine's rounding; if they stay, they come from the kernel's time or state arithmetic.
let kernelIzzo = null;
if (route === 'kernel-izzo') {
  const { lambert } = await imp('src/v2/core/lambert/izzo.js');
  const { computePorkchopGrid } = await imp('src/v2/porkchop/grid-compute.js');
  const context = await shared.loadComputeContext();
  const solveLambert = (r1, r2, tof, mu, M) => {
    const solved = lambert(mu, [r1[0], r1[1], r1[2]], [r2[0], r2[1], r2[2]], tof, { M });
    return solved.ok ? { M, branches: [{ v1: solved.v1, v2: solved.v2, converged: true, branch: 'single', x: solved.x }] } : { M, branches: [] };
  };
  kernelIzzo = (record) => computePorkchopGrid(record.elements, params, 0, { ...context.porkchopDeps, solveLambert });
}
// the primitives-jd route: the separate loop of the primitives route, with ONE thing changed: each departure time
// goes through a Julian date, as the grid kernel does (a double holds a JD near 2,464,000 only to about 4e-5 s).
// Its results are compared with the CACHE like every route; the summary also says how far it is from the kernel
// route's own numbers when --against <kernel route json> is given.
let primitives = null;
if (route === 'primitives' || route === 'primitives-jd') {
  const { lambert } = await imp('src/v2/core/lambert/izzo.js');
  const { propagateKeplerianStateVectors } = await imp('src/v2/core/propagators/keplerian.js');
  const { utcStringToTdbSeconds, TDB_MINUS_UTC_SECONDS } = await imp('src/v2/core/units/utc-to-tdb.js');
  const { interpolateBodyStateSeries } = await imp('src/v2/core/interpolators/hermite.js');
  const { ingestSlice2Fixture } = await imp('src/v2/boundary/horizons.js');
  const horizons = ingestSlice2Fixture(JSON.parse(fs.readFileSync(path.join(clone, 'src/v2/data/horizons-inner-solar-system-2026-2040.json'), 'utf8')));
  const earthSeries = horizons.earth.map((sample) => sample.state);
  const startTdb = utcStringToTdbSeconds(md.screeningWindow.startUtc);
  const columns = [];
  const jdStep = (params.depEndJD - params.depStartJD) / (nDep - 1);
  for (let i = 0; i < nDep; i += 1) {
    const exact = startTdb + i * md.departureGridSpacingDays * DAY_S;
    const t = route === 'primitives-jd' ? (params.depStartJD + jdStep * i - 2451545.0) * DAY_S : exact;
    const date = new Date((exact + UNIX_TO_J2000_SECONDS - TDB_MINUS_UTC_SECONDS) * 1000).toISOString().slice(0, 10);
    const earth = interpolateBodyStateSeries('earth', earthSeries, t);
    columns.push({ t, exact, date, depJD: shared.utcMidnightToJdTdb(date),
      r: [earth.positionM.x / 1000, earth.positionM.y / 1000, earth.positionM.z / 1000], v: [earth.velocityMps.x / 1000, earth.velocityMps.y / 1000, earth.velocityMps.z / 1000] });
  }
  primitives = { lambert, propagateKeplerianStateVectors, columns };
}
/** One cell by the primitives: C3 in km2/s2 or null. Magnitude first, then the square, as the generator does. */
function primitiveC3(elements, column, tofDays) {
  let target;
  try { target = primitives.propagateKeplerianStateVectors(elements, column.t + tofDays * DAY_S); } catch { return null; }
  const result = primitives.lambert(MU_SUN, column.r, [target.positionM.x / 1000, target.positionM.y / 1000, target.positionM.z / 1000], tofDays * DAY_S);
  if (!result.ok) return null;
  const vInf = Math.hypot(result.v1[0] - column.v[0], result.v1[1] - column.v[1], result.v1[2] - column.v[2]);
  return vInf * vInf;
}

// mulberry32, seeded: the sample is the same on every run
let state = Number(seedArg) >>> 0;
const random = () => { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const all = cache.bodies.map((body) => body.designation);
const sample = [...forced];
while (sample.length < forced.length + Number(nArg)) {
  const pick = all[Math.floor(random() * all.length)];
  if (!sample.includes(pick)) sample.push(pick);
}

const selectedC3 = (cell) => {
  if (cell === null || cell.status !== 'ok' || cell.selectedBranch === null) return null;
  const c3 = cell.branches[cell.selectedBranch]?.c3;
  return typeof c3 === 'number' && Number.isFinite(c3) ? c3 : null;
};
const shown = (c3) => (c3 === null ? null : c3.toFixed(6)); // readout surfaces show six decimals (LOCK-16)
const rel = (a, b) => (a === null || b === null ? (a === b ? 0 : Infinity) : Math.abs(a - b) / Math.max(Math.abs(b), 1e-300));

async function recompute(designation) {
  const record = await shared.resolveBodyByDesignation(designation);
  const tier = await eligibilityShared.tierForDesignation(designation);
  const e = record.elements;
  const out = { designation, tier: tier?.tier ?? null, subReason: tier?.subReason ?? null, minC3: null, minC3Date: null, minC3TofDays: null,
    supportedMinC3: null, supportedMinC3Date: null, supportedMinC3TofDays: null, supportedMinC3AtGridEdge: null, cellsSolved: 0, cellsSupported: 0, gridRefused: null };
  let cells = null;
  if (route === 'kernel' || route === 'kernel-izzo') {
    try { cells = (route === 'kernel' ? await shared.computeGridForBody(record, params, 0) : kernelIzzo(record)).cells; } catch (error) { out.gridRefused = String(error.message ?? error).slice(0, 120); return out; }
  }
  let best = Infinity; let sup = Infinity; let supI = -1; let supJ = -1;
  for (let i = 0; i < nDep; i += 1) {
    for (let j = 0; j < nTof; j += 1) {
      let c3; let date; let depJD; let tofDays;
      if (route === 'kernel' || route === 'kernel-izzo') {
        const cell = cells[i * nTof + j];
        c3 = selectedC3(cell); depJD = cell.depJD; tofDays = cell.tofDays; date = shared.jdTdbToUtcDateString(cell.depJD);
      } else {
        const column = primitives.columns[i];
        tofDays = md.tofMinDays + j * md.tofGridSpacingDays; depJD = column.depJD; date = column.date;
        c3 = primitiveC3(e, column, tofDays);
      }
      if (c3 === null) continue;
      out.cellsSolved += 1;
      if (c3 < best) { best = c3; out.minC3 = c3; out.minC3Date = date; out.minC3TofDays = tofDays; }
      if (!isFailing(orbitSupportPart(tier, { status: 'ok', depJD, tofDays }))) {
        out.cellsSupported += 1;
        if (c3 < sup) { sup = c3; supI = i; supJ = j; out.supportedMinC3 = c3; out.supportedMinC3Date = date; out.supportedMinC3TofDays = tofDays; }
      }
    }
  }
  if (supI !== -1) out.supportedMinC3AtGridEdge = supI === 0 || supI === nDep - 1 || supJ === 0 || supJ === nTof - 1;
  return out;
}

function compare(row, mine) {
  const exact = ['minC3Date', 'minC3TofDays', 'supportedMinC3Date', 'supportedMinC3TofDays', 'supportedMinC3AtGridEdge'];
  const differs = exact.filter((key) => (row[key] ?? null) !== mine[key]);
  if (shown(row.minC3 ?? null) !== shown(mine.minC3)) differs.push('minC3 as shown');
  if (shown(row.supportedMinC3 ?? null) !== shown(mine.supportedMinC3)) differs.push('supportedMinC3 as shown');
  const relMin = rel(mine.minC3, row.minC3 ?? null);
  const relSup = rel(mine.supportedMinC3, row.supportedMinC3 ?? null);
  const beyond = [];
  if (relMin > TOLERANCE) beyond.push('minC3 beyond 1e-12');
  if (relSup > TOLERANCE) beyond.push('supportedMinC3 beyond 1e-12');
  return { differs, beyond, relMin, relSup, bitEqualMin: (row.minC3 ?? null) === mine.minC3, bitEqualSup: (row.supportedMinC3 ?? null) === mine.supportedMinC3 };
}

const rowByDesignation = new Map(cache.bodies.map((body) => [body.designation, body]));
const started = Date.now();
const results = [];
for (const designation of sample) {
  const mine = await recompute(designation);
  const row = rowByDesignation.get(designation);
  results.push({ ...mine, cache: row, ...compare(row, mine) });
}
const seconds = (Date.now() - started) / 1000;

// known-bad: the same recomputation against a cache row moved by one cell, and one with the flag flipped
const withSupported = results.filter((r) => r.cache.supportedMinC3 !== null);
const knownBad = [];
if (withSupported.length >= 2) {
  const a = withSupported[0]; const b = withSupported[1];
  const moved = compare({ ...a.cache, supportedMinC3TofDays: a.cache.supportedMinC3TofDays + md.tofGridSpacingDays }, a);
  knownBad.push({ what: 'supported window moved by one TOF step', designation: a.designation, flagged: moved.differs.includes('supportedMinC3TofDays'), ...moved });
  const flipped = compare({ ...b.cache, supportedMinC3AtGridEdge: !b.cache.supportedMinC3AtGridEdge }, b);
  knownBad.push({ what: 'edge flag flipped', designation: b.designation, flagged: flipped.differs.includes('supportedMinC3AtGridEdge'), ...flipped });
  const raised = compare({ ...a.cache, supportedMinC3: a.cache.supportedMinC3 * 1.01 }, a);
  knownBad.push({ what: 'supported C3 raised by 1 percent', designation: a.designation, flagged: raised.differs.includes('supportedMinC3 as shown') && raised.relSup > 0.009, ...raised });
}
const finite = (values) => values.filter((v) => Number.isFinite(v)).sort((x, y) => x - y);
const q = (values, p) => (values.length === 0 ? null : values[Math.min(values.length - 1, Math.floor(p * values.length))]);
const relAll = finite(results.flatMap((r) => [r.relMin, r.relSup]));
// The same differences three other ways, to tell a solver's own rounding from a real disagreement: absolute in C3,
// absolute in v-infinity (C3 is its square, so a tiny C3 magnifies a relative difference), and relative for C3 >= 1.
const pairs = results.flatMap((r) => [[r.minC3, r.cache.minC3 ?? null], [r.supportedMinC3, r.cache.supportedMinC3 ?? null]]).filter(([a, b]) => a !== null && b !== null);
const absAll = finite(pairs.map(([a, b]) => Math.abs(a - b)));
const vInfAll = finite(pairs.map(([a, b]) => Math.abs(Math.sqrt(a) - Math.sqrt(b))));
const relLarge = finite(pairs.filter(([, b]) => b >= 1).map(([a, b]) => Math.abs(a - b) / b));
const dist = (values) => ({ count: values.length, p50: q(values, 0.5), p95: q(values, 0.95), max: values.at(-1) ?? null });
const summary = {
  bodies: results.length, seconds,
  route,
  displayedValuesExact: results.filter((r) => r.differs.length === 0).length,
  displayedValuesDiffer: results.filter((r) => r.differs.length > 0).length,
  within1e12: results.filter((r) => r.beyond.length === 0).length,
  beyond1e12: results.filter((r) => r.beyond.length > 0).length,
  bitEqualMinC3: results.filter((r) => r.bitEqualMin).length,
  bitEqualSupportedMinC3: results.filter((r) => r.bitEqualSup).length,
  relativeDifference: { count: relAll.length, p50: q(relAll, 0.5), p95: q(relAll, 0.95), max: relAll.at(-1) ?? null },
  absoluteDifferenceKm2S2: dist(absAll), vInfinityDifferenceKmS: dist(vInfAll), relativeDifferenceWhereC3AtLeast1: dist(relLarge),
  byTier: results.reduce((m, r) => ((m[r.tier ?? 'no tier record'] = (m[r.tier ?? 'no tier record'] ?? 0) + 1), m), {}),
  withSupportedWindow: results.filter((r) => r.cache.supportedMinC3 !== null).length,
  supportedDiffersFromOverall: results.filter((r) => r.cache.supportedMinC3 !== null && (r.cache.supportedMinC3Date !== r.cache.minC3Date || r.cache.supportedMinC3TofDays !== r.cache.minC3TofDays)).length,
  noSupportedWindow: results.filter((r) => r.cache.supportedMinC3 === null).length,
  atGridEdge: results.filter((r) => r.cache.supportedMinC3AtGridEdge === true).length,
  noGrid: results.filter((r) => r.cache.minC3 === null).length,
  knownBadFlagged: knownBad.filter((k) => k.flagged).length, knownBadCases: knownBad.length,
};
if (againstPath !== null) {
  const other = JSON.parse(fs.readFileSync(againstPath, 'utf8'));
  const byName = new Map(other.results.map((r) => [r.designation, r]));
  const relOther = finite(results.flatMap((r) => { const o = byName.get(r.designation); return o ? [rel(r.minC3, o.minC3), rel(r.supportedMinC3, o.supportedMinC3)] : []; }));
  summary.againstRoute = { route: other.run.route, file: path.basename(againstPath), values: relOther.length, bitEqual: relOther.filter((v) => v === 0).length, relativeDifference: dist(relOther),
    departureTimeShiftSeconds: primitives ? dist(finite(primitives.columns.map((c) => Math.abs(c.t - c.exact)))) : null };
}
const run = { script: 'route2.mjs', route, tolerance: TOLERANCE, clone, commit: git('rev-parse', 'HEAD'), dirtySourceLines: git('status', '--short', '--', 'src', 'mcp/src', 'tests').split('\n').filter(Boolean).length,
  host: os.hostname(), node: process.version, atUtc: new Date().toISOString(), cache: cachePath, cacheGeneratedAt: md.generatedAt, cacheScriptSha256: md.provenance.precomputeScriptSha256,
  seed: Number(seedArg), n: Number(nArg), forced, grid: params, lastDepartureDate };
fs.writeFileSync(outJson, `${JSON.stringify({ run, summary, knownBad, results }, null, 1)}\n`);
const head = ['designation', 'tier', 'cells_solved', 'cells_supported', 'displayed_values', 'differs', 'within_1e-12', 'minC3_cache', 'minC3_route2', 'rel_minC3', 'minC3Date', 'minC3TofDays',
  'supportedMinC3_cache', 'supportedMinC3_route2', 'rel_supportedMinC3', 'supportedMinC3Date', 'supportedMinC3TofDays', 'supportedMinC3AtGridEdge'];
const lines = results.map((r) => [r.designation, r.tier ?? '', r.cellsSolved, r.cellsSupported, r.differs.length === 0 ? 'exact' : 'DIFFER', r.differs.join('; '), r.beyond.length === 0 ? 'yes' : `NO: ${r.beyond.join('; ')}`,
  r.cache.minC3 ?? '', r.minC3 ?? '', r.relMin, r.cache.minC3Date ?? '', r.cache.minC3TofDays ?? '', r.cache.supportedMinC3 ?? '', r.supportedMinC3 ?? '', r.relSup,
  r.cache.supportedMinC3Date ?? '', r.cache.supportedMinC3TofDays ?? '', r.cache.supportedMinC3AtGridEdge ?? ''].join('\t'));
for (const k of knownBad) lines.push([`KNOWN-BAD: ${k.what} (${k.designation})`, '', '', '', k.flagged ? 'DIFFER (as it must)' : 'not flagged (CONTROL FAILED)', k.differs.join('; '), ''].join('\t'));
fs.writeFileSync(outTsv, `${head.join('\t')}\n${lines.join('\n')}\n`);
console.log(JSON.stringify(summary));
if (summary.knownBadFlagged !== summary.knownBadCases || summary.knownBadCases === 0) { console.error('CONTROL FAILED: a known-bad case was not flagged'); process.exit(1); }

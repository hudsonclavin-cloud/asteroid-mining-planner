// control-two-body.mjs --repo <clone> --product <compiled src/v2/core> --out <folder>
// WS6 step 1, the control. Sun-only two-body propagation must reproduce the drift table of
// tools/slice18-research/NEA_DRIFT_MEASUREMENT.md (section 2, Measurement A) for the 17 NEAs.
//   Route K: the repository's own math, exactly as its own script tools/slice18-research/nea-drift-measure.mjs does it:
//            elements from the truth record at JD 2461160.5 (cartesianToElements), propagateKeplerianStateVectors.
//   Route N: this stream's numerical integrator (GBS and DOPRI5) with the Sun-only force from the same state.
// The bar is the dispatch's own: the document's numbers, as printed. Known-good: route K and route N must each
// land on the document's cells (two different methods for the same orbit). Known-bad, same run: route N with the
// Sun's GM raised by one part in a million must NOT land on them. The largest distance between route N and route K
// is reported as a value. (A first bar of one metre between N and K was this stream's own and is not used: three
// low-perihelion bodies miss it by up to a few km at this tolerance; see tolerance-study.tsv.)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs, loadProduct, loadTruth, makeForce, makeGbs, makeDopri5, JD0, SPD, jdToIso, hostFacts, sig } from './lib.mjs';

const args = parseArgs(process.argv.slice(2));
const repo = path.resolve(args.repo); const out = path.resolve(args.out); fs.mkdirSync(out, { recursive: true });
const product = await loadProduct(args.product);
const { cartesianToElements } = await import(pathToFileURL(path.join(repo, 'tools/slice7-research/state-to-elements.mjs')).href);
const { bodies } = loadTruth(repo);
const J2000 = 2451545.0; const jdToSec = (jd) => (jd - J2000) * SPD;

// ---- the document's table, read from the document itself
const doc = fs.readFileSync(path.join(repo, 'tools/slice18-research/NEA_DRIFT_MEASUREMENT.md'), 'utf8');
const sec = doc.slice(doc.indexOf('## 2. Measurement A'), doc.indexOf('## 3. Measurement B'));
const COLS = ['bwd_to_2026-01-01', 'plus_1y', 'plus_5y', 'plus_10y', 'at_2040-12-27', 'at_last_sample', 'max'];
function parseCell(text) {
  const m = /([0-9.]+)([kM])/.exec(text.replace(/\*/g, '')); if (!m) return null;
  const unit = m[2] === 'k' ? 1e3 : 1e6; const decimals = (m[1].split('.')[1] || '').length;
  const when = /\(([^)]+)\)/.exec(text);
  return { text: text.replace(/\*/g, '').trim(), value: Number(m[1]) * unit, half: 0.5 * unit / 10 ** decimals, when: when ? when[1] : null };
}
const docRows = new Map();
for (const line of sec.split('\n')) {
  const cells = line.split('|').map((c) => c.trim());
  if (cells.length < 10 || cells[1] === 'body' || cells[1].startsWith('---') || cells[1].startsWith('—')) continue;
  docRows.set(cells[1], { classU: cells[2], cells: cells.slice(3, 10).map(parseCell) });
}

// ---- route K, as the repository's script does it
const ANCHOR = 17; const yearsToSteps = (y) => Math.round((y * 365.25) / 7);
const rec0 = bodies[0].records; if (rec0[ANCHOR][0] !== 2461160.5) throw new Error('anchor is not JD 2461160.5');
const IDX = [0, ANCHOR + yearsToSteps(1), ANCHOR + yearsToSteps(5), ANCHOR + yearsToSteps(10), rec0.findIndex((r) => r[0] === 2466515.5), rec0.length - 1];
function elementsFromRecord(rec) {
  const el = cartesianToElements({ position_km: [rec[1], rec[2], rec[3]], velocity_km_per_s: [rec[4], rec[5], rec[6]], epoch_tdb_jd: rec[0] });
  return { aM: el.a * 1000, e: el.e, iRad: el.i, omRad: el.om, wRad: el.w, maRad: el.ma, epochTdbSeconds: jdToSec(el.epoch_tdb_jd) };
}
const kepler = (el, jd) => { const p = product.propagateKeplerianStateVectors(el, jdToSec(jd)); return [p.positionM.x / 1000, p.positionM.y / 1000, p.positionM.z / 1000]; };

// ---- route N
function integrateFrom(records, anchorIdx, make, gmSun) {
  const f = makeForce({ gmSun, perturbers: [], relativity: false, c: product.c });
  const pos = new Array(records.length);
  for (const dir of [1, -1]) {
    const integ = make(f); const y = Float64Array.from(records[anchorIdx].slice(1)); const comp = new Float64Array(6);
    pos[anchorIdx] = [y[0], y[1], y[2]];
    for (let i = anchorIdx + dir; i >= 0 && i < records.length; i += dir) {
      integ.advance((records[i - dir][0] - JD0) * SPD, (records[i][0] - JD0) * SPD, y, comp);
      pos[i] = [y[0], y[1], y[2]];
    }
  }
  return pos;
}
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const lines = [['body', 'band', 'class_U_from_the_document', 'column', 'truth_sample_date', 'document_text', 'document_km', 'half_unit_of_last_printed_digit_km', 'route_K_repository_kepler_km', 'route_N_gbs_km', 'route_N_dopri5_km', 'K_against_document'].join('\t')];
const summary = { host: hostFacts(), compiledFrom: product.compiledFrom, gmSunKm3S2: product.gmSun, anchor: { index: ANCHOR, jd: 2461160.5 }, sampleIndex: Object.fromEntries(COLS.slice(0, 6).map((c, i) => [c, { index: IDX[i], date: jdToIso(rec0[IDX[i]][0]) }])), bodies: {} };
let cellsNea = 0; let matchNea = 0; let withinOneNea = 0; let whenNea = 0; let whenMatchNea = 0; const mismatches = [];
let worstKN = 0; let worstKNbody = ''; let worstKD = 0; let worstBad = Infinity; let worstSanity = 0;
const routeN = { gbs: { unlikeK: 0 }, dopri5: { unlikeK: 0 }, bad: {} }; const overOneMetre = [];
for (const b of bodies) {
  const rec = b.records; const el = elementsFromRecord(rec[ANCHOR]);
  const el0 = elementsFromRecord(rec[0]); worstSanity = Math.max(worstSanity, d3(kepler(el0, rec[0][0]), rec[0].slice(1, 4)));
  const K = rec.map((r) => kepler(el, r[0]));
  const G = integrateFrom(rec, ANCHOR, (f) => makeGbs(f, { tol: 1e-13 }), product.gmSun);
  const D = integrateFrom(rec, ANCHOR, (f) => makeDopri5(f, { tol: 1e-15 }), product.gmSun);
  const BAD = integrateFrom(rec, ANCHOR, (f) => makeGbs(f, { tol: 1e-13 }), product.gmSun * (1 + 1e-6));
  const dK = rec.map((r, i) => d3(K[i], r.slice(1, 4))); const dG = rec.map((r, i) => d3(G[i], r.slice(1, 4))); const dD = rec.map((r, i) => d3(D[i], r.slice(1, 4)));
  const dB = rec.map((r, i) => d3(BAD[i], r.slice(1, 4)));
  let kn = 0; let kd = 0; let bad = 0;
  for (let i = 0; i < rec.length; i += 1) { kn = Math.max(kn, d3(K[i], G[i])); kd = Math.max(kd, d3(K[i], D[i])); bad = Math.max(bad, d3(K[i], BAD[i])); }
  if (kn > worstKN) { worstKN = kn; worstKNbody = b.key; } worstKD = Math.max(worstKD, kd); worstBad = Math.min(worstBad, bad);
  if (kn > 1e-3) overOneMetre.push(`${b.key} ${kn.toPrecision(3)} km`);
  let maxI = 0; for (let i = 0; i < dK.length; i += 1) if (dK[i] > dK[maxI]) maxI = i;
  const mine = [...IDX.map((i) => ({ k: dK[i], g: dG[i], d: dD[i], bad: dB[i], date: jdToIso(rec[i][0]) })), { k: dK[maxI], g: Math.max(...dG), d: Math.max(...dD), bad: Math.max(...dB), date: jdToIso(rec[maxI][0]), end: maxI === rec.length - 1 }];
  const row = docRows.get(b.key); const verdicts = [];
  for (let c = 0; c < 7; c += 1) {
    const dc = row?.cells[c]; let verdict = 'no document value';
    if (dc) {
      const diff = Math.abs(mine[c].k - dc.value);
      const grade = (v) => { const dd = Math.abs(v - dc.value); return dd <= dc.half * 1.000001 ? 'matches as printed' : dd <= 2 * dc.half * 1.000001 ? 'within one unit of the last printed digit' : 'DIFFERS'; };
      verdict = grade(mine[c].k);
      if (b.band === 'nea') { for (const [route, v] of [['gbs', mine[c].g], ['dopri5', mine[c].d], ['bad', mine[c].bad]]) { const gr = grade(v); routeN[route][gr] = (routeN[route][gr] || 0) + 1; if (route !== 'bad' && gr !== verdict) routeN[route].unlikeK += 1; } }
      if (c === 6 && dc.when) { const mineWhen = mine[c].end ? 'end' : mine[c].date.slice(0, 7); const ok = mineWhen === dc.when; verdict += ok ? '; month matches' : `; MONTH DIFFERS (document ${dc.when}, here ${mineWhen})`; if (b.band === 'nea') { whenNea += 1; if (ok) whenMatchNea += 1; } }
      if (b.band === 'nea') { cellsNea += 1; if (diff <= dc.half * 1.000001) matchNea += 1; else if (diff <= 2 * dc.half * 1.000001) withinOneNea += 1; if (!verdict.startsWith('matches as printed') || verdict.includes('MONTH DIFFERS')) mismatches.push({ body: b.key, column: COLS[c], document: dc.text, here: mine[c].k }); }
    }
    verdicts.push(verdict);
    lines.push([b.key, b.band, row?.classU ?? '', COLS[c], mine[c].date, dc?.text ?? '', dc?.value ?? '', dc?.half ?? '', mine[c].k.toFixed(3), mine[c].g.toFixed(3), mine[c].d.toFixed(3), verdict].join('\t'));
  }
  summary.bodies[b.key] = { band: b.band, maxKeplerAgainstGbsKm: kn, maxKeplerAgainstDopri5Km: kd, knownBadGmTimes1p000001Km: bad };
}
fs.writeFileSync(path.join(out, 'control-two-body.tsv'), lines.join('\n') + '\n');
summary.result = {
  sanityAtFirstRecordWorstKm: worstSanity,
  documentCellsNea: cellsNea, matchAsPrinted: matchNea, withinOneUnit: withinOneNea, differ: cellsNea - matchNea - withinOneNea,
  maxMonthCells: whenNea, maxMonthMatches: whenMatchNea, notExact: mismatches,
  routeNAgainstTheDocument: routeN,
  routeNAgainstRouteK: { what: 'largest distance between the numerical Sun-only integration and the repository\'s analytic Kepler propagation, all 20 bodies, every truth epoch (a value, not a bar)', gbsTol: 1e-13, dopri5Tol: 1e-15, worstGbsKm: worstKN, worstGbsBody: worstKNbody, worstDopri5Km: worstKD, bodiesOverOneMetreGbs: overOneMetre },
  knownBad: { what: 'route N with the Sun\'s GM raised by one part in a million, graded against the same document cells', cellsThatDiffer: routeN.bad.DIFFERS || 0, smallestOfTheBodiesMaximaAgainstKeplerKm: worstBad, caught: (routeN.bad.DIFFERS || 0) > 0 },
};
const R = summary.result;
R.controlPasses = R.differ === 0 && whenMatchNea === whenNea && !(routeN.gbs.DIFFERS > 0) && !(routeN.dopri5.DIFFERS > 0) && routeN.gbs.unlikeK === 0 && routeN.dopri5.unlikeK === 0 && R.knownBad.caught;
fs.writeFileSync(path.join(out, 'control-two-body.json'), JSON.stringify(summary, null, 1));
const r = summary.result;
console.log(`sanity at the first record, worst: ${r.sanityAtFirstRecordWorstKm.toExponential(2)} km (the document says 8.9e-5 km)`);
console.log(`route K (repository Kepler), document cells for the 17 NEAs: ${cellsNea}; match as printed ${matchNea}; within one unit of the last digit ${withinOneNea}; differ ${r.differ}; month of the maximum ${whenMatchNea} of ${whenNea}`);
for (const m of mismatches) console.log(`  not exact: ${m.body} ${m.column}: document ${m.document}, here ${sig(m.here, 6)} km`);
for (const route of ['gbs', 'dopri5']) console.log(`route N (${route}): match as printed ${routeN[route]['matches as printed'] || 0}; within one unit ${routeN[route]['within one unit of the last printed digit'] || 0}; differ ${routeN[route].DIFFERS || 0}; cells graded unlike route K ${routeN[route].unlikeK}`);
console.log(`route N against route K, largest distance: GBS ${worstKN.toExponential(2)} km (${worstKNbody}), DOPRI5 ${worstKD.toExponential(2)} km; over one metre with GBS: ${overOneMetre.join(', ') || 'none'}`);
console.log(`known-bad (GM x 1.000001): ${r.knownBad.cellsThatDiffer} of ${cellsNea} cells differ from the document -> ${r.knownBad.caught ? 'caught' : 'NOT CAUGHT'}`);
console.log(`CONTROL ${r.controlPasses ? 'PASSES' : 'DOES NOT PASS'}`);
process.exit(r.controlPasses ? 0 : 1);

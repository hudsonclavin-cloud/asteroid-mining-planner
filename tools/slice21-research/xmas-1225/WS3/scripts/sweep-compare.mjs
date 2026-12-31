// node sweep-compare.mjs <expected.json> <read.json> <out prefix> [--control rotate]
//
// Truth sweep, the verdict. Joins what the page said (sweep-read.mjs) with what the second route recomputed
// (sweep-recompute.mjs), label by label, and writes <prefix>-checks.tsv (one row per check) and
// <prefix>-by-label.tsv (one row per label). Each check ends in exactly one of:
//   match      the page's number or text equals the recomputed one at the printed precision;
//   match-none the second route says the label should not be there, and the page does not show it;
//   MISMATCH   both exist and differ;
//   absent     the page shows no such label where the second route says there should be one (or the reverse);
//   n/a        the label does not apply to this page (no encounter, no grid, no near-zero cell ...).
// With --control rotate each page is compared with the expectation of the NEXT range of the same body: every label
// that depends on the range must then fail. That run is the harness's known-bad case.
import fs from 'node:fs';

const argv = process.argv.slice(2);
const [expectedFile, readFile, prefix] = argv;
const control = argv.includes('--control');
const expected = JSON.parse(fs.readFileSync(expectedFile, 'utf8'));
const read = JSON.parse(fs.readFileSync(readFile, 'utf8'));
const expectedByKey = new Map(expected.pages.map((p) => [`${p.body}|${p.range}`, p]));
const ranges = [...new Set(expected.pages.map((p) => p.range))];

const rows = [];
function check(page, label, want, got, note = '') {
  let verdict;
  if (want === undefined) verdict = 'n/a';
  else if (want === null && got === null) verdict = 'match-none';
  else if (want === null || got === null || got === undefined) verdict = 'absent';
  else verdict = String(want) === String(got) ? 'match' : 'MISMATCH';
  rows.push({ body: page.body, range: page.range, label, expected: want === undefined ? '' : String(want), read: got === null || got === undefined ? '' : String(got), verdict, note });
}

/** "3.187685 km²/s² (200×100 grid · 3.7 d × 16.6 d steps) · families M=0 + M=1 · Departure 2031 May 18 · TOF 846.641 d · arrives ..." */
function parseExtreme(text) {
  if (!text) return null;
  const hidden = /near-zero-C3 window hidden \((\d+)\)/.exec(text);
  const m = /([\d.]+) km\u00B2\/s\u00B2 \((\d+\u00D7\d+) grid \u00B7 ([\d.]+) d \u00D7 ([\d.]+) d steps\) \u00B7 ([^\u00B7]+) \u00B7 Departure (\d{4} [A-Z][a-z]{2} \d{2}) \u00B7 TOF ([\d.]+) d/.exec(text);
  return {
    hiddenCount: hidden ? hidden[1] : null,
    c3: m ? m[1] : null, dims: m ? m[2] : null, depStep: m ? m[3] : null, tofStep: m ? m[4] : null, family: m ? m[5].trim() : null,
    departure: m ? m[6] : null, tof: m ? m[7] : null,
    unsupported: /arrives at or after the \S+ encounter \(unsupported region\)/.test(text),
  };
}
function extremesOf(labels) {
  const buttons = labels?.extremesButtons ?? [];
  const lowest = buttons.find((b) => b.startsWith('Lowest departure C3')) ?? null;
  const highest = buttons.find((b) => b.startsWith('Highest departure C3')) ?? null;
  return { lowest: parseExtreme(lowest), highest: parseExtreme(highest), text: labels?.extremes ?? '' };
}
function compareExtreme(page, name, want, got, stepWant) {
  if (want === null) { check(page, `${name}: C3`, null, got?.c3 ?? null); return; }
  check(page, `${name}: C3`, want.c3, got?.c3 ?? null);
  check(page, `${name}: departure date`, want.departure, got?.departure ?? null);
  check(page, `${name}: time of flight`, want.tof, got?.tof ?? null);
  check(page, `${name}: departure step in its label`, stepWant, got?.depStep ?? null);
  check(page, `${name}: unsupported-region note`, String(want.afterEncounter), got ? String(got.unsupported) : null);
}

for (const got of read.pages) {
  const sameKey = `${got.body}|${got.range}`;
  const key = control ? `${got.body}|${ranges[(ranges.indexOf(got.range) + 1) % ranges.length]}` : sameKey;
  const want = expectedByKey.get(key);
  const page = { body: got.body, range: got.range };
  check(page, 'page outcome', 'settled', got.outcome, got.errors?.join(' / ') ?? '');
  const a = got.asOpened ?? {};
  const L = want.labels;
  // The URL as opened is left as written.
  check(page, 'URL left as opened', expectedByKey.get(sameKey).query, a.url ? a.url.slice(a.url.indexOf('?')) : null);
  check(page, 'input: from', want.from, a.fromInput);
  check(page, 'input: to', want.to, a.toInput);
  const span = /Grid spans (\S+)\u2013(\S+) departures and ([\d.]+\u2013[\d.]+) day flight times/.exec(a.spanSentence ?? '');
  check(page, 'span sentence: from', L.spanFrom, span ? span[1] : null);
  check(page, 'span sentence: to', L.spanTo, span ? span[2] : null);
  check(page, 'span sentence: flight-time range', L.tofRange, span ? span[3] : null);
  const sampling = /Sampling grid: (\d+\u00D7\d+) grid \u00B7 ([\d.]+) d \u00D7 ([\d.]+) d steps/.exec(a.samplingGrid ?? '');
  check(page, 'sampling grid: cells', L.gridDims, sampling ? sampling[1] : null);
  check(page, 'sampling grid: departure step', L.depStep, sampling ? sampling[2] : null);
  check(page, 'sampling grid: flight-time step', L.tofStep, sampling ? sampling[3] : null);

  const g = want.grid;
  if (g === null) {
    // No grid: an object the propagator refuses, or one the catalog does not hold.
    check(page, 'no plot for an object without a grid', '0', String(a.canvases));
    check(page, 'no extremes for an object without a grid', 'true', String(!/km\u00B2\/s\u00B2 \(/.test(a.extremes ?? '')));
    continue;
  }
  check(page, 'second route: first column is the from date', want.from, g.firstColumnDate);
  check(page, 'second route: last column is the to date', want.to, g.lastColumnDate);
  check(page, 'axis: start date', L.axisStart, a.axis?.[0] ?? null);
  check(page, 'axis: end date', L.axisEnd, a.axis?.[1] ?? null);
  check(page, 'axis: longest flight time', L.tofUp, a.tofUp);
  check(page, 'axis: shortest flight time', L.tofDown, a.tofDown);

  // Caption under the plot.
  const enc = want.encounter;
  if (enc === null) {
    check(page, 'caption', null, a.caption);
  } else {
    const kind = a.caption === null ? null : a.caption.startsWith('Dashed curve') ? 'curve' : a.caption.startsWith('Darkened cells') ? 'darkened' : 'none';
    check(page, 'caption: kind', g.captionKind, kind);
    const date = /the (\d{4}-\d{2}-\d{2}) (\w+) encounter/.exec(a.caption ?? '');
    check(page, 'caption: encounter date', enc.date, date ? date[1] : null);
    check(page, 'caption: encounter body', enc.body, date ? date[2] : null);
  }

  // Grid extremes as opened. The supported-windows filter is on by default.
  const opened = extremesOf(a);
  const stepWant = L.depStep;
  const hiddenWant = enc === null ? 0 : g.solvedAfterEncounter;
  const filterOnHasCells = g.supportedSolved > 0;
  if (enc === null || hiddenWant === 0) {
    compareExtreme(page, 'lowest C3 (as opened)', g.extremesShowAll.min, opened.lowest, stepWant);
    compareExtreme(page, 'highest C3 (as opened)', g.extremesShowAll.max, opened.highest, stepWant);
    check(page, 'filter notice (as opened)', null, /hidden from these extremes|the filter hides all/.test(opened.text) ? 'present' : null);
  } else {
    const hidden = /(\d+) solved cells? hidden from these extremes/.exec(opened.text);
    const hidesAll = /the filter hides all (\d+) cells?, (\d+) of them solved/.exec(opened.text);
    if (!g.anyCellBeforeEncounter) {
      check(page, 'filter notice: cells the filter hides', String(g.total), hidesAll ? hidesAll[1] : null);
      check(page, 'filter notice: solved cells among them', String(g.solved), hidesAll ? hidesAll[2] : null);
    } else if (filterOnHasCells) {
      check(page, 'filter notice: solved cells hidden', String(hiddenWant), hidden ? hidden[1] : null);
    } else {
      // Cells exist before the encounter but none of them solved: a notice of its own; no count to compare.
      check(page, 'filter notice: no solved cell before the encounter', 'present', /encounter/.test(opened.text) && !hidden ? 'present' : null);
    }
    compareExtreme(page, 'lowest C3 (filter on)', filterOnHasCells ? g.extremesFilterOn.min : null, opened.lowest, stepWant);
    compareExtreme(page, 'highest C3 (filter on)', filterOnHasCells ? g.extremesFilterOn.max : null, opened.highest, stepWant);
    // The same panel with the filter switched off by its own control.
    const after = extremesOf(got.afterFilterSwitch);
    const showing = /Showing (\d+) solved cells? that arrives? at or after/.exec(after.text);
    check(page, 'filter notice (filter off): solved cells shown', String(hiddenWant), showing ? showing[1] : null);
    compareExtreme(page, 'lowest C3 (filter off)', g.extremesShowAll.min, after.lowest, stepWant);
    compareExtreme(page, 'highest C3 (filter off)', g.extremesShowAll.max, after.highest, stepWant);
  }
  // LOCK-9 line under the lowest C3 (present when a lowest C3 is shown).
  const lock9 = /step=([\d.]+) d half=([\d.]+) d/.exec(a.lock9 ?? got.afterFilterSwitch?.lock9 ?? '');
  const anyLowest = opened.lowest !== null || extremesOf(got.afterFilterSwitch).lowest !== null;
  check(page, 'LOCK-9 line: departure step', anyLowest ? L.lock9Step : null, lock9 ? lock9[1] : null);
  check(page, 'LOCK-9 line: half a step', anyLowest ? L.lock9Half : null, lock9 ? lock9[2] : null);

  // Near-zero-C3 filter, read with every solved cell in the extremes.
  const nz = extremesOf(got.nearZeroOn);
  const minIsNearZero = g.extremesShowAll.min !== null && g.extremesShowAll.min.c3Raw < 0.1;
  if (minIsNearZero) check(page, 'near-zero notice: count', String(g.nearZero), nz.lowest?.hiddenCount ?? null);
  else check(page, 'near-zero notice absent when the lowest C3 is not near zero', 'true', String((nz.lowest?.hiddenCount ?? null) === null));

  // Contours: pixels that the "Show contours" tick box adds, against the squares where a level separates cells.
  if (got.contours) {
    const wantSquares = new Set(g.contourSquares);
    const near = (i, j) => { for (let di = -1; di <= 1; di += 1) for (let dj = -1; dj <= 1; dj += 1) { const ii = i + di; const jj = j + dj; if (ii >= 0 && jj >= 0 && ii < 199 && jj < 99 && wantSquares.has(ii * 99 + jj)) return true; } return false; };
    let pixelsOnWanted = 0; let pixels = 0;
    const seen = new Set();
    for (const [squareKey, count] of got.contours.squares) {
      const [i, j] = squareKey.split(',').map(Number);
      pixels += count;
      if (near(i, j)) pixelsOnWanted += count;
      seen.add(i * 99 + j);
    }
    let found = 0;
    for (const square of wantSquares) {
      const i = Math.floor(square / 99); const j = square % 99;
      let hit = false;
      for (let di = -1; di <= 1 && !hit; di += 1) for (let dj = -1; dj <= 1 && !hit; dj += 1) if (seen.has((i + di) * 99 + (j + dj))) hit = true;
      if (hit) found += 1;
    }
    const precision = pixels === 0 ? 0 : pixelsOnWanted / pixels;
    const recall = wantSquares.size === 0 ? 1 : found / wantSquares.size;
    check(page, 'contours: drawn pixels that lie on a recomputed level crossing (>= 0.98)', 'true', String(precision >= 0.98), `precision ${precision.toFixed(4)} of ${pixels} px`);
    check(page, 'contours: recomputed level crossings that carry a drawn line (>= 0.98)', 'true', String(recall >= 0.98), `recall ${recall.toFixed(4)} of ${wantSquares.size} squares`);
  } else {
    check(page, 'contours: drawn pixels that lie on a recomputed level crossing (>= 0.98)', 'true', null);
  }
  // Encounter curve.
  if (g.curve !== null) {
    const c = got.curve;
    const on = c ? c.whiteOnLine / c.points : null;
    const off = c && c.controlPoints > 0 ? c.whiteOnMovedLine / c.controlPoints : 0;
    check(page, 'encounter curve: drawn along the recomputed line (>= 0.6 of columns)', 'true', c ? String(on >= 0.6) : null, c ? `on line ${on.toFixed(3)} of ${c.points}; 40 px away ${off.toFixed(3)} of ${c.controlPoints}` : '');
    check(page, 'encounter curve: not drawn 40 px away (<= 0.2 of columns)', 'true', c ? String(off <= 0.2) : null);
  }
  // Pinned cells.
  for (const pin of g.pins) {
    const p = (got.pins ?? []).find((x) => x.i === pin.i && x.j === pin.j);
    const r = p?.rows ?? {};
    const name = `pinned cell (${pin.i},${pin.j})`;
    check(page, `${name}: solver status`, pin.status, r['Solver status'] ?? null);
    check(page, `${name}: departure date`, pin.departure, r.Departure ?? null);
    check(page, `${name}: arrival date`, pin.arrival, r.Arrival ?? null);
    check(page, `${name}: time of flight`, pin.tof, (/([\d.]+) d/.exec(r.TOF ?? '') ?? [])[1] ?? null);
    const age = /propagated ([\d.]+) years from its orbit epoch/.exec(p?.text ?? '');
    check(page, `${name}: years from the orbit epoch`, pin.epochAgeYears, age ? age[1] : null);
    if (pin.solved) {
      const c3 = /([\d.]+) km\u00B2\/s\u00B2 \(\d+\u00D7\d+ grid \u00B7 ([\d.]+) d/.exec(r.C3 ?? '');
      const nearZeroHere = pin.c3Raw < 0.1;
      check(page, `${name}: C3`, pin.c3, c3 ? c3[1] : null);
      check(page, `${name}: departure step in the C3 label`, stepWant, c3 ? c3[2] : null);
      check(page, `${name}: family M`, String(pin.M), r.M ?? null);
      check(page, `${name}: v-infinity at departure`, pin.vInfDep, (/([\d.]+) km\/s/.exec(r['v\u221E dep'] ?? '') ?? [])[1] ?? null);
      check(page, `${name}: v-infinity at arrival`, pin.vInfArr, (/([\d.]+) km\/s/.exec(r['v\u221E arr'] ?? '') ?? [])[1] ?? null);
      check(page, `${name}: DLA`, pin.dla, (/^(-?[\d.]+)\u00B0/.exec(r.DLA ?? '') ?? [])[1] ?? null);
      const stack = /([\d.]+) km\u00B2\/s\u00B2 \(\d+\u00D7\d+ grid \u00B7 ([\d.]+) d/.exec(p?.stackPinnedC3 ?? '');
      check(page, `${name}: C3 in the \u0394V stack`, pin.c3, stack ? stack[1] : null, nearZeroHere ? 'near-zero cell' : '');
      check(page, `${name}: departure step in the \u0394V stack label`, stepWant, stack ? stack[2] : null);
    }
  }
}

const tsv = (list, columns) => [columns.join('\t'), ...list.map((r) => columns.map((c) => String(r[c] ?? '').replace(/[\t\n]/g, ' ')).join('\t'))].join('\n') + '\n';
fs.writeFileSync(`${prefix}-checks.tsv`, tsv(rows, ['body', 'range', 'label', 'expected', 'read', 'verdict', 'note']));
// By label: pinned cells and extremes are grouped by what they state, not by which cell.
const group = (label) => label.replace(/pinned cell \(\d+,\d+\)/, 'pinned cell').replace(/ \((as opened|filter on|filter off)\)/, '');
const byLabel = new Map();
for (const row of rows) {
  const key = group(row.label);
  const entry = byLabel.get(key) ?? { label: key, checks: 0, match: 0, 'match-none': 0, MISMATCH: 0, absent: 0, 'n/a': 0 };
  entry.checks += 1; entry[row.verdict] += 1;
  byLabel.set(key, entry);
}
fs.writeFileSync(`${prefix}-by-label.tsv`, tsv([...byLabel.values()], ['label', 'checks', 'match', 'match-none', 'MISMATCH', 'absent', 'n/a']));
const total = rows.length;
const count = (v) => rows.filter((r) => r.verdict === v).length;
console.log(`${control ? 'CONTROL (each page against the next range): ' : ''}${read.pages.length} pages, ${total} checks: match ${count('match')}, match-none ${count('match-none')}, MISMATCH ${count('MISMATCH')}, absent ${count('absent')}, n/a ${count('n/a')}`);
for (const entry of byLabel.values()) if (entry.MISMATCH + entry.absent > 0) console.log(`  ${entry.label}: ${entry.MISMATCH} mismatch, ${entry.absent} absent of ${entry.checks}`);

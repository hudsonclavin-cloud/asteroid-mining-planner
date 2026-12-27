// node counts.mjs <regenerated cache.json> <committed cache.json> <tier artifact.json> <1219 counts.tsv or -> <out dir>
//
// WS4 step 1: what the regenerated cache says, counted from the file alone (no recomputation).
// Writes regen-counts.tsv (metric, value, definition), regen-existing-fields.tsv (every existing field against the
// committed cache), regen-edge-bodies.tsv (every body whose supported best is on the grid's edge) and
// regen-chip-lost.tsv (every body that has the LOW C3 chip today and would not have it).
// Known-answer control: where the 2026-12-19 prototype counted the same thing (R-5 alone, no edge rule), the two
// counts are printed side by side and must be equal; a difference stops the script with exit 1.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';

const [regenPath, committedPath, tierPath, oldCountsPath, outDir] = process.argv.slice(2);
if (!outDir) { console.error('usage: node counts.mjs <regenerated> <committed> <tier artifact> <1219 counts.tsv or -> <out dir>'); process.exit(2); }
const regenBytes = fs.readFileSync(regenPath);
const committedBytes = fs.readFileSync(committedPath);
const regen = JSON.parse(regenBytes);
const committed = JSON.parse(committedBytes);
const tiers = JSON.parse(fs.readFileSync(tierPath, 'utf8')).records;
const md = regen.metadata;
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

const DAY_MS = 86_400_000;
const startMs = Date.parse(`${md.screeningWindow.startUtc}T00:00:00Z`);
const endMs = Date.parse(`${md.screeningWindow.endUtc}T00:00:00Z`);
const nDep = Math.floor((endMs - startMs) / (md.departureGridSpacingDays * DAY_MS)) + 1;
const firstDate = md.screeningWindow.startUtc;
const lastDate = new Date(startMs + (nDep - 1) * md.departureGridSpacingDays * DAY_MS).toISOString().slice(0, 10);
const jdTdbOf = (date) => Date.parse(`${date}T00:00:00Z`) / DAY_MS + 2440587.5 + 69.184 / 86400;
const tierKey = (designation) => { const t = tiers[designation]; return t === undefined ? 'no tier record' : t.tier === 'L2' ? `L2:${t.subReason}` : t.tier; };
const isL0 = (designation) => tiers[designation]?.tier === 'L0';
const threshold = md.feasibleC3MaxKm2S2;

const rows = [];
const metric = (name, value, definition) => { rows.push([name, value, definition]); return value; };
const byTier = (name, bodies, definition) => {
  const counts = {};
  for (const b of bodies) counts[tierKey(b.designation)] = (counts[tierKey(b.designation)] ?? 0) + 1;
  for (const key of Object.keys(counts).sort()) metric(`${name}.${key}`, counts[key], definition ?? 'by tier');
};

// ---- the file
metric('file.bytes_raw', regenBytes.length, 'bytes of the regenerated cache');
metric('file.bytes_gzip9', zlib.gzipSync(regenBytes, { level: 9 }).length, 'gzip -9 of the regenerated cache');
metric('file.bytes_brotli11', zlib.brotliCompressSync(regenBytes, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length, 'brotli quality 11');
metric('file.sha256', sha(regenBytes), 'sha256 of the regenerated cache');
metric('committed.bytes_raw', committedBytes.length, 'bytes of the committed cache (125cdc5)');
metric('committed.bytes_gzip9', zlib.gzipSync(committedBytes, { level: 9 }).length, 'gzip -9 of the committed cache');
metric('committed.sha256', sha(committedBytes), 'sha256 of the committed cache');
metric('generation.wall_seconds', md.wallTimeSeconds, 'metadata.wallTimeSeconds of the regenerated cache (one core, CLOUD-RELATIVE)');
metric('generation.total_solves', md.totalSolves, 'metadata.totalSolves');
metric('generation.host', md.provenance.generator.host, 'metadata.provenance.generator.host');
metric('generation.node', md.provenance.generator.node, 'metadata.provenance.generator.node');
metric('generation.commit', md.provenance.solverCommit, 'metadata.provenance.solverCommit');
metric('generation.tree_clean', md.provenance.generator.treeClean, 'metadata.provenance.generator.treeClean');
metric('grid.departures', nDep, `departure dates ${firstDate} to ${lastDate} every ${md.departureGridSpacingDays} d`);
metric('grid.tof_max_days', md.tofMaxDays, 'metadata.tofMaxDays (the committed cache says ' + committed.metadata.tofMaxDays + ')');
metric('bodies', regen.bodies.length, 'rows in the regenerated cache');

// ---- every existing field against the committed cache
const existing = [['field', 'bodies_compared', 'identical', 'different', 'max_relative_difference', 'note']];
const committedByDesignation = new Map(committed.bodies.map((b) => [b.designation, b]));
let orderSame = regen.bodies.length === committed.bodies.length;
regen.bodies.forEach((b, i) => { if (committed.bodies[i]?.designation !== b.designation) orderSame = false; });
for (const field of ['bodyId', 'spkId', 'designation', 'status', 'minC3', 'minC3Date', 'minC3TofDays', 'isCoOrbital']) {
  let same = 0; let different = 0; let maxRel = 0;
  for (const b of regen.bodies) {
    const c = committedByDesignation.get(b.designation);
    if (c !== undefined && c[field] === b[field]) { same += 1; continue; }
    different += 1;
    if (c !== undefined && typeof c[field] === 'number' && typeof b[field] === 'number') maxRel = Math.max(maxRel, Math.abs(c[field] - b[field]) / Math.abs(c[field]));
    else maxRel = Infinity;
  }
  existing.push([field, regen.bodies.length, same, different, different === 0 ? 0 : maxRel, field === 'minC3' ? 'last-bit differences come from the Node version (committed: ' + (committed.metadata.provenance.generator?.node ?? '?') + ' ' + (committed.metadata.provenance.generator?.platform ?? '') + ')' : '']);
}
existing.push(['(row order)', regen.bodies.length, orderSame ? 'same order' : 'DIFFERENT ORDER', '', '', '']);
const flat = (object, prefix = '') => Object.entries(object).flatMap(([k, v]) => (v !== null && typeof v === 'object' && !Array.isArray(v) ? flat(v, `${prefix}${k}.`) : [[`${prefix}${k}`, JSON.stringify(v)]]));
const mdA = new Map(flat(committed.metadata)); const mdB = new Map(flat(md));
for (const key of new Set([...mdA.keys(), ...mdB.keys()])) {
  const a = mdA.get(key); const b = mdB.get(key);
  existing.push([`metadata.${key}`, '', a === b ? 'identical' : '', a === b ? '' : (a === undefined ? 'ADDED' : b === undefined ? 'REMOVED' : 'different'), '', a === b ? String(a).slice(0, 80) : `${String(a).slice(0, 70)} -> ${String(b).slice(0, 90)}`]);
}
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'regen-existing-fields.tsv'), existing.map((r) => r.join('\t')).join('\n') + '\n');
const windowFieldsDifferent = existing.filter((r) => ['status', 'minC3Date', 'minC3TofDays', 'isCoOrbital', 'bodyId', 'spkId', 'designation'].includes(r[0])).reduce((n, r) => n + r[3], 0);
metric('existing.displayed_fields_different', windowFieldsDifferent, 'bodies whose status, date, time of flight, co-orbital flag or identity differs from the committed cache (must be 0)');
metric('existing.minC3_bit_identical', existing.find((r) => r[0] === 'minC3')[2], 'bodies whose minC3 is bit-identical to the committed cache');
metric('existing.minC3_max_relative_difference', existing.find((r) => r[0] === 'minC3')[4], 'largest relative difference of minC3 from the committed cache');

// ---- tiers
const tierCounts = {};
for (const b of regen.bodies) tierCounts[tierKey(b.designation)] = (tierCounts[tierKey(b.designation)] ?? 0) + 1;
for (const key of Object.keys(tierCounts).sort()) metric(`tier.${key}`, tierCounts[key], 'tier artifact record of the body');

// ---- the LOW C3 chip
const chipToday = (b) => b.status === 'low_departure_c3' && !isL0(b.designation);
const chipR5 = (b) => !isL0(b.designation) && b.supportedMinC3 !== null && b.supportedMinC3 <= threshold;
const chipLock10 = (b) => chipR5(b) && b.supportedMinC3AtGridEdge !== true;
const today = committed.bodies.filter(chipToday);
const todaySet = new Set(today.map((b) => b.designation));
metric('chip_today', today.length, 'LOW C3 chip shown today: committed cache, status low_departure_c3 and tier not L0 (catalog-list/row.ts:31)');
metric('chip_r5', regen.bodies.filter(chipR5).length, 'chip under R-5 alone: tier not L0 and supportedMinC3 <= ' + threshold);
metric('chip_lock10', regen.bodies.filter(chipLock10).length, 'chip under R-5 and LOCK-10: as chip_r5 and the supported best is not on the grid edge');
const lostR5 = regen.bodies.filter((b) => todaySet.has(b.designation) && !chipR5(b));
const lostEdge = regen.bodies.filter((b) => todaySet.has(b.designation) && chipR5(b) && !chipLock10(b));
const lost = regen.bodies.filter((b) => todaySet.has(b.designation) && !chipLock10(b));
metric('chip_lost', lost.length, 'chip today, none under R-5 and LOCK-10 (= chip_lost_r5 + chip_lost_edge)');
metric('chip_lost_r5', lostR5.length, 'chip today, none under R-5 alone');
metric('chip_lost_r5.no_supported_window', lostR5.filter((b) => b.supportedMinC3 === null).length, 'lost because no cell is supported');
metric('chip_lost_r5.supported_above_threshold', lostR5.filter((b) => b.supportedMinC3 !== null).length, 'lost because the best supported C3 is above ' + threshold);
byTier('chip_lost_r5', lostR5);
metric('chip_lost_edge', lostEdge.length, 'chip under R-5 alone, lost only because the supported best is on the grid edge (LOCK-10)');
byTier('chip_lost_edge', lostEdge);
metric('chip_gained', regen.bodies.filter((b) => !todaySet.has(b.designation) && chipLock10(b)).length, 'no chip today, chip afterwards (must be 0)');

// ---- the grid edge
const edges = (date, tof) => [date === firstDate ? 'first departure' : null, date === lastDate ? 'last departure' : null, tof === md.tofMinDays ? 'shortest TOF' : null, tof === md.tofMaxDays ? 'longest TOF' : null].filter(Boolean);
const flagged = regen.bodies.filter((b) => b.supportedMinC3AtGridEdge === true);
metric('edge.flagged', flagged.length, 'bodies whose supported best window is flagged at the grid edge (supportedMinC3AtGridEdge true)');
metric('edge.flagged_not_L0', flagged.filter((b) => !isL0(b.designation)).length, 'of those, not L0');
for (const name of ['first departure', 'last departure', 'shortest TOF', 'longest TOF']) {
  metric(`edge.flagged.${name.replace(' ', '_')}`, flagged.filter((b) => edges(b.supportedMinC3Date, b.supportedMinC3TofDays).includes(name)).length, `supported best on the ${name} edge (a corner counts on both)`);
}
metric('edge.flagged.corner', flagged.filter((b) => edges(b.supportedMinC3Date, b.supportedMinC3TofDays).length === 2).length, 'on two edges at once');
metric('edge.flagged.at_or_below_threshold', flagged.filter((b) => b.supportedMinC3 <= threshold).length, 'flagged and supportedMinC3 <= ' + threshold);
metric('edge.flagged.supported_is_overall_cell', flagged.filter((b) => b.supportedMinC3Date === b.minC3Date && b.supportedMinC3TofDays === b.minC3TofDays).length, 'flagged, and the supported best is the overall best cell');
byTier('edge.flagged', flagged);
metric('edge.flag_disagrees_with_cell', regen.bodies.filter((b) => b.supportedMinC3 !== null && b.supportedMinC3AtGridEdge !== (edges(b.supportedMinC3Date, b.supportedMinC3TofDays).length > 0)).length, 'flag against the cell\'s own date and TOF (must be 0)');
const overallEdge = regen.bodies.filter((b) => b.minC3 !== null && edges(b.minC3Date, b.minC3TofDays).length > 0);
metric('edge.overall_best_on_edge', overallEdge.length, 'bodies whose OVERALL best is on the grid edge (LOCK-10 does not speak of these)');
metric('edge.overall_on_edge_supported_not', overallEdge.filter((b) => b.supportedMinC3 !== null && b.supportedMinC3AtGridEdge === false).length, 'overall best on the edge, supported best inside the grid');
metric('edge.no_headline', regen.bodies.filter((b) => !isL0(b.designation) && (b.supportedMinC3 === null || b.supportedMinC3AtGridEdge === true)).length, 'non-L0 bodies with no headline C3 under LOCK-10: no supported window, or a supported best on the edge');

// ---- no supported window
const none = regen.bodies.filter((b) => b.supportedMinC3 === null);
metric('no_supported_window', none.length, 'supportedMinC3 null, all bodies');
byTier('no_supported_window', none);
metric('no_supported_window.non_L0_with_overall', none.filter((b) => !isL0(b.designation) && b.minC3 !== null).length, 'non-L0 bodies that have an overall window but no supported one');
metric('no_supported_window.no_overall_either', none.filter((b) => b.minC3 === null).length, 'no solved cell at all');

// ---- supported against overall
const withSupported = regen.bodies.filter((b) => b.supportedMinC3 !== null);
metric('supported_equals_overall_cell', withSupported.filter((b) => b.supportedMinC3Date === b.minC3Date && b.supportedMinC3TofDays === b.minC3TofDays).length, 'same departure date and TOF');
metric('supported_differs_from_overall', withSupported.filter((b) => b.supportedMinC3Date !== b.minC3Date || b.supportedMinC3TofDays !== b.minC3TofDays).length, 'a different cell ("not certified" flag on the overall best)');
metric('supported_below_overall', withSupported.filter((b) => b.supportedMinC3 < b.minC3).length, 'supported best below the overall best (must be 0)');
metric('uncertified_overall', regen.bodies.filter((b) => !isL0(b.designation) && b.minC3 !== null && (b.supportedMinC3 === null || b.supportedMinC3Date !== b.minC3Date || b.supportedMinC3TofDays !== b.minC3TofDays)).length, 'non-L0, overall window exists, supported window absent or a different cell: the overall best is shown "not certified"');

// ---- lead: supported best next to the support boundary (the arrival cut-off of an L1 body)
let nextToBoundary = 0; let l1WithBoundary = 0; let nextToBoundaryAndEdge = 0;
for (const b of withSupported) {
  const t = tiers[b.designation];
  if (t?.tier !== 'L1' || t.encounter === undefined || !Number.isFinite(t.encounter.jd)) continue;
  l1WithBoundary += 1;
  const dep = jdTdbOf(b.supportedMinC3Date); const tof = b.supportedMinC3TofDays;
  const longer = tof + md.tofGridSpacingDays <= md.tofMaxDays && dep + tof + md.tofGridSpacingDays >= t.encounter.jd;
  const later = b.supportedMinC3Date !== lastDate && dep + md.departureGridSpacingDays + tof >= t.encounter.jd;
  if (longer || later) { nextToBoundary += 1; if (b.supportedMinC3AtGridEdge) nextToBoundaryAndEdge += 1; }
}
metric('lead.l1_with_supported_window', l1WithBoundary, 'L1 bodies with an encounter and a supported window');
metric('lead.supported_best_next_to_support_boundary', nextToBoundary, 'of those, the supported best has a grid neighbour (next TOF or next departure) that arrives at or after the encounter: the minimum is cut by the boundary, not a dip of the curve');
metric('lead.next_to_boundary_and_on_edge', nextToBoundaryAndEdge, 'of those, also flagged at the grid edge');

// ---- known-answer control against the 2026-12-19 prototype (R-5 alone)
let controlFailures = 0;
if (oldCountsPath !== '-') {
  const old = new Map(fs.readFileSync(oldCountsPath, 'utf8').trim().split('\n').slice(1).map((line) => line.split('\t')).map((c) => [c[0], c[1]]));
  const mine = new Map(rows.map((r) => [r[0], String(r[1])]));
  const pairs = [['chip_today', 'chip_today'], ['chip_r5', 'chip_r5'], ['chip_lost_r5', 'chip_lost_r5'], ['chip_lost_r5.no_supported_window', 'chip_lost_r5.no_supported_window'],
    ['chip_lost_r5.supported_above_threshold', 'chip_lost_r5.supported_above_25'], ['no_supported_window', 'no_supported_window'], ['no_supported_window.non_L0_with_overall', 'no_supported_window.non_L0_with_overall'],
    ['supported_equals_overall_cell', 'supported_equals_overall_cell'], ['supported_differs_from_overall', 'supported_differs_from_overall'], ['uncertified_overall', 'regen_uncertified'], ['bodies', 'bodies']];
  for (const [a, b] of pairs) {
    const same = mine.get(a) === old.get(b);
    if (!same) controlFailures += 1;
    metric(`control.1219.${a}`, `${mine.get(a)} against ${old.get(b)}: ${same ? 'equal' : 'DIFFERENT'}`, 'this run against the 2026-12-19 prototype (another host, another run, R-5 alone)');
  }
}
fs.writeFileSync(path.join(outDir, 'regen-counts.tsv'), ['metric\tvalue\tdefinition', ...rows.map((r) => r.join('\t'))].join('\n') + '\n');
const bodyLine = (b) => [b.designation, tierKey(b.designation), b.status, b.minC3, b.minC3Date, b.minC3TofDays, b.supportedMinC3 ?? '', b.supportedMinC3Date ?? '', b.supportedMinC3TofDays ?? '', b.supportedMinC3AtGridEdge ?? '', b.supportedMinC3 === null ? '' : edges(b.supportedMinC3Date, b.supportedMinC3TofDays).join(' + ')].join('\t');
const bodyHead = 'designation\ttier\tstatus\tminC3\tminC3Date\tminC3TofDays\tsupportedMinC3\tsupportedMinC3Date\tsupportedMinC3TofDays\tsupportedMinC3AtGridEdge\twhich_edge';
fs.writeFileSync(path.join(outDir, 'regen-edge-bodies.tsv'), [bodyHead, ...flagged.map(bodyLine)].join('\n') + '\n');
fs.writeFileSync(path.join(outDir, 'regen-chip-lost.tsv'), [`${bodyHead}\twhy`, ...lost.map((b) => `${bodyLine(b)}\t${b.supportedMinC3 === null ? 'no supported window' : b.supportedMinC3 > threshold ? 'supported best above the threshold' : 'supported best on the grid edge'}`)].join('\n') + '\n');
for (const r of rows) console.log(r.slice(0, 2).join('\t'));
if (controlFailures > 0) { console.error(`CONTROL FAILED: ${controlFailures} counts differ from the 2026-12-19 prototype`); process.exit(1); }

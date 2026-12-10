// W1 steps 3 and 4: reproduce the external review's Apophis case in code.
// Usage: node repro.mjs <repo-root> <scratch-build-dir> <out.json>
//   <repo-root>        the worktree (mcp/dist built there)
//   <scratch-build-dir> tsc output of src/v2/porkchop/{compare-data,support-boundary,launch-vehicles}.ts (ESM)
// Read-only on all repo code. Writes only <out.json>.
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(process.argv[2]);
const build = path.resolve(process.argv[3]);
const outPath = path.resolve(process.argv[4]);
const imp = (p) => import(pathToFileURL(p).href);

const cs = await imp(path.join(root, 'mcp/dist/mcp/src/tools/compute-shared.js'));
const est = await imp(path.join(root, 'mcp/dist/mcp/src/tools/estimate-mission-cost.js'));
const exp = await imp(path.join(root, 'mcp/dist/mcp/src/tools/explain-cell.js'));
const dla = await imp(path.join(root, 'mcp/dist/mcp/src/tools/dla-feasibility.js'));
const scan = await imp(path.join(root, 'mcp/dist/mcp/src/tools/porkchop-scan.js'));
const lv = await imp(path.join(build, 'src/v2/porkchop/launch-vehicles.js'));
const sb = await imp(path.join(build, 'src/v2/porkchop/support-boundary.js'));
const dv = await imp(path.join(build, 'src/v2/porkchop/delta-v.js'));
const cd = await imp(path.join(build, 'src/v2/porkchop/compare-data.js'));
const feas = await imp(path.join(root, 'mcp/dist/src/v2/core/lambert/feasibility.js'));
const dlaMod = await imp(path.join(root, 'mcp/dist/src/v2/core/lambert/dla.js'));

const tiers = JSON.parse(fs.readFileSync(path.join(root, 'docs/tier-sizing-per-body.json'), 'utf8')).records;
const out = { generatedAt: new Date().toISOString(), node: process.version, cases: [] };

const strip = (envelope) => {
  // Keep the load-bearing fields, not the whole envelope.
  const v = envelope.value ?? null;
  const q = (x) => (x && typeof x === 'object' && 'value' in x ? x.value : x);
  return {
    refusal: envelope.refusal ?? null,
    confidence: envelope.confidence ?? null,
    validity_envelope: envelope.validity_envelope ?? null,
    assumptions: envelope.assumptions ?? null,
    value: v === null ? null : JSON.parse(JSON.stringify(v, (k, x) => (x && typeof x === 'object' && 'value' in x && 'units' in x ? { value: x.value, units: x.units } : x))),
    _q: q,
  };
};

/** Mirror of src/v2/app/porkchop/main.ts:495-542 (costCardState), built from the same exported functions. */
function massCardMirror(readout, vehicle, mode) {
  const c3 = readout.c3;
  const rendezvousMps = dv.rendezvousDvFromVInf(readout.vInfArr) * 1000;
  const departureMps = mode === 'sample-return' ? dv.departureDvFromVInf(readout.vInfArr) * 1000 : 0;
  const stationkeepingMps = lv.SPACECRAFT_STATIONKEEPING_MPS;
  const marginPolicy = lv.deterministicMarginPolicy(rendezvousMps, departureMps, mode);
  const budget = mode === 'sample-return'
    ? { rendezvousMps, stationkeepingMps, marginMps: marginPolicy.marginMps, departureMps }
    : { rendezvousMps, stationkeepingMps, marginMps: marginPolicy.marginMps };
  const payload = lv.payloadAtC3(vehicle, c3);
  const delivered = lv.deliveredMassKg(vehicle, c3, budget, mode);
  const num = (x) => (typeof x === 'number' ? x : x && x.kind ? x.kind : x);
  return { c3, rendezvousMps, marginMps: marginPolicy.marginMps, payloadKg: num(payload), deliveredKg: num(delivered) };
}

async function oneCell(label, designation, depUtc, tofDays, M, vehicleId, siteId) {
  const body = await cs.resolveBodyByDesignation(designation);
  const ctx = await cs.loadComputeContext();
  const depJd = cs.utcMidnightToJdTdb(depUtc);
  const grid = await cs.computeGridForBody(body, { depStartJD: depJd, depEndJD: depJd, tofMinDays: tofDays, tofMaxDays: tofDays, nDep: 1, nTof: 1 }, M);
  const cell = grid.cells[0];
  const rec = { label, designation, depUtc, tofDays, M, vehicleId, siteId };
  rec.solverStatus = cell.status;
  const tier = tiers[body.designation];
  rec.tier = tier ? { tier: tier.tier, subReason: tier.subReason, encounter: tier.encounter ?? null } : null;
  const boundary = tier && tier.tier === 'L1' && tier.encounter ? sb.supportBoundaryFor(tier) : undefined;
  rec.supportBoundary = boundary ?? null;
  rec.arrivalUtc = cs.jdTdbToUtcDateString(cell.depJD + cell.tofDays);
  rec.arrivalJd = cell.depJD + cell.tofDays;
  rec.arrivalAtOrAfterBoundary = boundary ? sb.isArrivalAfterEncounter({ depJD: cell.depJD, tofDays: cell.tofDays }, boundary) : null;
  if (cell.status === 'ok' && cell.selectedBranch !== null) {
    const br = cell.branches[cell.selectedBranch];
    const e = ctx.porkchopDeps.getEarthStateAtTdbSeconds((cell.depJD - 2451545.0) * 86400);
    const dlaDeg = dlaMod.dlaDegFromVInf(br.v1[0] - e.velocityMps.x / 1000, br.v1[1] - e.velocityMps.y / 1000, br.v1[2] - e.velocityMps.z / 1000);
    rec.readout = { c3: br.c3, vInfArr: br.vInfArr, vInfDep: br.vInfDep, dlaDeg };
    const vehicle = cs.findVehicleById(vehicleId);
    rec.massCardMirror = {
      oneWay: massCardMirror(br, vehicle, 'one-way'),
      sampleReturn: massCardMirror(br, vehicle, 'sample-return'),
      bandAtCape: feas.classifyFeasibility(dlaDeg, feas.CAPE_CANAVERAL),
      bandAtVandenberg: feas.classifyFeasibility(dlaDeg, feas.VANDENBERG_SFB),
    };
  }
  const args = { designation, departureDate: depUtc, tofDays, M, vehicleId, ...(siteId ? { siteId } : {}) };
  const safe = async (name, fn) => { try { return strip(await fn()); } catch (err) { return { threw: `${err && err.name}: ${err && err.message}` }; } };
  rec.mcp = {
    estimate_mission_cost: await safe('estimate', () => est.runEstimateMissionCost(args)),
    explain_cell: await safe('explain', () => exp.runExplainCell(args)),
    dla_feasibility: await safe('dla', () => dla.runDlaFeasibility({ designation, departureDate: depUtc, tofDays, M, ...(siteId ? { siteId } : {}) })),
  };
  // drop the helper closure from stripped envelopes
  for (const k of Object.keys(rec.mcp)) delete rec.mcp[k]._q;
  return rec;
}

// ---- Case A: the review's case ----
// Pinned cell, Apophis, arrival 2029-04-14 (after the 2028-09-12 boundary), Falcon Heavy Expendable, Cape Canaveral.
out.cases.push(await oneCell('A1 lowest-C3 April-2029 cell (near-zero C3: Apophis is at Earth)', '99942', '2028-08-12', 245.46149144254278, 0, 'falcon-heavy-expendable', 'cape-canaveral'));
out.cases.push(await oneCell('A2 same arrival month, other vehicle: Vulcan VC6, site Vandenberg (vehicle site = CCSFS)', '99942', '2028-08-12', 245.46149144254278, 0, 'vulcan-vc6', 'vandenberg-sfb'));

// ---- Case B: a non-degenerate April-2029 arrival (C3 well above the near-zero flag) ----
{
  const body = await cs.resolveBodyByDesignation('99942');
  const dep0 = cs.utcMidnightToJdTdb('2028-01-01');
  const grid = await cs.computeGridForBody(body, { depStartJD: cs.utcMidnightToJdTdb('2026-06-01'), depEndJD: cs.utcMidnightToJdTdb('2028-06-30'), tofMinDays: 300, tofMaxDays: 1000, nDep: 761, nTof: 281 }, 0);
  const a0 = cs.utcMidnightToJdTdb('2029-04-01'); const a1 = cs.utcMidnightToJdTdb('2029-04-30');
  let best = null;
  for (const c of grid.cells) {
    if (c.status !== 'ok' || c.selectedBranch === null) continue;
    const arr = c.depJD + c.tofDays; if (arr < a0 || arr > a1) continue;
    const b = c.branches[c.selectedBranch];
    if (b.c3 < 5 || b.c3 > 20) continue;
    if (best === null || b.c3 < best.c3) best = { dep: cs.jdTdbToUtcDateString(c.depJD), tof: c.tofDays, c3: b.c3 };
  }
  out.caseBSearch = best;
  const c0 = cs.utcMidnightToJdTdb('2028-04-01'); const c1 = cs.utcMidnightToJdTdb('2028-08-31');
  let ctl = null;
  for (const c of grid.cells) {
    if (c.status !== 'ok' || c.selectedBranch === null) continue;
    const arr = c.depJD + c.tofDays; if (arr < c0 || arr > c1) continue;
    const b = c.branches[c.selectedBranch];
    if (b.c3 < 5 || b.c3 > 20) continue;
    if (ctl === null || b.c3 < ctl.c3) ctl = { dep: cs.jdTdbToUtcDateString(c.depJD), tof: c.tofDays, c3: b.c3 };
  }
  out.controlSearch = ctl;
  if (ctl) out.cases.push(await oneCell('A0 control: arrival before the 2028-09-12 boundary, C3 5..20', '99942', ctl.dep, ctl.tof, 0, 'falcon-heavy-expendable', 'cape-canaveral'));
  if (best) out.cases.push(await oneCell('B non-degenerate April-2029 arrival (C3 5..20)', '99942', best.dep, best.tof, 0, 'falcon-heavy-expendable', 'cape-canaveral'));
}

// ---- Compare path: 99942, Falcon Heavy Expendable (LAUNCH_VEHICLES[0]), reference budget, filter on and off ----
{
  const ctx = await cs.loadComputeContext();
  const body = await cs.resolveBodyByDesignation('99942');
  const tier = tiers['99942'];
  const boundary = sb.supportBoundaryFor(tier);
  const screen = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/v2/lambert-screen-cache.json'), 'utf8'));
  const refRend = 1000;
  const params = (hide) => ({
    depStartJdTdb: cs.utcMidnightToJdTdb('2026-01-01'),
    depEndJdTdb: cs.utcMidnightToJdTdb('2040-01-01'),
    nDep: 731, nTof: 100, tofMinDays: 182.5, tofMaxDays: 1826.25, M: 0,
    thresholdMode: 'relative', deltaKm2S2: 5, absoluteKm2S2: screen.metadata.feasibleC3MaxKm2S2, bMinCells: 2,
    earthSpanJdTdb: { firstSample: ctx.earthSpan.minJd, lastSample: ctx.earthSpan.maxJd },
    vehicle: lv.LAUNCH_VEHICLES[0],
    dvBudget: { rendezvousMps: refRend, stationkeepingMps: lv.SPACECRAFT_STATIONKEEPING_MPS, marginMps: lv.deterministicMarginMps(refRend) },
    hideUnsupported: hide,
  });
  const comp = {};
  for (const hide of [true, false]) {
    const [r] = cd.computeCompareData([{ bodyId: body.bodyId, bodyElements: body.elements, supportBoundary: boundary, bodyMetadata: { tier: tier.tier } }], params(hide), ctx.porkchopDeps);
    const bp = r.ok ? r.segmentation.bestPractical : null;
    comp[hide ? 'filterOn' : 'filterOff'] = r.ok ? {
      bestPractical: bp ? { c3: bp.c3, depUtc: cs.jdTdbToUtcDateString(bp.argmin.depJd), tofDays: bp.argmin.tofDays, arrivalUtc: cs.jdTdbToUtcDateString(bp.argmin.depJd + bp.argmin.tofDays), arrivalAtOrAfterBoundary: sb.isArrivalAfterEncounter({ depJD: bp.argmin.depJd, tofDays: bp.argmin.tofDays }, boundary) } : null,
      deliveredMass: typeof r.deliveredMass === 'number' ? r.deliveredMass : r.deliveredMass && r.deliveredMass.kind ? r.deliveredMass.kind : r.deliveredMass,
      payloadAtC3: typeof r.payloadAtC3 === 'number' ? r.payloadAtC3 : r.payloadAtC3 && r.payloadAtC3.kind ? r.payloadAtC3.kind : r.payloadAtC3,
      support: { filterApplied: r.support.filterApplied, hiddenWindowCount: r.support.hiddenWindowCount, noSupportedWindow: r.support.noSupportedWindow, allUnsupportedNoWindow: r.support.allUnsupportedNoWindow },
      windows: r.segmentation.components.length,
    } : { refusal: r.reason, detail: r.detail };
  }
  out.compare99942 = { vehicle: 'Falcon Heavy / Expendable (LAUNCH_VEHICLES[0], compare/main.ts:1429)', boundary, ...comp };
}

// ---- Dimension probes (step 2 evidence) ----
out.probes = {};
{
  // 1. Vehicle curve coverage: Falcon 9 ASDS covers C3 0..10 only; ask for a cell with C3 ~ 20 on the same body.
  out.probes.curve = {};
  const body = await cs.resolveBodyByDesignation('99942');
  const dep = '2028-01-31';
  const g = await cs.computeGridForBody(body, { depStartJD: cs.utcMidnightToJdTdb(dep), depEndJD: cs.utcMidnightToJdTdb(dep), tofMinDays: 182.5, tofMaxDays: 182.5, nDep: 1, nTof: 1 }, 0);
  const b = g.cells[0].branches[g.cells[0].selectedBranch];
  out.probes.curve.cell = { dep, tof: 182.5, c3: b.c3 };
  for (const vid of ['falcon-9-ft-asds', 'falcon-9-ft-rtls', 'new-glenn-standard', 'falcon-heavy-expendable']) {
    const e = await est.runEstimateMissionCost({ designation: '99942', departureDate: dep, tofDays: 182.5, M: 0, vehicleId: vid });
    out.probes.curve[vid] = { refusal: e.refusal ? { code: e.refusal.code, reason: e.refusal.reason } : null, deliveredKg: e.value && e.value.deliveredMass ? e.value.deliveredMass.value : null, feasible: e.value ? e.value.feasible : null };
  }
  // 2. Vehicle-site pairing: every vehicle x every site is accepted without comment.
  out.probes.pairing = [];
  for (const v of lv.LAUNCH_VEHICLES) {
    for (const s of feas.LAUNCH_SITES) {
      const e = await est.runEstimateMissionCost({ designation: '99942', departureDate: '2028-08-12', tofDays: 245.46149144254278, M: 0, vehicleId: cs.makeVehicleId(v), siteId: cs.makeSiteId(s) });
      out.probes.pairing.push({ vehicleId: cs.makeVehicleId(v), vehicleSite: v.site, siteId: cs.makeSiteId(s), refusal: e.refusal ? e.refusal.code : null, deliveredKg: e.value && e.value.deliveredMass ? e.value.deliveredMass.value : null, siteFeasible: e.value && e.value.site ? e.value.site.siteFeasible : null });
    }
  }
  // 3. Orbit support at L0: every L0 body through every MCP tool.
  out.probes.l0 = [];
  for (const [des, t] of Object.entries(tiers)) {
    if (t.tier !== 'L0') continue;
    const r = { designation: des, subReason: t.subReason };
    const call = async (name, fn) => { try { const e = await fn(); return { refusal: e.refusal ? e.refusal.code : null, feasible: e.value && 'feasible' in e.value ? e.value.feasible : undefined, deliveredKg: e.value && e.value.deliveredMass ? e.value.deliveredMass.value : undefined }; } catch (err) { return { threw: `${err && err.name}: ${String(err && err.message).slice(0, 120)}` }; } };
    r.estimate = await call('est', () => est.runEstimateMissionCost({ designation: des, departureDate: '2028-01-31', tofDays: 300, M: 0, vehicleId: 'falcon-heavy-expendable' }));
    r.explain = await call('exp', () => exp.runExplainCell({ designation: des, departureDate: '2028-01-31', tofDays: 300, M: 0 }));
    r.dla = await call('dla', () => dla.runDlaFeasibility({ designation: des, departureDate: '2028-01-31', tofDays: 300, M: 0 }));
    out.probes.l0.push(r);
  }
  // 4. Solver-status: integer-day departures so the MCP single-cell call reproduces the grid cell exactly.
  const gs = await cs.computeGridForBody(body, { depStartJD: cs.utcMidnightToJdTdb('2028-01-01'), depEndJD: cs.utcMidnightToJdTdb('2028-12-31'), tofMinDays: 182.5, tofMaxDays: 1826.25, nDep: 366, nTof: 100 }, 1);
  const counts = {}; let firstNonOk = null; let thr = null;
  for (const c of gs.cells) { counts[c.status] = (counts[c.status] ?? 0) + 1; if (c.status === 'no_solution' && firstNonOk === null) firstNonOk = c; if (c.status === 'through-sun' && thr === null) thr = c; }
  out.probes.solverStatusCountsApophisM1_2028 = counts;
  const mcpOf = async (c) => { const e = await est.runEstimateMissionCost({ designation: '99942', departureDate: cs.jdTdbToUtcDateString(c.depJD), tofDays: c.tofDays, M: 1, vehicleId: 'falcon-heavy-expendable' }); return e.value ? { feasible: e.value.feasible, reason: e.value.reason } : { refusal: e.refusal }; };
  if (firstNonOk) out.probes.noSolution = { status: firstNonOk.status, dep: cs.jdTdbToUtcDateString(firstNonOk.depJD), tofDays: firstNonOk.tofDays, mcp: await mcpOf(firstNonOk) };
  if (thr) out.probes.throughSun = { status: thr.status, dep: cs.jdTdbToUtcDateString(thr.depJD), tofDays: thr.tofDays, refusalReasons: thr.branches.map((b) => b.refusalReason ?? null), mcp: await mcpOf(thr) };
  // 5. L0 bodies at their own lowest-C3 cell on a coarse grid (so the probe is not decided by the vehicle curve).
  out.probes.l0LowC3 = [];
  for (const [des, t] of Object.entries(tiers)) {
    if (t.tier !== 'L0' || des === '2015 D1') continue;
    const b0 = await cs.resolveBodyByDesignation(des);
    const g = await cs.computeGridForBody(b0, { depStartJD: cs.utcMidnightToJdTdb('2028-01-01'), depEndJD: cs.utcMidnightToJdTdb('2028-12-31'), tofMinDays: 182.5, tofMaxDays: 1000, nDep: 366, nTof: 100 }, 0);
    let best = null;
    for (const c of g.cells) { if (c.status !== 'ok' || c.selectedBranch === null) continue; const b = c.branches[c.selectedBranch]; if (best === null || b.c3 < best.c3) best = { c, c3: b.c3 }; }
    if (!best) { out.probes.l0LowC3.push({ designation: des, noOkCell: true }); continue; }
    const args = { designation: des, departureDate: cs.jdTdbToUtcDateString(best.c.depJD), tofDays: best.c.tofDays, M: 0, vehicleId: 'falcon-heavy-expendable', siteId: 'cape-canaveral' };
    const e = await est.runEstimateMissionCost(args);
    out.probes.l0LowC3.push({ designation: des, subReason: t.subReason, terminationTdb: t.terminationTdb ?? null, dep: args.departureDate, arrivalUtc: cs.jdTdbToUtcDateString(best.c.depJD + best.c.tofDays), c3: best.c3, refusal: e.refusal ? e.refusal.code : null, feasible: e.value ? e.value.feasible : null, deliveredKg: e.value && e.value.deliveredMass ? e.value.deliveredMass.value : null });
  }
}

fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log('wrote', outPath, fs.statSync(outPath).size, 'bytes');

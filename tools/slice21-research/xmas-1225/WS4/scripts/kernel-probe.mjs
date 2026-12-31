// node kernel-probe.mjs <base clone with mcp built>
// WS4 step 1: why the grid-kernel route differs from the cache beyond 1e-12. On four cells of 101955 it runs the
// kernel with a Lambert routine that calls BOTH routines (izzo.ts, the generator's; lambert-multi-rev.ts, the
// kernel's) and prints the largest velocity difference between them, then compares the inputs the kernel gave
// the routine with the generator's own time and state arithmetic for the same cell.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const clone = process.argv[2];
const imp = (file) => import(pathToFileURL(path.join(clone, 'mcp/dist', file)).href);
const shared = await imp('mcp/src/tools/compute-shared.js');
const { lambert } = await imp('src/v2/core/lambert/izzo.js');
const { lambertMultiRev } = await imp('src/v2/core/lambert/lambert-multi-rev.js');
const { computePorkchopGrid } = await imp('src/v2/porkchop/grid-compute.js');
const { propagateKeplerianStateVectors } = await imp('src/v2/core/propagators/keplerian.js');
const { utcStringToTdbSeconds } = await imp('src/v2/core/units/utc-to-tdb.js');
const context = await shared.loadComputeContext();
const record = await shared.resolveBodyByDesignation('101955');
const params = { depStartJD: shared.utcMidnightToJdTdb('2035-11-15'), depEndJD: shared.utcMidnightToJdTdb('2035-11-22'), tofMinDays: 332, tofMaxDays: 362, nDep: 2, nTof: 2 };
let calls = 0; let maxDv = 0; const seen = [];
const solveLambert = (r1, r2, tof, mu, M, lw) => {
  calls += 1;
  const a = lambert(mu, [r1[0], r1[1], r1[2]], [r2[0], r2[1], r2[2]], tof, { M });
  const b = lambertMultiRev(r1, r2, tof, mu, M, lw);
  if (a.ok && b && b.branches[0]) { const d = Math.hypot(a.v1[0] - b.branches[0].v1[0], a.v1[1] - b.branches[0].v1[1], a.v1[2] - b.branches[0].v1[2]); maxDv = Math.max(maxDv, d); }
  seen.push({ r1: [...r1], r2: [...r2], tof });
  return a.ok ? { M, branches: [{ v1: a.v1, v2: a.v2, converged: true, branch: 'single', x: a.x }] } : { M, branches: [] };
};
const grid = computePorkchopGrid(record.elements, params, 0, { ...context.porkchopDeps, solveLambert });
console.log('adapter calls', calls, 'max |v1(izzo) - v1(multi-rev)| km/s', maxDv);
// the same first cell by the generator's time and state arithmetic
const depTdb = utcStringToTdbSeconds('2035-11-15');
const target = propagateKeplerianStateVectors(record.elements, depTdb + 332 * 86400);
const mine = [target.positionM.x / 1000, target.positionM.y / 1000, target.positionM.z / 1000];
const k = seen[0];
console.log('kernel dep JD', grid.cells[0].depJD, 'tof days', grid.cells[0].tofDays, 'tof seconds given', k.tof, 'against', 332 * 86400, 'difference s', k.tof - 332 * 86400);
console.log('target position difference km', Math.hypot(mine[0] - k.r2[0], mine[1] - k.r2[1], mine[2] - k.r2[2]));
const jdToTdb = (grid.cells[0].depJD - 2451545.0) * 86400;
console.log('departure TDB seconds: from the date string', depTdb, 'from the JD', jdToTdb, 'difference s', jdToTdb - depTdb);

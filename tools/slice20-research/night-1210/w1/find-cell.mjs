// W1 step 3a: find an Apophis (99942) M=0 cell whose arrival is in April 2029 (after the 2028-09-12 support boundary)
// and whose C3 lies inside Falcon Heavy Expendable's published curve. Uses the repo's own compiled MCP code.
// Usage: node find-cell.mjs <repo-root>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const root = path.resolve(process.argv[2]);
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const cs = await imp('mcp/dist/mcp/src/tools/compute-shared.js');
const body = await cs.resolveBodyByDesignation('99942');
const depStart = cs.utcMidnightToJdTdb('2028-01-01');
const depEnd = cs.utcMidnightToJdTdb('2028-12-31');
const grid = await cs.computeGridForBody(body, { depStartJD: depStart, depEndJD: depEnd, tofMinDays: 182.5, tofMaxDays: 1000, nDep: 366, nTof: 819 }, 0);
const aprStart = cs.utcMidnightToJdTdb('2029-04-01');
const aprEnd = cs.utcMidnightToJdTdb('2029-04-30');
const rows = [];
for (const c of grid.cells) {
  if (c.status !== 'ok' || c.selectedBranch === null) continue;
  const arr = c.depJD + c.tofDays;
  if (arr < aprStart || arr > aprEnd) continue;
  const b = c.branches[c.selectedBranch];
  rows.push({ dep: cs.jdTdbToUtcDateString(c.depJD), tof: c.tofDays, arr: cs.jdTdbToUtcDateString(arr), c3: b.c3, vInfArr: b.vInfArr });
}
rows.sort((a, b) => a.c3 - b.c3);
console.log(JSON.stringify({ n: rows.length, best: rows.slice(0, 8) }, null, 1));

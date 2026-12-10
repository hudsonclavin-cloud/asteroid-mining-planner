// W1 step 4: run the same pinned Apophis cell against the PUBLISHED package aster-mission-mcp@0.1.0.
// Usage: node pkg-repro.mjs <extracted-package-dir> <out.json>
// The package must have been fetched with `npm pack aster-mission-mcp@0.1.0`, extracted, and `npm install --omit=dev --ignore-scripts` run in it.
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const pkg = path.resolve(process.argv[2]);
const outPath = path.resolve(process.argv[3]);
const imp = (rel) => import(pathToFileURL(path.join(pkg, rel)).href);
const est = await imp('dist/mcp/src/tools/estimate-mission-cost.js');
const exp = await imp('dist/mcp/src/tools/explain-cell.js');
const dla = await imp('dist/mcp/src/tools/dla-feasibility.js');
const scan = await imp('dist/mcp/src/tools/porkchop-scan.js');
const base = JSON.parse(fs.readFileSync(path.join(pkg, 'package.json'), 'utf8'));
const prov = JSON.parse(fs.readFileSync(path.join(pkg, 'dist/mcp/src/generated/baked-provenance.json'), 'utf8'));
const out = { package: `${base.name}@${base.version}`, bakedProvenance: prov, files: { porkchopDir: fs.readdirSync(path.join(pkg, 'dist/src/v2/porkchop')), hasSupportBoundary: fs.existsSync(path.join(pkg, 'dist/src/v2/porkchop/support-boundary.js')), hasTierArtifact: fs.existsSync(path.join(pkg, 'dist/mcp/src/generated/repo-assets/docs/tier-sizing-per-body.json')) }, results: {} };
const cell = { designation: '99942', departureDate: '2028-08-12', tofDays: 245.46149144254278, M: 0 };
const brief = (e) => ({ refusal: e.refusal ?? null, feasible: e.value && 'feasible' in e.value ? e.value.feasible : null, deliveredMassKg: e.value && e.value.deliveredMass ? e.value.deliveredMass.value : null, payloadAtC3Kg: e.value && e.value.payloadAtC3 ? e.value.payloadAtC3.value : null, c3: e.value && e.value.c3 ? e.value.c3.value : null, site: e.value && e.value.site ? e.value.site : null, assumptions: e.assumptions ?? null, validity_envelope: e.validity_envelope ?? null, keys: e.value ? Object.keys(e.value) : null });
out.results.estimate_FH_expendable_cape = brief(await est.runEstimateMissionCost({ ...cell, vehicleId: 'falcon-heavy-expendable', siteId: 'cape-canaveral' }));
out.results.estimate_FH_expendable_nosite = brief(await est.runEstimateMissionCost({ ...cell, vehicleId: 'falcon-heavy-expendable' }));
out.results.estimate_vulcan_vc6_vandenberg = brief(await est.runEstimateMissionCost({ ...cell, vehicleId: 'vulcan-vc6', siteId: 'vandenberg-sfb' }));
out.results.explain_cell = brief(await exp.runExplainCell({ ...cell, vehicleId: 'falcon-heavy-expendable', siteId: 'cape-canaveral' }));
out.results.dla_feasibility = brief(await dla.runDlaFeasibility({ designation: cell.designation, departureDate: cell.departureDate, tofDays: cell.tofDays, M: 0, siteId: 'cape-canaveral' }));
const ex = await exp.runExplainCell({ ...cell, vehicleId: 'falcon-heavy-expendable', siteId: 'cape-canaveral' });
out.results.explain_cell_stages = ex.value.stages.map((s) => s.stage);
out.results.explain_cell_deliveredMassKg = (ex.value.stages.find((s) => s.stage === 'screening-dv-and-delivered-mass') || {}).deliveredMass?.value ?? null;
out.results.explain_cell_geometry_arrivalDate = (ex.value.stages.find((s) => s.stage === 'geometry') || {}).arrivalDate ?? null;
// L0 hyperbolic body, same package:
for (const t of ['estimate', 'dla']) {
  try { out.results['L0_2015D1_' + t] = brief(t === 'estimate' ? await est.runEstimateMissionCost({ designation: '2015 D1', departureDate: '2028-01-31', tofDays: 300, M: 0, vehicleId: 'falcon-heavy-expendable' }) : await dla.runDlaFeasibility({ designation: '2015 D1', departureDate: '2028-01-31', tofDays: 300, M: 0 })); }
  catch (err) { out.results['L0_2015D1_' + t] = { threw: `${err.name}: ${err.message}` }; }
}
fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log('wrote', outPath);

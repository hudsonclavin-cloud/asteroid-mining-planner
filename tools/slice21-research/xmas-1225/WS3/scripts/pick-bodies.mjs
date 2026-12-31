import path from 'node:path';
import { pathToFileURL } from 'node:url';
const clone = process.argv[2];
process.chdir(clone);
const imp = (f) => import(pathToFileURL(path.join(clone, 'mcp/dist', f)).href);
const cat = await imp('mcp/src/tools/catalog-shared.js');
const ctx = await cat.loadCatalogContext();
const bodies = Object.values(ctx.catalog.asteroids);
const guard = await imp('src/v2/porkchop/propagation-guard.js');
const refused = bodies.filter((b) => guard.assessPropagation(b.elements).propagatable !== true);
console.log('refused', refused.length, refused.slice(0, 8).map((b) => [b.designation, JSON.stringify(guard.assessPropagation(b.elements)).slice(0, 160)]));
const AU = 149597870700;
const near = bodies.filter((b) => { const e = b.elements; const a = e.aM / AU; return Math.abs(a - 1) < 0.03 && e.e < 0.06 && Math.abs(e.iRad) < 0.05; });
console.log('earth-like', near.length, near.slice(0, 12).map((b) => [b.designation, (b.elements.aM / AU).toFixed(4), b.elements.e.toFixed(3), (b.elements.iRad * 57.2958).toFixed(2)]));
for (const d of ['2020 FK3', '99942', '2015 D1', '2024 XA1', '3D']) { const b = bodies.find((x) => x.designation === d); console.log(d, b ? [b.bodyId, b.name, b.inv014Tier, b.reanchorEpochTdbJd] : 'absent'); }

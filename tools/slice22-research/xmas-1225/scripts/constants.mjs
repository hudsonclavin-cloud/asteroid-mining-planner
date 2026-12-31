// constants.mjs --repo <clone> --product <compiled> --ws6 <WS6 folder> > constants.tsv
// Every constant the WS6 harness uses, with where it was read from. Nothing is typed in: the repository's values
// come from a compiled copy of src/v2/core, GM values from the NAIF kernel stored in the repository, and the
// Horizons values from the header text of this run's own stored WS2 responses (inputs/horizons-headers/).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs, loadProduct, loadGmTable, PLANETS } from './lib.mjs';
import { ASTEROIDS, ASTEROIDS_WITHOUT_A_STORED_STATE } from './lib-ladder.mjs';
const args = parseArgs(process.argv.slice(2)); const repo = path.resolve(args.repo); const ws6 = path.resolve(args.ws6);
const product = await loadProduct(args.product); const { gm, file } = loadGmTable(repo);
const { AU_KM } = await import(pathToFileURL(path.join(repo, 'tools/slice7-research/keplerian-propagate.mjs')).href);
const header = (body) => fs.readFileSync(path.join(ws6, 'inputs/horizons-headers', `${body}.txt`), 'utf8');
const headerGm = (body) => { const m = /GM[^=\n]{0,22}=\s*([0-9.]+)/.exec(header(body)); return m ? Number(m[1]) : null; };
const j2 = Number(/J2 \(IERS 2010\)\s*=\s*([0-9.]+)/.exec(header('earth'))[1]);
const rows = [['constant', 'value', 'unit', 'read_from', 'used_for', 'status']];
const core = `src/v2/core at ${product.compiledFrom.commit.slice(0, 7)} (compiled, not restated)`;
rows.push(['Sun GM (repository)', product.gmSun, 'km^3/s^2', `${core}: GM_SUN_M3_S2 in propagators/keplerian.ts`, 'every rung (the authority)', 'repository value']);
rows.push(['Sun GM (DE440)', gm.get(10), 'km^3/s^2', `${file}: BODY10_GM`, 'sensitivity only', 'lead']);
rows.push(['Sun GM (Horizons header)', headerGm('sun'), 'km^3/s^2', 'inputs/horizons-headers/sun.txt', 'not used; listed for comparison', 'lead']);
rows.push(['Sun GM, DE440 minus repository, relative', ((gm.get(10) - product.gmSun) / product.gmSun).toExponential(4), '', 'the two rows above', '', '']);
rows.push(['speed of light', product.c, 'km/s', `${core}: SPEED_OF_LIGHT_M_PER_S`, 'rungs 3 and 4 (the Sun\'s relativistic term)', 'repository value']);
rows.push(['Earth GM (repository)', product.gmEarth, 'km^3/s^2', `${core}: GM_EARTH_M3_S2`, 'rungs 2 to 4', 'repository value']);
rows.push(['Earth equatorial radius (repository)', product.earthRadiusKm, 'km', `${core}: BODY_CONSTANTS.earth.radiusM`, 'Earth J2 sensitivity only', 'repository value']);
rows.push(['Earth J2', j2, '', 'inputs/horizons-headers/earth.txt ("J2 (IERS 2010)")', 'Earth J2 sensitivity only; pole taken as the ICRF z axis', 'lead']);
rows.push(['astronomical unit', AU_KM, 'km', 'tools/slice7-research/keplerian-propagate.mjs: AU_KM', 'only to express the fitted Apophis numbers in au/d^2', 'repository value']);
for (const p of PLANETS) {
  if (p.key !== 'earth') rows.push([`${p.key} GM used (NAIF id ${p.gmId}${p.planetOnlyGmId ? ', planet plus its moons' : ''})`, gm.get(p.gmId), 'km^3/s^2', `${file}: BODY${p.gmId}_GM`, 'rungs 2 to 4', 'lead (the repository has no such constant)']);
  if (p.planetOnlyGmId) rows.push([`${p.key} GM, planet only (NAIF id ${p.planetOnlyGmId})`, gm.get(p.planetOnlyGmId), 'km^3/s^2', `${file}: BODY${p.planetOnlyGmId}_GM`, 'sensitivity only', 'lead']);
  rows.push([`${p.key} GM (Horizons header)`, headerGm(p.key) ?? 'not printed in this layout', 'km^3/s^2', `inputs/horizons-headers/${p.key}.txt`, 'not used; listed for comparison', 'lead']);
}
const cat = JSON.parse(fs.readFileSync(path.join(repo, 'tests/fixtures/v2/asteroid-catalog-slice8.json'), 'utf8')); const byDes = new Map(Object.values(cat.asteroids).map((b) => [b.designation, b]));
for (const id of ASTEROIDS) rows.push([`asteroid ${id} ${byDes.get(String(id)).name} GM`, gm.get(2000000 + id), 'km^3/s^2', `${file}: BODY${2000000 + id}_GM; state from tests/fixtures/v2/asteroid-catalog-slice8.json (anchor JD ${byDes.get(String(id)).anchor.epochTdbJd})`, 'rung 4', 'lead']);
for (const id of ASTEROIDS_WITHOUT_A_STORED_STATE) rows.push([`asteroid ${id} GM`, gm.get(2000000 + id), 'km^3/s^2', `${file}: BODY${2000000 + id}_GM; NO stored state in the repository`, 'not used (no position without a new pull)', 'missing input']);
const used = ASTEROIDS.reduce((a, id) => a + gm.get(2000000 + id), 0); const missing = ASTEROIDS_WITHOUT_A_STORED_STATE.reduce((a, id) => a + gm.get(2000000 + id), 0);
rows.push(['share of the 16 asteroid GMs carried by the 13 used', (used / (used + missing)).toFixed(4), '', 'the rows above', '', '']);
process.stdout.write(rows.map((r) => r.join('\t')).join('\n') + '\n');

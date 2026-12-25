// node l4-hyperbolic.mjs <clone of main> [--out file.json]
//
// WS1 loose end L4: bodies with e of 1 or more. Counts them in the committed catalog fixture and shows what the
// clone's own runtime code does with each: the worker position at two times 20 years apart (is it moved at all?),
// the runtime radius and magnitude it is given, whether it is in the orbit-line batch, and how it is classified by
// the product's own elliptic test. Control: the same facts for 433 Eros, an ordinary elliptic body, in the same run
// (it must move and, being brighter than the line threshold, must have an orbit line).
import fs from 'node:fs';
import path from 'node:path';
import { loadClone, T0_TDB_SECONDS, AU_M } from './node-lib.mjs';

const argv = process.argv.slice(2);
const out = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : null;
const lib = await loadClone(argv[0], 'xmas-ws1-l4');
const fixture = JSON.parse(fs.readFileSync(path.join(lib.clone, 'tests', 'fixtures', 'v2', 'nea-catalog-slice9.json'), 'utf8'));
const rows = Object.values(fixture.asteroids);
const nonElliptic = rows.filter((row) => !(Number.isFinite(row.elements?.e) && row.elements.e >= 0 && row.elements.e < 1));

const at = (positions, index) => ({ x: positions[index * 3], y: positions[index * 3 + 1], z: positions[index * 3 + 2] });
const first = lib.propagate(T0_TDB_SECONDS).slice();
const later = lib.propagate(T0_TDB_SECONDS + 20 * 365.25 * 86400).slice();
const orbitBatchBodies = lib.bodies.filter((body) => body.hasOrbitLine);

function describe(designation) {
  const index = lib.bodies.findIndex((body) => body.designation === designation);
  if (index < 0) return { designation, outcome: 'absent from the runtime catalog' };
  const body = lib.bodies[index];
  const a = at(first, index); const b = at(later, index);
  const movedM = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  return {
    designation, name: body.name, catalogIndex: index, e: body.elements.e, aAu: body.elements.aM / AU_M,
    ellipticByProductTest: lib.runtimeAsteroids.isSlice9RuntimeEllipticBody(body),
    runtimeH: body.H, runtimeRadiusM: body.estimatedRadiusM, hasOrbitLine: body.hasOrbitLine,
    inOrbitLineBatch: orbitBatchBodies.includes(body),
    distanceFromSunAu: Math.hypot(a.x, a.y, a.z) / AU_M,
    movedIn20YearsM: movedM,
    equalsAnchorPosition: a.x === body.anchorState.positionM.x && a.y === body.anchorState.positionM.y && a.z === body.anchorState.positionM.z,
  };
}

const result = {
  clone: lib.clone, node: process.version, catalogBodies: rows.length, runtimeBodies: lib.bodies.length,
  bodiesWithEccentricityOneOrMore: nonElliptic.map((row) => ({ designation: row.designation, name: row.name, e: row.elements?.e, aKm: row.elements?.aKm, H: row.H, estimatedRadiusM: row.estimatedRadiusM })),
  whatTheRuntimeDoes: nonElliptic.map((row) => describe(row.designation)),
  control: describe('433'),
};
const control = result.control;
result.controlOk = control.ellipticByProductTest === true && control.movedIn20YearsM > 1e9 && control.inOrbitLineBatch === true;
if (out) fs.writeFileSync(out, JSON.stringify(result, null, 1));
console.log(`catalog bodies ${result.catalogBodies}; with e >= 1 (or not finite): ${nonElliptic.length}`);
for (const row of result.whatTheRuntimeDoes) {
  console.log(`${row.designation} (${row.name}): e ${row.e}, a ${row.aAu?.toFixed(3)} AU, elliptic by the product test: ${row.ellipticByProductTest}; ` +
    `moved in 20 years: ${row.movedIn20YearsM} m; at its anchor position: ${row.equalsAnchorPosition}; ${row.distanceFromSunAu?.toFixed(2)} AU from the Sun; ` +
    `runtime H ${row.runtimeH}, radius ${row.runtimeRadiusM} m; orbit line: ${row.inOrbitLineBatch}`);
}
console.log(`control 433: elliptic ${control.ellipticByProductTest}, moved ${(control.movedIn20YearsM / AU_M).toFixed(3)} AU in 20 years, orbit line ${control.inOrbitLineBatch} -> control ${result.controlOk ? 'ok' : 'FAILED'}`);
if (!result.controlOk) process.exitCode = 2;

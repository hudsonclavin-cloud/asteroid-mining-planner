// node compare-schemas.mjs <before.json> <after.json>
// every tool's outputSchema, $refs resolved and `required` sorted, compared before and after.
import { readFileSync } from 'node:fs'; import { isDeepStrictEqual as eq } from 'node:util';
const [a, b] = process.argv.slice(2, 4).map((f) => JSON.parse(readFileSync(f))['tools/list'].tools);
const norm = (n, root) => { if (Array.isArray(n)) return n.map((x) => norm(x, root)); if (n && typeof n === 'object') { if (n.$ref) return norm(n.$ref.slice(2).split('/').reduce((o, k) => o[k], root), root); const o = {}; for (const k of Object.keys(n).sort()) o[k] = k === 'required' ? [...n[k]].sort() : norm(n[k], root); return o; } return n; };
for (const t of a) { const u = b.find((x) => x.name === t.name); const { outputSchema: o1, inputSchema: i1, ...r1 } = t, { outputSchema: o2, inputSchema: i2, ...r2 } = u; console.log(t.name, 'output schema equal:', eq(norm(o1, o1), norm(o2, o2)), '| rest equal:', eq(r1, r2), '| input equal:', eq(norm(i1, i1), norm(i2, i2)), JSON.stringify(o1.properties.value), JSON.stringify(o2.properties.value)); }

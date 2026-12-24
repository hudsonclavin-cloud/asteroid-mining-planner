// node compare-answers.mjs <before.json> <after.json>
// every answer before/after; the only allowed difference is one added support-data provenance entry.
import { readFileSync } from 'node:fs'; import { isDeepStrictEqual as eq } from 'node:util';
const [a, b] = process.argv.slice(2, 4).map((f) => JSON.parse(readFileSync(f)));
const drop = (r, ref) => { if (!r?.structuredContent) return r; const o = structuredClone(r); o.content = o.content.map((c) => { try { return { ...c, text: JSON.parse(c.text) }; } catch { return c; } }); const f = (e) => { if (!e?.provenance) return; e.provenance = e.provenance.filter((p) => p.id !== 'support-data'); }; if (ref) { f(o.structuredContent); o.content.forEach((c) => f(c.text)); } return o; };
const t = { same: [], onlySupport: [], other: [] };
for (const k of Object.keys(a)) { if (eq(a[k], b[k])) t.same.push(k); else if (eq(drop(a[k], 1), drop(b[k], 1))) t.onlySupport.push(k); else t.other.push(k); }
for (const k in t) console.log(k, t[k].length, k === 'same' ? 'incl. ' + t[k].filter((x) => x.startsWith('eval')).join(', ') : t[k].join(' ; '));

// ladder198.mjs <repo> <compiled product> <out.tsv> [shard] [of]
// The xmas-1225 WS6 integrator, unchanged (its library is imported), on Night A's 198-body JPL truth.
// Each body starts from its first JPL record (2026-01-01 TDB) and is compared at all 1,044 weekly records to 2045-12-28.
// Columns: largest distance from JPL in km, per force model:
//   sun = Sun only; r3 = + planets, Moon, relativity; r4 = + 13 large asteroids; r4de = r4 with DE440's Sun GM;
//   r4push = r4de + JPL's own A1/A2/A3 for asteroids that have them (read from the header of the stored response);
//   bad = known-bad, the Sun's GM one part in a million too large; dp15 = r4 by the library's second integrator, every sixth body.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

const [repoArg, product, out, shardArg = '0', ofArg = '1'] = process.argv.slice(2);
const repo = path.resolve(repoArg); const shard = Number(shardArg); const of = Number(ofArg);
const { prepare, runForward, errorsAgainstTruth, ROUTES } = await import(pathToFileURL(path.join(repo, 'tools/slice22-research/xmas-1225/scripts/lib-ladder.mjs')).href);
const V = path.join(repo, 'tools/slice22-research/validation-1224');
const AU_KM = 149597870.7; const PER_DAY2 = AU_KM / 86400 ** 2;

const numbers = (line) => line.match(/=\s*[-+0-9.E]+/g).map((s) => Number(s.replace(/[=\s]/g, '')));
function parse(text) {
  const a = text.indexOf('$$SOE'); const b = text.indexOf('$$EOE'); if (a < 0) throw new Error('no $$SOE');
  const lines = text.slice(a + 5, b).trim().split('\n'); const rows = [];
  for (let i = 0; i < lines.length; i += 3) rows.push([parseFloat(lines[i]), ...numbers(lines[i + 1]), ...numbers(lines[i + 2])]);
  return rows;
}
const ctx = await prepare({ repo, run: repo, product });
const queue = fs.readFileSync(path.join(V, 'queue.tsv'), 'utf8').trim().split('\n').slice(1).map((l) => l.split('\t')).filter((r) => r[2] === 'done');
const bodies = queue.map((r) => {
  const id = r[4].split(',').pop().trim();
  const text = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(V, 'raw', `${id}.txt.gz`)))).result;
  const records = parse(text); if (records.length !== 1044 || records[0][0] !== 2461041.5) throw new Error(`${r[0]}: unexpected record count or start`);
  const head = text.slice(0, text.indexOf('$$SOE')); const m = head.match(/Asteroid non-gravitational[^]*?A1=\s*(\S+)\s+A2=\s*(\S+)\s+A3=\s*(\S+)/);
  return { key: r[0], stratum: r[1], records, push: m ? m.slice(1, 4).map(Number) : null };
});
if (bodies.length !== 198) throw new Error(`expected 198 bodies, got ${bodies.length}`);
ctx.buildAsteroids();
const model = { sun: ctx.buildModel(1), r3: ctx.buildModel(3), r4: ctx.buildModel(4), r4de: ctx.buildModel(4, { gmSun: 'de440' }), bad: ctx.buildModel(4) };
model.bad.gmSun *= 1 + 1e-6;
const lines = [];
for (let i = shard; i < bodies.length; i += of) {
  const b = bodies[i]; const row = [b.key, b.stratum]; let r4max = null; let worst = 0; let ms = 0; const at = [];
  const max = (m, route = ROUTES.gbs14) => {
    const p = runForward(b, m, route); const e = errorsAgainstTruth(b, p.pos); let k = 0;
    for (let n = 1; n < e.length; n += 1) if (e[n] > e[k]) k = n;
    return { km: e[k], jd: b.records[k][0], ms: p.ms, e };
  };
  const res = {}; for (const k of ['sun', 'r3', 'r4', 'r4de', 'bad']) res[k] = max(model[k]);
  if (b.push) {
    if (b.push[2] !== 0) throw new Error(`${b.key}: A3 is not in the library's force`);
    const m = ctx.buildModel(4, { gmSun: 'de440' }); m.nongrav = { a1: b.push[0] * PER_DAY2, a2: b.push[1] * PER_DAY2, r0Km: AU_KM }; res.r4push = max(m);
  } else res.r4push = res.r4de;
  row.push(...['sun', 'r3', 'r4', 'r4de', 'r4push', 'bad'].map((k) => res[k].km.toFixed(3)), i % 6 === 0 ? max(model.r4, ROUTES.dp15).km.toFixed(3) : '', res.r4.jd, res.r4.e[52].toFixed(3), res.r4.e[261].toFixed(3), res.r4.ms.toFixed(1));
  lines.push(row.join('\t'));
}
const header = ['designation', 'stratum', 'sun_km', 'r3_km', 'r4_km', 'r4_de440_km', 'r4_de440_push_km', 'known_bad_km', 'r4_second_integrator_km', 'r4_worst_jd', 'r4_at_1y_km', 'r4_at_5y_km', 'r4_ms'].join('\t');
fs.writeFileSync(out, `${shard === 0 ? `${header}\n` : ''}${lines.join('\n')}\n`);

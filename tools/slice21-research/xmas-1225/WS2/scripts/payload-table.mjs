// node payload-table.mjs <request log of main.json> <request log of prototype.json> <main clone> <prototype clone>
// WS2 step 3: per page, the data files it downloads today and under the loader prototype, in file bytes and in
// gzip -6 bytes (what a host that compresses that file type would send). Writes page-payload.tsv and
// page-payload-files.tsv next to the manifests. Code-derived columns (bodies and years read) are filled from
// PAGE_READS below, each with the file and line it was read from.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [mainLogFile, protoLogFile, mainClone, protoClone] = process.argv.slice(2);
const logs = { main: JSON.parse(fs.readFileSync(mainLogFile, 'utf8')), prototype: JSON.parse(fs.readFileSync(protoLogFile, 'utf8')) };
const clones = { main: path.resolve(mainClone), prototype: path.resolve(protoClone) };
const gzCache = new Map();
const gz = (file) => { if (!gzCache.has(file)) gzCache.set(file, zlib.gzipSync(fs.readFileSync(file), { level: 6 }).length); return gzCache.get(file); };
const kind = (p) => (/nea-catalog-slice9/.test(p) ? 'asteroid catalog' : /tier-sizing/.test(p) ? 'tier table' : /lambert-screen-cache/.test(p) ? 'screen cache'
  : /horizons-inner-solar-system-2026-2040/.test(p) ? 'position data: six-body 2026-2040 fixture' : /horizons-.*-rolling/.test(p) ? 'position data: 150-day rolling files'
  : /(earth|sun|venus|mars)-\d{4}-\d{4}-.*\.bin|manifest-.*\.json/.test(p) ? 'position data: chunks' : /star-catalog/.test(p) ? 'star catalog'
  : /\.(jpg|png)$/.test(p) ? 'textures' : /\.(js|css|html)$|\/$/.test(p) ? 'code and markup' : 'other');

const PAGE_READS = {
  'solar-system': 'Scene: 21 bodies (Sun, 5 planets to Saturn incl. Earth, Moon, 13 moons) over the 150 days 2026-12-15..2027-05-14 TDB, from four rolling files (app/solar-system/loader.ts:11-58); time range = the intersection of all series (runtime.ts:902-907). Mission overlay on the same page: Earth only, 2026-01-01..2040-12-31, but it downloads the whole six-body file (app/ui-overlay/overlay.ts:100-146 on main).',
  porkchop: 'Earth only, 2026-01-01..2040-12-31 TDB, 5,479 daily samples (app/porkchop/main.ts:578-589 on main keeps .earth of the six-body file and drops the other five bodies).',
  'porkchop-body': 'As the default porkchop page.',
  compare: 'No body selected: no position data, no catalog.',
  'compare-bodies': 'Earth only, 2026-01-01..2040-12-31 TDB (app/compare/main.ts:1508-1525 on main reads .earth of the six-body file).',
  about: 'No position data.',
  'earth-moon': 'Redirects to the 3D page: the same requests plus the redirecting page.',
  'inner-solar-system': 'Redirects to the 3D page: the same requests plus the redirecting page.',
  'v2-index': 'Redirects to the 3D page: the same requests plus the redirecting page.',
  root: 'Redirects to the 3D page: the same requests plus the redirecting page.',
  legacy: 'No position data from src/v2. Reads legacy/nhats-snapshot.json (2,607,102 bytes) and textures; asks two outside hosts on load (Google Fonts; the price route of the aster-proxy worker), neither of them JPL.',
};
const files = [['build', 'page', 'resource', 'kind', 'requests', 'file_bytes', 'gzip6_bytes'].join('\t')];
const pages = [['page', 'build', 'requests', 'resources_fetched_twice', 'file_bytes_all', 'gzip6_bytes_all', 'position_data_file_bytes', 'position_data_gzip6_bytes', 'catalog_and_tier_file_bytes', 'catalog_and_tier_gzip6_bytes', 'bodies_and_years_read_today'].join('\t')];
for (const page of Object.keys(logs.main.pages)) {
  for (const build of ['main', 'prototype']) {
    const p = logs[build].pages[page]; if (!p) continue;
    let all = 0; let allGz = 0; let pos = 0; let posGz = 0; let cat = 0; let catGz = 0; let twice = 0;
    for (const r of p.rows) {
      if (r.bytes === null) continue;
      let file = path.join(clones[build], 'docs', r.path); if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      const g = gz(file); const k = kind(r.path);
      all += r.bytes * r.serverCount; allGz += g * r.serverCount; if (r.serverCount > 1) twice += 1;
      if (k.startsWith('position data')) { pos += r.bytes * r.serverCount; posGz += g * r.serverCount; }
      if (k === 'asteroid catalog' || k === 'tier table') { cat += r.bytes * r.serverCount; catGz += g * r.serverCount; }
      if (r.bytes > 50000 || r.serverCount > 1 || k.startsWith('position data')) files.push([build, page, r.path, k, r.serverCount, r.bytes, g].join('\t'));
    }
    pages.push([page, build, p.serverHits, twice, all, allGz, pos, posGz, cat, catGz, build === 'main' ? PAGE_READS[page] ?? '' : ''].join('\t'));
  }
}
fs.writeFileSync(path.join(here, '..', 'page-payload.tsv'), pages.join('\n') + '\n');
fs.writeFileSync(path.join(here, '..', 'page-payload-files.tsv'), files.join('\n') + '\n');
for (const line of pages) console.log(line.split('\t').slice(0, 10).join('  '));

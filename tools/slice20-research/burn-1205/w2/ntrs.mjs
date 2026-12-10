import { fetchRecorded, loadCache } from '../lib/http.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const base = path.join(path.dirname(fileURLToPath(import.meta.url)), 'raw-w2');
loadCache(base);
const q = process.argv[2];
const r = await fetchRecorded(`https://ntrs.nasa.gov/api/citations/search?q=${encodeURIComponent(q)}&page.size=15`, base);
const j = JSON.parse(r.body);
for (const x of j.results ?? []) console.log(x.id, '|', x.title, '|', (x.authorAffiliations ?? []).map((a) => a.meta?.author?.name).join('; ').slice(0, 80), '|', x.publications?.[0]?.publicationDate ?? x.distributionDate, '|', (x.downloads ?? []).map((d) => d.links?.pdf).join(' '));

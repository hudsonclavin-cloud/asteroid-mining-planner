import { fetchRecorded, loadCache } from '../lib/http.mjs';
const base = new URL('./raw-nhats', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
loadCache(base);
for (const des of ['99942', '2000 SG344']) {
  const r = await fetchRecorded(`https://ssd-api.jpl.nasa.gov/nhats.api?des=${encodeURIComponent(des)}`, base);
  const j = JSON.parse(r.body);
  console.log(des, r.httpStatus, Object.keys(j));
  console.log(JSON.stringify(j.min_dv_traj ?? j, null, 0).slice(0, 1500));
}

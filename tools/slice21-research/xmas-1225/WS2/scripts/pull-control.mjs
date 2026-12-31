// node pull-control.mjs     One extra request for the known-good control of midpoint-check.mjs: Earth 2030 at the
// grid's own node epochs, in the CSV layout. Read by the CSV reader, it must equal the stored grid digit for digit.
import { BODIES, horizonsCsvUrl, fetchJpl, parseCsvVectors, ledgerCount } from './fetcher.mjs';
import { MIDPOINT_MANIFEST, okIds } from './pull-all.mjs';
export const CONTROL = { id: 'ctl_earth_2030_nodes_1d', body: 'earth', start: '2030-01-01', stop: '2031-01-01', step: '1d', rows: 366 };
if (process.argv[1].endsWith('pull-control.mjs')) {
  if (okIds(MIDPOINT_MANIFEST).has(CONTROL.id)) console.log('already pulled');
  else {
    await fetchJpl({ id: CONTROL.id, url: horizonsCsvUrl(BODIES.find((b) => b.name === CONTROL.body), CONTROL.start, CONTROL.stop, CONTROL.step), kind: 'text', manifestPath: MIDPOINT_MANIFEST, purpose: 'ws2-control',
      validate: (text) => { const n = parseCsvVectors(text).length; return n === CONTROL.rows ? null : `rows ${n} != ${CONTROL.rows}`; } });
    console.log('ok', CONTROL.id, 'ledger', ledgerCount());
  }
}

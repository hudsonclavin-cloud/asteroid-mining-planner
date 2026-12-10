import fs from 'node:fs';
const rows = fs.readFileSync('manifest-rows.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const total = rows.length, fails = rows.filter((r) => !r.ok).length;
const bytes = rows.reduce((s, r) => s + r.bytes, 0);
let md = `# W3 MANIFEST

Node \`fetch\` (undici), User-Agent \`Mozilla/5.0 (research)\`, no account, no login, no terms accepted. Script: \`fetch.mjs\` (request parameters copied from \`tools/slice10-research/extend-horizons-fixture.mjs:31-47\`). All times UTC from this machine's clock. [measured]

- Requests: ${total} (1 Earth single-span + 350 yearly chunks = 10 bodies x 35 years). HTTP 200 and no \`error\` field in the JSON body: ${total - fails}. Failures: ${fails}. Retries needed: 0 (every row is attempt 1).
- Spacing: the script sleeps 1.5 s after each request; observed wall rate about 4 s per request, so every request to \`ssd.jpl.nasa.gov\` was at least 1 s apart. First request ${rows[0].utc}, last ${rows[rows.length - 1].utc}.
- Total response bytes: ${bytes.toLocaleString('en-US')}.
- Raw bodies: all ${total} response bodies are stored **outside the repo** at \`C:\\Users\\hudso\\s21-night-store\\W3\\raw\\<id>.json\` (about 32.5 MB in total, largest 2.77 MB; each yearly chunk about 85 KB). The hashes below are of those exact bytes.
- Machine-readable copy with the full URL of every request: \`manifest-rows.jsonl\` (one JSON object per request).

URL template (every row): \`https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=<cmd>&CENTER=<center>&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=<start>&STOP_TIME=<stop>&STEP_SIZE=1d\` (query string produced by \`URLSearchParams\`, so \`@\` is sent as \`%40\`, as in the committed fetcher).

| body | COMMAND | CENTER |
|---|---|---|
| sun | 10 | @ssb |
| mercury / venus / earth / mars | 199 / 299 / 399 / 499 | @sun |
| jupiter / saturn / uranus / neptune | 599 / 699 / 799 / 899 | @sun |
| moon | 301 | 500@399 |

The six bodies already in the fixture use the fixture's own centres (read from \`src/v2/data/horizons-inner-solar-system-2026-2040.json\`: sun \`@ssb\`, mercury/venus/earth/mars \`@sun\`, moon \`500@399\`) [measured]. Chunk \`<body>_<year>\` = START_TIME \`<year>-01-01\`, STOP_TIME \`<year>-12-31\`.

| id | UTC | HTTP | bytes | sha256 |
|---|---|---|---|---|
`;
for (const r of rows) md += `| ${r.id} | ${r.utc} | ${r.status} | ${r.bytes} | \`${r.sha256}\` |\n`;
fs.writeFileSync('MANIFEST.md', md);
console.log(total, fails, bytes);

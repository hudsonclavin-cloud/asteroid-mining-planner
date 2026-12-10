# W2 MANIFEST

Node `fetch` (undici), plain User-Agent `Mozilla/5.0 (research)`, no account, no login. All times UTC as reported by this machine's clock. Requests to one host spaced at least 1 s apart (single-request steps: more; the 695-body scan: 1.1 s sleep after every request). [measured]

## A. Individual requests (14)

| # | URL | UTC time | HTTP | bytes | sha256 | stored at |
|---|---|---|---|---|---|---|
| 1 | `https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html` | 2026-12-10T04:00:00.193Z | 200 | 36332 | `f29f76995f982ba82e5e5c6e1527973ae76d3d5821ec7337314b8743bc7e37fb` | raw/sbdb_query_doc.html |
| 2 | `https://ssd-api.jpl.nasa.gov/doc/sbdb_filter.html` | 2026-12-10T04:00:20.712Z | 200 | 50557 | `87961015b7da39ccb4496ff77deb4cc94b5897836c1e7a8e591875ba5442aed3` | raw/sbdb_filter_doc.html |
| 3 | `https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=spkid,pdes,full_name,kind,class,neo,A1,A2,A3,DT,S0,A1_sigma,A2_sigma,A3_sigma,DT_sigma,S0_sigma&sb-group=neo&full-prec=1` | 2026-12-10T04:00:27.925Z | 200 | 4692459 | `6b202005fe9f963f364907aaff0f8eeff3a6b8b4bd4e7f959cf665377f73ebde` | **outside repo**: C:\Users\hudso\s21-night-store\W2\neo_all.json |
| 4 | `https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=spkid,pdes,full_name,kind,class,neo,A1,A2,A3,DT,S0,A1_sigma,A2_sigma,A3_sigma,DT_sigma,S0_sigma&sb-kind=c&full-prec=1` | 2026-12-10T04:00:33.318Z | 200 | 474564 | `b1872cd13c2414c0a6e2c0c023e78481e49ec2bb3adb5984780ab93af5c8cb48` | raw/comets_all.json |
| 5 | `https://ssd-api.jpl.nasa.gov/sbdb_query.api?info=count` | 2026-12-10T04:00:36.334Z | 200 | 212 | `15a9d56cad7980bb329d7de4a79621adc9b1cdde25a2d823fe8f60ba3459dcdf` | raw/info_count.json |
| 6 | `https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=spkid,pdes,full_name,kind,class,neo,A1,A2,A3,DT,S0,A1_sigma,A2_sigma,A3_sigma,DT_sigma,S0_sigma&sb-cdata=%7B%22OR%22%3A%5B%22A1%7CDF%22%2C%22A2%7CDF%22%2C%22A3%7CDF%22%2C%22DT%7CDF%22%2C%22S0%7CDF%22%5D%7D&full-prec=1` | 2026-12-10T04:01:14.086Z | 200 | 144775 | `e1ca228d28595f847f5176b6cbc10059c638030ab80450b1e5148022734eead8` | raw/any_coef_all_kinds.json |
| 7 | `https://ssd-api.jpl.nasa.gov/sbdb.api?spk=20099942&full-prec=1` | 2026-12-10T04:01:46.053Z | 200 | 3191 | `8ec7ae7c2e3bebce508169619801174054caed0a22022584cb1e9bbeea60753b` | raw/single_99942.json |
| 8 | `https://ssd-api.jpl.nasa.gov/sbdb.api?spk=20101955&full-prec=1` | 2026-12-10T04:01:47.847Z | 200 | 2510 | `ddf56ec58a5bc5a5a13852a339e67d3c453f1a637dd7bcc030308a8a7e1cbe59` | raw/single_101955.json |
| 9 | `https://ssd-api.jpl.nasa.gov/sbdb.api?spk=20003200&full-prec=1` | 2026-12-10T04:01:49.657Z | 200 | 3236 | `5fa9846b25f2ac7ba8b83f31282eb33ca0dbe9fc3b9625175e422e140458437f` | raw/single_3200.json |
| 10 | `https://ssd-api.jpl.nasa.gov/sbdb.api?spk=20004179&full-prec=1` | 2026-12-10T04:01:51.426Z | 200 | 2561 | `b364fa9db26b700a921dc6a730a14fa0b8a8bc51c99a4def5d2b0cfd1e78082c` | raw/single_4179.json |
| 11 | `https://ssd-api.jpl.nasa.gov/sbdb.api?spk=1000012&full-prec=1` | 2026-12-10T04:01:53.193Z | 200 | 2929 | `cb2fdc9f61009fd83505c2c5e820b4d76e79a8f3e7dd7475a4bcea499f6b0934` | raw/single_1000012.json |
| 12 | `https://ssd-api.jpl.nasa.gov/sbdb.api?spk=1000004&full-prec=1` | 2026-12-10T04:01:54.965Z | 200 | 2494 | `5f6d55e0ed4a0a673b3bdcc95de9889b023fb2fd4038ea77416a97bef7d25018` | raw/single_1000004.json |
| 13 | `https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=99942` | 2026-12-10T04:02:19.313Z | 200 | 3010 | `1f6cd2568ffba996fc6b4195ac3f68b13bc21b9ebf83c0a8c4702cbdeca67435` | raw/single_sstr_99942.json |
| 14 | `https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=spkid,AMRAT&limit=2` | 2026-12-10T04:02:21.093Z | 400 | 60 | `e78daa69cf6e8f5243d958038023f8c8b689ea5542a4e67bf894e395e1d1be66` | raw/probe_amrat.json |

Notes: #7 to #12 use `spk=` (the numeric SPK-ID) in place of the dispatch's `sstr=`, with `full-prec=1`. #13 is one `sstr=99942` request without `full-prec` (reduced precision, so A2 reads -2.902e-14 instead of -2.901766637153165E-14). #14 is a deliberate probe (HTTP 400 expected: AMRAT is not a Query API field). The two document pages (#1, #2) are saved under `raw/`.

## B. Catalog-body scan (695 requests)

- One `https://ssd-api.jpl.nasa.gov/sbdb.api?spk=<spkId>&full-prec=1` per catalog body that has any published coefficient (spkId list = column 2 of `nongrav-catalog.csv`).
- Per-request record (spkId, URL, UTC time, HTTP status, bytes, sha256): `scan-manifest.tsv` (695 rows, 118719 bytes, sha256 `3f459289d60fbd02bc45d948c7dc7c494f52be4712a3dce652fc3307f3499f5c`). [measured]
- Raw bodies (695 files, about 2 MB): `C:\Users\hudso\s21-night-store\W2\scan\<spkId>.json`, outside the repo.
- Results: 695 x HTTP 200, 0 failures, 0 retries (`scan-failures.tsv` was never created). [measured]

## C. Totals

- Requests: 14 + 695 = **709**. Non-200: 1 (the deliberate probe, #14; HTTP 400 `invalid field specified: AMRAT`). Failures needing retry: 0.
- Derived files (sha256): `nongrav-catalog.csv` aff08b348588c182ce6a3ef52c237415f168a5b45040576714fe0163d212dd79; `scan-model-pars.csv` c906577b773f0ff50f61e084662fd8ba8fdda6ad95a0b96d7fd451abe2ad1180.
- Catalog input (read, not changed): `tests/fixtures/v2/nea-catalog-slice9.json` (52,969,826 bytes).

## D. Scripts (reproduce the numbers; all run with node from this folder)

`fetch.mjs` (one request + manifest row), `analyze.mjs` (counts, join, CSV), `drift.mjs`, `cross.mjs` (cdata cross-check, 76 unmatched), `compare6.mjs` (six single-body compares), `truth20.mjs` (Slice 18 truth bodies), `scan.mjs` (695-body scan), `scan_analyze.mjs`. Input paths in the scripts point at `C:/Users/hudso/s21-night-store/W2/` for raw bodies that are not in the repo.

# S21_0A sky-roll manifest

Solar-system view rolling Horizons fixtures regenerated for a new window on 2026-12-16 (UTC 2026-12-17 03:35..03:36).
Run: Claude Code (Sonnet 5.5) on Hudson's laptop, branch `s21-sky-roll` from `c24ad88` (`origin/main`).
Dispatch: `S21_0A_SKY_ROLL_2026-12-16` (copy-version S21-0A-2026-12-16-A), serving S21 R-6, S21-R6 (User-Agent), S21-R7 (window).

## Window

- START 2026-12-15 TDB (JD 2461389.5), END 2027-05-14 TDB (JD 2461539.5), 151 days inclusive (S21-R7).
- Previous window: 2026-11-01..2027-03-31 TDB (JD 2461345.5..2461495.5), 151 days inclusive, committed at `6cc5d9b`.
- Format, cadences, frame (ICRF/J2000), time scale (TDB), source (NASA/JPL Horizons API) and units are unchanged.

## Provenance of this run

- Generator commit (clean tree, the fetchers at their User-Agent change): `1116cb1ddcaa69b3f00110ef9e195f73b488a8c8` (`1116cb1`).
- Host: HUD (Windows 11, win32 x64, 10.0.26300). Node: v26.7.0 (CI runs 24; see STATUS).
- Retrieved: first request saved 2026-12-17T03:35:33.992Z, last 2026-12-17T03:36:18.518Z (`fetchedAtUtc` in the intermediates).
- User-Agent sent on every request: `aster-mission-planner (+https://github.com/hudsonclavin-cloud/asteroid-mining-planner)` (no email address). Requests were made one after another (no concurrency).

## Commands (run from the repo root, in this order, one at a time)

```text
node tools/slice2-research/fetch-horizons.mjs 2026-12-15 2027-05-14
node tools/slice6-research/fetch-horizons.mjs 2026-12-15 2027-05-14
node tools/slice3-research/fetch-horizons.mjs 2026-12-15 2027-05-14
node tools/slice3-research/fetch-horizons.mjs 2026-12-15 2027-05-14 --io-extension
node tools/slice4-research/fetch-horizons.mjs 2026-12-15 2027-05-14
node tools/slice4-research/fetch-horizons.mjs 2026-12-15 2027-05-14 --mimas-extension
node tools/slice4-research/fetch-horizons.mjs 2026-12-15 2027-05-14 --enceladus-extension
node tools/slice4-research/fetch-horizons.mjs 2026-12-15 2027-05-14 --tethys-extension

node tools/slice2-research/build-fixture.mjs src/v2/data/horizons-inner-system-rolling.json tools/slice2-research/data/2026-12-15_2027-05-14
node tools/slice6-research/build-mars-system-fixture.mjs src/v2/data/horizons-mars-system-rolling.json tools/slice6-research/data/2026-12-15_2027-05-14
node tools/slice3-research/build-jupiter-system-fixture.mjs src/v2/data/horizons-jupiter-system-rolling.json tools/slice3-research/data/2026-12-15_2027-05-14
node tools/slice4-research/build-saturn-system-fixture.mjs src/v2/data/horizons-saturn-system-rolling.json tools/slice4-research/data/2026-12-15_2027-05-14
```

Before the fetches, one reachability request (Earth, 2026-12-15..2026-12-16, 1 d, with the User-Agent above) returned
HTTP 200, no API error, signature version 1.2, and two samples (JD 2461389.5 and 2461390.5).
Request URL: https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=399&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2026-12-16&STEP_SIZE=%271+d%27

## Intermediates

Intermediates are not committed; re-run with the commands above. They total 113030853 bytes across 97 files and are
excluded because of their size. The fetchers write a parsed JSON document per request (sample
list plus request params), not the raw HTTP body, so the SHA-256 values below are those
intermediate files as written on 2026-12-16 (local) / 2026-12-17 (UTC). A re-fetch writes a new `fetchedAtUtc`, so the
intermediate hashes will differ even when the samples are identical. After the build the
intermediate directories were moved out of the working tree (to `%TEMP%\s21-sky-roll\intermediates`), because
`tools/slice*-research/data/` is not gitignored.

All 97 requests returned the expected number of rows ((END - START) / step + 1), uniform spacing,
and first/last JD 2461389.5/2461539.5. No request was chunked or truncated.

### slice2 (inner system)

| File | STEP_SIZE | Rows (got/expected) | JD first..last | Cadence | Bytes | SHA-256 | Check |
|---|---|---|---|---|---:|---|---|
| daily-earth.json | 1d | 151/151 | 2461389.5..2461539.5 | uniform=true | 52786 | 8bfd7d84ef3c8848f516c408ea980794763197477cdad4b858cb8144cf538239 | OK |
| daily-mars.json | 1d | 151/151 | 2461389.5..2461539.5 | uniform=true | 52729 | 56faf648673c7e09fab994dfad361171fbe0b44705751ccda594e35d9c25e2b3 | OK |
| daily-mercury.json | 1d | 151/151 | 2461389.5..2461539.5 | uniform=true | 52588 | fe5aaa6b332f208e50283629ec84f1b8968632d5896622aa056e40ff4b93cb3b | OK |
| daily-moon.json | 1d | 151/151 | 2461389.5..2461539.5 | uniform=true | 53054 | 46f78927ed24744c6ffe5fb34c157c94da4fb187fdeb416f5f04c65e1b5c7b86 | OK |
| daily-sun.json | 1d | 151/151 | 2461389.5..2461539.5 | uniform=true | 53928 | e50f7c4466853cd6c4db11cecfbc2733fb4f6226ffa60b18cd1f16762e05315f | OK |
| daily-venus.json | 1d | 151/151 | 2461389.5..2461539.5 | uniform=true | 52675 | 2586fed1e90040add193b96cd1df4986c75d0a399fbe30e80773c021d849e27f | OK |
| truth-earth.json | 6h | 601/601 | 2461389.5..2461539.5 | uniform=true | 208340 | 0f30b6a522897f5ca7c089cb3d761ae7c9816d21f1b849f35206a3df76d3ff55 | OK |
| truth-mars.json | 6h | 601/601 | 2461389.5..2461539.5 | uniform=true | 208122 | 3d775c1195c7e1b39aee2826becc313b38ffa3cc155e6c424cf938d76bc8a45e | OK |
| truth-mercury.json | 6h | 601/601 | 2461389.5..2461539.5 | uniform=true | 207562 | 2af438f718e5c62d499e917d828fe799774737f745d86fc4b3a61e576ed8b8a6 | OK |
| truth-moon.json | 6h | 601/601 | 2461389.5..2461539.5 | uniform=true | 209393 | 61b4acec883608e7cb0a2c78f453b8e7c8bb9ba7dc41c5d6d7f6ad712633ca56 | OK |
| truth-sun.json | 6h | 601/601 | 2461389.5..2461539.5 | uniform=true | 212899 | dd8b3adca0ca5ba68e9de0a02e5c7a98c82f24c39d2ffe9170e5deeb2f982d98 | OK |
| truth-venus.json | 6h | 601/601 | 2461389.5..2461539.5 | uniform=true | 207928 | 34838be53f7b593673e007adbf805250035bce5b9eb4a220c12abecaa976682e | OK |

Request URLs (no secrets; the API takes none):

- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=10&CENTER=%40ssb&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=1d
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=10&CENTER=%40ssb&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=6h
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=199&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=1d
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=199&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=6h
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=299&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=1d
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=299&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=6h
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=399&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=1d
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=399&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=6h
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=301&CENTER=500%40399&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=1d
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=301&CENTER=500%40399&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=6h
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=499&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=1d
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=499&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=6h

### slice6 (Mars system)

| File | STEP_SIZE | Rows (got/expected) | JD first..last | Cadence | Bytes | SHA-256 | Check |
|---|---|---|---|---|---:|---|---|
| deimos-15m.json | ''15 m'' | 14401/14401 | 2461389.5..2461539.5 | uniform=true | 5084682 | d83c84b6c8b9369265704c4cfa72497b37c006bc0adcf0bd647515455e6a9073 | OK |
| deimos-1h.json | ''1 h'' | 3601/3601 | 2461389.5..2461539.5 | uniform=true | 1269523 | 08a29b4f4f77f7b19b2c83dc0f0a4dc5c508323af5e799744207292f01a5b396 | OK |
| deimos-30m.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2540457 | 11cddb87df98b01f00bb981186b07c7512f7a319c37c0a2401e141eda042f12b | OK |
| mars-1d.json | ''1 d'' | 151/151 | 2461389.5..2461539.5 | uniform=true | 52758 | 5899bbf98decfa42ed62548854f681edba149d3ca8019f8b6582e73231492d86 | OK |
| phobos-15m.json | ''15 m'' | 14401/14401 | 2461389.5..2461539.5 | uniform=true | 5070550 | 78b965528f7367fdf0a8ec27f02053905a85ec1c27a57d91b1e2132e3b7457ba | OK |
| phobos-1h.json | ''1 h'' | 3601/3601 | 2461389.5..2461539.5 | uniform=true | 1265917 | cd4f1dd15c22399ccb9a3dc5525941e69fab38ee5d99c4a7e55d431b6fc9b3ba | OK |
| phobos-30m.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2533352 | 9d1d7d50eb5987568c95e2c84fa70e5d562b26da87e87658e5c02e0f013c2d2b | OK |
| phobos-5m.json | ''5 m'' | 43201/43201 | 2461389.5..2461539.5 | uniform=true | 15257107 | bf171b6ca0544d3692379294d1cf09c0fb4e1e781e723d86fd2a9f756e4c8c68 | OK |

Request URLs (no secrets; the API takes none):

- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=499&CENTER=500%4010&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+d%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=401&CENTER=500%40499&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%275+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=401&CENTER=500%40499&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2715+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=401&CENTER=500%40499&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=401&CENTER=500%40499&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=402&CENTER=500%40499&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2715+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=402&CENTER=500%40499&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=402&CENTER=500%40499&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+h%27

### slice3 (Jupiter system, including --io-extension)

| File | STEP_SIZE | Rows (got/expected) | JD first..last | Cadence | Bytes | SHA-256 | Check |
|---|---|---|---|---|---:|---|---|
| 12h-callisto.json | ''12 h'' | 301/301 | 2461389.5..2461539.5 | uniform=true | 104057 | 9aa255dce4e7891c9118cf0d080dec4597cf877139221a618e207782f6cbd27c | OK |
| 12h-europa.json | ''12 h'' | 301/301 | 2461389.5..2461539.5 | uniform=true | 104033 | bae06393202ef609df73106f23070264e71256043e144926f9f9314cd3a43188 | OK |
| 12h-ganymede.json | ''12 h'' | 301/301 | 2461389.5..2461539.5 | uniform=true | 104014 | 3dabe86ddced81ad651dbf4218cbff7921e5d46b7a2677b4b2bc759769f68e74 | OK |
| 12h-io.json | ''12 h'' | 301/301 | 2461389.5..2461539.5 | uniform=true | 104043 | 39e3c92f7c3aba840443394753d6dacb3f82a829b0af7b3a36b97ae9bb88de3a | OK |
| 12h-jupiter.json | ''12 h'' | 301/301 | 2461389.5..2461539.5 | uniform=true | 104192 | e36d276158d5df7ea2ca0ec4e6f0bde0518df2e099aefea24becd14855b5299f | OK |
| 1h-io.json | ''1 h'' | 3601/3601 | 2461389.5..2461539.5 | uniform=true | 1261558 | 1057ff803c1a3e3f221f2fec6986a9e616d45a6685205be795faeb234daea848 | OK |
| 30m-io.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2524436 | f5f476b4cdd975babb9ea2dd15e63b904de934a4a94f66e3a62d268194509ecc | OK |
| 3h-callisto.json | ''3 h'' | 1201/1201 | 2461389.5..2461539.5 | uniform=true | 415813 | 781268c0863fdd2fd1b1c46d19e796a0d0e51ee80ccdb2bcdd74de5567a05c37 | OK |
| 3h-europa.json | ''3 h'' | 1201/1201 | 2461389.5..2461539.5 | uniform=true | 415626 | ec0fb64090ea62210ecf87f543f6113ddf449bb063159904b610144f1e81130e | OK |
| 3h-ganymede.json | ''3 h'' | 1201/1201 | 2461389.5..2461539.5 | uniform=true | 415603 | bd59b34d660c00aa4bff2f2bdaa3ee8ea37b3489067180e2d3cfaef7be52c10d | OK |
| 3h-io.json | ''3 h'' | 1201/1201 | 2461389.5..2461539.5 | uniform=true | 415586 | 87100d848c6be6b5a6a5edb386d2aad87042af7d7faa9d59476b25ecf76789c0 | OK |
| 3h-jupiter.json | ''3 h'' | 1201/1201 | 2461389.5..2461539.5 | uniform=true | 416378 | d9f0621b533a3f2810e11bf0bbfc010ac91b6ebd61e8e948c77f80a47439334a | OK |
| 6h-callisto.json | ''6 h'' | 601/601 | 2461389.5..2461539.5 | uniform=true | 207775 | 357590dfd82acd2f049b9caf0259b2c2841fc6f11378d5f106123984411a99cd | OK |
| 6h-europa.json | ''6 h'' | 601/601 | 2461389.5..2461539.5 | uniform=true | 207684 | 9be67087d8f9cbecd6be9d6e2dc7c29f4dac941e48dac716ab91f3c95960b9d2 | OK |
| 6h-ganymede.json | ''6 h'' | 601/601 | 2461389.5..2461539.5 | uniform=true | 207671 | 161bd198188eeb191aba91956177a2478b17920e3eefc4fad3d383287ff1e347 | OK |
| 6h-io.json | ''6 h'' | 601/601 | 2461389.5..2461539.5 | uniform=true | 207684 | a5841829368bc80e6209af0c968ecd25deeb77a0260b92cb0d0b6f439ea85a14 | OK |
| 6h-jupiter.json | ''6 h'' | 601/601 | 2461389.5..2461539.5 | uniform=true | 208056 | bf2916a31f43ea109adb6f737dd3fc9b1170fef48a02d6699381e19e2b6f731a | OK |
| daily-callisto.json | ''1 d'' | 151/151 | 2461389.5..2461539.5 | uniform=true | 52649 | 714535be25c4e9d09b95113f887b80278f2c8e158a111e39b7e55e7697432133 | OK |
| daily-europa.json | ''1 d'' | 151/151 | 2461389.5..2461539.5 | uniform=true | 52650 | 2f02714d0391bc589b5e6436815435cbe3be87c51925de56718a064d8074ceb9 | OK |
| daily-ganymede.json | ''1 d'' | 151/151 | 2461389.5..2461539.5 | uniform=true | 52644 | 7004d260ea7b0981559b81763804be45c14f19a60ce1ca2a5127e813681b264a | OK |
| daily-io.json | ''1 d'' | 151/151 | 2461389.5..2461539.5 | uniform=true | 52651 | 528c18e7c6986ced4e6f88c9ecf9d0707ecd05fa0585829b6b0471f5f11bbfea | OK |
| daily-jupiter.json | ''1 d'' | 151/151 | 2461389.5..2461539.5 | uniform=true | 52721 | 0713bfca2222943aa10214719fe66a4d7091d13d6dca0533b2539a70c8f17651 | OK |
| truth-15m-io.json | ''15 m'' | 14401/14401 | 2461389.5..2461539.5 | uniform=true | 5052797 | 902bd12553be54b2bff0160752a5ad056847261ebf3c8e3661409faa0cf6fd89 | OK |
| truth-callisto.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2525952 | 5251982e2f666db75b761ca5b575a885bc5cc559d558f9eacefd665b66a188fd | OK |
| truth-europa.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2524689 | d044d0e8bf10c076a152e389070e03a21800e2d79a5bcf114b91827ac89f73ac | OK |
| truth-ganymede.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2524887 | b968e0b03db91de740aef0ae3c8063ad903caf307e9e80025abdc4abfd4eee5a | OK |
| truth-io.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2524438 | 21cd78ad606a0888db23e10dc1629da3f6094ad0004ec2e8dc82ec25f62e306d | OK |
| truth-jupiter.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2529366 | 622585c3ac06b931ed3bf0a6f8ae45f6ad4b2ee42a9d146787ab220bc3633052 | OK |

Request URLs (no secrets; the API takes none):

- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=599&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+d%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=599&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2712+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=599&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%276+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=599&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%273+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=599&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=501&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+d%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=501&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2712+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=501&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%276+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=501&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%273+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=501&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=502&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+d%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=502&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2712+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=502&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%276+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=502&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%273+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=502&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=503&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+d%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=503&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2712+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=503&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%276+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=503&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%273+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=503&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=504&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+d%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=504&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2712+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=504&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%276+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=504&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%273+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=504&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=501&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=501&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=501&CENTER=500%40599&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2715+m%27

### slice4 (Saturn system, including the mimas, enceladus and tethys extensions)

| File | STEP_SIZE | Rows (got/expected) | JD first..last | Cadence | Bytes | SHA-256 | Check |
|---|---|---|---|---|---:|---|---|
| 12h-dione.json | ''12 h'' | 301/301 | 2461389.5..2461539.5 | uniform=true | 104217 | b2c00e89c1d3acff4cb849d896c5ad00810e0105d935b8fc349c8d56fd0a789c | OK |
| 12h-enceladus.json | ''12 h'' | 301/301 | 2461389.5..2461539.5 | uniform=true | 104144 | 48d4bdb43c95ea3030108f0551b5032f402485869c76fd8fe97a965b245c1a33 | OK |
| 12h-iapetus.json | ''12 h'' | 301/301 | 2461389.5..2461539.5 | uniform=true | 104407 | 6508832649a1eaabd964a79bdb8beb80bba83d843f71b5f3728b4fbb5923e79c | OK |
| 12h-mimas.json | ''12 h'' | 301/301 | 2461389.5..2461539.5 | uniform=true | 104098 | b14bc600d77ee6782143512a930532dd639975f18e07d99c1573ef38a87cc28a | OK |
| 12h-rhea.json | ''12 h'' | 301/301 | 2461389.5..2461539.5 | uniform=true | 104346 | 18a36e4f62f380301b6ff1f1b87a4bb1350fbd77e9cc38631f77988580f59a20 | OK |
| 12h-saturn.json | ''12 h'' | 301/301 | 2461389.5..2461539.5 | uniform=true | 103311 | c9ba0638311e75c6de6a52289d6604970a92a6bed17e9dd65391410084d32038 | OK |
| 12h-tethys.json | ''12 h'' | 301/301 | 2461389.5..2461539.5 | uniform=true | 104165 | 1df6075ae3de2e4fce28a850d459a7d5fbe182e356e50ec0c1e1f2044f28d67e | OK |
| 12h-titan.json | ''12 h'' | 301/301 | 2461389.5..2461539.5 | uniform=true | 104358 | e448786279f6139e5054915ef576eeb0feba5c5d247efa8663db0ccd9fc14133 | OK |
| 1h-enceladus.json | ''1 h'' | 3601/3601 | 2461389.5..2461539.5 | uniform=true | 1263138 | 6a5e97ad2b930a689db0d56e2459600442c551b640be8b8fb829afb93e502523 | OK |
| 1h-mimas.json | ''1 h'' | 3601/3601 | 2461389.5..2461539.5 | uniform=true | 1262561 | 7b138fbc3a29aa323e52d857a62cbfd42537544a5a9a0a10d7d0f9cb78b5e37f | OK |
| 1h-tethys.json | ''1 h'' | 3601/3601 | 2461389.5..2461539.5 | uniform=true | 1263602 | 1732e46d737441bbcbcee58a589bd6e6ef2c8092516db24f5d47d7082908bf49 | OK |
| 30m-enceladus.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2527697 | 728075cd33d7d6beb551dd615a54505f67ebcfcd4ad4677e7ccc0b907f5af59d | OK |
| 30m-mimas.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2526634 | 1b84341aa2ce4f757ba6c4991fc11b71696a5af8aa78aec43ab8705b1980084e | OK |
| 30m-tethys.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2528532 | f838410f43798f07d0992184837734f7688d571d2b538c85e94051d1cb8f82ed | OK |
| 3h-dione.json | ''3 h'' | 1201/1201 | 2461389.5..2461539.5 | uniform=true | 416376 | 0ecc954726ad9e78e01984b303a1cdeb0e17ebcef2fc1de8aa86c157b8b8be58 | OK |
| 3h-enceladus.json | ''3 h'' | 1201/1201 | 2461389.5..2461539.5 | uniform=true | 416029 | 07c20260a1f419eddeebdca3898d0939f5b4d123341f9a693fb90a993634b0c2 | OK |
| 3h-iapetus.json | ''3 h'' | 1201/1201 | 2461389.5..2461539.5 | uniform=true | 417181 | f17422454de90581f848d42650430bdd46b998ef5400e9b150d3a8daf58a9791 | OK |
| 3h-mimas.json | ''3 h'' | 1201/1201 | 2461389.5..2461539.5 | uniform=true | 415892 | 0ce1f7371f59301ca44e9aa1f3a2c0c8d80c1ac666cdcc8d2dc77112ae5eb768 | OK |
| 3h-rhea.json | ''3 h'' | 1201/1201 | 2461389.5..2461539.5 | uniform=true | 416800 | 0dad2b15a06a8007567b2f461394f5f792d65ca7d9ae0cc6016148456ef34e0d | OK |
| 3h-saturn.json | ''3 h'' | 1201/1201 | 2461389.5..2461539.5 | uniform=true | 412813 | 0501e7cf1c00c7ce0c74e1d01453862ba2f4c1f4b06845b53e1a2c5fdb7eb2ba | OK |
| 3h-tethys.json | ''3 h'' | 1201/1201 | 2461389.5..2461539.5 | uniform=true | 416230 | 48c650f9ae6ffab6a65634deb31e0027f968f6bb71140c1348ff2b024415a86f | OK |
| 3h-titan.json | ''3 h'' | 1201/1201 | 2461389.5..2461539.5 | uniform=true | 416980 | 02822803c7380f96ffe155b2611dc8b8eb94bb61504bc8860fac5c208c8a139f | OK |
| 6h-dione.json | ''6 h'' | 601/601 | 2461389.5..2461539.5 | uniform=true | 208073 | 2c508cd8a23208cecb62a39b5b86c42e4f16a0c4f6464892c885cd3bf4684fad | OK |
| 6h-enceladus.json | ''6 h'' | 601/601 | 2461389.5..2461539.5 | uniform=true | 207902 | 0a1a27f064e61cf65dcbc91b4194718c26b84177385e4e00cee216e36420a793 | OK |
| 6h-iapetus.json | ''6 h'' | 601/601 | 2461389.5..2461539.5 | uniform=true | 208447 | 8642ee5a848eb5fe8329545629e0ffd01305781014165726a793f68fb8395885 | OK |
| 6h-mimas.json | ''6 h'' | 601/601 | 2461389.5..2461539.5 | uniform=true | 207804 | 3390b590c3e1786d76734ba11771d901dff94d861332bc923cf5584ae11a09ad | OK |
| 6h-rhea.json | ''6 h'' | 601/601 | 2461389.5..2461539.5 | uniform=true | 208299 | 2a18f5f980400fd30492deda3d2e7254205c595543b130417f62e0184e5bee63 | OK |
| 6h-saturn.json | ''6 h'' | 601/601 | 2461389.5..2461539.5 | uniform=true | 206251 | 81523ab7cdb052cd2811d5d12f3f4b0825c58c874e935c6e3f820cd0f33d7c52 | OK |
| 6h-tethys.json | ''6 h'' | 601/601 | 2461389.5..2461539.5 | uniform=true | 207981 | 458654f242b93586df939a6a69cd71984ec90c644f1c9886138af438481a9589 | OK |
| 6h-titan.json | ''6 h'' | 601/601 | 2461389.5..2461539.5 | uniform=true | 208376 | 030057d3c047487f2648f75a0b179581cb818a54074ca3aabec926e5895d9ce3 | OK |
| daily-dione.json | ''1 d'' | 151/151 | 2461389.5..2461539.5 | uniform=true | 52741 | 5f42baae0c483941c0930e742992591d332fb15f3def724d32227c532382823f | OK |
| daily-enceladus.json | ''1 d'' | 151/151 | 2461389.5..2461539.5 | uniform=true | 52706 | 676164eb581c8b40341edd4186a603f0e2c21718b8ebe7e08701a93e49d1ad56 | OK |
| daily-iapetus.json | ''1 d'' | 151/151 | 2461389.5..2461539.5 | uniform=true | 52840 | 81e7e5b1ca77c6421158a712577881ac63af9699a82645e99b39c6d4734bea66 | OK |
| daily-mimas.json | ''1 d'' | 151/151 | 2461389.5..2461539.5 | uniform=true | 52692 | d9ded34e66b54c79df8c5b90931c9c3f8709a5b4d7a7d280e77e9debb1e2d49e | OK |
| daily-rhea.json | ''1 d'' | 151/151 | 2461389.5..2461539.5 | uniform=true | 52805 | 3f790d5db7858633105db739f8ab35ccc33c171e98b2742f45477846c11ffa97 | OK |
| daily-saturn.json | ''1 d'' | 151/151 | 2461389.5..2461539.5 | uniform=true | 52281 | c6270f6038dd8f617d29a31c3a8ffbf3cea6f186259983a367190b628a44cf6c | OK |
| daily-tethys.json | ''1 d'' | 151/151 | 2461389.5..2461539.5 | uniform=true | 52708 | d61b9dfd7ad30b18bcfe4fee064dc5eddc61642d775aa5bd43b30b1c8c009e0c | OK |
| daily-titan.json | ''1 d'' | 151/151 | 2461389.5..2461539.5 | uniform=true | 52808 | 5781383da6e1933d815c3701619c5238acff6a72235f1d6a811b9e2ac4676661 | OK |
| truth-15m-enceladus.json | ''15 m'' | 14401/14401 | 2461389.5..2461539.5 | uniform=true | 5059271 | 503ce72e435c8f9a26bcbe8c54c36b5c598b5f9f45fb23c8028f8d92ab3e3916 | OK |
| truth-15m-mimas.json | ''15 m'' | 14401/14401 | 2461389.5..2461539.5 | uniform=true | 5057129 | 576e85dd0fa8aed81b1dacc9a203c30701a89a16f20eb4fc7fabec25c59fea06 | OK |
| truth-15m-tethys.json | ''15 m'' | 14401/14401 | 2461389.5..2461539.5 | uniform=true | 5061043 | 7c3c07adb4aa8b60a91ca43cde0e3015018f2d69f740b32c24640b8554718533 | OK |
| truth-dione.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2529264 | d9c8b94e29c679cbe3c7d43f0a627095f23694c045beadaada8e1032084e28c4 | OK |
| truth-enceladus.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2527699 | fd141a816e56b11dd56a4bd444730d3b88fd6f447772829925dd9c20276f515d | OK |
| truth-iapetus.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2533892 | f229f1321cb2b8f7110b0501f5307a9dd33764e16f09e2ec9d3ce9a8d093b9b3 | OK |
| truth-mimas.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2526636 | d90f9dcf3c24f54cc0e937e40420580416af70203fbb46c77fd04a997d1cdc42 | OK |
| truth-rhea.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2532038 | c31031edf545fcb6e0b69e5b300dfbb97a400dc13bb233069532f3d4080e4cf2 | OK |
| truth-saturn.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2508124 | ea5eb15a396bcbeb9adf6c0ff42904e2236eec5d640cef56d1f6345dd9883bb2 | OK |
| truth-tethys.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2528534 | 0f33ca968d8d88b91daa8a4359ec212306fbf4e714a54ad7444e50a4e566c0a6 | OK |
| truth-titan.json | ''30 m'' | 7201/7201 | 2461389.5..2461539.5 | uniform=true | 2532995 | a3f447af5ba6a01474ebcad512fe86a47ed58e1415cc57bf68a9680154e42eb6 | OK |

Request URLs (no secrets; the API takes none):

- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=699&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+d%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=699&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2712+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=699&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%276+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=699&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%273+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=699&CENTER=%40sun&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=606&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+d%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=606&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2712+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=606&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%276+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=606&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%273+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=606&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=605&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+d%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=605&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2712+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=605&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%276+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=605&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%273+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=605&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=608&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+d%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=608&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2712+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=608&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%276+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=608&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%273+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=608&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=603&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+d%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=603&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2712+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=603&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%276+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=603&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%273+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=603&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=604&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+d%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=604&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2712+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=604&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%276+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=604&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%273+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=604&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=601&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+d%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=601&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2712+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=601&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%276+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=601&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%273+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=601&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=602&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+d%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=602&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2712+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=602&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%276+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=602&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%273+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=602&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=601&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=601&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=601&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2715+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=602&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=602&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=602&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2715+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=603&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%271+h%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=603&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2730+m%27
- https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=603&CENTER=500%40699&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2026-12-15&STOP_TIME=2027-05-14&STEP_SIZE=%2715+m%27

## Fixtures: old (`6cc5d9b`) and new

| Fixture | Old bytes | Old SHA-256 | New bytes | New SHA-256 |
|---|---:|---|---:|---|
| `src/v2/data/horizons-inner-system-rolling.json` | 200060 | `686aa629b7ab62b5b5db5fd04cbb25d2019897bb72d32f3164729b43db5c63a8` | 200148 | `f57a5eafbb9219173c034a2330f28f2800ca0a6f9bd950b88fe9c902c6b49905` |
| `src/v2/data/horizons-jupiter-system-rolling.json` | 1295812 | `31793c57a1d8ebcba91d2dfbb2719123cde251c55da18adfed2cee55962448b2` | 1295839 | `3ade6834008bcaa934ec4dea9aabab6fa15bfee0bf53e5faccfdd1fa7b079c21` |
| `src/v2/data/horizons-mars-system-rolling.json` | 2463346 | `406534ce0c09b8c8e28440a66233e01e7bfb2ac13f68601ce5b8533ffc65d174` | 2463348 | `41a3fe3ddfdc285761cd6acf0eb776e56fce0b2c5f1b6a40c28761cf0acba271` |
| `src/v2/data/horizons-saturn-system-rolling.json` | 3074744 | `679aa36e6493536665fd835e979d98e974895a5067cbb68472493270aabc3b81` | 3074678 | `e037412cc071be94eb26b11327014f4b286d02cf176380aacc305b04514c921c` |
| Combined | 7033962 | | 7034013 | |

Per-series check of the new fixtures against the old ones (rows, cadence in minutes, endpoints, key set;
size ratio is new / old, the window length being unchanged):

```text
inner-system 200060 -> 200148 sha f57a5eafbb9219173c034a2330f28f2800ca0a6f9bd950b88fe9c902c6b49905 old 686aa629b7ab62b5b5db5fd04cbb25d2019897bb72d32f3164729b43db5c63a8 ratio 1.0004
  sun: 151 -> 151 rows (exp 151), step 1440 min (old 1440), 2461389.5..2461539.5 OK
  mercury: 151 -> 151 rows (exp 151), step 1440 min (old 1440), 2461389.5..2461539.5 OK
  venus: 151 -> 151 rows (exp 151), step 1440 min (old 1440), 2461389.5..2461539.5 OK
  earth: 151 -> 151 rows (exp 151), step 1440 min (old 1440), 2461389.5..2461539.5 OK
  moon: 151 -> 151 rows (exp 151), step 1440 min (old 1440), 2461389.5..2461539.5 OK
  mars: 151 -> 151 rows (exp 151), step 1440 min (old 1440), 2461389.5..2461539.5 OK
  top keys source,frame,timeScale,units,targets | old source,frame,timeScale,units,targets
jupiter-system 1295812 -> 1295839 sha 3ade6834008bcaa934ec4dea9aabab6fa15bfee0bf53e5faccfdd1fa7b079c21 old 31793c57a1d8ebcba91d2dfbb2719123cde251c55da18adfed2cee55962448b2 ratio 1.0000
  jupiter: 151 -> 151 rows (exp 151), step 1440 min (old 1440), 2461389.5..2461539.5 OK
  io: 3601 -> 3601 rows (exp 3601), step 60 min (old 60), 2461389.5..2461539.5 OK
  europa: 1201 -> 1201 rows (exp 1201), step 180 min (old 180), 2461389.5..2461539.5 OK
  ganymede: 601 -> 601 rows (exp 601), step 360 min (old 360), 2461389.5..2461539.5 OK
  callisto: 301 -> 301 rows (exp 301), step 720 min (old 720), 2461389.5..2461539.5 OK
  top keys source,frame,timeScale,units,targets | old source,frame,timeScale,units,targets
mars-system 2463346 -> 2463348 sha 41a3fe3ddfdc285761cd6acf0eb776e56fce0b2c5f1b6a40c28761cf0acba271 old 406534ce0c09b8c8e28440a66233e01e7bfb2ac13f68601ce5b8533ffc65d174 ratio 1.0000
  mars: 151 -> 151 rows (exp 151), step 1440 min (old 1440), 2461389.5..2461539.5 OK
  phobos: 7201 -> 7201 rows (exp 7201), step 30 min (old 30), 2461389.5..2461539.5 OK
  deimos: 3601 -> 3601 rows (exp 3601), step 60 min (old 60), 2461389.5..2461539.5 OK
  top keys source,frame,timeScale,units,targets | old source,frame,timeScale,units,targets
saturn-system 3074744 -> 3074678 sha e037412cc071be94eb26b11327014f4b286d02cf176380aacc305b04514c921c old 679aa36e6493536665fd835e979d98e974895a5067cbb68472493270aabc3b81 ratio 1.0000
  saturn: 151 -> 151 rows (exp 151), step 1440 min (old 1440), 2461389.5..2461539.5 OK
  titan: 301 -> 301 rows (exp 301), step 720 min (old 720), 2461389.5..2461539.5 OK
  rhea: 1201 -> 1201 rows (exp 1201), step 180 min (old 180), 2461389.5..2461539.5 OK
  iapetus: 151 -> 151 rows (exp 151), step 1440 min (old 1440), 2461389.5..2461539.5 OK
  tethys: 3601 -> 3601 rows (exp 3601), step 60 min (old 60), 2461389.5..2461539.5 OK
  dione: 1201 -> 1201 rows (exp 1201), step 180 min (old 180), 2461389.5..2461539.5 OK
  mimas: 3601 -> 3601 rows (exp 3601), step 60 min (old 60), 2461389.5..2461539.5 OK
  enceladus: 3601 -> 3601 rows (exp 3601), step 60 min (old 60), 2461389.5..2461539.5 OK
  top keys source,frame,timeScale,units,targets | old source,frame,timeScale,units,targets
RESULT: all OK
```

## Test pins updated with the data

`tests/v2-ephemeris-hud.test.mjs`: coverage start `2026-11-01` -> `2026-12-15` (1 literal),
coverage end `2027-03-31` -> `2027-05-14` (8 literals, on 6 lines). No other assertion changed. The `*-90d` fixtures under
`tests/fixtures/v2/` were not touched.

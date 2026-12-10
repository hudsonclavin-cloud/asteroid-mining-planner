# W3 - Horizons positions to 2060 for ten bodies (Slice 21)

LEADS-grade until Nova reviews. Nothing here is a ruling. No fixture, test, code or founding doc was touched.
Tags: [measured] = run here, [read] = read in a file or page (cited), [inferred] = reasoning.
Run: 2026-12-10, 04:21Z to 04:46Z, Node v26.7.0. Worktree `C:\Users\hudso\aster-night-1210`, branch `research/s21-night-1210`.
Every request, its UTC time, status, bytes and sha256 is in `MANIFEST.md` (and `manifest-rows.jsonl`). Raw bodies are in `C:\Users\hudso\s21-night-store\W3\raw\` (outside the repo).
Scripts: `fetch.mjs` (requests), `analyze.mjs` (all numbers below; its output is `analysis.json`), `mkmanifest.mjs`.
Parser: the regexes of `parseSamples` in `tools/slice10-research/extend-horizons-fixture.mjs:61-97`, copied verbatim, so each value is `Number(<text>)` exactly as the committed generator reads it [measured].

## 1. Result in brief

| Question | Answer |
|---|---|
| OQ-21-2: one request for Earth 2026-01-01 to 2060-12-31? | Yes. HTTP 200, 12,784 rows, 2,767,877 bytes, no error text [measured]. |
| Does any body refuse any part of the span in yearly chunks? | No. 350 of 350 chunk requests returned HTTP 200 with no `error` field, including Uranus and Neptune [measured]. |
| Overlap 2026-2040, six bodies, vs committed fixture | 32,874 of 32,874 records identical (5,479 per body); 0 differing; largest difference 0 for every body [measured]. |
| Row accounting and seams | Every chunk has the expected row count; spacing is exactly 1 day everywhere; 0 gaps at the 34 year joins of any body [measured]. |
| Bytes | See section 5. Earth-only 2026-2060 in fixture format: 2.78 MB raw, 0.80 MB gzip. Ten bodies 2026-2060: 27.9 MB raw, 7.80 MB gzip. |

## 2. OQ-21-2: Earth, one request, then yearly chunks

Single request (id `earth_single_2026-2060`): `COMMAND=399, CENTER=@sun`, `START_TIME=2026-01-01`, `STOP_TIME=2060-12-31`, `STEP_SIZE=1d`, the committed fetcher's other parameters. 2026-12-10T04:21:04.6Z, HTTP 200, 2,767,877 bytes, sha256 `4faa3c3889c587aea62e8a4c78f6d1c1d64c14e7c7d1877e7afd2049ad04724e`, `signature.version` 1.2, 12,784 rows parsed (first `2461041.5` = 2026-Jan-01, last `2473824.5` = 2060-Dec-31), no error text [measured]. 12,784 equals the number of days in the span (35 years including 9 leap days: 2028, 2032, ..., 2060) [inferred, arithmetic].

The PREPACK's recorded limit was only "up to 10,000 discrete output times" for TLIST (`PREPACK.md` section 4, quoting the API page) [read]. A 1-day-step range request of 12,784 rows is above 10,000 and was accepted, so that limit does not apply to START/STOP/STEP requests (at least up to this size) [measured]. I did not probe larger requests.

Chunked: every body, every year 2026..2060, `START_TIME=<y>-01-01`, `STOP_TIME=<y>-12-31` (350 requests). No refusal, no HTTP error, no JSON `error`. The Earth single-request rows and the Earth chunk rows are value-identical: 12,784 rows each, 0 differing values out of 89,488, max difference 0 [measured]. Per-chunk detail (rows, expected rows, first/last JD, bytes, gzip bytes, sha256) is in `analysis.json` under `chunks`.

Provenance lines in the response headers (target / centre `{source: ...}`), identical for all 35 chunks of each body [measured]:

| body | target source | centre source |
|---|---|---|
| Sun, Mercury, Venus, Earth, Moon | DE441 | DE441 |
| Mars | mar099 | DE441 |
| Saturn | sat441l | DE441 |
| Jupiter | jup365_merged | jup365_merged |
| Uranus | ura184_merged | ura184_merged |
| Neptune | nep098_merged | nep098_merged |

So the four new outer planets (and already-fixtured Mars) are served from planet-system kernels, not plain DE441. That is Horizons' own choice for COMMAND 599/699/799/899 with centre `@sun`; I did not compare against barycentre targets (5, 6, 7, 8) [measured for the header text; the consequence is not evaluated].

## 3. OQ-21-3 and Slice 20's N5 headline: overlap, bit-identity

Method: for each of Sun, Mercury, Venus, Earth, Moon, Mars, every record of my yearly chunks for 2026-01-01..2040-12-31 (5,479 records per body) compared with `targets.<body>.records` in `src/v2/data/horizons-inner-solar-system-2026-2040.json` (5,479 per body), position `[0]` = JD and all six state values compared with `===` after the repo parser's `Number()` conversion [measured]. The centres I requested were read from the fixture first (sun `@ssb`; mercury, venus, earth, mars `@sun`; moon `500@399`) [measured].

| body | records pulled | records in fixture | identical | differing | JD differing | largest position diff | largest velocity diff |
|---|---:|---:|---:|---:|---:|---:|---:|
| sun | 5,479 | 5,479 | 5,479 | 0 | 0 | 0 km | 0 km/s |
| mercury | 5,479 | 5,479 | 5,479 | 0 | 0 | 0 km | 0 km/s |
| venus | 5,479 | 5,479 | 5,479 | 0 | 0 | 0 km | 0 km/s |
| earth | 5,479 | 5,479 | 5,479 | 0 | 0 | 0 km | 0 km/s |
| moon | 5,479 | 5,479 | 5,479 | 0 | 0 | 0 km | 0 km/s |
| mars | 5,479 | 5,479 | 5,479 | 0 | 0 | 0 km | 0 km/s |

`overlap.csv` has the same counts by body and year (90 rows).

Stronger check [measured]: I re-serialised my six-body 2026-2040 records with the generator's exact layout (header keys `source, frame, timeScale, units, targets`; per target `targetId, center, origin, records`; `JSON.stringify(x, null, 2)` plus a trailing newline). The result is **byte-identical to the committed file**: 7,214,102 bytes, sha256 `b278dd5567f30266593c49bf4fef203e7570d3613187fd112dc7015109a39c15` on both sides. That is also the `horizonsFixtureSha256` recorded in `tools/slice17-research/data/s17-cache-live-structure.json:56` [read]. Consequence for OQ-21-3: regeneration of 2026-2040 today is reproducible to the byte, so an extension can be append-only and only `horizonsFixtureSha256` moves [inferred from the measurement; the fixture was generated months ago, so JPL's published ephemeris for this span has not changed in that time].

Slice 20's N5 headline was "a 366-day overlap was bit-identical" (`SLICE_20_FOUNDING.md:440` per the PREPACK [read]); this run covers the full 5,479 days for six bodies by a different code path (fresh pull, my own analysis script) with the same result.

Side note [read]: the generator writes its output to `tests/fixtures/v2/horizons-inner-solar-system-2026-2040.json.new` (`extend-horizons-fixture.mjs:7-12`), but the committed fixture lives at `src/v2/data/`. The generator's output path is stale relative to the repository; I did not use it.

## 4. Seam and row accounting

Rows [measured]: every one of the 350 chunks has rows = (STOP - START) days + 1: 365 for non-leap years and 366 for 2028, 2032, 2036, 2040, 2044, 2048, 2052, 2056, 2060. Each body totals 12,784 rows with first JD 2461041.5 and last JD 2473824.5. Spacing between consecutive records is exactly 1.0 days (maximum deviation 0 over all 10 bodies, including across year joins). No gaps at any join (0 of 340 seams). All responses carry `signature.version` 1.2.

Seam continuity: the PREPACK's metric `|delta r| / (mean speed x 86,400 s)` (`PREPACK.md` section 4). I define mean speed as the average of the two end records' speed magnitudes (the PREPACK does not say which two). For each body at each of the 34 joins, plus the same ratio for every ordinary day-to-day step of the same body for comparison [measured]:

| body | seam ratio min | seam ratio max | ordinary-step min | ordinary-step max | seam inside ordinary range? |
|---|---:|---:|---:|---:|---|
| sun | 0.9999991 | 1.0000008 | 0.9999984 | 1.0000012 | yes |
| mercury | 0.9997559 | 0.9997921 | 0.9997559 | 0.9997929 | yes |
| venus | 0.9999674 | 0.9999674 | 0.9999674 | 0.9999674 | yes |
| earth | 0.9999861 | 0.9999892 | 0.9999856 | 0.9999897 | yes |
| moon | 0.9975602 | 0.9980226 | 0.9975600 | 0.9980269 | yes |
| mars | 0.9999964 | 0.9999965 | 0.9999964 | 0.9999965 | yes |
| jupiter | 0.9999465 | 1.0000550 | 0.9999420 | 1.0000582 | yes |
| saturn | 0.9999968 | 1.0000031 | 0.9999957 | 1.0000041 | yes |
| uranus | 0.9999936 | 1.0000053 | 0.9999917 | 1.0000084 | yes |
| neptune | 0.9999874 | 1.0000118 | 0.9999871 | 1.0000128 | yes |

Reading: a year join is indistinguishable from any ordinary day step, for all ten bodies. The ratio is below 1 for bodies on curved paths (chord shorter than arc); the Moon is lowest because its geocentric orbit curves most per day, as the PREPACK also found. All 340 values are in `seams.csv`. The 2040-12-31 / 2041-01-01 join (fixture end to new data) is one of the 34 per body; e.g. Earth 0.999989, Mars 0.999996, Venus 0.999967, Mercury 0.999771, Moon 0.997872 [measured].

Difference from the PREPACK's printed values (Earth 1.000028, Venus 1.000065, Mars 1.000008, Mercury 1.000300, Moon 1.00501 for the same join) [read]: my numbers differ in the fifth decimal for planets and the Moon is 0.9979 vs 1.00501. The cause is almost certainly the definition of "mean speed" (the PREPACK may have used one end's speed, or a different mean) rather than the data, since the joined records are the same records (the 2041-01-01 row) [inferred]. This is a question for Nova (Q2) because the PREPACK's metric text is ambiguous.

## 5. OQ-21-1 and OQ-21-4 inputs

### 5a. Bytes per body-year, whole span, raw and gzip

gzip = Node `zlib.gzipSync` default level. Two formats: (A) the Horizons JSON response as received; (B) the repo's fixture format (`JSON.stringify(..., null, 2)`, one number per line, as the committed file is) [measured].

(A) Horizons response, per body, 35 years (2026-2060):

| body | raw total | raw per body-year (min..max) | gzip total (sum of 35 gzipped chunks) |
|---|---:|---|---:|
| sun | 2,969,104 | 84,776..84,992 | 921,816 |
| mercury | 2,970,364 | 84,812..85,028 | 993,652 |
| venus | 2,969,979 | 84,801..85,017 | 989,158 |
| earth | 2,989,999 | 85,373..85,589 | 986,270 |
| moon | 2,978,869 | 85,055..85,271 | 1,005,298 |
| mars | 2,973,829 | 84,911..85,127 | 964,971 |
| jupiter | 2,972,534 | 84,874..85,090 | 925,486 |
| saturn | 2,971,274 | 84,838..85,054 | 904,559 |
| uranus | 2,971,274 | 84,838..85,054 | 881,600 |
| neptune | 2,971,204 | 84,836..85,052 | 868,947 |

(Uranus and Saturn happen to have the same byte totals; their hashes and gzip sizes differ, so they are different data of identical text width.)

(B) Fixture format, one body alone over 2026-2060 (target block plus its records, whole file with header), raw / gzip:

| body | raw | gzip | raw per body-year |
|---|---:|---:|---:|
| sun | 2,891,419 | 783,743 | 82,612 |
| mercury | 2,782,332 | 804,952 | 79,495 |
| venus | 2,778,869 | 805,422 | 79,396 |
| earth | 2,779,647 | 798,998 | 79,419 |
| moon | 2,819,198 | 807,007 | 80,549 |
| mars | 2,780,046 | 794,616 | 79,430 |
| jupiter | 2,781,771 | 772,529 | 79,479 |
| saturn | 2,778,021 | 758,191 | 79,372 |
| uranus | 2,793,870 | 745,188 | 79,825 |
| neptune | 2,757,148 | 730,193 | 78,776 |

Whole files, fixture format:

| content | raw bytes | gzip bytes |
|---|---:|---:|
| committed today: six bodies 2026-2040 | 7,214,102 | 2,054,801 |
| Earth only 2026-2040 | 1,191,421 | 342,632 |
| Earth only 2026-2060 | 2,779,647 | 798,998 |
| six bodies 2026-2060 | 16,830,511 | 4,792,746 |
| ten bodies 2026-2060 (the lock: Sun, Moon, eight planets) | 27,940,521 | 7,797,868 |

Increments over today's fixture, 2041-2060 records only (what an append would add; headers excluded in effect by the generator layout, so +/- a few hundred bytes):

| scope | raw | gzip |
|---|---:|---:|
| Earth only | 1,588,555 | 456,853 |
| six current bodies | 9,617,372 | 2,739,628 |
| ten bodies, 2041-2060 only | 15,967,428 | 4,456,839 |

For the lock as written (ten bodies to 2060) the file grows from 7.21 MB to 27.94 MB raw (+20.73 MB, 3.9x), or from 2.05 MB to 7.80 MB gzip, in the current pretty-printed layout. A compact layout would be smaller; I did not test one (layout is Nova's call) [measured sizes; the comparison is arithmetic].

Context [read]: `SLICE_11_FOUNDING.md:169` measured the loader path at 224 ms for the 5,479-sample fixture (a 48x increase over the short fixture). Browser consumers fetch the whole file and ingest every target in it (see 5b), so a 3.9x larger file is expected to cost roughly 3.9x that on the same path (about 0.9 s) [inferred, not measured here].

### 5b. Who reads each of the six current bodies

Reading `src/v2/` and `mcp/src/` (grep plus reading each call site) [measured/read]:

| file:line | reads the long fixture | uses which body |
|---|---|---|
| `src/v2/app/porkchop/main.ts:95` (URL), `:330-340` (`loadLongWindowEarthSeries`) | yes | `.earth` only |
| `src/v2/app/compare/main.ts:129-131` (URL), `:1369-1384` | yes | `.earth` only (`horizonsStates.earth`, `:1383-1384`) |
| `src/v2/app/ui-overlay/overlay.ts:101` (URL), `:136-144` | yes | `.earth` only |
| `src/v2/app/porkchop-smoke/main.ts:23` (URL), `:39-50` | yes | `.earth` only |
| `mcp/src/tools/compute-shared.ts:35` (path), `:68-70` | yes | `.earth` only (`states.earth`) |
| `src/v2/boundary/horizons.ts:396-402` (`ingestSlice2Fixture`) | the shared ingest all five above call | requires the six keys sun, mercury, venus, earth, moon, mars, then calls `ingestHorizonsFixture` (`:378-394`), which loops over **every** target in the file (`:387`) |

Nothing in `src/v2/` or `mcp/src/` reads `.sun`, `.mercury`, `.venus`, `.moon` or `.mars` of this long fixture: they are parsed and thrown away today [measured by grep for `.sun/.mercury/.venus/.moon/.mars` near fixture use in the five consumer files; no hits]. Two consequences for Nova: (1) extending only Earth would not change any consumer's behaviour; (2) adding targets to this file would make all five consumers parse them (ingest has no filter) unless the ingest changes, and `ingestSlice2Fixture` rejects a file lacking any of the six.

Other readers outside `src/v2/` and `mcp/src/` (context only): the cache generator `tools/build/precompute-lambert-screen.mjs:91-92,165-188` (ingest, `.earth` only; also hashes the file bytes for `horizonsFixtureSha256` at `:182`), 7 test files under `src/v2/porkchop/*.test.mjs` and 7 under `tests/` (all `.earth` except `tests/v2-screen-cache-provenance.test.mjs`, which hashes the file, and two that use no body key), and several `tools/slice*-research` scripts. `src/v2/app/solar-system/loader.ts:12` and `runtime.ts` read the separate rolling fixture `horizons-inner-system-rolling.json` (the Sun/inner-planet display path), not the long one, and `inner-solar-system/loader.ts` and `boundary/slice2-inner-system.ts:9` read `tests/fixtures/v2/horizons-inner-system-90d.json` (read, not run).

Hard-coded span: `PORKCHOP_DEPARTURE_END_UTC = '2040-01-01'` at `src/v2/porkchop/grid-span.ts:7`, imported at `src/v2/app/compare/main.ts:125,155`, `porkchop/main.ts:66,217,226`, `porkchop-smoke/main.ts:7,67`, `ui-overlay/overlay.ts:8,162` and `catalog-list/honesty-disclosure.ts:16,34`. No `5479` literal appears in `src/v2` or `mcp/src` `.ts` code [measured by grep].

## 6. Questions for Nova

1. Q1: The four new outer planets come from planet-system kernels (jup365_merged, ura184_merged, nep098_merged) with centre `@sun`, and Mars/Saturn already (or newly) from mar099 / sat441l. Is `@sun` with body-centre COMMAND 599-899 the intended target (vs. the system barycentres 5-8)? Not measured here.
2. Q2: The PREPACK's seam-continuity metric does not define "mean speed". My definition (mean of the two end speeds) gives different fifth-decimal values from the PREPACK's printed ones; do you want a fixed definition written into the build dispatch?
3. Q3: Should ingest keep requiring exactly the six keys and ingest every target (so all five browser/MCP consumers parse all ten bodies), or load only the bodies each consumer needs?
4. Q4: Layout: stay with the pretty-printed one-number-per-line JSON (27.9 MB raw for ten bodies), or a compact layout? The byte-identity of today's file depends on the current layout.
5. Q5: Single 35-year request vs yearly chunks for the generator: both work today (single 2.77 MB for Earth). Chunking for politeness, a single request for simplicity, or one per body? Neither was tested for larger bodies in one request (I tested Earth only).
6. Q6: `extend-horizons-fixture.mjs:7-12` writes to `tests/fixtures/v2/...json.new`, but the fixture lives under `src/v2/data/`. Does the extension dispatch fix the generator's output path and body list (it lists six; the lock needs ten)?

## 7. Surprising things

- A fresh pull reproduced the committed 7,214,102-byte fixture to the byte (sha256 `b278dd55...`), not merely to the value.
- Horizons accepted a single 12,784-row request, above the 10,000 limit the API page states for TLIST.
- Nothing in `src/v2/` or `mcp/src/` consumes any body of the long fixture except Earth.
- `ingestSlice2Fixture` ingests every target in the file, so extra bodies would be parsed by every consumer.
- The generator's output path points at `tests/fixtures/...` although the fixture lives at `src/v2/data/`.

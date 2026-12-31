# WS2. Position data to 2060: chunks, loader, and an independent error check

Run `xmas-1225`, dispatch `S21-XMAS-BURN-2026-12-25-A`. Base `125cdc51395ac2b161da9423b30d9b26ec13ec4a` (origin/main). Host `vm`, Linux 6.18.44, 4 cores, Node v22.24.0, Chromium 159.0.8154.112 (SwiftShader). Every timing in this report is CLOUD-RELATIVE. Labels: [Measured] with its file, [Likely], [Speculative].

## Status

1. Stream: complete. Four items parked for a ruling (`../PARKED.md`, P-WS2-1 to P-WS2-4). Nothing in the product changed on the run branch.
2. Step 1: 10 of 10 bodies stay under 0.5 km at every interval midpoint from 2026 to 2060 (217,311 midpoints; worst Uranus 0.386 km, Moon 0.319 km). Same pass and fail per body as the earlier headline. [Measured] `midpoint-errors.tsv`
3. Step 1, added: velocity error peaks away from the midpoint and was measured there: at most 22.7 mm/s (Moon), 3.6 mm/s for Earth. No invariant sets a bar for it. [Measured] `offmid-errors.tsv`
4. Step 2: the best of four encodings is Float64 columns, delta then byte-shuffle: 10.43 MB raw, 6.87 MB gzip, 6.67 MB brotli for all ten bodies, against 26.79 / 12.21 / 9.62 MB as JSON. All six fixture bodies decode bit-identical to the committed fixture (sha256 `b278dd55…9c15`). [Measured] `chunk-totals.tsv`, `fixture-identity.tsv`
5. Steps 3 and 4: the 3D page downloads 155.0 MB of files today, 127.7 MB of it the catalog and the tier table fetched twice. Position data is 7.2 MB of the porkchop page's 71.3 MB. [Measured] `page-payload.tsv`, `double-fetch.tsv`
6. Step 5: loader patch set of four patches. 3D page 155.0 to 84.4 MB, porkchop 71.3 to 64.5 MB, no resource fetched twice, visible text and plot canvases identical to main on 7 pages. [Measured] `data/page-numbers/page-numbers.tsv`
7. Step 7: 11 new tests; both test files fail on unmodified main; 17 of 17 mutants killed. [Measured] `data/tests/`
8. Verify: before 174 files, 748 tests, 0 failed. After the four patches: 176 files, 759 tests, 0 failed (2 files and 11 tests added). [Measured] `data/tests/verify-before-after.txt`
9. The first patch set broke one existing test file (its fetch stub refused the new chunk URLs). The test was right; its stub now serves the committed chunk files; no assertion changed. Five existing test files are touched this way.
10. Step 6: no date past 2045-12-28 can be selected or viewed today. Eleven places listed for the day data reaches 2060; six copy tokens, no sentence written. [Measured] `disclosure-inventory.tsv`, `token-widths.tsv`
11. Step 8: audit map of 16 rows, each with its invariant. Three leads: the Sun is drawn up to 1.8 solar radii from where the planets place it; the offset 69.184 s is written as a literal in seven places; the 3D page's lookup gets 100 to 900 times slower on a 2060-long series. [Measured] `audit-map.tsv`
12. JPL requests sent by WS2: 236 (1 format probe, 112 grid, 112 midpoints, 1 control, 10 off-midpoint). Run total so far 238 of 1,000.

## The assumption this stream tested and found weak

The lock reads as if data to 2060 carries the pages to 2060. Three measured facts say it does not, on its own:

- The 3D page's range is the overlap of all 21 series it draws, and 13 of them are moons that exist only as 150-day files. Ten bodies to 2060 leave that page at 150 days (P-WS2-3). [Measured] `src/v2/app/solar-system/runtime.ts:902-907`
- The product has no Uranus and no Neptune (P-WS2-1). [Measured] `src/v2/core/constants/bodies.ts`
- The tier table and the drift measurement stop in 2045: the last close approach in the table is 2045-06-06, the last truth sample 2045-12-28. Past that date the page has nothing measured to say (step 6).

## 1. The error check, by a second route

**How the earlier runs measured it** (read from `tools/slice21-research/longrun-1219/WS1/REPORT.md`; the Night A evidence is on `research/s21-night-1224`, which is absent, so its route is known only from the dispatch's one line). The 2026-12-19 run pulled each of the ten bodies at a 1 h step for three one-year windows (2027, 2043, 2059: 30 requests). For a candidate step of k hours it kept every k-th sample as a node, held out the 1 h samples between nodes, and compared each with the value of `interpolateBodyState` (compiled from `src/v2/core/interpolators/hermite.ts`) from its two bracketing nodes, taking times from the sample index. Its result: every body under 0.5 km at the LOCK-5 steps, Earth 0.099 km, Moon 0.317 km.

**This run's route.** Different samples: the full stored grid 2026-01-01 to 2060-12-31 TDB at the LOCK-5 steps (112 requests, JSON layout), and separately the state at every interval midpoint of that grid (112 requests, CSV layout, a second parser). Different code path: the grid goes through the product's own loader (`ingestHorizonsTarget` in `src/v2/boundary/horizons.ts`) and the product's bisection lookup (`interpolateIndexedBodyStateSeries` in `src/v2/porkchop/earth-index.ts`), both imported from a tsc build of `src/v2` at 125cdc5 (`data/checks/COMPILED-FROM.json`), with times taken from the Julian dates. It is a census, not a sample: every midpoint of 35 years, so lunar perigee, Mercury's perihelion and every phase of Jupiter's wobble are in it.

| Body | Step | Midpoints | p50 km | p95 km | Max km | Over 0.5 km | Over 1 km | Worst at (TDB) |
|---|---|---|---|---|---|---|---|---|
| Sun | 1 d | 12,783 | 0.0000008 | 0.0000033 | 0.0000039 | 0 | 0 | 2058-11-22 |
| Mercury | 6 h | 51,132 | 0.0156 | 0.0763 | 0.0784 | 0 | 0 | 2060-02-05 |
| Venus | 1 d | 12,783 | 0.172 | 0.182 | 0.182 | 0 | 0 | 2033-10-01 |
| Earth | 1 d | 12,783 | 0.048 | 0.082 | 0.100 | 0 | 0 | 2030-12-24 |
| Moon | 12 h | 25,566 | 0.174 | 0.291 | 0.319 | 0 | 0 | 2052-12-06 |
| Mars | 1 d | 12,783 | 0.0043 | 0.0087 | 0.0093 | 0 | 0 | 2050-09-07 |
| Jupiter | 6 h | 51,132 | 0.0311 | 0.0343 | 0.0349 | 0 | 0 | 2046-12-18 |
| Saturn | 1 d | 12,783 | 0.101 | 0.177 | 0.233 | 0 | 0 | 2032-10-08 |
| Uranus | 1 d | 12,783 | 0.256 | 0.353 | 0.386 | 0 | 0 | 2058-10-09 |
| Neptune | 1 d | 12,783 | 0.256 | 0.312 | 0.323 | 0 | 0 | 2059-02-07 |

[Measured] `midpoint-errors.tsv`, by span in `midpoint-errors-by-span.tsv`, by year in `midpoint-errors-by-year.tsv`.

- **Agreement with the earlier headline:** the same pass at 0.5 km for all ten. The census is a little worse than the three-window sample, as it should be (Uranus 0.386 against 0.377; Moon 0.319 against 0.317; Earth 0.100 against 0.099), and 198,696 of the midpoints lie outside the earlier windows with 0 over 0.5 km.
- **Margin:** the smallest is Uranus, 0.114 km under the 0.5 km line (23%). The Moon has 0.181 km.
- **Each product body also meets its own, older bar** (`src/v2/core/constants/bodies.ts:95-160`): Mars 0.0093 km against 0.05 km and the Sun 0.0000039 km against 0.00002 km are the two bars tighter than LOCK-5's.
- **Hardest geometry** (`midpoint-errors-geometry.tsv`): Mercury's worst tenth is the tenth nearest the Sun (46.0 to 46.9 million km: max 0.078 km, against 0.003 km for the farthest tenth). The Moon's worst tenth is the tenth nearest Earth (356,437 to 364,068 km: max 0.319 km, against 0.122 km). Jupiter's error is flat with distance (0.031 to 0.035 km everywhere), the size a 6 h step gives for the roughly 20 km, 1.77-day motion of Jupiter's centre caused by Io [Likely: 20 km x (2 pi x 6 h / 42.5 h)^4 / 384 = 0.032 km].
- **Controls in the same run:** known-good: 366 Earth node epochs asked again in the CSV layout equal the grid digit for digit and interpolate with error 0. Known-bad: with every second node removed, Mercury (12 h) reaches 1.254 km with 8,653 of 25,566 points over 0.5 km, and the Moon (24 h) 5.09 km. The lookup refuses a time one second outside the data on both sides.

**Where the midpoint is not the worst place: velocity.** A cubic Hermite's position error peaks at the middle of an interval, and its velocity error is smallest there. Ten more requests asked for one year per body (that body's worst year) at 0.211 of each interval:

| Body | Position error there, as a share of the midpoint error (0.444 expected) | Worst velocity error mm/s | The midpoint census would have said mm/s |
|---|---|---|---|
| Sun | 0.444 | 0.00014 | 0.0000015 |
| Mercury | 0.444 | 11.2 | 0.035 |
| Venus | 0.444 | 6.5 | 0.012 |
| Earth | 0.444 | 3.57 | 0.056 |
| Moon | 0.444 | 22.7 | 0.28 |
| Mars | 0.470 | 0.34 | 0.023 |
| Jupiter | 0.446 | 5.0 | 0.35 |
| Saturn | 0.427 | 8.3 | 2.0 |
| Uranus | 0.456 | 14.1 | 2.6 |
| Neptune | 0.451 | 11.9 | 2.3 |

[Measured] `offmid-errors.tsv`. Two things follow. The position ratio matches the fourth-derivative formula, so the midpoint really is where position error peaks: the census did not miss a worse place. And velocity error is real but small: Earth's 3.6 mm/s changes a departure C3 of 25 km²/s² by about 0.00004 km²/s² [Likely: 2 x 5 km/s x 3.6e-6 km/s]. No invariant states a velocity bar; if one is wanted it has to be written.

**Limits.** Horizons is both the grid and the truth: this measures interpolation error against Horizons, not Horizons against the sky. The off-midpoint check covers one year per body, not 35. Raw JPL bodies (236 files) live in the cloud store, which ends with the container; committed are the manifests with each body's sha256 and the sha256 of its data block (`pull-manifest.tsv`, `midpoint-manifest.tsv`, `offmid-manifest.tsv`) and the parsed values themselves (`data/grid-chunks`, `data/midpoint-truth`, `data/offmid-truth`, 21.2 MB, `data/SHA256SUMS.tsv`). Both checks reproduce their tables byte for byte from the committed files alone (`--committed`, see `../RUNBOOK.md`).

The date column of `midpoint-errors.tsv` was reformatted after the first run so that the table can be rebuilt without the raw responses; the numbers are the same, and the first table is kept as `data/checks/midpoint-errors-before-format-change.tsv`.

**Deviation.** The dispatch names the 2026-12-19 scripts for a fresh pull. Its fetcher has that run's store path and manifest name fixed in the file and a User-Agent without the version, so its rules were copied into `scripts/fetcher.mjs` (one request at a time, 1.1 s apart, LOCK-12 User-Agent with the version, 60 s back-off and one retry, raw body stored before parsing, a ceiling) and the pull was written anew. All 236 requests returned 200 on the first attempt.

## 2. Chunk layout and encodings

Layout: one file per body per span, spans 2026-2029, 2030-2039, 2040-2049, 2050-2060 (LOCK-7: by body and decade); neighbouring files both hold the node they share. 10 bodies x 4 spans = 40 chunks.

| Encoding | Raw bytes | gzip -9 | brotli 11 | Decode, Earth 2030-2039 | Decode, Mercury 2030-2039 |
|---|---|---|---|---|---|
| E1. Today's JSON shape | 26,788,874 | 12,211,019 | 9,624,294 | 1.83 ms | 9.87 ms |
| E2. Float64, row after row | 10,434,128 | 10,048,886 | 8,576,979 | 0.19 ms | 0.79 ms |
| E3. Float64, by column, bytes shuffled | 10,434,128 | 7,850,733 | 7,601,407 | 0.43 ms | 2.58 ms |
| E4. E3 after integer differencing | 10,434,128 | 6,866,840 | 6,668,106 | 0.81 ms | 2.83 ms |

[Measured] `chunk-totals.tsv` (per body), `chunk-sizes.tsv` (per chunk, with gunzip and brotli times). Every one of the 160 files decodes back to exactly the values that went in.

- **Why a fourth encoding.** Plain Float64 barely compresses (4%): the eight bytes of neighbouring values differ in their low bytes, and gzip sees noise. E3 moves the same bytes so that all first bytes sit together, then all second bytes; E4 first replaces each value's 64-bit pattern by its difference from the one before. Both are exact, integer-only and need no library. E4 gives the smallest file under every compression, and the smallest raw file ties with E2.
- **Per body, E4:** Earth 613,904 raw / 432,509 gzip / 420,464 brotli for all four spans. Mercury 2,454,656 / 1,664,853 / 1,612,569. Moon 1,227,488 / 977,690 / 955,738. Jupiter 2,454,656 / 1,464,431 / 1,418,795.
- **Identity with the committed fixture.** `src/v2/data/horizons-inner-solar-system-2026-2040.json`: 7,214,102 bytes, sha256 `b278dd5567f30266593c49bf4fef203e7570d3613187fd112dc7015109a39c15`. For the Sun, Venus, Earth and Mars, 5,479 of 5,479 fixture records are in the chunks bit for bit, in all four encodings. The same holds for Mercury and the Moon, whose finer grids contain every daily fixture record unchanged. [Measured] `fixture-identity.tsv`
- **What a visitor actually downloads is not settled** (P-WS2-4). [Likely] the host compresses `.json` and not `.bin`. Then E4 costs its raw bytes (Earth 613,904) and JSON its gzip bytes (Earth 736,065): binary still wins, by 17% instead of 41%. One command on the laptop settles it.
- **A cost of decade boundaries.** The pages that read Earth for 2026-01-01 to 2040-12-31 need three Earth chunks, the third (175,424 bytes) for one year of it. A boundary at the fixture's end would save that file. LOCK-7 says decades; this is only its price.

## 3. What each page reads and downloads

From the code, confirmed by a request log on built pages (server access log plus the browser's request events, cache disabled, 15 s settle, page load only). File bytes are bytes on disk; the gzip column is `gzip -6` of the same files, an estimate of the transfer where the host compresses.

| Page | Reads today | File bytes today | gzip est. today | File bytes, prototype | gzip est., prototype |
|---|---|---|---|---|---|
| 3D page | 21 bodies for 150 days (four rolling files, 7.0 MB); and for the mission overlay, Earth 2026-2040 out of the six-body file | 155,012,326 | 27,753,100 | 84,379,827 | 16,664,663 |
| Porkchop | Earth only, 2026-2040, 5,479 daily samples; the other five bodies of the file are dropped | 71,255,657 | 11,456,965 | 64,473,155 | 9,703,080 |
| Compare, two bodies | Earth only, 2026-2040 | 79,271,936 | 12,549,685 | 72,489,440 | 10,795,754 |
| Compare, empty | nothing | 126,245 | 47,283 | 132,185 | 49,211 |
| About | nothing | 44,103 | 17,064 | 44,387 | 17,175 |
| Catalog | not a page: a panel of the 3D page (`src/v2/app/ui-overlay/overlay.ts:12`); its requests are the second catalog fetch and the second tier fetch of section 4 | | | | |

[Measured] `page-payload.tsv`, per file in `page-payload-files.tsv`, logs in `data/request-logs/`. `v2/`, `v2/earth-moon/`, `v2/inner-solar-system/` and the site root redirect to the 3D page and cost the same plus the redirecting page.

- **Position data is the small part.** On the porkchop page it is 7,214,102 of 71,255,657 bytes (10%); as Earth chunks it is 425,666 bytes (three chunks and the manifest). The catalog (52,969,826 bytes, 8,116,234 gzip) and the tier table (10,880,177, 1,218,368 gzip) are 90% of that page and are untouched by LOCK-7.
- **Which bodies and years, from the code:** porkchop `src/v2/app/porkchop/main.ts:578-589`, Compare `src/v2/app/compare/main.ts:1508-1525`, overlay `src/v2/app/ui-overlay/overlay.ts:100-146`, smoke page `src/v2/app/porkchop-smoke/main.ts:23`: all four keep `.earth` of the six-body file and use nothing else. 3D scene: `src/v2/app/solar-system/loader.ts:11-58`.
- **No request to any other host** on these pages, main and prototype (the log records them; a control request to a reserved `.invalid` name was recorded). The legacy page was loaded once on main and asked Google Fonts and the worker's `/api/prices`; neither is a JPL route, the sandbox refused the worker, and the page was left out of every later run.

## 4. The double fetch

| Resource | Requests per load of the 3D page | First caller | Second caller | Cause |
|---|---|---|---|---|
| `nea-catalog-slice9` (52,969,826 bytes) | 2 | `src/v2/app/solar-system/runtime.ts:882` | `src/v2/app/ui-overlay/overlay.ts:122` | `loadSlice9NeaCatalogFixture()` fetches on every call (`src/v2/boundary/slice9-nea-catalog.ts:488-489`) |
| `tier-sizing-per-body.json` (10,880,177 bytes) | 2 | `src/v2/app/solar-system/runtime.ts:884` | `src/v2/app/catalog-list/panel.ts:89` (module level) | `loadTierAssignments()` fetches on every call (`src/v2/boundary/tier-assignments.ts:56-58`) |

[Measured] `double-fetch.tsv`. On the porkchop and Compare pages each is fetched once. Both calls start before either answer arrives, so the browser's cache cannot help even when it is on. Cost: 63,850,003 file bytes per load of the 3D page (9.3 MB if gzipped). With patch 0001: one request each.

## 5. The loader prototype

Built in `<store>/tw/ws2-loader` (six commits on 125cdc5, each through the repository hook); it leaves the clone only as `patches/0001` to `0004` (`patches/INDEX.tsv`). No protected path is touched.

- **0001, one fetch per resource:** `loadOnce(key, load)` keeps one in-flight or finished load per URL; a failed load is forgotten so the next call tries again; the cache is tied to the `fetch` in use, so a test that swaps `fetch` starts clean.
- **0002, the chunk loader:** `ephemerisSpansForRange` refuses a range outside the data before any fetch, with a reason (`unknown-body`, `before-data`, `after-data`, `empty-range`) and the data's bounds; the bounds come from the manifest, not from a constant. Only the spans a range overlaps are fetched, each file once. A chunk that disagrees with its manifest entry, or two chunks that disagree at their shared node, is an error, never a shorter series. States are made by the product's existing `ingestHorizonsTarget`, so units and frames follow the existing path.
- **0003, data:** chunks for the Sun, Venus, Earth and Mars, 2026 to 2060 (2.4 MB), written by the generator of 0002 from a clean committed tree (`PROVENANCE.json` in the patch).
- **0004, pages:** the porkchop page, Compare, the mission overlay and the smoke page read Earth through the loader. The six-body file is no longer shipped by the build; it stays in the repository as the fixture the identity test reads.

**Refusal component.** The pages' existing refusal for "past the Earth data" is the return-cell status `earth-span`, counted in `return-cell-counts.ts` and worded by D-30 and E-10 (`src/v2/porkchop/grid-compute.ts:483-488`, `return-leg-copy.ts:211`, `sample-return-copy.ts:46`). It reads its bound from the last sample of the loaded series (`porkchop/main.ts:663`, `compare/main.ts:1618`), so with data to 2060 it moves by itself. The prototype adds no wording.

**What the prototype does not do.** The 3D scene still loads its four rolling files (P-WS2-3). Mercury, the Moon, Jupiter, Saturn, Uranus and Neptune chunks are research data only (`data/grid-chunks`), not in the product patch: the lock lands the split before the refinement, and two of them are not product bodies (P-WS2-1). The 3D page's own time clamp is unchanged (P-WS2-2). The pages still ask for Earth 2026-2040 only; nothing yet asks for 2041-2060 (that is WS3's control).

**Numbers unchanged.** Seven pages read at a fixed clock (visible text and a hash of each plot canvas): main against main again, 7 of 7 same (known-good); main against the prototype, 7 of 7 same (10,058 characters and 245 numbers on the default porkchop page); main against a build whose Earth series stops a year early, 3 pages stop with an error and one differs (known-bad). [Measured] `data/page-numbers/page-numbers.tsv`. One stopwatch line ("N ms of solver time") is masked. The 3D page's WebGL canvas hash is not evidence (it reads blank through this route); its text is. The golden-numbers tests are part of `npm run verify`, below.

**A defect the known-bad build exposed (lead for WS3).** When the Earth series ends where the grid ends, the page does not refuse: it stops with an uncaught `AssertError: INV-008 … outside available sample range for body 'earth'`. The last departure column is UTC midnight, 69.184 s after the TDB midnight of the last node. With data to 2060-12-31 TDB this is exactly LOCK-6's "last valid departure date is 2060-12-30".

**Proof.** Fresh clone at 125cdc5, `git apply --check` and apply of 0001 to 0004 in order: all four ok. `npm run verify`: before 174 files, 748 tests, 0 failed (first proof clone, same commit); after 176 files, 759 tests, 0 failed (second proof clone, exit 0). [Measured] `data/tests/verify-before-after.txt`

**What went wrong on the way, stated plainly.** The first proof run failed: `tests/v2-compare-filter-truth.test.mjs` mounts the Compare page behind a fetch stub that refuses any URL it does not know, the page now asks for chunk files, and six mounted tests waited for rows that never came. The test was right about what it pins. Its two stubs gained the same route four other page tests already got in this patch set (serve the committed chunk file; refuse everything else as before); no assertion changed; 16 of 16 pass. The earlier targeted run had missed this file. Five existing test files are touched this way and listed in `patches/INDEX.tsv`. Whether a page test's stub may be extended like this is Hudson's call; the alternative is a stub helper owned by the tests.

## 6. Past 2045-12-28

**What the date is** (`src/v2/SLICE_18_FOUNDING.md` item C-7): the last sample of the JPL truth data that the drift measurement used (1,044 records per body ending JD 2468342.5), and the end of the window the close-approach scope was computed for. The field name says 2046-01-01; the data say 2045-12-28.

**Today nothing reaches it.** The latest porkchop arrival is 2040-01-01 plus 1,826.25 d = 2044-12-31; Earth data end 2040-12-31; the 3D page ends 2027-05-14. No product source file names 2045 or 2046. [Measured] The tier table has 12,502 close-approach entries, the last on 2045-06-06, none after JD 2468342.5.

**Once data reaches 2060** (`disclosure-inventory.tsv`, 11 rows): the porkchop cell readout and extremes, the hidden-cells notice, the return leg and sample-return total, Compare's best window and return-burn column, the mission overlay's porkchop, the URL (`from`, `to`), and for the 3D page only if the moons follow. The tier table itself is the eleventh: a close approach between 2045-12-28 and 2060 is in no row, so "supported through {date}" for an L1 body and "not measured" for an L2 body are silent about those years.

**Which existing component could carry it.** The support boundary: today a date per L1 body after which arrivals are "unsupported", with the "Hide unsupported windows" checkbox, the hidden-cells count and Compare's note under a best window. A second kind of boundary (the measurement horizon, one date for every body) fits the same component. On the 3D page: the coverage line of the time HUD.

**Tokens** (no sentence is written here; widths are of the existing element in that place at a 382 px viewport, `token-widths.tsv`):

| Token | Where | Plain meaning | Width at 382 px |
|---|---|---|---|
| `[[COPY-WS2-01]]` | porkchop tier card, every tier | arrivals after 2045-12-28 are past the last date at which screening error was measured or close approaches were tabulated; nothing is certified there | 314 px, 12 px type, about 43 to 50 characters a line |
| `[[COPY-WS2-02]]` | porkchop hidden-cells notice | the count of cells hidden because they arrive after 2045-12-28 (the encounter wording does not fit) | 308 px, 12 px, about 28 characters a line as laid out today |
| `[[COPY-WS2-03]]` | porkchop mission card, sample-return lines | the note under a total whose return leg runs past 2045-12-28 | not measured: the card did not appear after a page load and one click on the plot |
| `[[COPY-WS2-04]]` | Compare, note under a best window; tier cell | the window arrives after 2045-12-28; kept in the list, not certified | note: 81 px, 11 px, about 13 characters a line (today's note takes 18 lines there); tier cell: 54 px |
| `[[COPY-WS2-05]]` | 3D page time HUD | asteroid positions on the shown date are propagated past the last measured date | 344 px, 12 px, about 26 characters a line |
| `[[COPY-WS2-06]]` | tier legend (catalog list) | the tier table covers close approaches to 2045-12-28 only | 208 px, 10 px, 43 characters on one line |

A side finding from the widths: at 382 px Compare's existing encounter note sits in an 81 px column and runs to 18 lines. [Measured] It is an existing layout fact, not changed here.

## 7. Tests and mutants

| Rule | Test | Fails first | Mutants killed |
|---|---|---|---|
| Four-body identity with the committed fixture | `v2-ephemeris-chunks` test 1 (records value for value; states `deepStrictEqual`) | file cannot build on main (module absent) | M7, M8, M9 |
| Refuse, do not clamp | tests 2 and 3 (after, before, empty, unknown body; a part-loaded series refuses outside its part; no chunk is fetched on a refusal) | as above | M1, M2, M12 |
| Only needed chunks fetched | tests 4 and 5 | as above | M3, M4 |
| One fetch per resource | test 6; `v2-resource-once` tests 1 to 4 | 4 of 4 fail on main (catalog fetched 3 times, tier table 3 times) | M5, M6, M13 to M17 |
| Damaged chunk is an error | test 7 | as above | M10, M11 |

[Measured] `data/tests/mutants-ws2.tsv` (rerun on the final head 4faf42e: control passes, 17 of 17 killed, clone clean afterwards), `data/tests/fail-first-*.txt`. Each mutant's rule and exact text are in `scripts/mutants-ws2.json`. For the chunk tests "fails first" is only "the module does not exist yet", which is weak; the mutants are the evidence that each assertion bites. All tests are behavioural: they call the loader with a recording source or mount nothing; none reads source text.

## 8. Audit map

`audit-map.tsv`, 16 rows: interpolation kind and order for position (A1) and velocity (A2); the two bracket searches (A3, A4); refusal outside the data in the lookup (A5) and in the loader (A6); frame axes (A7) and origins (A8); time scale and node epochs (A9); the 69.184 s offset (A10); Julian-date arithmetic (A11); unit conversions (A12); chunk boundaries (A13) and integrity (A14); the ephemeris version behind the numbers (A15); no JPL request at view time (A16). Each row names its file and line, its invariant, what this run checked, and the result.

Leads an auditor should not miss:

- **A8. The Sun's origin.** The Sun's series is relative to the solar-system barycentre and is labelled heliocentric; planets are relative to the Sun's centre. The 3D page therefore draws the Sun 93,279 to 1,254,533 km from the point the planets orbit (740,327 km, 1.06 solar radii, today; 1.8 radii at the end of 2060). [Measured] It is a documented choice of Slice 2 (`src/v2/boundary/slice2-fixture-spec.md:32`), LOCK-5 keeps the Sun's values, and no invariant covers it. Whether it is acceptable to 2060 is a ruling.
- **A10. 69.184 s in seven places.** One named constant and seven literals, including two in the MCP server. Correct today. Nothing ties them together.
- **A3. Lookup cost.** The 3D page's lookup walks the whole series twice per call: 0.5 microseconds at today's 151 nodes, 51 at 12,784 nodes, 458 at Mercury's 51,133. [Measured] `lookup-cost.tsv`. The prototype loader hands a page only the span it asked for, which keeps today's cost; a page that loads a whole 2060 series must use the bisection lookup that already exists.
- **A15. Byte identity depends on JPL.** Today's pull reproduces the fixture exactly (DE441, mar099). A monthly refresh (LOCK-12) will stop matching the day JPL replaces a solution. The identity test will then fail, correctly; the refresh job needs a stated rule for that day.
- **A14.** The manifest records each chunk's sha256; nothing verifies it at load or in a test yet.

## Parked (details in `../PARKED.md`)

- P-WS2-1: Uranus and Neptune are not product bodies. Ruling needed.
- P-WS2-2: does "never clamps" cover the 3D page's scrub and LIVE, which clamp today and say so. Ruling needed.
- P-WS2-3: the 3D page gains nothing from ten bodies to 2060 while its 13 moons stay at 150 days (moons to 2060 at today's cadences: 123.3 MB raw). Ruling needed.
- P-WS2-4: whether the host compresses `.bin`. One laptop command.

## What would change this conclusion

- **Step 1 (pass at 0.5 km).** Any body with a midpoint over 0.5 km. `node scripts/midpoint-check.mjs <compiled> --committed data` must print 0 in the over-0.5 column for all ten and reproduce the tables; a new pull that differs from `data/grid-chunks` (compare `sha256_data_block` in a new manifest with `pull-manifest.tsv`) would mean JPL changed a solution and the census must be rerun.
- **Encoding choice.** If `curl -sI -H "Accept-Encoding: br, gzip" <url of a .bin on the site>` shows a `content-encoding`, the gzip and brotli columns apply to binary too and E4's lead grows; if a later measurement shows E4's decode time matters on a phone (it is under 3 ms per chunk here), E2 is the fallback at the same raw size.
- **Payload.** If `node scripts/page-requests.mjs <built clone>` shows the catalog or tier table fetched more than once after patch 0001, the fix is incomplete. If the request log of a page shows a body's chunk it does not draw, the loader's range logic is wrong.
- **Numbers unchanged.** `node scripts/compare-page-numbers.mjs main.json proto.json` exiting non-zero, or any golden test failing in `npm run verify` after the patches.
- **Disclosure.** A regenerated tier table with a close approach after 2045-12-28 (`node -e` over `docs/tier-sizing-per-body.json`, counting entries with JD above 2468342.5) would move the horizon and change tokens 01 to 06.

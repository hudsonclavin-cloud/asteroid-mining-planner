# Slice 21 (Horizon) — pre-research pack

**LEADS-grade research.** Nothing here is a DEC, an OQ closure or a locked fact. Written read-only by the S20_BURN run
(dispatch COPY-VERSION `S20-BURN-2026-11-28-A`, task G21) on the laptop, base `d0f1fc8`. Every `path:line` below was read
from the tree at that commit. Probe raw bodies are in `C:\Users\hudso\s20-burn-store\probes\g21\` (not committed).

## 1. Scope (quoted from `strategy/ASTER_ROADMAP_2026-11.md` §2-§3)

**MISSING.** `strategy/ASTER_ROADMAP_2026-11.md` was not attached to the S20_BURN session and exists nowhere on the
laptop or in any git ref (see `tools/slice20-research/burn/LOG.md`, T1). No scope text is quoted from it.

Nearest committed statements of Slice 21's scope (these are Slice 20's hand-off, not the roadmap):

- `src/v2/SLICE_20_FOUNDING.md:24-25` — "Extending the Earth ephemeris past 2040-12-31: Slice 21 H0, which already owns
  fixture regeneration and `horizonsFixtureSha256` (DEC-20-3)."
- `src/v2/SLICE_20_FOUNDING.md:26` — "A catalog-wide return screening cache, and the catalog's supported-window filter: Slice 21 (DEC-20-6)."
- `src/v2/SLICE_20_FOUNDING.md:438-441` — "10. **Slice 21 charter.** … The Earth extension past 2040 is cheap: N5's 366-day overlap is bit-identical to Horizons."
- `src/v2/SLICE_20_FOUNDING.md:217-218` — "**OQ-20-3** — How far Slice 21 extends the Earth span: 2044-12-31, 2049-12-31 or 2052-01-01 (S20_01 R1), at daily cadence."

**Numbering warning.** `strategy/ASTER_ROADMAP_2026-08.md:95` calls Slice 21 "Planets & Sites" (Earth orientation, site markers,
Uranus/Neptune). That August plan is superseded; this pack follows the dispatch's G21 "Horizon" and `SLICE_20_FOUNDING.md`.

## 2. Code map (read from the code)

| What | File:line |
|---|---|
| Long-span Earth fixture (the thing to extend): 7,214,102 B, six targets (sun 10 @ssb; mercury 199, venus 299, earth 399, mars 499 @sun; moon 301 @500@399), 5,479 daily records each, JD 2461041.5 (2026-01-01) to 2466519.5 (2040-12-31), 7 columns `[jdTdb, x, y, z, vx, vy, vz]` in km and km/s, top-level keys `source, frame, timeScale, units, targets` | `src/v2/data/horizons-inner-solar-system-2026-2040.json` |
| The tool that built it (one request per body for the whole span; window, bodies, params, retry, write) | `tools/slice10-research/extend-horizons-fixture.mjs:15-18` (WINDOW 2026-01-01..2040-12-31), `:22-29` (BODIES), `:31-47` (params; `START_TIME/STOP_TIME/STEP_SIZE` at `:42-44`), `:52` (parseSamples), `:101-102` (sleep), `:105` (fetchWithRetry), `:111` (fetch), `:125` (backoff 500 ms x 2^(attempt-1)), `:134-150` (per-body loop), `:162` (write) |
| **Stale output path:** that tool still writes `tests/fixtures/v2/horizons-inner-solar-system-2026-2040.json.new` (`:8-13`), but the fixture moved to `src/v2/data/` at `197adfd` | same file `:8-13`; `git log --follow` shows `513f704` (created) then `197adfd` (moved) |
| Same request parameters, rolling windows | `tools/slice2-research/fetch-horizons.mjs:14` (WINDOW), `:27` (base URL), `:29` (BODIES), `:38-54` (buildParams), `:59` (parseSamples) |
| Consumers of the long-span fixture | `src/v2/app/porkchop/main.ts:85`, `src/v2/app/compare/main.ts:94`, `src/v2/app/porkchop-smoke/main.ts:23`, `src/v2/app/ui-overlay/overlay.ts:101`, `mcp/src/tools/compute-shared.ts:35` (`HORIZONS_EARTH_FIXTURE_PATH`), `mcp/scripts/bake-provenance.mjs:15` |
| Departure-span constants that end at 2040 | `src/v2/porkchop/grid-span.ts:6-7` (`PORKCHOP_DEPARTURE_START_UTC = '2026-01-01'`, `PORKCHOP_DEPARTURE_END_UTC = '2040-01-01'`); no other `2040` literal in a `src/v2/**/*.ts` file outside `data/` |
| Cache generator: fixture path, bytes, hash, provenance | `tools/build/precompute-lambert-screen.mjs:160-169` (path and `HORIZONS_BYTES`), `:182` (`horizonsFixtureSha256 = sha256Buffer(HORIZONS_BYTES)`), `:186` (parse), `:379` (written into `provenance`), `:392` (output `tests/fixtures/v2/lambert-screen-cache.json`) |
| **Runtime guard** | `tools/build/precompute-lambert-screen.mjs:111` `const MAX_RUNTIME_SECONDS = 75 * 60;` `:112` `const PROGRESS_INTERVAL = 250;` and the check `:315` (`if (bodiesProcessed % PROGRESS_INTERVAL === 0) {`), `:317` (`if (elapsed > MAX_RUNTIME_SECONDS) {`), `:318-321` (`console.error(\`Runtime exceeded …\`); process.exit(1);`). `STATUS.md:464` still cites these as `:96`/`:97`/`:330-334`; the file has moved on (the repository is the authority). |
| Provenance type and pin test | `src/v2/boundary/lambert-screen-cache.ts:73` (`horizonsFixtureSha256: string;`), `tests/v2-screen-cache-provenance.test.mjs:37-38` ("horizonsFixtureSha256 matches the Horizons fixture bytes") |
| Rolling sky fixtures (end 2027-03-31) | `src/v2/data/horizons-inner-system-rolling.json`, `-mars-system-`, `-jupiter-system-`, `-saturn-system-rolling.json`; each contains JD 2461495.5 |

## 3. Existing evidence that binds this slice

- **The pin, verified today.** `git show HEAD:src/v2/data/horizons-inner-solar-system-2026-2040.json` hashes (Node Buffer) to
  `b278dd5567f30266593c49bf4fef203e7570d3613187fd112dc7015109a39c15`, 7,214,102 bytes. The cache's
  `metadata.provenance.horizonsFixtureSha256` in `tests/fixtures/v2/lambert-screen-cache.json` is the same value.
- **The pin is a hash of the LF blob.** `STATUS.md:476-479`: "`provenance.horizonsFixtureSha256` is `b278dd55...`, which is the sha256 of
  the fixture's **committed blob (LF)**. This checkout's on-disk copy is CRLF and hashes to `c91f4e50...`." In the
  S20_BURN worktree the on-disk file has 0 CR bytes and hashes to the same `b278dd55...` (`.gitattributes` carries `* text=auto eol=lf`). Regeneration must hash LF bytes.
- **Generator runtime.** `STATUS.md:464-466`: "The recorded full run was `wallTimeSeconds` 3,137.744173; a 2060 run at the same rate is
  ~7,321 s, so the guard trips partway through and has to be raised deliberately, with a reason." The guard is 4,500 s (75 x 60).
- **What the cut-off costs.** `src/v2/SLICE_20_FOUNDING.md:115-120` (DEC-20-3, PROPOSED): return cells whose Earth arrival is after
  2040-12-31 are refused, with the panel text "Earth positions after 2040-12-31 are not yet in Aster's ephemeris."; `:398`: "LR2 measured 26.5% of
  paired-return cells refused by the 2040-12-31 fixture end; that is Slice 21 H0 evidence."
- **Rolling fixtures.** `tools/slice20-research/ephemeris-roll/MANIFEST.md:8` "START 2026-11-01 TDB (JD 2461345.5), END 2027-03-31 TDB (JD 2461495.5), 151
  days inclusive."; `:11` "Next refresh is due before 2027-03-31."; `:20-22` data-derived test pins are updated in the same commit as the data; `:24-40` the
  regeneration commands (below).
- `src/v2/boundary/slice10-fixture-spec.md:42` — "Fresh-query gate: spot-check against fresh Horizons responses at 10 dates spanning the 2026-2040 window, same tolerance."
- `AGENTS.md:153` names the fixture path. `INVARIANTS.md:52-53` — "Two-span split: the **porkchop worker** uses its OWN long-span Earth fixture at `src/v2/data/`"
  (the 3D scene uses the 90-day runtime fixture).
- INV-033 (`INVARIANTS.md:207`): no SourceRef path, commit, count or URL enters a fixture or provenance artifact unless confirmed to exist and match.

**Regeneration command for the rolling fixtures** (`MANIFEST.md:26-39`, run from the repo root, in this order; 8 fetch commands then 4 builders):

```text
node tools/slice2-research/fetch-horizons.mjs 2026-11-01 2027-03-31
node tools/slice6-research/fetch-horizons.mjs 2026-11-01 2027-03-31
node tools/slice3-research/fetch-horizons.mjs 2026-11-01 2027-03-31
node tools/slice3-research/fetch-horizons.mjs 2026-11-01 2027-03-31 --io-extension
node tools/slice4-research/fetch-horizons.mjs 2026-11-01 2027-03-31
node tools/slice4-research/fetch-horizons.mjs 2026-11-01 2027-03-31 --mimas-extension
node tools/slice4-research/fetch-horizons.mjs 2026-11-01 2027-03-31 --enceladus-extension
node tools/slice4-research/fetch-horizons.mjs 2026-11-01 2027-03-31 --tethys-extension
node tools/slice2-research/build-fixture.mjs src/v2/data/horizons-inner-system-rolling.json tools/slice2-research/data/<START>_<STOP>
node tools/slice6-research/build-mars-system-fixture.mjs src/v2/data/horizons-mars-system-rolling.json tools/slice6-research/data/<START>_<STOP>
node tools/slice3-research/build-jupiter-system-fixture.mjs src/v2/data/horizons-jupiter-system-rolling.json tools/slice3-research/data/<START>_<STOP>
node tools/slice4-research/build-saturn-system-fixture.mjs src/v2/data/horizons-saturn-system-rolling.json tools/slice4-research/data/<START>_<STOP>
```

The 2026-11-03 run made 97 requests, all complete (`MANIFEST.md:55-56`), with intermediates of 113,033,070 bytes (`:47`). **Runtime estimate (inference, not a logged
figure):** the fetch duration alone was not logged (MISSING). `roll-LOG.md` has "Phase 0 (2026-11-03T17:19:52-05:00)" and "Step 4 build (2026-11-03T17:34:04-05:00)" = 14.2 min, which
also contains the 614.3 s baseline `npm run verify` (`roll-LOG.md:9`); 14.2 - 10.2 leaves **at most about 4 minutes** for the 97 fetches plus setup. A longer window scales linearly in
rows and bytes (`MANIFEST.md:17-19`).

## 4. Data needs

| Dataset | Source | Licence / terms | Reachable from the laptop? |
|---|---|---|---|
| Earth (and the other five bodies) daily vectors, 2041-01-01 onward | NASA/JPL Horizons API `https://ssd.jpl.nasa.gov/api/horizons.api` (same endpoint as the repo's fetchers) | **MISSING.** The API documentation page (`https://ssd-api.jpl.nasa.gov/doc/horizons.html`, 112,553 B, fetched 2026-11-28T07:19:20Z) contains no rate-limit, concurrency, licence, citation or terms-of-use statement; text searched for rate limit, concurrent, abuse, terms, citation, acknowledg, attribution, throttl, quota, licen[cs]e, public domain: no hits. Its only limits are "up to 10,000 discrete output times" for TLIST and URL length. The page footer links only to "Privacy" and "Image Policy". | Yes (below) |

**Probes** (all `format=json&EPHEM_TYPE=VECTORS&REF_SYSTEM=ICRF&REF_PLANE=FRAME&TIME_TYPE=TDB&OUT_UNITS=KM-S&VEC_TABLE=2&START_TIME=2041-01-01&STOP_TIME=2041-01-31&STEP_SIZE=1d`,
the same parameters the committed fetchers send; `COMMAND`/`CENTER` as listed; generic User-Agent, no contact details; one request per body, about 2 s apart):

| Body | COMMAND / CENTER | UTC | HTTP | Bytes | sha256 (response body) |
|---|---|---|---|---:|---|
| Earth | 399 / `%40sun` | 2026-11-28T07:19:02Z | 200 | 13,229 | `11af178cca93b905670bbeec709ed335227cd67946f668c1ca57770d120c7337` |
| Moon | 301 / `500%40399` | 2026-11-28T07:19:05Z | 200 | 12,911 | `893dcbfb140cfb86ee1ad09906e5dcbb8def2b3052fc3fbbba773e79bfd09155` |
| Mercury | 199 / `%40sun` | 2026-11-28T07:19:07Z | 200 | 12,668 | `cee4c2c853dd359ced7d90b902e68007a9b7f94e186edbeb9d74ea97ff9f4c7b` |
| Venus | 299 / `%40sun` | 2026-11-28T07:19:10Z | 200 | 12,657 | `1322eafa3f2bb06ed955c5697c21aa4844ebc10013ca2b9528ae2b52a7b05a90` |
| Mars | 499 / `%40sun` | 2026-11-28T07:19:13Z | 200 | 12,767 | `0e9a548aa703260db9f97bf8233ee24604f2bacd5b6947bb8709ab3078f8c386` |
| Jupiter | 599 / `%40sun` | 2026-11-28T07:19:15Z | 200 | 12,730 | `c30aff0992eca40224476aa92fb24b7c7957876da4f46b42a5b0ec9e3f3a40bd` |
| Saturn | 699 / `%40sun` | 2026-11-28T07:19:18Z | 200 | 12,694 | `83f238bebe341ba5d27d4cdce24cb243691d7151b568bfc58e7e6c0187dcbebb` |
| API doc page | `GET https://ssd-api.jpl.nasa.gov/doc/horizons.html` | 2026-11-28T07:19:20Z | 200 | 112,553 | `6ca45d9c222d6e5c425ae3e0a3c44225cf8b6d30c4a14892b0f1157b0ab4cfe4` |

Probe results (parsed with the **same regexes** as `tools/slice2-research/fetch-horizons.mjs:59-…`): every body returned `signature.version "1.2"`, no API error, **31 rows**, uniform 1-day spacing,
JD 2466520.5 (2041-Jan-01 00:00 TDB) to 2466550.5, 7 columns. The first line of every table row reads `2466520.500000000 = A.D. 2041-Jan-01 00:00:00.0000 TDB`, which is
the form the repo's parser expects. Because the fixture's last record is JD 2466519.5, the probes begin exactly one day after it. **Seam continuity** (independent of any Horizons value,
using only the fixture's last record and the probe's first row, same centre): |Δr| / (mean speed x 86,400 s) = Earth 1.000028, Venus 1.000065, Mars 1.000008, Mercury 1.000300, Moon 1.00501 (the Moon's orbit curves
most over a day). Same frame, centre and units. The planetary data reaches 2041 for all seven bodies; Jupiter and Saturn were probed as context for G22/G24 and are not in the fixture.

## 5. Candidate open questions

- **OQ-21-1** — How far to extend the Earth span (2044-12-31, 2049-12-31 or 2052-01-01; this is OQ-20-3): closes with the refused-cell percentage per window (repeat LR2's 26.5% measurement with a return-arrival cut at each end) against the bytes in section 8.
- **OQ-21-2** — Does Horizons accept one request for a 9,497-row (2026..2052) daily span, or must the generator chunk by year: closes with one request per candidate span (status, rows, bytes), because the only recorded single request is 5,479 rows.
- **OQ-21-3** — Is regeneration of 2026-2040 byte-for-byte reproducible (so the extension is append-only and only `horizonsFixtureSha256` moves): closes with a side-file regeneration compared record by record with the committed fixture (`SLICE_20_FOUNDING.md:440` says a 366-day overlap was bit-identical).
- **OQ-21-4** — Extend all six targets or only Earth: closes with a list of which targets the porkchop worker, `compare`, the MCP and the cache actually read after 2040 (the Earth-only increment is one sixth of the all-six increment).
- **OQ-21-5** — What `MAX_RUNTIME_SECONDS` should be for a larger span: closes with a measured cache-generation rate at the new span (recorded run 3,137.7 s; guard 4,500 s) and a written reason for any raise (`STATUS.md:465-466`).
- **OQ-21-6** — Should `PORKCHOP_DEPARTURE_END_UTC` (`grid-span.ts:7`, '2040-01-01') move with the Earth span, and what happens to the 1,826-day TOF reach: closes with the grid-span consumers and the catalog footer text that quotes it.
- **OQ-21-7** — Window and payload for the next rolling-fixture refresh due before 2027-03-31: closes with the same payload arithmetic as `MANIFEST.md:17-19` for the candidate window.

## 6. Oracle and validation candidates

1. **Overlap bit-identity.** Fetch the extension with an overlap of the last N days of the committed fixture and require identical records (the method behind `SLICE_20_FOUNDING.md:440`).
2. **Fresh-query gate** (`slice10-fixture-spec.md:42`): spot-check 10 dates across the new span against fresh Horizons responses, same tolerance.
3. **Seam continuity** as measured above (ratio within 1e-3 of 1 for Earth), a cheap guard that frame, centre and units did not change across the join.
4. **Row accounting** as in `MANIFEST.md:55`: rows = (END - START) / step + 1, uniform spacing, first/last JD, no chunk gaps.
5. **Pin chain:** `tests/v2-screen-cache-provenance.test.mjs:37` must pass after the cache is regenerated; hash LF bytes only.
6. Independent source (lead, not tested here): an offline SPICE kernel evaluation of the same epochs, to guard against a single-source error.

## 7. Risks

- **Biggest:** the provenance chain. Extending the fixture changes `horizonsFixtureSha256`, which invalidates the committed lambert screen cache until it is regenerated, and regeneration is a ~52-minute run that already sits at 70% of its own 75-minute abort.
- **Likeliest failure:** a one-shot request for the whole span timing out or being truncated (the existing tool has no chunking), and the generator's stale `tests/fixtures/...json.new` output path writing to the wrong place.
- **Also:** CRLF vs LF hashing (above); tests that pin production coverage dates are data-derived and must change in the same commit as the data (`MANIFEST.md:20-22`); the 90-day `tests/fixtures/v2/*-90d` fixtures must not be touched (`MANIFEST.md:20-22`).
- **Out of scope for this slice (per the sources above):** per-body coverage design for the rolling moon systems (the 2026-11-03 ruling gave it to Living Sky, `MANIFEST.md:17-19`).

## 8. Size

- **Roadmap's estimate: MISSING** (roadmap not supplied).
- **Measured here.** The fixture is 1,316.7 bytes per day for six targets (7,214,102 B / 5,479 days), 219.4 B per target-day; gzip (Node zlib, default level) 2,054,801 B (ratio 0.2848).

| Extend to | Added days | Added raw, six targets | Added raw, Earth only | Total raw (six) | Total gzip (six, same ratio) |
|---|---:|---:|---:|---:|---:|
| 2044-12-31 | 1,461 | +1.92 MB | +0.32 MB | 9.14 MB | 2.60 MB |
| 2049-12-31 | 3,287 | +4.33 MB | +0.72 MB | 11.54 MB | 3.29 MB |
| 2052-01-01 | 4,018 | +5.29 MB | +0.88 MB | 12.50 MB | 3.56 MB |

- **What changes a size estimate:** (a) the fixture is plain JSON shipped as-is, so every added year costs raw bytes on the porkchop page unless it is served compressed; (b) the cache regeneration, not the fetch, dominates wall time (about 52 minutes recorded); (c) the stale generator path and the 4,500 s guard are likely small extra tasks; (d) if the rolling-fixture refresh is folded in, it adds the 8 fetch commands and 4 builders above.

## Addendum 2026-12-01 — roadmap text for sections 1 and 8

The roadmap is now committed at `strategy/ASTER_ROADMAP_2026-11.md` (`734faa6`, sha256 `4f59059ba166a487e8673b3defa5a5748e2ef1c91d9e9f3ae45dd836752a0b59`). Sections 1 and 8 above are kept as written; this addendum supplies what they marked MISSING. The roadmap, adopted 2026-11-27, governs slice names and numbers.

**Section 1, from the roadmap's §2:**

| Slice | Name | Headline | Carried front (first) | Depends on | Est. h* | Window* |
|---|---|---|---|---|---|---|
| 21 | Horizon | Earth and planet ephemeris to 2060; a disclosure state past the truth fixture's end (2045-12-28) | D (re-runnable evidence), E6–E9, rolling-sky CI regeneration | 20 | 32–44 | ≈ Jan → early Feb 2027 |

**Section 1, from the roadmap's §3:**

- **21 Horizon.** Earth past 2040 (26.5% of paired-return cells are refused today, SLICE_20 §9.4; 31.4% on overnight N4's coarse grid, §9.8) and the grid to 2060, with a fourth disclosure state past the truth fixture's last sample (2045-12-28, measured by the burn run; earlier documents say "2046"). The rolling sky data expires **2027-03-31**: this slice regenerates it or ships the CI cron that does. Exit: no Earth-span refusal before 2060; regenerated caches with provenance tests.

**Section 8, the roadmap's estimate:** 32–44 hours, window ≈ Jan → early Feb 2027; both [Speculative, ±30%] (roadmap §2 footnote).

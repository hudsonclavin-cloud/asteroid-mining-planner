# WS1: data steps to 2060, measured (S21 longrun 1219)

LEADS-grade until Nova reviews. Nothing here is a ruling. No tracked file outside `tools/slice21-research/longrun-1219/` was changed.
Tags: [measured] = run here; [read] = read in a file (cited); [inferred] = reasoning.
Run: 2026-12-19, 06:40Z to 06:50Z, cloud container (Ubuntu 24.04.5, Linux 6.18), Node v24.24.0, branch `research/s21-longrun-1219` at `e574724`.
Horizons was reachable from the cloud: the Phase 0 request (Earth, 2027-01-01 to 2027-01-03, 1 d) returned HTTP 200, 7,181 bytes, sha256 `52d4dbaf…e308`, at 2026-12-19T06:40:07Z [measured]. WS1 was not parked.

## 1. Verdict

| Question | Answer |
|---|---|
| Coarsest step per body with held-out worst error ≤ 0.5 km in all three windows | Sun 16 d, Mercury 6 h, Venus 1 d, Earth 1 d, Moon 12 h, Mars 2 d, Jupiter 6 h, Saturn 1 d, Uranus 1 d, Neptune 1 d [measured] |
| Does 1 d fail for the Sun, Venus, Earth or Mars (would contradict R-1's premise)? | **No.** Worst at 1 d: Sun 3.7e-6 km, Venus 0.182 km, Earth 0.099 km, Mars 0.0092 km [measured]. All four stay at 1 d. |
| Agreement with the synthesis's 1 km steps | Within 5% for all five it names. Implied 1 km step from the measured error and the h⁴ law: Mercury 0.472 d (synthesis 0.47), Moon 0.666 (0.67), Venus 1.531 (1.53), Earth 1.783 (1.78), Mars 3.225 (3.27) [measured, then inferred by scaling] |
| Full pull 2026-01-01 to 2060-12-31 | 112 requests, 112 HTTP 200 on the first attempt, 0 errors, every row count and spacing as expected [measured] |
| Overlap with the committed six-body fixture (2026-2040) | 6 × 5,479 records identical, 0 differing, largest difference 0 [measured] |
| W3's byte-identity claim (sha256 `b278dd55…`) | **Agree.** Re-serialised from this pull by a different script: 7,214,102 bytes, sha256 `b278dd5567f30266593c49bf4fef203e7570d3613187fd112dc7015109a39c15`, byte-for-byte equal to `src/v2/data/horizons-inner-solar-system-2026-2040.json` [measured] |
| Surprise | **Jupiter needs 6 h, and Saturn, Uranus and Neptune cannot go past 1 d.** R-1 expected the outer planets to take the coarsest steps. They are slow, but COMMAND 599..899 is the planet's *centre*, which circles its own system barycentre with its moons (Io's 1.77 d period dominates Jupiter). The system barycentres (COMMAND 5..8, an extra measurement) pass 0.5 km at 8 d (Jupiter) and 16 d (Saturn, Uranus, Neptune) [measured]. Which target Aster draws is a ruling for R-1 (section 6). |

## 2. Method

- **Parameters** [measured, by diff]: copied from `tools/slice21-research/night-1210/w3/fetch.mjs` (`url()`): `EPHEM_TYPE=VECTORS, REF_SYSTEM=ICRF, REF_PLANE=FRAME, TIME_TYPE=TDB, OUT_UNITS=KM-S, VEC_TABLE=2`, `format=json`. Only `START_TIME`, `STOP_TIME`, `STEP_SIZE` vary. COMMAND/CENTER per body as W3's `BODIES` table, which matches the committed fixture's `targetId`/`center` for the six fixture bodies: sun `10 @ssb`, mercury `199 @sun`, venus `299 @sun`, earth `399 @sun`, moon `301 500@399`, mars `499 @sun`; plus jupiter..neptune `599..899 @sun`.
- **Fetcher** (`scripts/fetcher.mjs`): the only code that talks to JPL in this run. One request at a time, at least 1.1 s apart, User-Agent `aster-mission-planner (+https://github.com/hudsonclavin-cloud/asteroid-mining-planner)`; on error a 60 s wait and one retry, then tripwire (a). Raw bytes are written to the store and hashed before parsing; each manifest row has URL, UTC request time, status, bytes, sha256 (INV-040 (b)). Raw bodies stay in `$HOME/s21-longrun-1219-store/ws1/raw/` (101 MB), not committed.
- **Parser**: the three regexes of `parseSamples` in `tools/slice10-research/extend-horizons-fixture.mjs:61-97`, copied verbatim (checked by `diff`), so every value is `Number(<printed text>)` as the committed generator reads it.
- **Interpolator**: `interpolateBodyState` from `src/v2/core/interpolators/hermite.ts`, compiled by `tsc` (repo's `node_modules/typescript`) with the flags of `tests/v2-core-hermite.test.mjs` into the store and imported; not reimplemented. Cubic Hermite on positions and velocities.
- **Measurement pulls** (step 3): 10 bodies × windows 2027, 2043, 2059, each `START <y>-01-01`, `STOP <y+1>-01-01`, `STEP 1h` = 8,761 rows (none of the three years is leap). 30 requests, all 200, 56,953,362 bytes (`measure-manifest.tsv`).
- **Held-out test**: for step k hours, nodes are 1 h samples 0, k, 2k, …; every other 1 h sample before the last node is held out and compared with the Hermite value from its two bracketing nodes. Times are taken from the sample index (exact); the printed JDs were checked to be uniform to 1e-8 d. Worst and 99th-percentile |Δr| per body, window and step are in `errors.tsv` (300 rows).
- Two limits of the method: (1) the 1 h candidate cannot be tested against 1 h truth (no held-out points); it is listed as "NA". (2) At 3 h the interval midpoint is not on the 1 h grid; the held-out points are at u = 1/3 and 2/3, where the cubic-Hermite error is 79% of its midpoint value. Neither affects a choice (no body's choice is 1 h or 3 h).

## 3. Results (worst over the three windows, km)

| body | 3h | 6h | 12h | 1d | 2d | 4d | 8d | 16d | 32d |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| sun | 1.1e-9 | 1.5e-8 | 2.3e-7 | 3.7e-6 | 5.8e-5 | 9.2e-4 | 0.0141 | 0.193 | 2.12 |
| mercury | 0.00387 | 0.0784 | 1.25 | 20 | 319 | 5069 | 78024 | 1082525 | 11033607 |
| venus | 3.5e-5 | 7.1e-4 | 0.0114 | 0.182 | 2.91 | 47 | 744 | 11867 | 187465 |
| earth | 1.9e-5 | 3.9e-4 | 0.00621 | 0.0990 | 1.58 | 24 | 354 | 4537 | 52639 |
| moon | 9.8e-4 | 0.0198 | 0.317 | 5.06 | 80 | 1225 | 17101 | 182437 | 1107072 |
| mars | 1.3e-5 | 1.9e-4 | 0.00102 | 0.00924 | 0.140 | 2.22 | 36 | 568 | 9019 |
| jupiter | 0.00186 | 0.0347 | 0.528 | 7.15 | 58 | 133 | 413 | 655 | 1078 |
| saturn | 6.6e-5 | 0.00120 | 0.0176 | 0.226 | 1.99 | 11 | 76 | 604 | 740 |
| uranus | 0.00102 | 0.00898 | 0.0400 | 0.377 | 4.13 | 19 | 49 | 125 | 220 |
| neptune | 4.6e-4 | 0.00486 | 0.0302 | 0.323 | 3.85 | 47 | 249 | 259 | 714 |

The three windows agree closely for every body (e.g. Earth 1 d: 0.0907, 0.0929, 0.0990 km; Moon 12 h: 0.313, 0.316, 0.317 km) [measured; per-window values in `errors.tsv`]. The inner-planet columns follow the h⁴ law of cubic Hermite (each doubling of the step multiplies the error by about 16). The outer-planet columns do not: their error flattens past about 4 d, the signature of a short-period oscillation (moons) on top of the slow heliocentric orbit [measured shape; cause inferred, then tested in section 6].

## 4. Choice (step 4) and the pull steps used (`steps.tsv`)

| body | coarsest ≤ 0.5 km | coarsest ≤ 1 km (R-1 without the margin) | pull step used | why |
|---|---|---|---|---|
| sun | 16 d | 16 d | 1 d | R-1: stays at 1 d because 1 d passes |
| mercury | 6 h | 6 h | 6 h | measured |
| venus | 1 d | 1 d | 1 d | R-1 / measured |
| earth | 1 d | 1 d | 1 d | R-1 / measured |
| moon | 12 h | 12 h | 12 h | measured |
| mars | 2 d | 2 d | 1 d | R-1: stays at 1 d |
| jupiter | 6 h | 12 h | 6 h | measured (12 h is 0.528 km, just over the margin) |
| saturn | 1 d | 1 d | 1 d | measured |
| uranus | 1 d | 1 d | 1 d | measured |
| neptune | 1 d | 1 d | 1 d | measured |

R-1's "[Likely] 6 h and 12 h" for Mercury and the Moon is confirmed [measured]. The factor-2 margin changes only Jupiter (12 h → 6 h).

## 5. Full pull (step 5), checks, overlap

- Span 2026-01-01 00:00 to 2060-12-31 00:00 TDB (JD 2461041.5 to 2473824.5). The 1 d bodies (Sun, Venus, Earth, Mars, Saturn, Uranus, Neptune): one request each, 12,784 rows, about 2.77 MB, the size W3 already verified. Mercury, Moon, Jupiter: one request per year (35 each), because a single response would exceed W3's largest verified request (12,784 rows) and, for Mercury and Jupiter, the dispatch's ~9 MB (11.1 MB). Each yearly chunk runs `<y>-01-01` to `<y+1>-01-01`, so its last row duplicates the next chunk's first row; the 2060 chunk stops at 2060-12-31.
- 112 requests from 06:44:14Z to 06:47:13Z, all HTTP 200 on attempt 1, 47,643,491 bytes in total (`pull-manifest.tsv`) [measured].
- Every response: rows = span/step + 1, spacing uniform to < 1e-8 d, first and last JD as expected (`pull-checks.tsv`, 112 of 112 "yes") [measured]. Stitched series: Mercury 51,133 rows, Moon 25,567, Jupiter 51,133, others 12,784; at all 3 × 34 year seams the duplicated row is identical in both chunks [measured].
- Ephemeris source in the header (target | centre), the same in every response of a body [measured]: Sun, Mercury, Venus, Earth, Moon `DE441 | DE441`; Mars `mar099 | DE441`; Jupiter `jup365_merged | jup365_merged`; Saturn `sat441l | DE441`; Uranus `ura184_merged | ura184_merged`; Neptune `nep098_merged | nep098_merged`. Identical to W3's table.
- Overlap (`overlap.tsv`): for every fixture epoch 2026-2040 the pulled record equals the fixture record in all seven numbers, for the four 1 d bodies and also for Mercury (6 h pull) and the Moon (12 h pull) at their 00:00 epochs: 6 × 5,479 identical, max |Δ| 0 [measured]. So a finer-step pull keeps the committed daily values exactly, which is what S21-R5 needs.
- Byte identity: re-serialising the pulled 2026-2040 daily records in the fixture's layout (key order read from the committed file; `JSON.stringify(x, null, 2)` + `\n`) gives the committed file byte for byte (section 1). This code path is independent of W3's (different fetcher, different run, records drawn from sub-day series for Mercury and the Moon). **Agree.**

## 6. Extra measurement (outside the dispatch's list, labelled): planet centre vs system barycentre

Four extra requests through the same fetcher: COMMAND `5, 6, 7, 8` (system barycentres), CENTER `@sun`, 2027, 1 h (`extra-barycentre-manifest.tsv`, `extra-barycentre-errors.tsv`). Worst held-out error, km [measured]:

| target | 1d | 4d | 8d | 16d | 32d |
|---|---:|---:|---:|---:|---:|
| Jupiter barycentre (5) | 1.0e-5 | 0.0026 | 0.041 | 0.635 | 9.3 |
| Saturn barycentre (6) | 4.2e-6 | 9.5e-4 | 0.015 | 0.205 | 2.3 |
| Uranus barycentre (7) | 4.5e-6 | 9.1e-4 | 0.014 | 0.193 | 1.9 |
| Neptune barycentre (8) | 5.0e-6 | 9.1e-4 | 0.014 | 0.193 | 1.9 |
| Jupiter centre (599), for comparison | 7.15 | 133 | 413 | 655 | 1078 |

So the barycentres meet 0.5 km at 8 d (Jupiter) and 16 d (Saturn, Uranus, Neptune), and all four barycentres come from DE441, not the satellite kernels. [Inferred] The planet-centre error is the reflex wobble from the moons: a rough check with Io alone (mass ratio 4.7e-5 × 421,700 km ≈ 20 km amplitude, 1.77 d period) gives a cubic-Hermite midpoint error of about 0.5 km at 12 h, as measured (0.528 km). [Inferred] Saturn, Uranus and Neptune barycentres floor at about 0.19 km at 16 d, the same as the Sun about the SSB (0.193 km): heliocentric coordinates inherit the Sun's own short-period reflex.

What this means for R-1 (a view, not a ruling): drawing the system barycentre instead of the planet centre would cut the outer-planet pull from 51,133 + 3 × 12,784 rows to 4 × about 800-1,600 rows. The difference between centre and barycentre is tens to hundreds of km (largest for Jupiter and Saturn), far below a pixel at any zoom that shows a whole orbit, but it is a different target and a frame-level choice: Hudson's to rule, and outside this dispatch's "change nothing else".

## 7. Bytes (step 6, `bytes.tsv`)

Fixture layout (one target per file, the committed pretty-printed form), gzip level 6 [measured]:

| body | step | 2026-2040 raw | gzip | 2026-2060 raw | gzip |
|---|---|---:|---:|---:|---:|
| sun | 1 d | 1,239,764 | 336,004 | 2,891,419 | 783,743 |
| mercury | 6 h | 4,769,892 | 1,365,696 | 11,128,308 | 3,185,197 |
| venus | 1 d | 1,190,929 | 345,466 | 2,778,869 | 805,422 |
| earth | 1 d | 1,191,421 | 342,632 | 2,779,647 | 798,998 |
| moon | 12 h | 2,405,402 | 687,207 | 5,612,066 | 1,602,511 |
| mars | 1 d | 1,191,878 | 340,850 | 2,780,046 | 794,616 |
| jupiter | 6 h | 4,773,810 | 1,286,039 | 11,125,246 | 2,997,614 |
| saturn | 1 d | 1,190,930 | 325,678 | 2,778,021 | 758,191 |
| uranus | 1 d | 1,194,716 | 317,830 | 2,793,870 | 745,188 |
| neptune | 1 d | 1,181,928 | 314,733 | 2,757,148 | 730,193 |
| all ten | | | | 47,424,640 | 13,201,673 |

Per calendar decade (2026-2029, 2030s, 2040s, 2050s, 2060), gzip 9 and the minified form are in `bytes.tsv`. Minified JSON is about 56% of the pretty raw size but only about 8% smaller once gzipped.

Porkchop page [read + measured]: today it fetches the **whole six-body fixture** (`src/v2/app/porkchop/main.ts:130-133` and `:578-588`; it keeps `horizonsStates.earth` only): 7,214,102 bytes raw, 2,054,801 gzip-6. An Earth-only file would be 1,191,421 raw / 342,632 gzip for 2026-2040 (S21-R5's "about 0.34 MB" is the gzipped figure) and 2,779,647 / 798,998 for 2026-2060.

## 8. Differences from the dispatch's description (the repository is the authority)

1. Moon centre: the dispatch writes "301 @399"; the fixture and W3 use `500@399` (the geocentre; same body). Used `500@399`.
2. "The porkchop page's Earth-only payload": there is no Earth-only payload today; the page downloads the six-body fixture and discards five bodies. Both numbers are given in section 7.
3. W3's committed fetcher sends `User-Agent: Mozilla/5.0 (research)`; this run used the dispatch's string.
4. Candidate step 1 h cannot be tested against 1 h truth (section 2).
5. R-1 (`S21_CHARTER_RULINGS_2026-12-16.md:21`) says "Jupiter to Neptune get the coarsest step that meets 1 km", which assumed they would be coarse; for planet centres they are not (section 6).

## 9. What would change these conclusions

- A different tolerance: at R-1's plain 1 km, Jupiter goes to 12 h; nothing else moves.
- Drawing barycentres instead of planet centres for Jupiter..Neptune (section 6).
- A different interpolator (e.g. higher-order or Chebyshev) would change every step; these numbers hold only for the cubic Hermite in `hermite.ts`.
- The windows: errors are steady across 2027, 2043 and 2059 (within 10%), so a fourth window is unlikely to move a choice [inferred].

## Files

`errors.tsv` (300 rows), `steps.tsv`, `pull-manifest.tsv` (112), `measure-manifest.tsv` (30), `extra-barycentre-manifest.tsv` (4), `pull-checks.tsv` (112), `overlap.tsv`, `bytes.tsv`, `extra-barycentre-errors.tsv`; scripts in `scripts/` (`fetcher.mjs`, `measure-pull.mjs`, `measure-analyze.mjs`, `full-pull.mjs`, `full-check.mjs`, `extra-bary.mjs`). The scripts read raw bodies from the store; they are kept for audit, not for the test runner (which scans `tests/` and `src/v2/` only, `tools/run-tests.mjs:26`).

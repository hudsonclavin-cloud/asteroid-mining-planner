# S21-NIGHT-A WS2: catalog validation pipeline, Phase A (200 bodies)

Dispatch: `S21_NIGHT_A_JPL_PULLS_2026-12-24.md` (Reviewed by Nova: 2026-12-24), WS2 (Slice 22 pre-research).
Host: Windows 11 laptop `HUD`, Node v26.7.0. Branch `research/s21-night-1224` from origin/main `125cdc5`.
The fetch ran 2026-12-24 08:18:48Z to 08:34:12Z. The control re-fetch followed. WS1's requests had finished at 08:18:15Z, so the two never overlapped.

**STOP: Phase B (the other 41,706 bodies) was not run.**

## Pipeline

| file | what |
|---|---|
| `make-sample.mjs`, `sample.json` | Step 1. The seeded sample, committed alone (`e777180`) before any fetch |
| `jpl-request.mjs` | The one request path. 1.1 s minimum gap, application User-Agent, doubling backoff on 429/503 or network failure (15 s up to 5 min, five in a row parks), sha256 of the bytes as received before parsing, deterministic gzip `raw/<id>.txt.gz` with read-back check, manifest row (id, url, utc, status, bytes, sha256, sha256_gz, seconds, attempt, ok, note) |
| `fetch-body-truth.mjs` | Step 2. One body per request, request shape of `fetch-nea-drift-truth.mjs` (VECTORS, `500@10`, ICRF, FRAME, TDB, KM-S, VEC_TABLE 2, 2026-01-01 to 2046-01-01, 7 d, COMMAND `';<des>'`). Header verification from the response (`verifyResponse` copied). Queue `queue.tsv` (todo, done, failed with reason), resumable. `checkpoint.log` gets a line after every body and a heartbeat every 60 s; the largest gap between lines was 8.9 s |
| `measure-body.mjs` | Steps 3a, 3b, 4 and 6. Repo math only: `keplerian.ts` and `slice9-nea-catalog.ts` compiled outside the repository with the flags of `tests/v2-core-hermite.test.mjs`, plus `cartesianToElements` from `tools/slice7-research/state-to-elements.mjs` |
| `summarize.mjs` | Step 7 numbers: `summary.json`, `distributions.tsv`, `unmeasured-wilson.tsv`, `anchor-bytes.tsv` |

Choices I made that the dispatch did not fix, so a reader can disagree with them:

1. **Draw algorithm.** One mulberry32 stream across the strata in the listed order, partial Fisher-Yates. This is recorded in `sample.json`.
2. **Comets answered with a record list.** I picked the record whose epoch-yr equals the year of the catalog element epoch. This is the rule `fetch-nea-drift-truth.mjs` applied to 12P, 3D and 323P. If no single record matched, the body fails.
3. **Milestones in (a).** Following `nea-drift-measure.mjs`, +1, +5 and +10 y are counted in 7 d samples from the record at JD 2461160.5. The record called "2046-01-01" is the last one, JD 2468342.5 (2045-12-28).
4. **Same-side variant.** Segments are cut at the tier record's `encounter.jd` and `maxDriftEncounter.jd`, and each sample uses the nearest grid anchor in its own segment. A sample whose segment holds no anchor is counted as uncovered, not measured.

## Controls

| control | expected | measured | result |
|---|---|---|---|
| 433, single anchor JD 2461160.5 (fixture) | 22.7k km at +364 d; maximum 620k km on 2045-06-29 | 22,736 km; 620,081 km on 2045-06-29 | PASS |
| anchor's own-epoch error, every body and spacing | at most 1e-3 km | fixture 7.53e-4 km; Phase A 4.61e-6 km | PASS |
| re-fetch 433, 2010 KD, 99942 against the committed fixture (fetched 2026-09-05) | differences are solution updates | 1,044 of 1,044 records identical for each body; largest position difference 0 km; same JPL solution ids (JPL#659, JPL#19, JPL#220) | no update since 2026-09-05 |

### No-network proof (step 6)

`measure-body.mjs --fixture` runs on the committed 20-body fixture and writes `fixture-proof-results.json`:

| | Nova's pilot | `measure-body.mjs` |
|---|---|---|
| 433 at 91 d | maximum 1,895.068 km on 2034-05-11 | 1,895.068 km on 2034-05-11 |
| 99942 at 14 d | maximum 458,101.246 km on 2029-04-12 | 458,101.246 km on 2029-04-12 |
| 17 asteroids at 91 d | median of per-body maxima 3.50k km; 14 of 17 under 1e5 km | 3,501 km; 14 of 17 |

The attached reference script itself, run here under Node v26.7.0, prints the same values.

## Requests

There were 201 Phase A requests: 200 bodies, plus one apparition request for 67P. The control added 3 more, for 204 in total. All 204 were accepted on the first attempt, with 0 refusals.

| | p50 | p95 | max | mean |
|---|---|---|---|---|
| request seconds (send to last byte) | 3.606 | 3.700 | 4.361 | 3.491 |
| cycle seconds (start to next start, including the 1.1 s gap) | 4.714 | | | 4.602 |

Projected time for 41,906 serial requests:

| basis | hours |
|---|---|
| p50 + 1.1 s gap | 54.8 |
| measured mean cycle | 53.6 |
| mean cycle × 1.005 requests per body | 53.8 |

Phase A took 920 s of wall time for 200 bodies.

## Failed bodies (2 of 200)

| body | stratum | reason |
|---|---|---|
| 24P | structurally-blind-comet | Ambiguous designation: 12 records, none with epoch-yr 2023 (catalog element epoch JD 2460190.5) |
| 73P-B | structurally-blind-comet | Ambiguous designation: 28 records, 20 with epoch-yr 2006 (catalog element epoch JD 2453880.5; fragments) |

67P was resolved by the apparition rule: record 90000703, epoch-yr 2015, one of 9 records. No body failed header verification (tripwire (b): 0 skipped).

## Results per stratum

All counts are of bodies whose maximum error over 2026-01-01 to 2045-12-28 is under each limit. Full tables, with medians and maxima, are in `distributions.tsv`.

### (a) Today's drift: the catalog's own elements

| stratum | n | measure | <1e3 | <1e4 | <1e5 | <1e6 | ≥1e6 | median km |
|---|---|---|---|---|---|---|---|---|
| unmeasured | 140 | at +1 y | 0 | 3 | 106 | 137 | 3 | 5.57e4 |
| | | at +5 y | 0 | 1 | 21 | 103 | 37 | 5.00e5 |
| | | at +10 y | 0 | 0 | 6 | 60 | 80 | 1.36e6 |
| | | maximum | 0 | 0 | 0 | 12 | 128 | 6.62e6 |
| materially-degraded-delta-v | 40 | at +1 y | 0 | 6 | 31 | 39 | 1 | 3.74e4 |
| | | maximum | 0 | 0 | 0 | 2 | 38 | 9.74e6 |
| structurally-blind-jupiter-crossing | 10 | at +1 y | 0 | 0 | 8 | 10 | 0 | 6.50e4 |
| | | maximum | 0 | 0 | 0 | 0 | 10 | 4.33e7 |
| structurally-blind-comet | 8 | at +1 y | 0 | 0 | 4 | 6 | 2 | 8.83e4 |
| | | maximum | 0 | 0 | 0 | 0 | 8 | 1.94e8 |

### (b) Anchored error, maximum per body, nearest anchor

Each cell shows the counts under 1e3 / 1e4 / 1e5 / 1e6 km.

| stratum (n) | 14 d | 28 d | 56 d | 91 d | 182 d | 364 d |
|---|---|---|---|---|---|---|
| unmeasured (140) | 132 / 140 / 140 / 140 | 94 / 138 / 139 / 140 | 15 / 131 / 139 / 140 | 0 / 115 / 137 / 139 | 0 / 19 / 134 / 140 | 0 / 0 / 95 / 139 |
| materially-degraded (40) | 28 / 40 / 40 / 40 | 14 / 37 / 40 / 40 | 0 / 30 / 40 / 40 | 0 / 22 / 40 / 40 | 0 / 3 / 37 / 40 | 0 / 0 / 19 / 40 |
| same-side variant (40) | 29 / 40 / 40 / 40 | 14 / 40 / 40 / 40 | 0 / 33 / 40 / 40 | 0 / 27 / 40 / 40 | 0 / 5 / 37 / 40 | 0 / 0 / 25 / 40 |
| jupiter-crossing (10) | 10 / 10 / 10 / 10 | 5 / 10 / 10 / 10 | 2 / 10 / 10 / 10 | 0 / 8 / 10 / 10 | 0 / 2 / 10 / 10 | 0 / 0 / 7 / 10 |
| comet (8) | 5 / 8 / 8 / 8 | 0 / 8 / 8 / 8 | 0 / 2 / 8 / 8 | 0 / 0 / 8 / 8 | 0 / 0 / 2 / 8 | 0 / 0 / 0 / 8 |

Median of per-body maxima, unmeasured stratum: 149 km at 14 d, 614 at 28 d, 2,072 at 56 d, 4,502 at 91 d, 18.3k at 182 d and 64.4k at 364 d.

Only the 40 materially-degraded bodies carry `encounter` or `maxDriftEncounter`. In the same-side variant, one body (2012 UU68: two encounters 59 days apart, in 2027) has 8 samples with no anchor in their segment at 91, 182 and 364 d. Those samples are uncovered, not measured.

### Unmeasured stratum: share under 1e5 km, Wilson 95% interval (n = 140)

| measure | under 1e5 | share | 95% interval |
|---|---|---|---|
| (a) maximum | 0 | 0.000 | 0.000 to 0.027 |
| (b) 14 d | 140 | 1.000 | 0.973 to 1.000 |
| (b) 28 d | 139 | 0.993 | 0.961 to 0.999 |
| (b) 56 d | 139 | 0.993 | 0.961 to 0.999 |
| (b) 91 d | 137 | 0.979 | 0.939 to 0.993 |
| (b) 182 d | 134 | 0.957 | 0.910 to 0.980 |
| (b) 364 d | 95 | 0.679 | 0.597 to 0.750 |

The worst unmeasured bodies at short spacings are 2026 FH1 (254k km at 28 d, 1.40M at 91 d, both near 2026-02/03) and 2026 FC1 (25k at 28 d, 133k at 91 d), both early in 2026, and 2024 AL (102k at 91 d, 2033-02-03).

## Bytes and Phase B cost

Anchors per body are records `[jd, x, y, z, vx, vy, vz]` as `JSON.stringify` writes them, from this run's truth (`anchor-bytes.tsv`):

| spacing | anchors per body | JSON bytes per body (mean) | gzip-9 bytes per body (mean) | Phase B 41,706 bodies, gzip-9 |
|---|---|---|---|---|
| 14 d | 522 | 63,984 | 30,733 | 1,282 MB |
| 28 d | 261 | 31,991 | 15,468 | 645 MB |
| 56 d | 131 | 16,058 | 7,670 | 320 MB |
| 91 d | 81 | 9,929 | 4,739 | 198 MB |
| 182 d | 41 | 5,027 | 2,389 | 100 MB |
| 364 d | 21 | 2,575 | 1,236 | 52 MB |

Truth stored by Phase A: 201 responses, 45,994,403 bytes raw and 14,637,056 bytes gz (232 KB raw and 74 KB gz per body).

Phase B at the same cadence and storage would take about 53.6 h of serial requests and about 9.7 GB raw, or 3.1 GB gz. Each file would stay under the 10 MB limit, but 3.1 GB in total is a repository-size question; where Phase B's raw truth would live is Hudson's call.

## Parked

- **(c) Best-window change: parked, tripwire (d).** Its gate is "at least 2 hours of budget remain", and the dispatch states no budget for the run, so I would have to guess the condition. (a) and (b) are complete for all 198 fetched bodies.

## Limits

- The truth is JPL's orbit solution, so (b) is model error only: two-body propagation against JPL's integration.
- (a) is not model error alone. It also contains every change in JPL's orbit solution since the catalog's 2026-05-01 re-anchor (finding 1 below).
- 200 bodies, 198 measured. The comet stratum has 8 measured. Both missing comets are stale-unanchored, so that stratum's 8 are biased towards re-anchored comets.
- 7-day cadence. An error peak between samples is not seen, so the maxima are lower bounds on the true maxima.
- Same-side variant: 40 bodies, two encounter dates at most per body, as the tier record gives them.

## Findings

1. **Catalog elements versus today's JPL solution.**
   - [Measured] 21 of the 198 fetched bodies have a JPL solution dated after 2026-05-01 (`solution-dates.tsv`).
   - [Measured] For 2010 XB73, the catalog's elements are 1.79e8 km from truth at JD 2461160.5, one day from their own epoch. JPL's solution is dated 2026-12-05, and its arc grew from 1 day (catalog: U 9, 18 observations) to 43 days (22 observations).
   - [Measured] 2008 JW2 is 7.1e6 km off, with a solution dated 2026-12-11 (2008 to 2026, 66 observations). 2021 N1 is 1.8e6 km off, with a solution dated 2026-11-23.
   - [Measured] For the other horizons-reanchor bodies, the error one day from the epoch has a median of 0.42 km and a 95th percentile of 26 km.
2. **Both comet failures (24P, 73P-B) are stale-unanchored in the catalog.** 67P is also stale-unanchored and has several apparitions; it resolved because its catalog epoch year (2015) matches exactly one record.
3. **Anchoring.** In this sample, nearest-anchor two-body at 91 d keeps 137 of 140 unmeasured bodies under 1e5 km (Wilson 0.939 to 0.993). The pilot's 17-asteroid fixture gave 14 of 17.

Today's catalog elements keep none of the 140 under 1e5 km over the full window, and 106 of 140 at +1 y.

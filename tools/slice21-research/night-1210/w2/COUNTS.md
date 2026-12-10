# W2: how many bodies have JPL-published non-gravitational coefficients

LEADS-grade until Nova reviews. Nothing here is a ruling. Run: S21 night 2026-12-10, worker W2 (Slice 22 input).
Every claim is tagged [measured] (run here), [read] (read in a file or page) or [inferred].
Raw data, hashes and every request: `MANIFEST.md`. Body list: `nongrav-catalog.csv` (695 rows).

## Answer in four lines

1. JPL's SBDB Query API does publish the fields: `A1 A2 A3 DT S0` and `A1_sigma A2_sigma A3_sigma DT_sigma S0_sigma` (step 1: no STOP). [read] `https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html` (field table; `A1..S0` and sigmas listed with type `number` and no description text).
2. Of Aster's 41,906 catalog bodies, **695 (1.66 %) have a published coefficient** (A1, A2, A3, DT or S0 non-null): 632 asteroids and 63 comets. 41,135 have none. [measured]
3. 626 of the 695 carry **A2 only**; A2 is present for 690 of them. A3 is present for 24, DT for 9, S0 for 1 (all comets). [measured]
4. The Query API is **not the whole picture**: it leaves out the model constants (ALN, NK, NM, NN, R0) and any non-A parameters (Bennu has none of A1/A2/A3 but has AMRAT and RHO). See "Gaps" below. [measured]

## Step 1: field names (VERIFY-FIRST)

[read] `sbdb_query.html`, "Available SBDB Fields": `A1, A2, A3, DT, S0, A1_sigma, A2_sigma, A3_sigma, DT_sigma, S0_sigma`, all `number`. The page gives no description or unit for them. Units and meanings come from the single-body API (`sbdb.api`, `orbit.model_pars`): A1 radial, A2 transverse, A3 normal acceleration, all `au/d^2`; DT "perihelion-maximum offset", `d`. [measured] from `raw/single_*.json`. S0 has no description in either place; its one non-null value is on a comet (see the HTC row below). [inferred] no further meaning is claimed here.
Constraint syntax used for the cross-check: `sb-cdata={"OR":["A1|DF",...]}` (DF = defined) [read] `sbdb_filter.html` (`sb-cdata`, max 2048 chars).
The query field names are case-sensitive and `AMRAT`/`RHO` are **not** fields (HTTP 400 `invalid field specified: 'AMRAT'`). [measured] MANIFEST #14.

## Step 2: non-null counts straight from the Query API

Pulled 2026-12-10 with `full-prec=1`. Sets: "all NEOs" = `sb-group=neo` (asteroids and comets flagged NEO, 43,549 rows); "all comets" = `sb-kind=c` (4,095 rows = 610 numbered + 3,485 unnumbered, matches `info=count`). [measured]

| set | rows | A1 | A2 | A3 | DT | S0 | any of the five |
|---|---:|---:|---:|---:|---:|---:|---:|
| all NEOs (asteroids + comets) | 43,549 | 69 | 697 | 24 | 9 | 1 | **703** |
| NEO asteroids | 43,340 | 21 | 635 | 9 | 0 | 0 | **640** |
| NEO comets (neo = Y) | 209 | 48 | 62 | 15 | 9 | 1 | **63** |
| all comets | 4,095 | 279 | 360 | 114 | 45 | 1 | **366** |
| numbered comets | 610 | 181 | 258 | 67 | 30 | 1 | 259 |
| unnumbered comets | 3,485 | 98 | 102 | 47 | 15 | 0 | 107 |

Sigma counts are within 0 to 2 of the value counts in every row (for example NEOs: A1 69 values, 67 sigmas; A2 697 values, 695 sigmas). [measured] `analysis.json`.

Which fields come together (NEO asteroids): A2 alone 618, A1+A2 8, A1+A2+A3 8, A1 alone 5, A2+A3 1, none 42,700. All comets: none 3,729, A1+A2 153, A1+A2+A3 74, A2 85, A1+A2+A3+DT 38, A1+A2+DT 7, A1 6, A2+A3 2, A1+A2+S0 1. [measured]

Cross-check by a second query path: one query over all kinds with `sb-cdata` "any of the five is defined" returns 1,008 rows. That equals the union of the two pulls above (703 NEO + 366 comets, 63 overlap = 1,006) plus exactly 2 objects that are neither NEO nor in the comet pull: `457175 (2008 GO98)` (main-belt-flag N, class OMB, A1/A2/A3 present) and `'Oumuamua (A/2017 U1)` (class HYA). Values agree string-for-string between the pulls (0 differences). [measured] `cross.mjs`. Consequence: in the whole SBDB almost every asteroid with a published coefficient is a near-Earth object.

## Step 3: join to Aster's catalog (`tests/fixtures/v2/nea-catalog-slice9.json`, by `spkId`)

[measured] 41,906 bodies, 41,906 distinct `spkId` (0 duplicates). Joined against the NEO pull and the comet pull (every catalog comet is in the NEO pull).

- Matched: **41,830**. Not found in the current NEO pull: **76** (catalog snapshot is older than today's SBDB; 3 numbered and 73 unnumbered; list in `cross.mjs` output; none of the 76 has a coefficient in the all-kinds cdata pull, so they add 0 either way).
- With any published coefficient: **695** (1.66 % of 41,906). Of these 695: A1 68, A2 690, A3 24, DT 9, S0 1. DT-only or S0-only bodies: 0.
- Field combinations in the catalog: none 41,135; A2 only 626; A1+A2 37; A1+A2+A3 16; A1 only 5; A2+A3 1; A1+A2+A3+DT 7; A1+A2+DT 2; A1+A2+S0 1.
- Kind: 632 asteroids (3,809 numbered / 37,813 unnumbered catalog rows overall), 63 comets (162 numbered + 46 unnumbered comets in the catalog; 63 have a coefficient).
- Catalog tier of the 695: 626 `visualization-tier`, 69 `not-kepler-safe` (the catalog has 348 not-kepler-safe bodies overall). The catalog has 0 `planning-tier` bodies.
- The catalog's `isCuratedNea` is false for every body (0 curated), so no "curated set" figure exists.

### Per orbit class

| class | catalog bodies matched | with any coefficient | share | A1 | A2 | A3 | DT | S0 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| AMO | 14,484 | 101 | 0.70 % | 3 | 101 | 1 | 0 | 0 |
| APO | 23,718 | 303 | 1.28 % | 12 | 300 | 6 | 0 | 0 |
| ATE | 3,382 | 228 | 6.74 % | 5 | 227 | 2 | 0 | 0 |
| IEO | 38 | 0 | 0 % | 0 | 0 | 0 | 0 | 0 |
| HTC | 36 | 9 | 25.0 % | 8 | 9 | 1 | 0 | 1 |
| ETC | 6 | 1 | 16.7 % | 1 | 1 | 0 | 0 | 0 |
| JFC | 166 | 53 | 31.9 % | 39 | 52 | 14 | 9 | 0 |
| **total** | **41,830** | **695** | 1.66 % | 68 | 690 | 24 | 9 | 1 |

The class column is the catalog's own `orbitClass`. Today's SBDB class differs for 180 matched bodies: 161 are only a case change (`ETC`->`ETc` 6, `JFC`->`JFc` 155; the catalog upper-cases them), 19 are real reclassifications (AMO<->APO 14, ATE<->APO 5). Anything keying on SBDB's `class` string must normalise case. [measured] `drift.mjs`.
The catalog excludes 1,719 current NEOs that SBDB lists today (AMO 600, APO 975, ATE 142, IEO 1, HTC 1); 8 of them have a coefficient. The catalog is a 2026-05 snapshot [read] (`closeApproachWindow` start 2026-05-01; element epoch JD 2461161.5 for most bodies, `tools/slice18-research/NEA_DRIFT_MEASUREMENT.md:20`).

### The 20 Slice 18 truth bodies (17 NEAs and 12P, 3D, 323P), for context [read] `NEA_DRIFT_MEASUREMENT.md` §2 table

Only **4 of 20** have a published coefficient: 99942 Apophis (A1 5e-13, A2 -2.902e-14), 2012 UE34 (A2 2.591e-13), 3D (A1 3.900e-9, A2 -2.540e-10), 323P (A2 -2.045e-11). The other 16, including 433, 2010 KD, 2025 VP and 12P, have none. [measured] `truth20.txt`. Note 3D and 323P read class `JFc` in SBDB. This bears on PREPACK OQ-22-2 ([read] `tools/slice22-research/prepack/PREPACK.md:93`, "one body with a published A2"): Apophis is such a body.
The older figure in the PREPACK, "21 NEAs with measurable Yarkovsky, SNR>3" (Farnocchia et al. 2013, [read] PREPACK.md:54), is now 640 NEO asteroids with a published A-term in SBDB. [measured]

## Step 4: re-derivation by a second route (single-body API)

Method: `https://ssd-api.jpl.nasa.gov/sbdb.api?spk=<id>&full-prec=1`, read `orbit.model_pars`, compare to the Query API pull value for value (same string, same sigma). The dispatch asked for five bodies; I ran six, then all 695.

| body | orbit_id | soln_date (Pacific) | Query API | single-body API | match |
|---|---|---|---|---|---|
| 99942 Apophis | 220 | 2024-06-25 | A1 5.E-13 (sig 4.892E-13), A2 -2.901766637153165E-14 (sig 1.859E-16) | same | yes |
| 101955 Bennu | 118 | 2021-01-07 | none | none of A1..S0; has `AMRAT` 2.635943157E-6 m^2/kg (EST), `RHO` 1191.53 kg/m^3 (EST) | yes (both say no A-terms) |
| 3200 Phaethon | 1064 | 2026-12-09 | A2 -6.310166802788969E-15 (sig 1.22E-16) | same | yes |
| 4179 Toutatis | 726 | 2026-06-16 | A1 -3.148561365334624E-13, A2 -7.654593431691022E-15 | same | yes |
| 67P/C-G | K284/1 | 2026-09-04 | A1 1.0425...E-9, A2 -6.7336...E-11, A3 2.9604...E-10, DT 45.667 d | same | yes |
| 85D/Boethin | 23 | 2007-09-25 | A1 0 (sig 3.862E-9), A2 0 (sig 5.669E-9) | same | yes |

(Toutatis, Phaethon, 67P and 85D were picked as a spread: an A1+A2 asteroid, an A2-only asteroid, a comet with all four, a comet whose coefficients are exactly zero.)
One more request, `sstr=99942` without `full-prec`, returns the same Apophis solution (orbit 220) with the reduced-precision A2 `-2.902e-14`; the dispatch's `sstr=` route and the `spk=` route agree to the printed precision. [measured]

**All 695 catalog bodies were then re-fetched singly** (695 x HTTP 200, 0 failures; `scan-model-pars.csv`, `scan-manifest.tsv`):

- **693 of 695 agree exactly** (value and sigma, A1..S0). [measured]
- **2 differ, in kind not in number** (finding): comets `1000504` and `1000505` (orbit_id `IAUCAT03`, no `soln_date`). The Query API returns A1/A2 for them (0.39E-8 / -0.0254E-8 and 1.27E-8 / 0.1343E-8, no sigma), but the single-body API files the same numbers as **`kind: SET`** (fixed, not estimated), with no EST A-terms. So the Query API's A1..A3 fields include fixed catalog values as well as fitted ones. Both are comets; this does not change the count of 695. [measured]
- Solution age: 345 of the 695 have `soln_date` in 2026, 115 in 2025, 85 in 2024; 3 date from 2002; the two IAUCAT03 comets have none. [measured]

## Gaps the Query API's A1..S0 do not close (read these before binding a rule to "published coefficients")

1. **Model constants are single-body only.** For 625 of the 632 catalog asteroids, `model_pars` lists fixed constants (kind `SET`): ALN=1, NK=0, NM=2, R0=1 (and NN=0 for 9 of them), i.e. a distance law with exponent 2 and unit normalising distance 1 au rather than the SBDB defaults quoted on the same records ("normalizing factor [default 0.1112620426]", "exponent k [default 4.6142]", "m [default 2.15]", "n [default 5.093]", "normalizing distance, au [default 2.808 au]"). The Query API has no field for these. An A2 without these constants cannot be turned into an acceleration. [measured] `scan-model-pars.csv`; text [read] `raw/single_99942.json`.
2. **7 asteroids list no constants at all** (Toutatis 4179; 139359, 152667, 452639, 523599, 883607; and unnumbered spkId 50615003), so the SBDB defaults presumably apply. [inferred] from the `[default ...]` wording; not checked against Horizons.
3. **All 63 catalog comets with a coefficient list no constants** (except the two IAUCAT03 comets, whose constants-free A1/A2 are SET). Presumably the standard Marsden-type comet law with the defaults. [inferred]
4. **Other non-gravitational parameters exist.** Bennu has `AMRAT` (solar-radiation-pressure area-to-mass) and `RHO` (bulk density) as estimated parameters and no A-terms. The Query API cannot return them, so "has A1/A2/A3" undercounts bodies whose orbit solution carries any non-gravitational model. How many catalog bodies carry AMRAT or similar: **not measured** (would need all 41,906 single-body calls, about 14 hours at the 1.1 s spacing used here).
5. A2 and sigma are reduced precision unless `full-prec=1`; A1 for Apophis is `5.E-13` with sigma 4.892E-13 (value smaller than 2 sigma). [measured] Counting "non-null" therefore includes poorly determined terms (Apophis A1). No significance threshold was applied.
6. Two A-values are exactly 0 (A1 and A2 of 85D/Boethin); they count as non-null. [measured]
7. Duplicate key: the `info=count` response contains the key `"info"` twice in one JSON object (JPL server behaviour; `raw/info_count.json`). Harmless, but `JSON.parse` keeps the last. [measured]

## Deviations from the dispatch

- `spk=<id>` used instead of `sstr=<id>` for the single-body calls (an SPK-ID is unambiguous; Bennu's name/number could match other records); `sstr=99942` run once as a check. Docs for `sbdb.api` itself were not read (only the Query API and filter pages); parameter names `spk`, `sstr`, `full-prec` were used from the working responses. [inferred]
- Extra work beyond the brief: the 695-body scan, the all-kinds `sb-cdata` cross-check, the Slice 18 truth-body lookup. Read-only; no repository file outside this folder was touched.
- Time stamps in `MANIFEST.md` come from this machine's clock.

## Questions for Nova

1. Should "published coefficient" mean the Query API's A1/A2/A3/DT (695 bodies) or any non-gravitational model parameter in `model_pars` (adds AMRAT/RHO bodies, count unmeasured)?
2. Do the 625 asteroids whose records carry SET constants (NK=0, NM=2, R0=1) get that law, and what do the 7 with no constants and the 63 comets get (SBDB defaults)? The constants are not in the Query API, so a data fetch per body would be needed.
3. Should poorly determined terms (Apophis A1: value below 2 sigma; coefficients with no sigma) be applied, or is a significance cut wanted?
4. The 76 catalog bodies no longer in SBDB's NEO set and the 1,719 NEOs missing from the catalog: is the catalog snapshot to be refreshed before Slice 22?

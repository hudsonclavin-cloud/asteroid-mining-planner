(draft; merged into REPORT.md at the end of the run)

## W0: egress and controls

All five hosts answered HTTP 200 on the first attempt (`w0/egress.json`, raw bodies in `w0/raw-egress.jsonl`):
NHATS 2,368 ms (the 2.6 MB mode-S summary, reused for W1 selection), Horizons 339 ms, SBDB 144 ms, NAIF `pck/`
listing 403 ms, the live site 362 ms. No host was skipped. Every JPL call in the run went through one
recording client (`lib/http.mjs`): at least 1.1 s between JPL requests, back-off on 429/503, each URL fetched once
and cached. Totals: W1 323 NHATS + 204 Horizons requests, W2 2 JPL + 1 NTRS + 1 PDF; every one returned 200.

## W1: NHATS end-to-end oracle (100 bodies, 200 trajectories)

**Question.** Fed the same asteroid positions NHATS used, does Aster's own Lambert path reproduce NHATS's published
departure C3, v∞, entry speed, control Δv, parking-orbit Δv and total Δv? And how much does using Aster's own
Keplerian positions move the answer?

**Method.** A seeded (20261205) draw of 100 bodies from the live NHATS summary (7,255 objects), disjoint from the
PR #17 sample (`w1/select.mjs`): A 45 L1 bodies departing inside support (2026–2040), B 30 L1 bodies, D 25 L2
bodies. Stage A2 is a disclosed amendment: the first L1 draw yielded too few class-A bodies, so 141 more L1-late
bodies were drawn with the same seed stream. For each body the two NHATS trajectories (min-Δv and min-duration)
were fetched (`raw-nhats.jsonl`, 323 records). Horizons ecliptic states (500@10, TDB) were fetched at the four
epochs of each trajectory (`raw-horizons.jsonl`, 204 records). Then production `lambertMultiRev` (M=0, prograde,
ICRF-equatorial) and production `entry-speed` / `delta-v` were run on both the Horizons positions and Aster's own
Keplerian positions (`w1/compute.mjs`). NHATS calendar dates are read as 0h TDB.

**Controls.** Positive control (`control.json`), PASS:
- Apophis C3 29.36133 vs NHATS 29.361.
- 2000 SG344 C3 1.50652 vs NHATS 1.507.
- Own-position values reproduce the PR #17 pilot to 1e-12.
- Orbit-solution IDs agree for all 100 bodies (after a regex fix; 2010 VZ201 uses E2024-XR3).
- Solving in the ecliptic frame instead of ICRF changes the prograde choice for 0 of 200 trajectories.

**Result.** On Horizons positions, every quantity agrees within NHATS's rounding (±0.0005 in its last digit):

| Quantity | Agree | Median abs diff | Max abs diff |
|---|---:|---:|---:|
| C3 | 199/200 | 2.4e-4 | 9.5e-4 |
| v∞ departure | 200/200 | 2.4e-4 | 5.0e-4 |
| v_rel at asteroid arrival | 200/200 | 2.6e-4 | 5.0e-4 |
| v_rel at asteroid departure | 200/200 | 2.7e-4 | 5.0e-4 |
| Entry speed, uncontrolled | 114/114 | 2.6e-4 | 4.9e-4 |
| Model-B control Δv | 199/200 | 0 | 5.0e-4 |
| Parking-orbit Δv (400 km) | 199/200 | 2.4e-4 | 5.2e-4 |
| Total Δv | 199/200 | 2.4e-4 | 6.0e-4 |

All misses except one belong to 2018 DU: every one of its epochs sits within weeks of its 2032-02-24 Earth
encounter [Speculative cause: NHATS's integrated orbit through the encounter vs a two-body arc]. The other is
2020 SK4's control Δv, 1.0017 half-units out, a rounding edge.

Declinations: with Aster's fixed J2000 obliquity only 39/400 match. With the IAU-1980 mean obliquity of date at
each trajectory's own Earth epoch, 396/400 match (`dec-obliquity-of-date.json`). This model was chosen after
seeing the data, but it has no free parameter. Aster does not display declinations from NHATS, so this is a
note for anyone using NHATS dec as an oracle.

Own-position error at the NHATS epochs:
- Inside support: median 470,000 km, p95 2.13 million km, n=160.
- After support: median 1.29 million km, max 24.2 million km, n=107.

It grows with distance from the element epoch: 1,400 km within a year, 257,000 km at 3–5.5 years, 2.14 million km
beyond 10 years. The effect on total Δv for in-support departures in 2026–2040 (n=83): median 0.015 km/s, p95
0.449, max 0.775. After support it is median 0.050 (max 0.654); for L2 bodies, median 0.020 (max 0.776).

**What would falsify it.** A second NHATS trajectory set on which Aster's Horizons-fed numbers miss by more than
rounding, outside a close-encounter epoch; or an Earth-relative entry speed definition in NHATS (see W2).

## W2: GM_EARTH and the frame of DEC-20-8's 12 km/s

**GM_EARTH.** `gm_de440.tpc` re-fetched (2026-12-05T08:45:43Z, sha256 `924ddf4f…f140`, which equals the §9.8 lock
record). Line 116: `BODY399_GM = ( 3.9860043550702266D+05 )`, in km³/s². Production
`core/constants/physical.ts:10` holds exactly this value. Frozen V1 code holds 398600.4418 (a relative difference
of 1.6e-8); it is legacy and out of scope.

**DEC-20-8 frame.** The page DEC-20-8 cites (`cneos.jpl.nasa.gov/nhats/caveats.html`, sha256 `b239b92f…`) states
the 12 km/s / 125 km limit and names no frame. The NHATS methodology paper does name one: Barbee, Mink, Adamo,
Alberding, AAS 11-444 (2011), NTRS 20110022660 (sha256 `cbae3e25…`). p. 5, "Earth Return": "Thus the key
consideration for this mission phase is the magnitude of the spacecraft's inertial velocity with respect to Earth
at the effective atmospheric entry interface altitude." The same section gives Eq. (3), the model-B control Δv
(v∞ − v∞,max), which W1 reproduces (199/200).

**Verdict: inertial (Earth-centred inertial), not atmosphere-relative.** The control is that W1's uncontrolled
entry speed, computed as inertial at r_EI = R_E + 125 km, matches NHATS 114/114. **What would falsify it:** a later
NHATS methodology revision redefining the entry speed, or the 2011 paper's r_EI (6,503.136 km) disagreeing with
the CNEOS page's 125 km. They agree: 6,378.136 + 125.

## W3: front-door render recon (skipped)

The question was already closed: `SLICE_20_FOUNDING.md:380` (§9.2, closed 2026-11-16) and `:461` (§9.7 item
4.11). See `w3/SKIPPED.md`.

## W4: the XR3 "M=1 cheaper than M=0" headline, re-derived with an independent Lambert solver

**Question.** Does an independent Lambert implementation, fed the same positions Aster used, reproduce XR3's
headline: "M=1 is the cheaper return for 51.1% of bodies (20,455 of 39,993), median saving 0.402 km/s"?

**Method.** `w4/dump.mjs` draws a seeded (20261205) sample of 240 bodies from XR3's 39,993 rows with status ok.
For each, it rebuilds XR3's return window on today's production code: the compare-path best practical window
(731×100), then the return grid t_d ∈ [t_a+8, t_a+730.5] d × TOF 182.5–1826.25 d (723×100), with arrivals after
the fixture end refused. It writes Aster's asteroid and Earth positions for every cell to binaries.
`w4/izzo_rederive.py` solves every cell with poliastro 0.17.0 `core.iod.izzo` (M=0, and M=1 on both branches;
numiter 35, rtol 1e-8) on those binaries, with a through-Sun flag written from the DEC-20-14 text rather than from
Aster's code. `w4/compare.mjs` does the comparison, with a bootstrap of B=10,000, seed 20261205.

**Controls.** For all 240 bodies, the rebuilt Aster minima equal XR3's committed 6-decimal values: M0 240/240,
M1 240/240, refused-cell count 240/240, m1Wins 240/240. The Earth lookup used for the dump equals production
`interpolateBodyState` at 2,002 test epochs. poliastro had 0 solver failures.

**Result.**

| | M=1 wins | Fraction | Median saving (km/s) |
|---|---:|---:|---:|
| XR3 global (claim) | 20,455 / 39,993 | 51.1% | 0.402 |
| XR3 rows, these 240 bodies | 112 / 240 | 46.7% | 0.337 |
| **Independent izzo, these 240** | **112 / 240** | **46.7% (95% CI 40.4–52.9%)** | **0.337 (95% CI 0.189–0.435)** |
| Independent izzo, through-Sun cells excluded | 112 / 240 | 46.7% | 0.337 |

Per body, izzo and Aster disagree on m1Wins for 0 of 240. The largest difference in a minimum is 1.3e-14 km/s at
M=0 and 1.7e-14 km/s at M=1. Both solvers find an M=1 solution on the same 225 bodies. The through-Sun exclusion
changes no body's verdict here, which matches XR3's unflagged column.

The sample is lower than the population (46.7% vs 51.1%), but not unusually so. Against XR3's own committed rows
the same 240 bodies also give 46.7% / 0.337, so the gap is sampling, not solver. An exact binomial test of 112/240
at p = 0.5115 gives two-sided p = 0.175 (expected 122.8).

**Reading.** The headline reproduces: XR3's 51.1% and 0.402 km/s sit inside both bootstrap intervals, and the
solver agrees to machine precision. This checks the Lambert implementation and the bookkeeping only. Both sides
share the same two-body model, the same Keplerian positions, the same grid and the same "minimum asteroid-departure
v∞" definition. It says nothing about whether that definition is the right mission metric, or about position error
(see W1).

**What would falsify it.** A body whose izzo minimum differs from Aster's by more than solver tolerance, on a larger
sample; or a full-population rerun whose fraction falls outside 40–53%.

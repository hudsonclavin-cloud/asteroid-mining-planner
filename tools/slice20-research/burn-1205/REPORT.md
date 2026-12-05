# S20_RESEARCH_BURN_2026-12-05: report

**LEADS-grade research evidence.** Nothing here changes `src/`, tests or the founding docs. One agent, no sub-agents.
Laptop host: Windows 11 10.0.26200, Intel Core Ultra 7 255H, Node v26.7.0, Python 3.12.10 (venv in %TEMP%).
Base: origin/main `1c51e93e45232affc0f7ad6ec76a2088c5fdc6cd`. Branch `research/s20-burn-1205`, worktree
`..\aster-burn-1205`. Run window 08:15:39Z to ~17:15Z. **Work stopped between 10:15Z and 15:00Z for a usage-limit
pause.** The mutation run had already finished by then; no workstream was cut short by it.

## Status

1. Phase 0 and W0 PASS: verify green (119 files / 405 tests, 0 failed); all five hosts reached on the first try.
2. W1 PASS: on Horizons positions, Aster's Lambert, entry-speed and Δv chain matches NHATS within published rounding for 199–200 of 200 trajectories per quantity. Every miss but one is 2018 DU, at a close-encounter epoch. Own Keplerian positions inside support move total Δv by a median 15 m/s (p95 0.45 km/s).
3. W2 PASS: GM_EARTH is unchanged and identical to production. The NHATS 12 km/s limit is an **inertial** Earth-relative speed (Barbee et al. 2011, p. 5).
4. W3 skipped (closed by §9.2). W4 PASS: poliastro izzo agrees with Aster on all 240 bodies (max 1.7e-14 km/s). The sample gives M=1 cheaper for 46.7% (95% CI 40.4–52.9%), median 0.337 km/s (0.189–0.435). XR3's 51.1% / 0.402 sit inside both intervals.
5. W5 done: 874 mutants in `porkchop-view.ts`, 618 survive. The 15 worth killing are in `w5/SURVIVORS.md`; three share one cause, no test passes `supportBoundary`. LR3's runner under-selected tests (cache-busting `?query` imports); fixing it moved only 6 of LR3's survivors to killed.

## Rulings this enables

- **DEC-20-8's 12 km/s is the inertial speed with respect to Earth at the 125 km entry interface.** [Certain] Primary source: Barbee et al. 2011, p. 5; W1 matches 114/114. *Check that would change it:* a later NHATS methodology revision that redefines entry speed as atmosphere-relative.
- **GM_EARTH (DE440, 398600.43550702266 km³/s²) lock holds with no change.** [Certain] *Check:* a new NAIF `gm_de44x.tpc` with a different BODY399_GM.
- **§9.5 item 9's second derivation is satisfied for the Lambert, entry-speed and Δv chain.** It agrees with NHATS to the third decimal on 100 new bodies, 45 of them L1 inside support. [Likely] *Check:* a close-encounter body other than 2018 DU that misses on Horizons positions.
- **XR3's M=1 headline may be cited as implementation-verified**, worded as "about half" (sample CI 40–53%). [Likely] *Check:* an independent full-population rerun landing outside 40–53%.
- **Inside support, Aster's own positions cost a median 15 m/s of total Δv against Horizons, with a tail to 0.78 km/s.** Screening-grade disclosure stands; numbers in the tail should not be shown to two decimals. [Likely] *Check:* the same comparison on departures 2035–2040 only, where element age dominates.
- **The view's support-boundary and non-elliptical refusal paths need tests before any further S18/S20 display change.** [Certain that they are untested; Likely that they matter] *Check:* a test that mounts an L1 body with `supportBoundary` and one with e ≥ 1 (sketches 1–4 in `w5/SURVIVORS.md`).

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

## W5: mutation survivors in `src/v2/porkchop/porkchop-view.ts`

**Question.** Which surviving mutants in the porkchop view are most worth killing, with refusal and honesty states
and user-visible text first?

**Method.** The repo's existing mutation setup is LR3's `tools/slice20-research/longrun/lr3-mutation/mutate.mjs`;
there is no Stryker. It was copied to `w5/mutate-win.mjs`, and only the fixes listed in its header were changed:
- W1–W4 are Windows needs: the file-URL prefix, `taskkill`, no detached spawn, and the shebang.
- **W5 is a cross-platform fix.** V8 coverage URLs carry the tests' `?name=<timestamp>` cache-busters, which the original discarded. As a result `v2-porkchop-honesty` was recorded as executing none of the view, and no mutant was ever tried against it, in LR3 as well (LR3's own data: 770 of 796 view mutants had testsExecuting = 1).

The run itself:
- Throwaway clones of `1c51e93` under `%TEMP%\burn1205-mut` with their remotes removed, each carrying the `.lr3-throwaway-copy` marker.
- A baseline of 119/119 tests passing, with the 13 importers of the view rebaselined after the W5 fix.
- All 800 LR3-operator mutants of the file, in a seeded order (20261205) across 4 workers.
- A **beyond-LR3 extension**: `w5/enumerate-text.mjs` adds 74 `text-blank` mutants, each blanking one user-visible string. LR3 never mutates strings. Module-level strings ran against all 13 importers; strings inside functions ran against the executing tests.

**Controls.**
- After every kill, `git status` was clean in all six clones.
- The badge labels 'Direct', 'Raised inclination' and 'Dogleg req.' (module level) are killed by `v2-dla-display`, the one test that checks them. That confirms the module-scope routing.
- The DLA legend strings and the AMBER advisory are killed by `v2-dla-render`.
- A pre-fix partial run was discarded except its kills; its non-kills were re-run.

**Result.**

| Set | Run | Killed (test) | Killed (compile) | Timeout | Survived |
|---|---:|---:|---:|---:|---:|
| LR3 operators | 800 | 65 | 179 | 2 | 554 (69.3%) |
| text-blank (new) | 74 | 10 | 0 | 0 | 64 (86.5%) |

The two timeouts are at `:593`/`:594`, contour loop bounds, where the honesty test ran past 128 s. They are counted
as killed, as LR3 did, and may be load-induced; six workers were running.

**Against LR3's committed outcomes:** 581 mutants match one-to-one. Of those, 6 that LR3 recorded as survivors are
now killed, all by `v2-porkchop-honesty`. None went the other way, 412 survive in both and 163 are killed in both. So
the selection defect was real but small for this file: LR3's survivor list for the view is about 99% sound.

**Survivors worth killing** (full sketches in `w5/SURVIVORS.md`): 1–3 support-boundary disclosure, de-emphasis
overlay and "(unsupported region)"; 4 the non-elliptical refusal guard; 5 the RED dogleg advisory; 6 the M=1
provenance dots; 7 the family label; 8 "Screening estimate"; 9 "Lowest C3 is not the best mission"; 10 the
empty-grid and loading states; 11 the pinned arrival date sign; 12 calendar date formatting (all 45
`jdTdbToDateParts` mutants survive); 13 the DLA ± contour pair; 14 the hover readout; 15 the family toggle labels.
Every survivor with its diff is in `w5/survivors.csv`; everything is in `w5/w5-mutation.json` and the raw NDJSON is
in `w5/raw/`.

**What would falsify it.** A survivor here that a test in `tests/` already kills when run unpruned. The 13 importers
were all tried for module-level strings, and the pruning rule is LR3's (sound, given the W5 fix). Or a sketch that,
once written, does not fail on its mutant.

## Surprises

- The usage-limit pause took 10:15Z–15:00Z out of the run. The mutation run had finished before it; the report, final verify and bundle were done after it.
- NHATS declinations use the **mean obliquity of date** (IAU-1980 at each trajectory's Earth epoch), not J2000: 396/400 vs 39/400.
- The cited NHATS caveats page states no frame for 12 km/s; only the 2011 AAS paper does.
- The live NHATS caveats page now lists a 2020–2045 departure window and an 8-day grid step.
- Apophis's support boundary is 2028-09-12, not the well-known 2029-04-13 flyby.
- 2018 DU is the only W1 body to miss on Horizons positions, and every epoch it has sits near its 2032 Earth encounter.
- W3 was dispatched as open, but §9.2 had closed it on 2026-11-16; this is the same pattern as Nova miss 11.
- LR3's mutation runner silently drops every test that imports with a `?query` cache-buster (8 test files under `tests/` use the `?name=${Date.now()}` pattern). On Windows it also records no coverage at all.
- No test anywhere passes `supportBoundary` to the porkchop view, though production does for every L1 body.
- Not one test reads a formatted calendar date from the view: all 12 month-name blanks survive all 13 importers.
- poliastro 0.17.0 needed `--ignore-requires-python` on Python 3.12 (1 failed install, then success).
- The W4 sample's M=1 fraction (46.7%) is below the population's (51.1%) by sampling alone: exact binomial p = 0.175.

## Files

`STATE.json` (checkpoint), `lib/`, `w0/`–`w5/` as described above. Raw API bodies are JSONL with url, retrievedUtc,
sha256 of the raw bytes, httpStatus and body. Every committed file is ≤ 10 MB. Scratch binaries (W4 positions, W5
clones) stay in %TEMP% and are not committed.

## Scopes and bundle

Each commit's `.dispatch-scope` listed its exact paths, and was restored with `git checkout -- .dispatch-scope`
after the commit. Commits: `45f6315` W0+W1, `cb81004` W2+W3, `8817c27` W4, `a1edd97` W5 interim, then the final
commit with this report.

**Final `npm run verify`** (worktree, 15:01:56–15:07:32Z): 119 files discovered / 119 passed / 0 failed / 0
load-timeout; 405 tests passed, 0 failed; wall clock 330.2 s. This equals the Phase 0 baseline (119/119, 405/0,
382.9 s).

**Bundle:** `C:\Users\hudso\Downloads\s20-burn-1205.bundle` = `origin/main..research/s20-burn-1205`, checked with
`git bundle verify`. A bundle cannot contain its own hash, so **its sha256 is recorded in the copy of this report in
Downloads** (`S20_RESEARCH_BURN_2026-12-05_REPORT.md`), computed with Node crypto.

Clones under `%TEMP%\burn1205-mut` and the venv `%TEMP%\burn1205-venv` are left in place for rerun. They are
throwaway and can be deleted.

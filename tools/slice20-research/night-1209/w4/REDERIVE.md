# W4: independent re-derivation of the return leg (S20-NIGHT-W4-2026-12-09-A)

LEADS-grade until Nova reviews it. Nothing here edits product code, tests, founding docs, hooks or AGENTS.

## Verdict

**AGREE, no disagreement found.** For 100 seeded L1 bodies, an independent solve of every cell of Aster's 200 x 100 paired-return grid (both families) selects the same cell, M and branch as Aster, with the same asteroid-departure v-inf, Earth-arrival v-inf and arrival C3 to within 1e-13 km/s (C3 within 4e-12 km2/s2), and reproduces all three panel counts exactly.

| Measure | Result |
|---|---|
| Selection agrees (cell, M, branch), filter ON (the panel default) | 100/100 bodies (62 with a selected return, 38 where both sides report no supported return). 95% interval: Wilson [0.963, 1.000], Clopper-Pearson [0.964, 1.000]. Over the 62 with a return only: Wilson [0.942, 1.000] |
| Selection agrees, filter OFF | 100/100 (same intervals) |
| Selected-value differences, filter ON, same cell (n = 62) | asteroid-departure v-inf max 1.1e-13, median 1.6e-15 km/s; Earth-arrival v-inf max 1.1e-13, median 1.8e-15 km/s; arrival C3 max 3.8e-12, median 3.0e-14 km2/s2 |
| Selected-value differences, filter OFF (n = 100) | v-inf dep max 1.1e-13 (median 1.6e-15); v-inf E max 1.1e-13 (median 1.8e-15); C3 max 3.8e-12 (median 2.8e-14) |
| Counts (distinct Earth-span cells, distinct hidden cells, refused through-Sun transfers) | all three equal for 100/100 bodies (Earth-span 14 bodies, 53,969 cells in all; hidden 80 bodies, 1,314,931; through-Sun 99 bodies, 87,832 transfers). Wilson [0.963, 1.000] |
| Every branch, not only the winners | 4,927,189 branches solved by both sides: max |dv-inf| 3.5e-12 km/s, max |dC3| 1.8e-10 km2/s2, per-body-max median 1.9e-13 km/s. Existence: 0 branches converged on one side only; Aster reports 0 non-converged branches in these 100 grids |
| Through-Sun flag, branch by branch | 0 mismatches over the 4.93 M branches (87,832 refused) |

Disagreements, body by body: **none.** (The comparison is built so that it could fail; see the negative controls below.)

## What was done

1. **Phase 0.** `C:\Users\hudso\aster-night-1209`, `pwd` equals `git rev-parse --show-toplevel`, origin `hudsonclavin-cloud/asteroid-mining-planner`, branch `research/s20-night-1209`, tree clean, exactly one stash ("skill drift, pre-0.5", untouched). Node `v26.7.0`. Production source: `src/v2` tree `d9a2b3436adc537b3d1326ccd30fce70b67e11b2`, clean (production modules compiled to `%TEMP%\w4-night\build` with the repo's own tsc, 17 entries, tsc exit 0, not committed).
2. **Venv** under `%TEMP%\w4-night\venv`, Python 3.12.10: numpy 1.26.4, scipy 1.17.1, lamberthub 1.0.0 (numba 0.68.1), poliastro 0.17.0 with astropy 5.3.4 (`env-pip-freeze.txt`). poliastro's first install attempt failed (`Requires-Python >=3.8,<3.11`); the second, with `--ignore-requires-python` (the way the front-b-oracle-2 run used it on 3.12.10), succeeded. No package had two failed installs.
3. **Control (dispatch item 2): PASS.** lamberthub `izzo2015` on Curtis Example 5.2 (mu 398600): max |v1 - book| 3.66e-05 km/s, max |v2 - book| 3.97e-05 km/s, both below the 1e-4 line (the book gives five significant figures, so about 4e-5 is its rounding). gooding1990 and vallado2013 also pass. Negative control: the retrograde solve misses the book v1 by 8.56 km/s. (`control_curtis.py/.json`)
4. **Sample (item 3).** The W2 method: designations sorted, `seededShuffle` (mulberry32, seed 20261209), L1 filter (10,150 L1 bodies), first 100 that have a best outbound cell. Seven L1 bodies drawn earlier have no solvable outbound cell under the page's default filter and were skipped (2026 FH13, 2021 KM, 2026 JM1, 2026 HQ3, 2019 ER, 2025 RH3, 2014 MZ5). The sample is in `sample.json`.
5. **Best outbound cell.** The page's default state, from the production modules: porkchop grid 2026-01-01 to 2040-01-01, 200 x 100, TOF 182.5 to 1826.25 d, M = 0 and M = 1 composited (`compositeGrids`), the supported-windows filter ON (`filterCellsForReadouts`), the minimum selected-branch C3 (`minSelectedC3`, the same strict-less rule as `findGlobalMinimumCell`). 42 of the 100 are M = 0 cells, 58 are M = 1.
6. **Return window.** Production `pairedReturnGridParams` from that cell's arrival: departure 8 d to 730.5 d after arrival, TOF 182.5 to 1826.25 d, 200 x 100 (the controller's constants).
7. **Dump** (`dump.mjs`, Node). For every cell of that grid: Aster's own asteroid state at the departure epoch (`propagateKeplerianStateVectors`) and Aster's own Earth state at the arrival epoch (the worker's indexed lookup), as raw Float64 under `%TEMP%` (not committed, 3.5 MB per body); plus Aster's per-branch output and Aster's own `selectPairedReturn` (filter ON and OFF) and `countReturnCells`.
8. **Independent solve and rules** (`rederive.py`, Python).
   - Solver: lamberthub `izzo2015`, prograde, tolerances 1e-12 (Aster uses 1e-8), M = 0, and M = 1 with both `low_path` settings. 60,000 solves per body.
   - Branch labels: Aster "left" is lamberthub `low_path=False`, "right" is `low_path=True`. That mapping was read off the data (not assumed), and is confirmed by the 4.93 M branch-by-branch matches, since each slot is compared with its own Aster slot.
   - DEC-20-14 from its text: refuse a converged branch whose perihelion is below 695,700 km and whose flown arc passes perihelion. Perihelion from energy and angular momentum (`h^2/(mu(1+e))`); M = 1 always passes perihelion (more than 2 pi of true anomaly); M = 0 passes it when the true-anomaly sweep from r1 to r2, measured in the perifocal frame of the textbook eccentricity vector, crosses 2 pi. This is a different formulation from `sun-arc.ts` (which compares departure and arrival true anomalies).
   - DEC-20-2: minimum asteroid-departure |v-inf| over converged, unrefused branches, ties to lower M (then earlier departure, then shorter TOF). Filter ON drops a branch whose departure is at or after the encounter (SLICE_20 section 9.11 item 9b).
   - Counts: Earth-span = arrival after the last Earth sample (read from the fixture's last record, not from Aster); hidden cell = a (departure, TOF) point with at least one selectable branch in either family and a departure at or after the encounter (read from `docs/tier-sizing-per-body.json`); refused through-Sun transfers = converged branches refused, both families.
   - Compared: the selected cell, M and branch, the three speeds, and the counts. The independent departure epochs, arrival epochs, Earth-span mask and support date also equal Aster's for every body (`inputChecksOk` true, 100/100).

## Controls and negative controls

| Control | Result |
|---|---|
| Curtis Example 5.2 (lamberthub) | PASS, 3.7e-05 km/s (book rounding); retrograde negative control 8.56 km/s |
| Endpoint closure: my own universal-variable propagator carries v1 over the TOF to r2 | 19,803 randomly sampled solved branches over 100 bodies: max position miss 5.4e-4 km, max velocity miss 2.0e-10 km/s (hyperbolic arcs included, 3,900 branches in 12 bodies). The propagator itself passes Curtis 5.2 (0.15 km from book rounding), a perturbed-v1 negative control (33 km), and a three-period circular return (0 km). `control_closure.py/.json` |
| Second solver, Gooding 1990 (lamberthub) | 36,773 branches on 150 random cells per body: max |dv1| 1.8e-11 km/s, 0 existence disagreements |
| Second implementation lineage, poliastro 0.17 core `izzo` vs Aster's own numbers | 98,672 branches on 400 random cells per body: max |dv-inf dep| 3.3e-13, max |dv-inf E| 2.6e-13 km/s, 0 existence disagreements (`poliastro_crosscheck.json`). Note lamberthub's Izzo was adapted from poliastro's, so this is a second build of one algorithm, not a different algorithm; Gooding is the different algorithm |
| Negative: selection by Earth-arrival v-inf instead | differs from Aster's pick in 61 of 62 bodies |
| Negative: M = 0 only (compare's setting) | differs in 40 of 62 |
| Negative: through-Sun threshold 1.5 solar radii, or ignoring "passes perihelion" | matches Aster's through-Sun count in 1 of 100 bodies each, against 100 of 100 for the rule as written |
| Negative: through-Sun rule switched off | changes no winner in the 62 filter-ON bodies (see "Surprising") |

## Findings (leads)

1. The return leg's headline numbers reproduce by a different Lambert implementation (Python, 1e-12 tolerance) and by a different through-Sun formulation, at 1e-13 km/s, over 4.93 M branches and 100 bodies. The K1 return leg now has an independent solver check like the outbound leg's.
2. The through-Sun rule as written in DEC-20-14 and Aster's `sun-arc.ts` agree on every one of 4.93 M branches (87,832 refused, 3,900 hyperbolic arcs inside the set). A one-line change to either the radius or the "passes perihelion" clause breaks the count agreement, so the count check is sensitive.
3. The kernel's M = 1 fail-closed region (x^2 above 0.90 in `lambert-multi-rev.ts`) did not occur: Aster reports 0 non-converged branches in these 100 grids, and the independent solver finds no extra solutions where Aster has none. So the fail-closed limit is untested by this sample, not shown correct.

## What would falsify each

- *Agreement of selection:* any body where a different solver or my rule picks another cell. The smallest margin between the winner and the runner-up (filter ON) is 2.4e-4 km/s, about 10^9 times the solver disagreement, so no near-tie could flip with these solvers. A larger or different sample (non-L1 bodies, other windows) could still find one.
- *Through-Sun agreement:* a body whose arc crosses perihelion in a way the perifocal-sweep test and the departure-versus-arrival true-anomaly test treat differently (an e near 1 or arrival almost exactly at perihelion). 0 of 4.93 M here; the winner never depended on the rule here.
- *The counts:* both sides read the same epochs (checked equal), the same encounter date and the same rule text. A mistake in the reading of DEC-20-14, S9.11 item 9b or S9.17 shared by Aster's code and my reading of it would not show here; both follow the same document.
- *Independence:* it is independent in the solve, the rule and the selection. It is not independent in the asteroid and Earth states (dumped from Aster's own providers, by the dispatch's design). An error in `propagateKeplerianStateVectors`, the Earth ingestion or the indexed lookup passes through both sides unseen. DEC-20-4's indexed-lookup check and the outbound ephemeris oracles cover those, not this run.

## Surprising (list only)

- 38 of the 100 L1 bodies get **no supported return** at the page's best outbound cell with the filter ON, on both sides. In every one the outbound arrival is before the encounter but by only 0.015 to 7.8 days, less than the 8-day minimum stay, so every return departure is at or after the encounter. The filtered best outbound cell sits against the support boundary. That is a property of the default panel, not of either solver.
- The through-Sun rule never changes the selected return in the 62 filter-ON bodies, although it refuses up to 1,478 branches per body (99 of 100 bodies have some).
- Of 100 selected returns with the filter OFF, 70 are M = 1 (60 left, 10 right) and 30 are M = 0.
- Filter ON and filter OFF pick different cells for 20 of the 62 bodies that have a supported return.
- Selected asteroid-departure v-inf ranges from 0.22 to 18.9 km/s and arrival C3 from 12.6 to 700.7 km2/s2 over the 62.
- 14 bodies have Earth-span refusals (up to 19,997 of 20,000 cells).
- Seven L1 bodies in the draw order have no solvable best outbound cell and were skipped (listed above); 107 draws gave 100 usable.

## Files (all under `tools/slice20-research/night-1209/w4/`)

`REDERIVE.md` (this), `comparison_table.md` (readable table), `comparison_table.csv` (all columns, both filter settings), `comparison_stats.json`, `results/*.json` (per body: both selections, counts, controls, branch comparison), `dump.mjs`, `rederive.py`, `compare.py`, `make_table_md.py`, `control_curtis.py/.json`, `control_closure.py/.json`, `crosscheck_poliastro.py`, `poliastro_crosscheck.json`, `sample.json`, `env-pip-freeze.txt`, `STATE.json`. Not committed: the compiled production modules and the 100 raw dumps (350 MB) under `%TEMP%\w4-night`.

Reproduce: `node dump.mjs --n 100`, then `python rederive.py --dump <scratch>/dump --out <scratch>/results`, then `python compare.py --results <scratch>/results --out .`. About 3 minutes in all on 14 cores.

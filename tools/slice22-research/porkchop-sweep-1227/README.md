# Every porkchop cell of every asteroid: the site's positions against JPL's (2026-12-27)

Leads-grade research for Slice 22. Written by Nova (Claude), started by Hudson. Nothing here ships.

**Question.** `full-pull-1226` measured how far the site's asteroid positions are off in km. This run measures what that
does to the numbers a user reads: C3, the best launch window, the LOW C3 chip, and the return leg.

    node tools/slice22-research/porkchop-sweep-1227/sweep.mjs

Plain Node, no packages, no network request. It reads the finished pull (`aster-truth-full`, never written to) and
writes one file per 250 asteroids to `Downloads/s22-porkchop/parts`. Close it at any time; the same command goes on.

## What is computed, per asteroid

| Part | Grid | Positions |
|---|---|---|
| A | the screening grid: every 7 d, 55 flight times (182 to 1,802 d), arrivals to 2060 | the site's, and JPL's |
| B | the planner page's grid, 200 x 100, M = 0 and M = 1 | the site's, and JPL's |
| C | every day to 2040, flight times every 10 d from 32 d | JPL's |
| D | the return leg for the page's best supported cell, 200 x 100, M = 0 and M = 1 | the site's; JPL's on the same leg; JPL's with Earth data to 2060 |

The solver, the propagator, the planner grids and the return selection are the site's own code, compiled by
`compile-product.mjs` into `product-js/`. `sweep.mjs` compares the sha256 of all 43 source files first and refuses to run
when one differs. "Supported" is the site's rule: L1 cells that arrive before the encounter, and every L2 cell.

## Controls, printed at the end of the run

1. The site column of part A has to reproduce `minC3` in the published screening cache. On 198 test bodies: 198 of 198,
   worst relative difference 1.5e-10.
2. Every arc that part B finds with JPL's position is flown by a separate two-body routine and has to arrive at the
   asteroid. On the test bodies: 3,947,299 arcs, worst miss 24.8 km.

Checked before delivery: positions between JPL's weekly records against the integrator of `full-pull-1226` (15,840 points,
median 3 m, 99.9% under 2 km, worst 41 km); the arc routine on 2.8 million random arcs (worst miss 2 m with equal GM);
a killed run goes on where it stopped; a damaged input file is counted as an error and named, and the run goes on; a
changed source file stops the run before it starts.

## Limits

- Two-body transfer arcs, as on the site. Only the asteroid's position changes between the two columns.
- `a_site_real_c3` is the true C3 of one exact cell. Next to a 180 degree transfer it can be huge while a cell beside it is
  fine, so read it together with `a_real_c3`, the true best of the whole grid.
- JPL's orbit solution is taken as the truth. Its own uncertainty is not included.
- `r_next` has no support rule and Earth data to 2060: it is what Slices 21 and 22 together could show, not a forecast.

## Columns

`a_` part A with departures to 2040 (`x_`: all departures; `s_`: supported cells only); `b_`, `c_`, `r_` parts B, C, D.
`_site_` the site's positions, `_real_` JPL's. `_day` days after 2026-01-01. `_low_` cells at C3 25 or below: site, JPL, both.
`b_useful` planner cells where either value is 50 or below; `b_within_01`, `b_within_1` of those, the two agree to 0.1 and 1.
`r_*_dv` asteroid-departure v-infinity in km/s, `r_*_entry` entry speed at 125 km. `hist` counts part A's cells at C3 50 or
below by tier, support, arrival year from 2026, and error (0.01, 0.1, 1, 3, 10 km2/s2, above).

## The run (added 2026-12-27)

Hudson's laptop (HUD, Intel Core Ultra 7 255H, Node v26.7.0, commit `2f5237e`), 8 workers, 4,824 s, 57,160,565,699 solves,
168 checkpoints, 41,906 bodies, 0 errors. `results/` holds its output unchanged; `summarize.py` writes `results/SUMMARY.txt`.

**Both controls hold, with one correction to the checker.** Control 1: 41,890 of 41,890, worst 2.1e-9. Control 2: four bodies
show a miss over 100 km. All four are failures of the checking routine, not of the site's solver:

| Body | Miss reported | Same arc, Runge-Kutta | Same arc, repaired routine |
|---|---|---|---|
| 2023 AR1 | 5.75e9 km | 0.54 km | 0.54 km |
| 2009 YU6 | 4.32e9 km | 0.38 km | 0.37 km |
| 468462 | 3.71e9 km | 0.31 km | 0.31 km |
| 2015 D1 (e > 1) | 1.0e5 km | 4 km | 0.33 km |

The arcs were rebuilt in the cloud with integrated positions, which reproduce the reported misses. Cause: Newton's method
cycled between two points and ran out of its 100 steps. `sweep.mjs` now halves the bracket when Newton does not close in; the
run used the version at `2f5237e`. The same routine fills in the days between JPL's weekly records, so the old and the new
version were compared there: 41,906 bodies, 1,826 weeks each, 153,040,712 calls, no difference over 1 m. The results stand.

**What it says** (leads until a Slice 22 audit repeats it):

- The best C3 a body shows holds up: 90% within 0.39 km2/s2 of the true best, and "25 or below" is right for all but 36 bodies.
- Single cells do not. The error grows with the arrival year: of the L2 cells at C3 50 or below, 99% are within 1 km2/s2 in 2026,
  65% in 2040 and 33% in 2060. L2 carries no warning on the site. L1 before its encounter holds at 96% overall.
- Out-of-date stored orbits are not the main cause: L2 bodies whose stored orbit is right to 1,000 km have 79% of their planner
  cells within 1, the 761 others 58%.
- No supported return for the page's best supported cell: 37.1% of L1 bodies (Slice 20 measured 38 of 100). With JPL's positions
  and Earth data to 2060: none of 41,891.
- The step of the screening grid costs more than the positions do: median 0.11 against 0.03 km2/s2 on the best C3.

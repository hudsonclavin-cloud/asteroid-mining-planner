# WS5: date-range grid cost (S21 longrun 1219)

**Verdict.** At today's default cell count (200 × 100 per family, M=0 then M=1 as the page computes them), every span from 60 d to 35 y takes about the same time as today's page. Medians run 0.98 to 1.30× today's, and the worst single run was 658 ms in this cloud. So no span needs a cap or a new progress state for time; the page's existing "Loading screening data…" state covers a recompute.

If R-4 kept today's departure step instead, cost grows with the span, to 2.58× at 35 y (median 1,247 ms, worst 1,524 ms here).

Two things R-4 does need, found on the way:
- a second request during a running compute is rejected, and the view would show the rejection as an error;
- with the 2026-2060 Earth data, the last valid departure date is 2060-12-30, not 2060-12-31.

All times are **cloud-relative** [measured]:

| Item | Value |
|---|---|
| Browser | headless Chromium 158.0.8127.88 |
| Host | 4 vCPU (Intel Xeon @ 2.30 GHz), 15 GB, Linux |
| Load during timing | nothing else ran (08:35:41 to 08:36:24Z) |

To scale to the laptop or a phone, time today's page there once and multiply by the `wall_vs_today_default_median` column.

## Method

**The code.** The worker is the production one, from a throwaway vite production build of e574724. Its bundle `porkchop.worker-DJn6-iOJ.js` is byte-identical to the deployed `docs/assets/porkchop.worker-DJn6-iOJ.js` (sha256 d8deec0f…; `data/manifest.tsv`) [measured].

**The harness** (`scripts/ws5.ts.txt`) drives it the way the dedicated page does:
- `createPorkchopClient` with the Earth series from `ingestSlice2Fixture`;
- `loadSlice9NeaCatalogFixture` and `resolveSlice9CatalogBody` for the default body, 2020 FK3;
- `computeDualFamilyGrids`, which sends M=0 then M=1, one in flight.

**Earth data.** The page's 2026-2040 fixture ends 2040-12-31, so the 20 y and 35 y spans need more. The harness reads a fixture whose Earth target is WS1's 2026-2060 pull; the other five targets are unchanged and the worker reads Earth only. Its 5,479 rows for 2026-2040 are identical to today's fixture. As a check, today's 14 y span on today's fixture gives a median of 498 ms, against 483 ms on the extended fixture.

**Two configurations per span**, all starting 2026-01-01, TOF 182.5–1,826.25 d, nTof 100:
- **default-cells:** nDep 200, so the departure step is the one the span implies;
- **todays-step:** today's step of 25.69 d kept, nDep = span ÷ step + 1.

**Spans.** "15 y (today's)" in the dispatch is 14 years: today's grid runs 2026-01-01 to 2040-01-01, 5,113 d (`grid-span.ts`). Both 14 y and 15 y are measured. The 35 y span ends 2060-12-30 (see finding 2).

**Runs.**
- Five timed runs per configuration, after one cold run that is reported separately.
- `wall` is the main-thread time around `computeDualFamilyGrids`, i.e. what the user waits for, including the structured clone of the cells.
- `m0`/`m1 compute` are the worker's own `compute_ms`, read from `Date.now()`, so whole milliseconds.

## Results (`timing.tsv`; ms; median and worst of 5)

| Span | Default cells: dep step | wall median | wall worst | × today | Today's step: nDep | wall median | wall worst | × today |
|---|---|---|---|---|---|---|---|---|
| 60 d | 0.30 d | 473 | 509 | 0.98 | 3 | 6 | 8 | 0.01 |
| 1 y | 1.83 d | 625 | 658 | 1.30 | 15 | 34 | 47 | 0.07 |
| 5 y | 9.18 d | 483 | 542 | 1.00 | 72 | 188 | 234 | 0.39 |
| **14 y (today)** | **25.69 d** | **483** | **585** | **1.00** | 200 | 492 | 594 | 1.02 |
| 15 y | 27.53 d | 476 | 544 | 0.99 | 214 | 604 | 661 | 1.25 |
| 20 y | 36.71 d | 564 | 573 | 1.17 | 285 | 756 | 963 | 1.57 |
| 35 y (to 2060-12-30) | 64.23 d | 492 | 540 | 1.02 | 498 | 1,247 | 1,524 | 2.58 |

**Where the time goes.** At today's span, the worker's M=0 takes about 40 ms and M=1 about 372 ms (medians), so M=1 is about 90% of the compute. The rest of the wall time, about 70 ms, is messaging and structured clone.

**Cold run.** The first compute after page load (today's span) took 566 ms: 74 + 401 ms in the worker. That is 17% over the warm median.

**Variance.** Run to run spans up to ±20%. The 1 y default-cells median (625 ms) is the only one clearly above today's. With cell count fixed, cost follows the solver's work per cell (M=1 branches), which depends on the geometry in the span, not on its length [Likely].

## Cap or progress state?

- **Position** [Likely]. At the default cell count, no span needs a cap or a new progress state on time. Cost does not depend on the span: every span is within 0.98 to 1.30× of today's page, which users already wait through behind the indeterminate "Loading screening data…" panel (`porkchop-view.ts:1390-1391`).
- **Strongest counterargument.** On a phone, today's page may already be slow, and these are cloud numbers. I have no phone or laptop measurement, so whether today's page itself warrants a determinate progress bar is open. That question is the same for every span, so it is not a reason to cap spans.
- **If R-4 keeps the step instead of the cell count,** 35 y costs 2.58× today's. A progress state then earns its place, and a cap or a coarser step becomes a real choice [Likely]. R-4's brief implies a fixed cell count ("a narrow range already makes the step finer"; synthesis §2), so this is the path not taken.
- **A cap for resolution, not time.** At the default cell count, 35 y gives a 64.2 d departure step. Under R-3's half-step label, the minimum's date is then good only to ±32 d, against ±12.9 d today and NASA's Trajectory Browser's 5 to 16 d step [the latter read in the synthesis].
  - If that resolution is unacceptable, the choice is between a span cap and a higher nDep for long spans. Keeping ≤ 25.7 d at 35 y costs 2.58× (1.25 s here).
  - At the other end, 60 d gives a 0.30 d step, finer than the 1 d Earth data. That is fine for accuracy (WS1: 0.1 km at 1 d), but the grid then resolves no new physics.

## Findings for R-4 (measured, not timing)

1. **Overlapping requests are refused** (`data/overlap.json`). With a compute running, a second `computeDualFamilyGrids` call is rejected at 0, 100 and 300 ms with "Porkchop client already has a compute in flight". The first completes, and the client works afterwards.
   - Today nothing recomputes after load, so this never shows.
   - With a date control, a change during a compute would reach `porkchop-view.ts:780-795`'s `.catch`, which calls `setError(message)`, so the panel would print that sentence in place of a grid [Likely; the view path is read from code, the rejection is measured].
   - R-4 needs a latest-request-wins queue or a worker restart.
2. **Last valid departure date.** WS1's Earth data ends 2060-12-31 00:00 TDB. A departure on 2060-12-31 (UTC midnight, which is 69.184 s later in TDB) is refused by INV-008 inside the worker as an uncaught `AssertError`. The page would see it as a worker error [measured in the first attempt, `data/drive-attempt1-log.txt`].
   - The control's upper bound is therefore 2060-12-30 for outbound grids, unless the data runs a day further.
   - The same rule makes 2040-12-31 invalid with today's fixture.
   - R-4's "refuse, never clamp" must check this before compute.

## What would change this

| Measurement | Would change the verdict if |
|---|---|
| Laptop or phone time for today's page | it is already near or over about 1 s (then the progress question is about the page, not the spans) or several seconds (then a determinate progress state is warranted on every span) |
| A body with a heavier M=1 solve than 2020 FK3 | that cost rises in proportion, the same for every span [Speculative; only the default body was measured] |
| R-4 choosing a fixed step rather than a fixed cell count | the 35 y row then needs a progress state or a cap |

## Files

| File | What it holds |
|---|---|
| `timing.tsv` | all runs, median, worst, worker compute times, ok-cell counts, ratio to today |
| `data/timing.json` | raw results |
| `data/overlap.json` | the overlapping-request probe |
| `data/drive-log.txt`, `data/drive-attempt1-log.txt` | driver logs; the first attempt holds the 2060-12-31 refusal |
| `data/manifest.tsv` | worker hashes and the extended fixture, kept in the store |
| `scripts/` | harness page, entry and build config; Playwright drivers; fixture builder; TSV writer |

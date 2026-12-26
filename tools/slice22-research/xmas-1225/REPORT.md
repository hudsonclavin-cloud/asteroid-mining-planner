# WS6. Slice 22 feasibility: integrating from one JPL state, against JPL's own trajectories

Run `xmas-1225`, revision A. Product code read at `125cdc51395ac2b161da9423b30d9b26ec13ec4a` (origin/main), compiled outside the tree, not edited. Host `vm`, Linux 6.18.44, 4 cores, Node v22.24.0. Claims are labelled [Measured] (with the file), [Likely] or [Speculative].

## Status

- Stream: complete to "Done when". Control passes, four rungs measured on all 20 bodies, cost table made. JPL requests: 0. Product untouched.
- **Result: with the Sun, eight planets, the Moon, the Sun's relativistic term and 13 large asteroids, 16 of 17 near-Earth asteroids stay within 100,000 km of JPL for the whole window (15 within 10,000 km, 14 within 1,000 km). Median largest error: 7.6 km.**
- The 14 asteroids without a deep Earth pass stay within 206 km. The three that miss 1,000 km (Apophis, 2012 UE34, 2025 HH) each pass Earth inside 130,000 km, and each is within 5 km of JPL at the last sample before its pass.
- Comets: 1 of 3 stays close (12P, 5 km). 3D and 323P reach 0.87 and 5.8 million km. The stored data has no non-gravitational terms for them.
- Same bodies, anchored two-body method (restart from JPL every 91 days): 12 to 14 of 17 asteroids within 100,000 km, 0 within 1,000 km.
- Cost here: 2.1 to 2.8 ms per body-year on one core, so about half an hour for 41,906 bodies over 20 years.
- Second route: 79 of 80 body-and-rung cells agree to under 1% of the reported error; the last one to 1.7%.
- Largest limit: 20 hand-picked bodies. They are not a sample of the catalog.

## 1. Control: the two-body numbers of the existing document

[Measured, `control/control-two-body.log`, `.tsv`] The repository's own two-body code, run as its script `tools/slice18-research/nea-drift-measure.mjs` runs it, against the 119 printed cells for the 17 asteroids in `NEA_DRIFT_MEASUREMENT.md`:

- 117 match as printed, 2 are one unit off in the last printed digit, 0 differ. The month of the largest error matches on 17 of 17.
- The two: 433 at 2040-12-27 (document 263k, here 262,464 km) and 2025 KP4's maximum (document 10.6M, here 10,548,900 km). Both look like a number rounded twice in the document [Likely].
- Both of my integrators, Sun only, land on the same 117 and 2.
- Known-bad: the Sun's GM changed by one part in a million makes 67 of 119 cells differ.

## 2. Method

- Heliocentric ICRF, TDB. Each body starts from its first truth record (2026-01-01) and is compared at all 1,044 weekly records to 2045-12-28 (19.99 years).
- Perturbers are not integrated. Their positions come from WS2's committed ten-body data, by 8-point interpolation, with both the direct pull and the pull on the Sun.
- Rungs: 1 Sun only; 2 plus eight planets and the Moon (Earth and Moon separate); 3 plus the Sun's relativistic term; 4 plus 13 large asteroids. Their positions needed no new request: 13 of the 16 asteroids in JPL's DE440 mass file have a state in the repository's own `asteroid-catalog-slice8.json`, integrated here onto a one-day grid. They carry 96% of the 16 masses' sum.
- **Constants** (`constants.tsv`): the repository's Sun GM, Earth GM and speed of light are used on every rung. Other masses come from the NAIF kernel already stored in the repository (`gm_de440.tpc`) and stay a lead.
- **Integrator: Gragg-Bulirsch-Stoer extrapolation, relative tolerance 1e-14.** Why: it was the cheapest at the accuracy needed, and it has no table of coefficients to copy wrongly. Dormand-Prince 5(4) at 1e-15 is the independent second route; it needs four to five times the force evaluations.

Controls [Measured, `tolerance/`, `ladder/ladder.log`]:

| Control | Result |
|---|---|
| Energy drift, two-body rung, worst body | 1.9e-11 relative (main route), 3.0e-13 (second route) |
| Main route against exact two-body, worst body | 0.73 km (323P); every other body under 0.5 km |
| Forward then backward, worst of 80 | 0.86 km |
| Second routes (GBS 1e-15, Dormand-Prince 1e-15) | largest gap 1.7% of the error (105140, rung 3: 0.07 km of 4.3 km); 79 of 80 cells under 1% |
| Known-bad: sign of the planets' pull on the Sun reversed | 0 of 17 asteroids within 100,000 km, against 13 as built: caught |

## 3. Results: largest distance from JPL over the window, km

[Measured, `ladder/summary-by-body.tsv`; every epoch in `ladder/errors-by-epoch.tsv`]

| Body | Rung 1 | Rung 2 | Rung 3 | Rung 4 | at 1 y | at 5 y | at 19.99 y | Best constants |
|---|---|---|---|---|---|---|---|---|
| 433 | 1.6M | 1,581 | 9.7 | 8.4 | 0.3 | 1.8 | 6.3 | 0.4 |
| 99942 | 326M | 35.8M | 145,446 | 129,649 | 3.0 | 12,474 | 103,069 | 292,320 |
| 105140 | 1.8M | 3,175 | 4.3 | 7.6 | 0.0 | 0.4 | 1.1 | 0.9 |
| 163693 | 1.8M | 1,643 | 6.1 | 6.5 | 0.3 | 1.8 | 3.6 | 0.3 |
| 1979 XB | 27.9M | 522 | 96.9 | 3.8 | 0.1 | 0.4 | 1.3 | 3.1 |
| 2017 UR52 | 8.3M | 4.0 | 4.5 | 5.0 | 0.0 | 0.4 | 5.0 | 4.8 |
| 2025 VP | 43.5M | 5,964 | 66.8 | 21.1 | 0.2 | 2.1 | 21.1 | 1.8 |
| 2022 BG4 | 29.4M | 19.9 | 8.1 | 2.7 | 0.0 | 0.2 | 2.7 | 2.3 |
| 2014 PP69 | 9.2M | 2.6 | 2.8 | 3.9 | 0.0 | 0.2 | 3.9 | 4.0 |
| 2021 CG6 | 15.2M | 599 | 328 | 4.4 | 0.1 | 0.1 | 4.4 | 1.6 |
| 2010 KD | 1.1M | 1,828 | 3.2 | 8.3 | 0.4 | 1.8 | 6.5 | 0.8 |
| 2019 SE9 | 6.3M | 652 | 3.9 | 5.2 | 0.3 | 1.2 | 4.4 | 0.3 |
| 2024 BB8 | 4.8M | 694 | 13.3 | 5.2 | 0.3 | 1.0 | 4.0 | 0.7 |
| 2025 KP4 | 9.5M | 401,101 | 206 | 206 | 1.6 | 9.1 | 167 | 13.3 |
| 2012 UE34 | 164M | 2.8M | 11,165 | 14,196 | 0.4 | 1.6 | 14,196 | 686 |
| 2025 HH | 19.0M | 435,440 | 1,452 | 1,806 | 0.4 | 2.5 | 1,762 | 70.4 |
| 2026 BX8 | 278M | 17,510 | 206 | 69.0 | 0.2 | 6.4 | 10.7 | 14.7 |
| 12P (comet) | 9.2M | 56.6 | 4.6 | 5.2 | 0.0 | 0.4 | 5.2 | 3.9 |
| 3D (comet) | 21.4M | 866,151 | 866,875 | 866,701 | 2.1 | 28.7 | 301,106 | 866,692 |
| 323P (comet) | 410M | 5.8M | 5.8M | 5.8M | 0.1 | 17,724 | 1.3M | 5.8M |

The 1, 5 and 19.99 year columns are rung 4.

"Best constants" is a sensitivity, not a rung: rung 4 with the DE440 Sun GM and Earth's oblateness (section 5). It makes Apophis worse (292,320 km against 129,649): a force is missing there, and the repository's Sun GM happens to cancel part of it.

Asteroids within a distance of JPL, of 17 [Measured, `ladder/counts.tsv`]:

| Rung | at 1 year | at 5 years | at 19.99 years | whole window | Median largest error |
|---|---|---|---|---|---|
| 1 Sun only | 14 / 1 / 0 | 4 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 9,528,143 km |
| 2 planets and Moon | 17 / 17 / 16 | 16 / 15 / 14 | 13 / 13 / 8 | 13 / 12 / 7 | 1,642.6 km |
| 3 relativity | 17 / 17 / 17 | 17 / 16 / 16 | 16 / 15 / 14 | 16 / 15 / 14 | 13.3 km |
| 4 asteroids | 17 / 17 / 17 | 17 / 16 / 16 | 16 / 15 / 14 | 16 / 15 / 14 | 7.6 km |

Each cell: under 1e5 / 1e4 / 1e3 km.

Comets (3) at rung 4: 3, 3, 3 at 1 year; 3, 2, 2 at 5 years; 1, 1, 1 at 19.99 years and over the window.

What each rung buys: the planets are nearly everything. Relativity takes the median from 1,643 km to 13 km. The large asteroids take it from 13 to 7.6 km.

## 4. Close approaches

**Apophis through 2029-04-13** [Measured, `ladder/apophis.tsv`]. The truth is weekly, so the last sample before the pass is 2029-04-12.

| Rung | Largest to 2029-04-12 | At 2029-04-12 | One week later (04-19) | One year later | Largest in window |
|---|---|---|---|---|---|
| 1 Sun only | 132,590 | 52,406 | 1,252,168 | 226,748,812 | 325,800,622 |
| 2 planets and Moon | 433 | 364 | 9,492 | 2,126,496 | 35,763,226 |
| 3 relativity | 5.0 | 2.3 | 42 | 9,742 | 145,446 |
| 4 asteroids | 4.8 | 2.1 | 38 | 8,685 | 129,649 |

The 38,011 km pass turns a 2 km error into 8,700 km a year later. It stays under 100,000 km for 15 years (to 2040-12-20).

**Every body with an approach in the fixture** [Measured, `ladder/close-approaches.tsv`, rung 4, km]:

| Body | Approach | Distance | Before | First sample after | One year after | Last sample |
|---|---|---|---|---|---|---|
| 99942 | Earth 2029-04-13 (Moon next day, 95,968) | 38,011 | 2.1 | 38 | 8,685 | 103,069 |
| 2012 UE34 | Earth 2041-04-08 (Moon same day, 379,241) | 109,649 | 3.5 | 5.8 | 3,308 | 14,196 |
| 2025 HH | Earth 2045-04-18 (Moon day before, 172,921) | 126,825 | 3.8 | 1.6 | after the window | 1,762 |
| 2019 SE9 | Earth 2043-10-01 | 5.06M | 4.3 | 4.2 | 4.2 | 4.4 |
| 163693 | Venus 2036-02-29 and 2036-10-14 | 13.1M, 11.9M | 3.3, 3.7 | 3.1, 3.5 | 3.5, 3.3 | 3.6 |
| 2026 BX8 | Earth 2026-01-12 | 14.2M | 0.0 | 0.0 | 0.3 | 10.7 |
| 323P | Mercury 2033-08-27 | 9.7M | 430,587 | 630,499 | 54,916 | 1,323,123 |

Approaches beyond about 5 million km do no visible harm. 99942 (2044, 12.0M), 2012 UE34 (2034, 12.2M) and 2025 HH (Venus 2035, 9.9M) also have distant ones, in the table file.

## 5. What the remaining error is made of (sensitivities, all leads)

[Measured, `sensitivity/sensitivity-counts.tsv`, `sensitivity-by-body.tsv`] One change at a time to rung 4:

| Change | Asteroids under 1e5 / 1e4 / 1e3 / 100 / 10 km | Median, km |
|---|---|---|
| none | 16 / 15 / 14 / 13 / 11 | 7.6 |
| **Sun GM from DE440 instead of the repository's** | 16 / 16 / 15 / 14 / 12 | **2.3** |
| that, plus Earth's oblateness (J2) | 16 / 16 / 16 / 15 / 12 | 2.3 |
| planet masses without their moons | 16 / 14 / 7 / 2 / 0 | 1,700 |
| Moon's mass placed at Earth's centre | 14 / 14 / 12 / 10 / 6 | 24 |
| without Mercury | 11 / 4 / 0 / 0 / 0 | 28,700 |
| the product's cubic interpolation of the perturbers | 16 / 15 / 14 / 13 / 11 | 7.6 |

- **The repository's Sun GM (a DE405-era value, 1.75e-10 below DE440's) is the largest single part of the few-kilometre floor.** With the DE440 value 2025 KP4 falls from 206 to 14 km and 2026 BX8 from 69 to 15 km. The constant is in a protected path; nothing was changed. It matters for an integrator, not for today's two-body display.
- **Apophis after 2029 is a missing force, not a numerical fault.** [Measured, `sensitivity/nongrav-fit.tsv`] A diagnostic, not a rung: two numbers (a tiny radial and along-track push falling with the square of the Sun's distance) were fitted only to samples before the pass. With them and Earth's oblateness, the years AFTER the pass stay within 187 km of JPL instead of 130,000. Without the oblateness: 40,400 km. Same fit on 433 and 2010 KD: numbers 100 or more times smaller. Known-bad (the along-track sign flipped): 1.8 million km. The fitted values (5.1e-13 and -2.9e-14 au/d²) are this run's, not JPL's published ones.
- **The two bad comets** depart when they come near the Sun: 323P is 4 km from JPL on 2029-05-17, before its pass of the Sun, and 461 km on 2029-07-26, after it. The missing outgassing terms are the likely cause [Likely]. 12P is on its way out, never inside 6.9 au in the window, and stays within 5 km without them.

Missing for the comets: the non-gravitational parameters (A1, A2, A3 and the model) of JPL's solution for each. Neither the fixture nor the catalog stores them, and getting them is one JPL request per body, which LOCK-14 rules out here. Parked: P-WS6-2.

## 6. Starting from the catalog's own stored states

[Measured, `catalog-anchor/`] The product already holds one state per body (`nea-catalog-slice9.json`, 41,906 bodies; 41,539 of them from Horizons at 2026-05-01). Rung 4 started from those stored states instead of the truth gives the same picture for the 17 asteroids: 16 / 15 / 15 within 1e5 / 1e4 / 1e3 km, median 7.1 km. A stored state used one day early (known-bad) puts all 17 beyond 100,000 km. For 105140 the stored state is 3.6 km from the truth at the anchor: JPL revised that orbit between the two pulls [Likely].

The three comets cannot be run this way: their stored states are from 2023, 1832 and 2021, before the window. 58 catalog bodies are marked stale like this.

## 7. Against the anchored two-body method

[Measured, `anchored-two-body/`] The 2026-12-24 result (195 of 198 within 100,000 km with an anchor every 91 days) is the dispatch's number; its branch is not in this container, so it was not checked. On this stream's 20 bodies:

| Method | JPL states used per body | Asteroids under 1e5 / 1e4 / 1e3 km | Median largest error |
|---|---|---|---|
| Two-body, restart every 91 days, nearest anchor | 81 | 14 / 12 / 0 | 3,501 km |
| Two-body, restart every 91 days, last anchor before | 81 | 12 / 7 / 0 | 14,016 km |
| Integration, rung 4 | 1 | 16 / 15 / 14 | 7.6 km |

These 20 bodies are harder than a random draw (three deep Earth passes in 17), so the 14 of 17 here does not contradict 195 of 198.

The two methods can be combined: the integration could produce the anchors that the two-body method needs. For the two failing comets the restarts win: they keep 2 of 3 comets within 100,000 km, the integration 1 of 3.

## 8. Cost on this host

[Measured, `ladder/cost.tsv`; an earlier run at the same settings in `ladder/cost.earlier-run-same-settings.tsv`] One core, median of three timings per body, one position a week.

| Rung | ms per body-year, median | mean | slowest body | 41,906 bodies x 20 years, one core (mean / all as slow as the slowest) |
|---|---|---|---|---|
| 1 | 0.074 | 0.089 | 0.27 | 1.2 min / 3.8 min |
| 2 | 0.90 | 1.09 | 2.43 | 15 min / 34 min |
| 3 | 0.98 | 1.14 | 2.40 | 16 min / 34 min |
| 4 | 1.97 | 2.47 | 5.72 | 34 min / 80 min |

Three runs at these settings gave a mean of 2.07, 2.47 and 2.79 ms for rung 4, so read these to about 20%. With one position a day, a trial on the 17 asteroids at rung 3 took 53 ms per body (`catalog-run/truth-bodies-rung3.tsv`), about 0.6 hours of one core for the catalog. The projection assumes the catalog's mix of orbits is like these 20.

## 9. What this implies for the full-catalog pull

[Likely, about 85%] The full catalog does not need a JPL trajectory per body shipped as data. An offline integration from the one state per body that the product already stores should hold most of it within a few tens of kilometres for 20 years, for under an hour or two of one core. JPL trajectories are then needed for two things: a truth set to check against, and the classes where one state is not enough, which are bodies with a deep Earth pass (inside a few hundred thousand km) and active comets. [Speculative] how many bodies are in those classes; this run did not count them.

**The single measurement that would settle it: this ladder on the 198-body truth already pulled on 2026-12-24.** It needs no new JPL request, only the branch. If every asteroid in it without a deep pass stays under 1,000 km, "truth set only" stands. If more than a few miss for any other reason, it does not.

Strongest argument against: anchoring is simpler to trust. It is JPL's own number every 91 days, it handles comets and close passes the same way as everything else, and its error cannot grow past one interval. Integration puts Aster's own physics between JPL and the screen, which needs its own standing check.

`scripts/catalog-run.mjs` would count the deep-pass bodies over the whole stored catalog, offline. It was tried on 17 bodies only, where it finds JPL's own distances (Apophis 38,013 against 38,011 km, 2012 UE34 109,650 against 109,649, 2025 HH 126,825 against 126,825). It was not run on the catalog.

## 10. What went wrong on the way

- My first bar for the control (integrator within 1 metre of exact two-body) failed: 3.8 km on 323P. Close to the Sun a small relative error grows. The bar was replaced by the dispatch's own (the printed cells), and the tolerance studied. First run kept: `control/first-run-own-bar-of-one-metre/`.
- The first ladder run used tolerance 1e-13. Its second routes differed by up to 3.7% of the error, and one of my known-bad thresholds did not trip as written. The tolerance went to 1e-14 and the known-bad was restated as a count. First run kept: `ladder/first-run-primary-tol-1e-13/`.
- In the Apophis fit, a known-bad on shuffled samples ran away and did not end; I stopped it after ten minutes and used the flipped sign instead. Its log is in `sensitivity/first-run-stopped/`.

- The whole stream was replayed with its one command in a copy of this folder (71 s): 12 result tables are byte-identical, only the timings differ.

## 11. Limits

- 20 bodies chosen for their difficulty and variety. The counts are for them, not for the catalog.
- The truth stops at 2045-12-28, though the fixture's window and the document's last column say 2046-01-01. "20 years" here is 19.99.
- The truth is weekly. An error peak between samples during a pass is not seen.
- "Distance from JPL" is not distance from the real asteroid. For a body with a poor orbit JPL's own uncertainty can be far larger.
- 3 of JPL's 16 large asteroids (65, 87, 107) have no stored state and are left out: P-WS6-3.
- Earth's oblateness uses the ICRF z axis as the pole, an approximation.
- Node 22; CI pins 24. Times are this host's.

## 12. What would change this conclusion

- "16 of 17 within 100,000 km, median 7.6 km": `sh scripts/run-all.sh <clone> <run clone> <build folder>`. It changes if a truth refresh revises an orbit, or on a different set of bodies (P-WS6-1).
- "The Sun's GM is the main part of the floor": the `sun_gm_de440` row of `sensitivity/sensitivity-counts.tsv`. It falls if another change moves the median more.
- "Apophis is a missing force": JPL's published parameters for its solution, put in place of the fitted ones, should give a similar result. If they do not, the fit absorbed something else.
- "Under an hour or two for the catalog": `node scripts/catalog-run.mjs ... --shard 0 --of 1` measures it directly.

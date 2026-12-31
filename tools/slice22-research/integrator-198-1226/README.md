# The integrator on the 198-body truth (P-WS6-1)

Nova, 2026-12-26. Grade: LEADS for the Slice 22 charter. No JPL request was sent. No product file is touched.

**Question.** The Christmas burn (`../xmas-1225/REPORT.md`, section 9) integrated 20 hand-picked bodies from one JPL state each and named the test that would settle whether that is enough for the catalog: the same ladder on the 198 bodies that Night A sampled and pulled (`../validation-1224/`). Its bar: every asteroid without a deep Earth pass stays under 1,000 km.

**Answer.** The bar is met once JPL's own push term (A1, A2, A3) is used. From one JPL state at 2026-01-01, compared with JPL at 1,044 weekly dates to 2045-12-28 (`results/counts-and-misses.txt`):

| Force model | under 100,000 km | under 10,000 km | under 1,000 km | median largest distance |
|---|---|---|---|---|
| Burn's integrator, planets + Moon + relativity + 13 asteroids + DE440 Sun GM | 197 | 197 | 194 | 1.5 km |
| The same, + JPL's push term for the 6 asteroids that have one | 197 | 197 | 196 | 1.5 km |
| Independent integrator, no large asteroids, + JPL's push term (comet model included) | 198 | 198 | 195 | 54 km |

**Every miss has a cause.**

- 2012 BB124 (1,428 km) and 390725 (1,252 km): the missing push. With JPL's A2 they fall to 1.7 and 0.9 km.
- 67P (146,549 km): the comet's outgassing. With JPL's comet model, its 45.67-day delay included, 89 km. Leaving the delay out makes it worse (250,613 km), and flipping its sign worse still (489,440 km).
- 2026 FH1 (8,625 km): it passes Earth at 134,860 km on 2026-03-16, eleven weeks after the start. This is the deep-pass class. It is not explained further here.
- 2016 AU193 and 2022 OT2 are above 1,000 km in the independent route only (1.3 and 3.7 km in the burn's), because that route leaves out the large asteroids.

**Where the push term comes from.** JPL prints A1, A2, A3 (and DT for comets) in the header of every Horizons answer for a body that has them. The burn parked this as needing new requests (P-WS6-2); for these 198 bodies it was already in the stored answers.

**Two routes.** `ladder198.mjs` imports the burn's library unchanged (extrapolation integrator, planets from its own JPL pull, 8-point interpolation). `independent.c` shares no code with it: an 8th-order Runge-Kutta method, planets from Night A's separate pull, cubic interpolation. They share JPL's truth and the DE440 masses, so neither checks those. Known-bad runs in the same batch: the planets' pull on the Sun with the wrong sign (0 of 198 under 100,000 km), the Sun's mass one part in a million off (2 under 10,000 km), no relativity (0 under 100 km).

**Limits.** This measures distance from JPL's trajectory, not from the real asteroid. 140 of the 198 are a random draw from the unmeasured stratum; the others are drawn from the harder strata. 0 failures of 140 is still compatible with a failure rate of up to about 2% (95%, rule of three), so the full pull remains the check. The start is JPL's current state: the catalog's stored states are older, and Night A found that JPL had a newer orbit solution for 21 of the 198; 3 of them had moved by more than 1,000 km. Weekly samples do not see an error peak inside a pass. Node 22 on a cloud host.

**Rerun:** `sh tools/slice22-research/integrator-198-1226/run.sh <clean clone with node_modules> <scratch folder>` (about 40 s).

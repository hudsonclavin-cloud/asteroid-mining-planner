# Front C regression probe: filter off vs base (counts only)

PASS: identical except T4 (i) and (ii)

Base 1c51e93e45232affc0f7ad6ec76a2088c5fdc6cd; this tree 541b34c2560658d65e1193e4b8d5384b8530b382; HUD; Windows_NT 10.0.26200 x64; Node v26.7.0.

- Compare bodies (real kernel, relative threshold, compare page defaults read from source): 99942, 101955, 2020 FK3, 433, 1566.
- Variants run against the base result: filter off (explicit), boundary supplied; filter absent, boundary supplied; filter off, no boundary. Results compared: 15.
- Grid cells compared (compare variants plus FK3 outbound M=0 and M=1): 1136500.
- Status changes stall -> through-sun (all legal: at least one converged branch, every converged branch through-sun): 2106; FK3 outbound {"M=0":134,"M=1":202}.
- Illegal status changes: 0. Other field differences: 0.
- New top-level fields on a compare result: support.

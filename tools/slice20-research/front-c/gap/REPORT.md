# Front C filter-method gap on an L1 sample: leads-grade evidence, not a finding

Host: HUD | OS: Windows_NT 10.0.26200 x64 | Node: v26.7.0 | Commit: 92448af845ea6936ca548400ca84a6385de94951
Wall time: 119.0 s (box 3600 s) | Stride: every 20th L1 record with an encounter (file order, first record included) | Time-box switch: none
Sample: 508 bodies of 10150 L1 records with an encounter | skipped: 0 not in the catalog, 0 not propagatable
Mean compute per body (grid + three methods): 234 ms

Compare page defaults, read from source: {"departureStartUtc":"2026-01-01","departureEndUtc":"2040-01-01","nDep":731,"nTof":100,"tofMinDays":182.5,"tofMaxDays":1826.25,"deltaKm2S2":5,"bMinCells":2,"thresholdMode":"relative","absoluteKm2S2":25}
M = 0, 731 x 100 grid, departures 2026-01-01 to 2040-01-01.

Methods: mask = cells arriving at or after the encounter are holes before segmentation (ships); drop-best = segment unfiltered, drop windows whose argmin is unsupported; drop-touching = segment unfiltered, drop any window with an unsupported member cell.
"Differ" = best window (departure JD, TOF, C3) or refusal state differs, exact comparison.

| comparison | bodies that differ | of | one has a window, the other refuses | median abs dC3 (all pairs with a window in both) | max abs dC3 | median abs dC3 (differing pairs) | max (differing) |
|---|---|---|---|---|---|---|---|
| mask vs drop-best | 161 | 508 | 117 | 0.00000 | 3.36191 | 1.08108 | 3.36191 |
| mask vs drop-touching | 247 | 508 | 164 | 0.00000 | 4.41566 | 1.10519 | 4.41566 |

Bodies where the mask reports no supported window: 53 of 508.
Bodies where the filter hides at least one window: 469 of 508.

## Ten largest disagreements, mask vs drop-best (by abs dC3; refusal-vs-window rows rank first)

| body | kind | abs dC3 | mask (depJd,tof,c3) | drop-best |
|---|---|---|---|---|
| 8566 | mask refuses, other has a window | n/a | null | 2463598.000800741,248.9141414141414,0.9999269605934437 |
| 155341 | mask has a window, other refuses | n/a | 2461398.710389782,398.3459595959596,11.271435167441526 | null |
| 302169 | mask has a window, other refuses | n/a | 2461041.500800741,232.31060606060606,5.392599900624852 | null |
| 363790 | mask has a window, other refuses | n/a | 2461090.5295678643,265.5176767676768,0.9213267870529114 | null |
| 418896 | mask has a window, other refuses | n/a | 2461167.5747733437,265.5176767676768,40.57447803473504 | null |
| 477719 | mask has a window, other refuses | n/a | 2461811.9528555353,232.31060606060606,4.607257116384782 | null |
| 523732 | mask has a window, other refuses | n/a | 2461335.6734034806,365.1388888888889,5.085842208430372 | null |
| 842474 | mask has a window, other refuses | n/a | 2462092.117239097,248.9141414141414,6.592810092991878 | null |
| 885268 | mask has a window, other refuses | n/a | 2461391.706280193,282.1212121212121,18.16333134936777 | null |
| 1996 BG1 | mask has a window, other refuses | n/a | 2461146.5624445765,464.760101010101,10.079120482583072 | null |

## Ten largest disagreements, mask vs drop-touching

| body | kind | abs dC3 | mask (depJd,tof,c3) | drop-touching |
|---|---|---|---|---|
| 52768 | mask has a window, other refuses | n/a | 2462666.4542253986,315.3282828282828,0.08612591927275076 | null |
| 155341 | mask has a window, other refuses | n/a | 2461398.710389782,398.3459595959596,11.271435167441526 | null |
| 217628 | mask has a window, other refuses | n/a | 2461104.537787042,265.5176767676768,5.00666369398468 | null |
| 251346 | mask has a window, other refuses | n/a | 2463738.0829925216,265.5176767676768,1.5886094023273167 | null |
| 302169 | mask has a window, other refuses | n/a | 2461041.500800741,232.31060606060606,5.392599900624852 | null |
| 363790 | mask has a window, other refuses | n/a | 2461090.5295678643,265.5176767676768,0.9213267870529114 | null |
| 391211 | mask has a window, other refuses | n/a | 2461377.698061015,199.10353535353536,0.1874604599432804 | null |
| 418896 | mask has a window, other refuses | n/a | 2461167.5747733437,265.5176767676768,40.57447803473504 | null |
| 477719 | mask has a window, other refuses | n/a | 2461811.9528555353,232.31060606060606,4.607257116384782 | null |
| 523732 | mask has a window, other refuses | n/a | 2461335.6734034806,365.1388888888889,5.085842208430372 | null |

Per-body rows: gap.tsv. Whether a method toggle is worth a Slice 21 candidate is decided at the Slice 21 charter with this report in hand (SLICE_20 SS9.11 item 3).

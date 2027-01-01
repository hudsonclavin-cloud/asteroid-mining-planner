# S21 mutants-1230: the last 143

Dispatch `S21_MUTANTS_REST_2026-12-30B`. Source `7d844e3` (the two files are unchanged since `eba8f36`). Runner
`tools/slice20-research/night-1209/w3/runner/mutate-win.mjs`, unchanged. LEADS-grade. Tools only: no product file changed.

## Result

143 of 143 have a result: **116 killed** (53 by the compiler, 63 by a test), **26 survived**, **1 timeout**, no source
mismatch. 8 further mutants of the 2026-12-10 list were dropped before this run because their text changed.

- **Timeout, run twice:** `porkchop-view.ts#376` (line 596, `tofIndex += 1` becomes `-= 1` in `buildContourSegments`).
  Timeout in the run (two clones busy) and again alone in c0 (192 s, `timeouts-rerun.ndjson`). The loop cannot end, so the
  test file does notice it, by hanging.
- **`porkchop-view.ts#742` was run cut.** Run again with the full 5,453-character replacement (`full-742.ndjson`):
  **killed by a test**, not by the compiler. The verdict is the same; the kind is not. Counted by valid measurements this
  run has 52 compiler kills and 64 test kills.
- **Controls:** `porkchop-view.ts#185` killed again (test); the same mutant with its original text as replacement survived.

## Cut replacements in the earlier runs

`enumerate` keeps only 200 characters of `original` and `replacement`, and `run` writes that `replacement` into the file.
An argument swap longer than that is applied as broken code, the compiler rejects it, and it is counted "killed". Of the
539 kills in the combined table, **59 are of this kind** (58 from 2026-12-09 and 2026-12-10, plus `#742` here). They say
nothing about the tests. The one that was rerun correctly was killed; the other 58 were not rerun (listed below).

## Survivors: my view

This is a view from reading the code, not a measurement: none of these was checked in a browser, and judging them is
Slice 22's work.

### Look like real gaps (7, all in `porkchop-view.ts`)

| id | line | what a user would see |
|---|---|---|
| `#503` | 860 | heatmap drawn 500 wide by 1000 high on a 1000 by 500 canvas |
| `#424` | 628 | contour segments that end on a cell's left edge drawn with the axes transposed |
| `#219` | 358 | "validated cell" pin lands off target along the departure axis (the index is scaled by (nDep+1)/(nDep-1)) |
| `#278` | 464 | markers and contours drawn one cell height too high |
| `#799` | 1456 | the legend tick "100" disappears (`'100'` is passed as the props argument) |
| `#677` | 1167 | with exactly one solvable cell hidden, the extremes still say "in this grid" |
| `#632` | 1054 | hover tooltip sits above the pointer instead of below it (cosmetic) |

### Change nothing a user could see (19)

- **`return-leg-panel.ts#2` to `#15` (14), the grid descriptor's dates and step labels.** `returnGridDescriptor` has one
  consumer, `vInfLine` to `VInfValue` to `formatGridDescriptor`, which prints "requested grid" whenever `nDep` and `nTof`
  are known, as they are here. The computed dates and steps are never printed. They would matter if that formatter changed.
- **`return-leg-panel.ts#25`, `#62`:** `toFixed` truncates 6.006 to 6 and 1.001 to 1.
- **`return-leg-panel.ts#31`:** the swapped refusal text is only used when the value is not finite, and on this path it is.
- **`porkchop-view.ts#191`:** `Math.max(a, 0)` and `Math.max(0, a)` are the same.
- **`porkchop-view.ts#396`:** differs only when a corner value equals a contour level exactly (near-equivalent).

## Outcomes

### This run alone (143 mutants at `7d844e3`), by file

| file | run | killed | survived | timeout | killed by compiler | killed by test |
|---|---|---|---|---|---|---|
| porkchop-view.ts | 25 | 15 | 9 | 1 | 9 | 6 |
| return-leg-panel.ts | 118 | 101 | 17 | 0 | 44 | 57 |
| **total** | 143 | 116 | 26 | 1 | 53 | 63 |

### This run alone, by operator

| operator | run | killed | survived | timeout | killed by compiler | killed by test |
|---|---|---|---|---|---|---|
| argument-swap | 111 | 105 | 6 | 0 | 53 | 52 |
| arithmetic-swap | 17 | 5 | 11 | 1 | 0 | 5 |
| constant-nudge | 9 | 2 | 7 | 0 | 0 | 2 |
| loop-bound-plus-1 | 1 | 1 | 0 | 0 | 0 | 1 |
| relational-swap | 5 | 3 | 2 | 0 | 0 | 3 |
| **total** | 143 | 116 | 26 | 1 | 53 | 63 |

### 2026-12-09, 2026-12-10 and this run together (1036 ids; the latest result of an id counts), by file

| file | run | killed | survived | timeout | killed by compiler | killed by test |
|---|---|---|---|---|---|---|
| paired-return-controller.ts | 22 | 17 | 4 | 1 | 10 | 7 |
| paired-return-view.ts | 1 | 1 | 0 | 0 | 1 | 0 |
| porkchop-view.ts | 845 | 375 | 468 | 2 | 193 | 182 |
| return-cell-counts.ts | 15 | 15 | 0 | 0 | 1 | 14 |
| return-grid-export.ts | 18 | 15 | 3 | 0 | 1 | 14 |
| return-leg-panel.ts | 135 | 116 | 19 | 0 | 49 | 67 |
| **total** | 1036 | 539 | 494 | 3 | 255 | 284 |

### Together, by operator

| operator | run | killed | survived | timeout | killed by compiler | killed by test |
|---|---|---|---|---|---|---|
| argument-swap | 510 | 364 | 146 | 0 | 254 | 110 |
| arithmetic-swap | 171 | 52 | 116 | 3 | 0 | 52 |
| constant-nudge | 157 | 42 | 115 | 0 | 0 | 42 |
| guard-removal | 50 | 26 | 24 | 0 | 1 | 25 |
| loop-bound-minus-1 | 10 | 3 | 7 | 0 | 0 | 3 |
| loop-bound-plus-1 | 10 | 7 | 3 | 0 | 0 | 7 |
| loop-start-plus-1 | 10 | 1 | 9 | 0 | 0 | 1 |
| relational-swap | 39 | 16 | 23 | 0 | 0 | 16 |
| sign-flip | 2 | 1 | 1 | 0 | 0 | 1 |
| text-blank | 77 | 27 | 50 | 0 | 0 | 27 |
| **total** | 1036 | 539 | 494 | 3 | 255 | 284 |

### Compiler kills that measured nothing (cut replacement)

59 of the combined "killed" results are argument swaps longer than 200 characters, applied cut: return-leg-panel.ts (12-09) 1, porkchop-view.ts (12-09) 3, paired-return-controller.ts (12-09) 1, porkchop-view.ts (12-10) 51, paired-return-controller.ts (12-10) 1, return-leg-panel.ts (12-10) 1, porkchop-view.ts (12-30) 1.

`return-leg-panel.ts#80` `porkchop-view.ts#441` `paired-return-controller.ts#158` `porkchop-view.ts#689` `porkchop-view.ts#708` `porkchop-view.ts#724` `porkchop-view.ts#733` `porkchop-view.ts#758` `porkchop-view.ts#918` `porkchop-view.ts#827` `porkchop-view.ts#895` `porkchop-view.ts#466` `porkchop-view.ts#612` `paired-return-controller.ts#157` `porkchop-view.ts#734` `porkchop-view.ts#871` `porkchop-view.ts#731` `porkchop-view.ts#675` `porkchop-view.ts#760` `porkchop-view.ts#812` `porkchop-view.ts#704` `porkchop-view.ts#676` `porkchop-view.ts#823` `porkchop-view.ts#723` `porkchop-view.ts#728` `porkchop-view.ts#786` `porkchop-view.ts#838` `porkchop-view.ts#750` `porkchop-view.ts#732` `porkchop-view.ts#804` `porkchop-view.ts#761` `porkchop-view.ts#811` `porkchop-view.ts#456` `porkchop-view.ts#729` `porkchop-view.ts#618` `porkchop-view.ts#726` `porkchop-view.ts#714` `porkchop-view.ts#735` `porkchop-view.ts#442` `porkchop-view.ts#790` `porkchop-view.ts#833` `porkchop-view.ts#834` `porkchop-view.ts#901` `porkchop-view.ts#737` `porkchop-view.ts#674` `porkchop-view.ts#922` `porkchop-view.ts#845` `porkchop-view.ts#464` `porkchop-view.ts#710` `porkchop-view.ts#642` `porkchop-view.ts#815` `porkchop-view.ts#805` `porkchop-view.ts#719` `porkchop-view.ts#429` `porkchop-view.ts#736` `porkchop-view.ts#718` `porkchop-view.ts#712` `return-leg-panel.ts#106` `porkchop-view.ts#742`

## Every survivor of this run (26)

Line numbers are at `7d844e3` (the two files are unchanged since `eba8f36`). "tests" = test files that executed the function, all of which passed.

| id | line | operator | function | original line | changed line | tests |
|---|---|---|---|---|---|---|
| `return-leg-panel.ts#7` | 121 | constant-nudge | isoDateFromJd | `return new Date((jd - 2_440_587.5) * 86_400_000).toISOString().slice(0, 10);` | `return new Date((jd - 2_440_587.5) * 86_400_000).toISOString().slice(0, (10 * 1.001));` | 6 |
| `return-leg-panel.ts#2` | 121 | argument-swap | isoDateFromJd | `return new Date((jd - 2_440_587.5) * 86_400_000).toISOString().slice(0, 10);` | `return new Date((jd - 2_440_587.5) * 86_400_000).toISOString().slice(10, 0);` | 6 |
| `return-leg-panel.ts#6` | 121 | constant-nudge | isoDateFromJd | `return new Date((jd - 2_440_587.5) * 86_400_000).toISOString().slice(0, 10);` | `return new Date((jd - 2_440_587.5) * (86_400_000 * 1.001)).toISOString().slice(0, 10);` | 6 |
| `return-leg-panel.ts#5` | 121 | constant-nudge | isoDateFromJd | `return new Date((jd - 2_440_587.5) * 86_400_000).toISOString().slice(0, 10);` | `return new Date((jd - (2_440_587.5 * 1.001)) * 86_400_000).toISOString().slice(0, 10);` | 6 |
| `return-leg-panel.ts#4` | 121 | arithmetic-swap | isoDateFromJd | `return new Date((jd - 2_440_587.5) * 86_400_000).toISOString().slice(0, 10);` | `return new Date((jd + 2_440_587.5) * 86_400_000).toISOString().slice(0, 10);` | 6 |
| `return-leg-panel.ts#3` | 121 | arithmetic-swap | isoDateFromJd | `return new Date((jd - 2_440_587.5) * 86_400_000).toISOString().slice(0, 10);` | `return new Date((jd - 2_440_587.5) / 86_400_000).toISOString().slice(0, 10);` | 6 |
| `return-leg-panel.ts#9` | 131 | arithmetic-swap | returnGridDescriptor | `departureStepLabel: `${(meta.depEndJD - meta.depStartJD) / (meta.nDep - 1)} d`,` | `departureStepLabel: `${(meta.depEndJD + meta.depStartJD) / (meta.nDep - 1)} d`,` | 6 |
| `return-leg-panel.ts#8` | 131 | arithmetic-swap | returnGridDescriptor | `departureStepLabel: `${(meta.depEndJD - meta.depStartJD) / (meta.nDep - 1)} d`,` | `departureStepLabel: `${(meta.depEndJD - meta.depStartJD) * (meta.nDep - 1)} d`,` | 6 |
| `return-leg-panel.ts#10` | 131 | arithmetic-swap | returnGridDescriptor | `departureStepLabel: `${(meta.depEndJD - meta.depStartJD) / (meta.nDep - 1)} d`,` | `departureStepLabel: `${(meta.depEndJD - meta.depStartJD) / (meta.nDep + 1)} d`,` | 6 |
| `return-leg-panel.ts#11` | 131 | constant-nudge | returnGridDescriptor | `departureStepLabel: `${(meta.depEndJD - meta.depStartJD) / (meta.nDep - 1)} d`,` | `departureStepLabel: `${(meta.depEndJD - meta.depStartJD) / (meta.nDep - (1 * 1.001))} d`,` | 6 |
| `return-leg-panel.ts#14` | 132 | arithmetic-swap | returnGridDescriptor | `tofStepLabel: `${(meta.tofMaxDays - meta.tofMinDays) / (meta.nTof - 1)} d`,` | `tofStepLabel: `${(meta.tofMaxDays - meta.tofMinDays) / (meta.nTof + 1)} d`,` | 6 |
| `return-leg-panel.ts#13` | 132 | arithmetic-swap | returnGridDescriptor | `tofStepLabel: `${(meta.tofMaxDays - meta.tofMinDays) / (meta.nTof - 1)} d`,` | `tofStepLabel: `${(meta.tofMaxDays + meta.tofMinDays) / (meta.nTof - 1)} d`,` | 6 |
| `return-leg-panel.ts#12` | 132 | arithmetic-swap | returnGridDescriptor | `tofStepLabel: `${(meta.tofMaxDays - meta.tofMinDays) / (meta.nTof - 1)} d`,` | `tofStepLabel: `${(meta.tofMaxDays - meta.tofMinDays) * (meta.nTof - 1)} d`,` | 6 |
| `return-leg-panel.ts#15` | 132 | constant-nudge | returnGridDescriptor | `tofStepLabel: `${(meta.tofMaxDays - meta.tofMinDays) / (meta.nTof - 1)} d`,` | `tofStepLabel: `${(meta.tofMaxDays - meta.tofMinDays) / (meta.nTof - (1 * 1.001))} d`,` | 6 |
| `return-leg-panel.ts#25` | 200 | constant-nudge | vectorText | `return `[${vector.map((component) => component.toFixed(6)).join(', ')}] ${RETURN_LEG_VECTOR_UNIT_FRAME}`;` | `return `[${vector.map((component) => component.toFixed((6 * 1.001))).join(', ')}] ${RETURN_LEG_VECTOR_UNIT_FRAME}`;` | 6 |
| `return-leg-panel.ts#31` | 227 | argument-swap | vInfLine | `refusal: vInfNotComputedText(noun, gridLabel),` | `refusal: vInfNotComputedText(gridLabel, noun),` | 6 |
| `return-leg-panel.ts#62` | 279 | constant-nudge | ReturnLegPanel | `arrivalDeclinationText(declination === null \|\| !Number.isFinite(declination) ? ABSENT : declination.toFixed(1)),` | `arrivalDeclinationText(declination === null \|\| !Number.isFinite(declination) ? ABSENT : declination.toFixed((1 * 1.001))),` | 6 |
| `porkchop-view.ts#191` | 336 | argument-swap | getCellAtCoordinates | `const x = Math.min(Math.max(event.clientX - rect.left, 0), rect.width - 1);` | `const x = Math.min(Math.max(0, event.clientX - rect.left), rect.width - 1);` | 9 |
| `porkchop-view.ts#219` | 358 | arithmetic-swap | getNearestCellForTarget | `: (gridParams.depEndJD - gridParams.depStartJD) / (gridParams.nDep - 1);` | `: (gridParams.depEndJD - gridParams.depStartJD) / (gridParams.nDep + 1);` | 1 |
| `porkchop-view.ts#278` | 464 | arithmetic-swap | getDisplayCoordinatesForGridPoint | `y: rowFromTop * cellHeight + cellHeight / 2,` | `y: rowFromTop * cellHeight - cellHeight / 2,` | 9 |
| `porkchop-view.ts#396` | 615 | relational-swap | buildContourSegments | `(v0 >= level ? 1 : 0) \|` | `(v0 > level ? 1 : 0) \|` | 9 |
| `porkchop-view.ts#424` | 628 | argument-swap | buildContourSegments | `() => getDisplayCoordinatesForGridPoint(depIndex, tofIndex + interpolateEdge(level, v0, v3), gridParams),` | `() => getDisplayCoordinatesForGridPoint(tofIndex + interpolateEdge(level, v0, v3), depIndex, gridParams),` | 9 |
| `porkchop-view.ts#503` | 860 | argument-swap | PorkchopView | `context.drawImage(offscreen, 0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT);` | `context.drawImage(offscreen, 0, 0, DISPLAY_HEIGHT, DISPLAY_WIDTH);` | 9 |
| `porkchop-view.ts#632` | 1054 | arithmetic-swap | PorkchopView | `y: Math.min(Math.max(event.clientY - rect.top + 12, 8), rect.height - 108),` | `y: Math.min(Math.max(event.clientY - rect.top - 12, 8), rect.height - 108),` | 9 |
| `porkchop-view.ts#677` | 1167 | relational-swap | PorkchopView | `props.hideUnsupported === true && readoutFilter !== null && readoutFilter.hiddenSolvableCellCount >= 1` | `props.hideUnsupported === true && readoutFilter !== null && readoutFilter.hiddenSolvableCellCount > 1` | 9 |
| `porkchop-view.ts#799` | 1456 | argument-swap | PorkchopView | `h('span', null, '100'),` | `h('span', '100', null),` | 9 |

## Which test file killed (this run)

| test file (kind) | kills |
|---|---|
| tests/v2-return-leg-panel.test.mjs (test) | 57 |
| tests/v2-return-leg-panel.test.mjs (compile) | 44 |
| tests/v2-porkchop-honesty.test.mjs (compile) | 9 |
| tests/v2-porkchop-view-survivors.test.mjs (test) | 2 |
| tests/v2-porkchop-honesty.test.mjs (test) | 2 |
| tests/v2-porkchop-filter-ui.test.mjs (test) | 1 |
| tests/v2-dla-render.test.mjs (test) | 1 |

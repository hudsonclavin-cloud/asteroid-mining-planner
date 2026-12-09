# W3: mutation survivors on current main (65aef1b), six files

LEADS-grade until Nova reviews. A survivor is a place where every test that executes that code still passes with the change in; it is a lead to a test gap, not a proven defect, and some survivors are equivalent mutants. Ids are `<file>#<id>` in `w3-mutation.json`; line numbers are at 65aef1b.

## What ran, and what did not

- Runner: burn-1205 W5 `mutate-win.mjs` (LR3 mutate.mjs plus its five Windows/coverage fixes; it is on branch research/s20-burn-1205, not on main) with two further changes, see `runner/mutate-win.mjs` header. Operators: LR3's plus the burn's text-blank set (`runner/enumerate-text.mjs`).
- Four throwaway clones of 65aef1b under %TEMP%, remotes removed; baseline 138/138 test files passing in each clone (`raw/baseline0..3.json`). Control: mutant `porkchop-view.ts#185` (`cells[depIndex * nTof + tofIndex]` with + changed to -, the equivalent of the burn's #1604, killed by v2-porkchop-honesty in the burn) was killed by v2-porkchop-honesty.test.mjs in clone c0 (`raw/control-c0.ndjson`). All four clones had a clean `git status` after the runs.
- **Time-boxed sample, not the full set.** 1044 mutants were enumerated (967 LR3-operator, 77 text-blank). A surviving porkchop-view mutant runs four tests (about 450 s); the full set would have taken roughly 28 hours on four workers. 166 mutants were run. The order (`raw/order-tiered.json`) is TIERED, not a pure seeded shuffle: tier A = 15 equivalents of the burn's 15; tier B = 114 text-blank and guard-removal mutants (seed 20261209); tier C = 915 others (seed 20261209). Survivor counts below are therefore for a value-targeted sample, and per-file survival rates must not be read as unbiased.
- Out of scope but relevant: the date formatter (burn entry 12) now lives in `src/v2/porkchop/format-jd.ts`, which is not one of the six files; it was not mutated.

## Outcomes per file

| File | enumerated | run | killed | survived | text-blank run / survived |
|---|---|---|---|---|---|
| return-leg-panel.ts | 143 | 10 | 9 | 1 | 4 / 1 |
| paired-return-controller.ts | 22 | 7 | 6 | 1 | 0 / 0 |
| paired-return-view.ts | 1 | 1 | 1 | 0 | 0 / 0 |
| porkchop-view.ts | 845 | 134 | 41 | 93 | 66 / 47 |
| return-cell-counts.ts | 15 | 2 | 2 | 0 | 0 / 0 |
| return-grid-export.ts | 18 | 12 | 9 | 3 | 7 / 2 |

Any other outcome (not-executed, no-importer, error, timeout): 0.

## The 15 most worth killing

Order: refusal and honesty states, then counts and field mapping, then user-visible text, then lifecycle. Each entry is one root cause; siblings are listed with their outcomes.

### 1. Non-elliptical refusal guard removed

- Mutants: `porkchop-view.ts#457` (survived)
- Where: `porkchop-view.ts` line 745, function `PorkchopView`, operator guard-removal
- Diff (primary):

```diff
- if (propagation.propagatable === false) {
+ (the whole statement is replaced by `;`: the guard and its body are removed)
```

- Why it matters: Refusal state. The S18 Item 1 comment says a hyperbolic or parabolic orbit must never reach the worker; with the guard gone the view computes anyway and shows a raw error or nothing.
- Test that would kill it: Mount PorkchopView with bodyElements whose eccentricity is >= 1 and a mock client whose computeGrid and computeDualFamilyGrids record their calls. Assert the mock received zero calls, that the rendered text contains assessPropagation(elements).message, and that neither 'Loading screening data…' nor an error string is present. Also assert the same mount with e < 1 does call the client, so the test is not satisfied by a view that always refuses.

### 2. De-emphasis overlay: every cell darkened, not only unsupported ones

- Mutants: `porkchop-view.ts#520` (survived)
- Where: `porkchop-view.ts` line 874, function `PorkchopView`, operator guard-removal
- Diff (primary):

```diff
- if (!isArrivalAfterEncounter(cell, boundary)) {
+ (the whole statement is replaced by `;`: the guard and its body are removed)
```

- Why it matters: Honesty. Darkened cells are the ones that arrive at or after the encounter. v2-porkchop-filter-ui now kills the disclosure TEXT (burn entry 1) but nothing pins WHICH cells are darkened.
- Test that would kill it: Use a recording 2D-context stub (v2-dla-render already stubs getContext) and a 3x3 grid with a supportBoundary that falls inside it. Record fillRect calls made while fillStyle === 'rgba(5,7,13,0.55)'. Assert they cover exactly the cells whose depJD + tofDays >= encounterJd (count and x/y), and none for a boundary placed after the whole grid.

### 3. RED 'Dogleg required' advisory and the feasibility badge labels blanked

- Mutants: `porkchop-view.ts#text62` (survived), `porkchop-view.ts#text5` (survived), `porkchop-view.ts#text4` (survived), `porkchop-view.ts#text3` (survived)
- Where: `porkchop-view.ts` line 1633, function `PorkchopView`, operator text-blank
- Diff (primary):

```diff
- 'Dogleg required — beyond direct-injection capability; not feasible at screening fidelity (no priced number: a plane change of this class consumes most vehicle payload).',
+ '',
```

- Why it matters: Refusal to price. The AMBER advisory is pinned by v2-dla-render (text61 killed); the RED advisory sentence, and all three badge labels 'Direct', 'Raised inclination', 'Dogleg req.', are not.
- Test that would kill it: Extend the v2-dla-render fixture with a pinned cell whose dlaDeg exceeds the site's dlaCeilingDeg. Assert the badge text equals FEASIBILITY_BADGE_LABEL.RED ('Dogleg req.'), the readout contains 'Dogleg required' and 'not feasible at screening fidelity (no priced number', and no km/s figure is attached to that advisory. Repeat for a GREEN and an AMBER cell and assert 'Direct' and 'Raised inclination'.

### 4. One hidden unsupported cell produces no notice (>= 1 becomes > 1)

- Mutants: `porkchop-view.ts#669` (survived)
- Where: `porkchop-view.ts` line 1141, function `PorkchopView`, operator relational-swap
- Diff (primary):

```diff
- return hidden >= 1 ? [shownUnsupportedCellsNotice(hidden, boundary.encounterDateLabel, boundary.encounterBody)] : [];
+ return hidden > 1 ? [shownUnsupportedCellsNotice(hidden, boundary.encounterDateLabel, boundary.encounterBody)] : [];
```

- Why it matters: Count, honesty. When the filter hides exactly one cell the user must still be told; the boundary value 1 is the case a test most easily skips.
- Test that would kill it: Mount with supportBoundary and the readout filter such that exactly one cell is unsupported and shown (and, separately, one hidden). Assert the notice from shownUnsupportedCellsNotice(1, date, body) is rendered with the text '1', and that with zero such cells no notice appears. Pin both 0, 1 and 2.

### 5. M=1 provenance dots drawn on every cell

- Mutants: `porkchop-view.ts#561` (survived)
- Where: `porkchop-view.ts` line 920, function `PorkchopView`, operator guard-removal
- Diff (primary):

```diff
- if (cell.status !== 'ok' || cell.M !== 1) {
+ (the whole statement is replaced by `;`: the guard and its body are removed)
```

- Why it matters: Honesty (DEC-5 per-cell provenance). The stipple asserts 'this cell came from M=1'; removing the guard draws it on M=0 and failed cells.
- Test that would kill it: Family toggle on, mode 'both', a composite with exactly one M=1 cell (a one-cell M=1 avoids the checkerboard rule) among eight M=0 / failed cells. Count dot fillRect calls with fillStyle 'rgba(255,255,255,0.62)' and assert exactly one, at that cell's position.

### 6. Pinned arrival date computed backwards for a non-ok pinned cell (depJD + tofDays becomes depJD - tofDays)

- Mutants: `porkchop-view.ts#242` (survived), `porkchop-view.ts#243` (killed by v2-return-leg-panel.test.mjs)
- Where: `porkchop-view.ts` line 382, function `buildPinnedReadout`, operator arithmetic-swap
- Diff (primary):

```diff
- arrivalJD: cell.depJD + cell.tofDays,
+ arrivalJD: cell.depJD - cell.tofDays,
```

- Why it matters: Field mapping. buildPinnedReadout computes arrivalJD at two sites: line 401 (ok cell; killed by v2-return-leg-panel) and line 382 (a pinned cell whose status is not 'ok' or that has no selected branch; survives). The non-ok pinned readout still publishes onPinnedCellChange.arrivalJD and the 'Arrival' row, so a reversed date is user-visible and reaches the return-leg panel.
- Test that would kill it: Pin a NON-ok cell (status 'failed' or selectedBranch null) with depJD 2461041.5 and tofDays 100 and capture the onPinnedCellChange event (v2-porkchop-honesty K7 already captures these). Assert arrivalJD === 2461141.5 and that the Arrival row text equals formatJdTdb(2461141.5).

### 7. Family label in the C3 readouts blanked

- Mutants: `porkchop-view.ts#text15` (survived), `porkchop-view.ts#text17` (survived), `porkchop-view.ts#text14` (survived), `porkchop-view.ts#text16` (survived), `porkchop-view.ts#text18` (survived)
- Where: `porkchop-view.ts` line 1194, function `PorkchopView`, operator text-blank
- Diff (primary):

```diff
- ? 'single-revolution (M=0)'
+ ? ''
```

- Why it matters: User-visible text naming which family the C3 value came from (INV-016b). Burn entry 7.
- Test that would kill it: Mount with the family toggle, switch to m0, m1 and both, and assert the Grid-extremes line contains 'single-revolution (M=0)', 'multi-revolution (M=1)' and 'families M=0 + M=1' respectively. Without the toggle, props.M = 0 and 1 must give the first two.

### 8. DLA contour level loses its sign (-iMin becomes +iMin)

- Mutants: `porkchop-view.ts#162` (survived)
- Where: `porkchop-view.ts` line 286, function `buildDlaContourLevels`, operator sign-flip
- Diff (primary):

```diff
- { value: -site.iMinDeg, strokeStyle: '#22c55e' },
+ { value: site.iMinDeg, strokeStyle: '#22c55e' },
```

- Why it matters: Math display. The +iMin level is contoured twice and DLA = -iMin is never drawn; burn entry 13. buildDlaContourLevels is exported.
- Test that would kill it: Direct unit test: for a site with iMin 28.5 and ceiling 57 assert buildDlaContourLevels returns values exactly [28.5, -28.5, 57, -57] with strokes #22c55e, #22c55e, #ef4444, #ef4444.

### 9. Export: branch-level refusal dropped; selection and cell-order disclosures blanked

- Mutants: `return-grid-export.ts#957` (survived), `return-grid-export.ts#text6` (survived), `return-grid-export.ts#text2` (survived)
- Where: `return-grid-export.ts` line 175, function `cellRefusal`, operator guard-removal
- Diff (primary):

```diff
- if (branch.refusalReason !== undefined) {
+ (the whole statement is replaced by `;`: the guard and its body are removed)
```

- Why it matters: Export honesty. cellRefusal falls back to a branch's refusalReason when the cell has none; without that fallback a refused cell exports as unrefused. The two strings state the selection rule and the cell order for anyone reading the JSON.
- Test that would kill it: Build an export from a cell with refusalReason undefined and one branch with refusalReason 'through-sun'; assert columns.refusalReason for that cell equals that reason (and that a cell-level refusal still takes precedence). Assert the exported metadata strings 'One selected branch per cell (the kernel’s own per-cell selection, not the paired-return selection…' and 'departure-major, TOF-minor (the kernel order)…' appear verbatim.

### 10. Empty and loading states blanked

- Mutants: `porkchop-view.ts#text46` (survived), `porkchop-view.ts#text45` (survived), `porkchop-view.ts#text29` (survived), `porkchop-view.ts#text53` (survived)
- Where: `porkchop-view.ts` line 1508, function `PorkchopView`, operator text-blank
- Diff (primary):

```diff
- : h('div', { style: 'font-size:13px;opacity:0.75;' }, 'No solvable cells in this grid.')
+ : h('div', { style: 'font-size:13px;opacity:0.75;' }, '')
```

- Why it matters: Honesty states. 'No solvable cells in this grid.', 'Computing…', 'Loading screening data…', 'Click a cell to pin…'. Burn entry 10.
- Test that would kill it: A mock client returning a grid where every cell has status !== 'ok': assert 'No solvable cells in this grid.' and no km²/s² value. A never-resolving mock: assert 'Loading screening data…' and 'Computing…'. No pin: assert the click-to-pin prompt.

### 11. 'Screening estimate. Actual launch geometry may differ' disclaimer blanked

- Mutants: `porkchop-view.ts#text60` (survived)
- Where: `porkchop-view.ts` line 1605, function `PorkchopView`, operator text-blank
- Diff (primary):

```diff
- 'Screening estimate. Actual launch geometry may differ (see azimuth constraints).',
+ '',
```

- Why it matters: Honesty caveat on a pinned cell. Burn entry 8.
- Test that would kill it: In v2-dla-render after pinning, assert the pinned panel contains 'Screening estimate.' and 'azimuth constraints'. One line in an existing test.

### 12. Grid label beside the C3 value blanked (pinned and extremes)

- Mutants: `porkchop-view.ts#text59` (survived), `porkchop-view.ts#text47` (survived), `porkchop-view.ts#text48` (survived), `porkchop-view.ts#text49` (survived)
- Where: `porkchop-view.ts` line 1580, function `PorkchopView`, operator text-blank
- Diff (primary):

```diff
- : `${formatNumber(pinnedReadout.c3, 6)} km²/s² (${formatJdC3GridLabel(props.gridParams)})`,
+ : `${formatNumber(pinnedReadout.c3, 6)}${formatJdC3GridLabel(props.gridParams)})`,
```

- Why it matters: Honesty: every C3 value is labelled with the grid it came from (formatJdC3GridLabel). The label and the separators survive blanking.
- Test that would kill it: Assert the pinned C3 row and each Grid-extremes line contain formatNumber(c3, 6) followed by ' km²/s² (' + formatJdC3GridLabel(gridParams) + ')' and, in extremes, the family label, 'Departure ' and ' · TOF ' parts.

### 13. pin() after dispose() is not ignored

- Mutants: `paired-return-controller.ts#143` (survived)
- Where: `paired-return-controller.ts` line 134, function `createPairedReturnController`, operator guard-removal
- Diff (primary):

```diff
- if (disposed) {
+ (the whole statement is replaced by `;`: the guard and its body are removed)
```

- Why it matters: Lifecycle honesty: a disposed controller would still start a return compute and could call onState on an unmounted panel.
- Test that would kill it: Create the controller with a recording client, call dispose(), then pin(validPin). Assert client.computeReturnGrid was never called and onState received nothing after dispose. Also dispose mid-flight and assert a late resolve does not call onState.

### 14. Entry-control refusal noun blanked

- Mutants: `return-leg-panel.ts#text3` (survived)
- Where: `return-leg-panel.ts` line 288, function `ReturnLegPanel`, operator text-blank
- Diff (primary):

```diff
- ? vInfLine('entry-control', entry.controlDvModelBKmps, arrivalLabel, grid, gridLabel, 'Entry-control \u0394v', entryControlDvText)
+ ? vInfLine('entry-control', entry.controlDvModelBKmps, arrivalLabel, grid, gridLabel, '', entryControlDvText)
```

- Why it matters: Refusal text. When the natural entry speed exceeds the limit but the entry-control Δv is not computable, the line should say 'Entry-control Δv' was not computed on this grid; blanking the noun leaves a nameless refusal.
- Test that would kill it: Render ReturnLegPanel with an entry screen where exceedsLimit is true and controlDvModelBKmps is null (or NaN). Assert the entry-control line equals vInfNotComputedText('Entry-control Δv', gridLabel) and its title is the same text.

### 15. Stale compute result applied after cancellation (two cancelled guards)

- Mutants: `porkchop-view.ts#462` (survived), `porkchop-view.ts#463` (survived)
- Where: `porkchop-view.ts` line 783, function `PorkchopView`, operator guard-removal
- Diff (primary):

```diff
- if (cancelled) {
+ (the whole statement is replaced by `;`: the guard and its body are removed)
```

- Why it matters: Race. When props change or the view unmounts, a slow earlier request must not overwrite the newer state or set loading false.
- Test that would kill it: Mock client with a deferred computeGrid. Mount with grid A (pending), re-render with grid B (resolves first with a distinguishable cell), then resolve A late. Assert the view still shows B's result. Repeat with a rejecting A and assert no error text appears.

## Comparison with the burn's 15 (`research/s20-burn-1205` w5/SURVIVORS.md, at 1c51e93)

Matched by operator and source line text, because Front C and D moved the code (the burn's ids no longer exist).

| Burn # | Burn mutant | Now (id: outcome) |
|---|---|---|
| 1 | support-boundary disclosure text blanked | text7: killed by v2-porkchop-filter-ui.test.mjs; text8: killed by v2-porkchop-filter-ui.test.mjs; text6: killed by v2-porkchop-filter-ui.test.mjs |
| 2 | de-emphasis guard removed | 520: survived |
| 3 | (unsupported region) blanked | text50: killed by v2-porkchop-filter-ui.test.mjs; text51: killed by v2-porkchop-filter-ui.test.mjs |
| 4 | non-elliptical refusal guard removed | 457: survived |
| 5 | RED Dogleg advisory blanked | text62: survived |
| 6 | M=1 dot guard removed | 561: survived |
| 7 | family label in C3 readouts blanked | text15: survived; text17: survived |
| 8 | Screening estimate disclaimer blanked | text60: survived |
| 9 | Lowest C3 is not the best mission blanked | text44: killed by v2-porkchop-filter-ui.test.mjs |
| 10 | No solvable cells blanked | text46: survived |
| 11 | pinned arrivalJD depJD - tofDays | 242: survived; 243: killed by v2-return-leg-panel.test.mjs |
| 12 | displayed dates shifted (jdTdb + 0.5) | NOT RUN: code moved to format-jd.ts, outside the six files |
| 13 | DLA contour sign lost | 162: survived |
| 14 | hover readout "Solver status: " blanked | text32: survived |
| 15 | family option labels blanked | text0: survived; text1: survived; text2: survived |

Burn entries whose current equivalents are ALL killed: 1, 3, 9. Entries with at least one surviving or unrun equivalent remain open.

## Next in line (not in the 15)

Family option labels (text0-2, lines 56-58), hover readout labels (text31-35, lines 1418-1424), pinned readout row labels (text54-58, 1549-1570), 'Grid extremes' / 'Pinned cell' headings (text43, text52), the validated-target guard (#738, line 1364), buildPinnedReadout guard (#241, line 378), and the M-family explainer sentences (text21, text23, text26). Pixel-level survivors (marker offsets, stroke widths, tooltip clamping, contour interpolation guards at lines 559-625) are low value.

## All survivors in the sample

See `survivors.csv` (id, file, function, operator, line, outcome, tests executing, tests run, original line, mutated line). Raw NDJSON: `raw/results-w0..3.ndjson`.

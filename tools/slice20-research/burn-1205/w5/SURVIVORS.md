# W5: the 15 `porkchop-view.ts` survivors most worth killing

LEADS-grade. Each entry is one surviving mutant, with its siblings in brackets. A survivor is a place where every
test that runs that code still passes with the change in. That is a lead to a test gap, not a proven defect.
Ids are `src/v2/porkchop/porkchop-view.ts#<id>` in `w5-mutation.json`. Line numbers are at commit `1c51e93`.

**Order:** refusal and honesty states first, then user-visible text, then display math.

**What "tests run" means:** the tests that imported the module and executed the function. For `PorkchopView` and
the helpers that is `v2-porkchop-honesty` and `v2-dla-render`. For module-level strings, all 13 importers ran.

**One root cause covers entries 1–3.** No test anywhere passes `supportBoundary` to the view. The L1 encounter
de-emphasis, the dashed curve and all three of its disclosures are unexercised, even though production passes the
boundary for every L1 body (`src/v2/app/porkchop/main.ts:1100`). A single fixture would cover them: a 3×3 grid with
a boundary that falls inside it.

1. **Support-boundary disclosure text blanked**
   - Mutant: `#text41`, `:1352`. The string `'Darkened cells arrive after it — computed from an orbit that encounter invalidates. Colour is still C3.'` becomes `''`. [Sibling `#text40`, `:1351`: "Dashed curve: arrival on the … encounter."]
   - Test that would kill it: mount `PorkchopView` with a mock client returning a 3×3 grid and `supportBoundary = { encounterJd, encounterDateLabel: '2032 Feb 24', encounterBody: 'Earth' }`, placed so that some cells arrive after it. Assert the text contains "Darkened cells arrive after it" and "Dashed curve: arrival on the 2032 Feb 24 Earth encounter". Then mount without the boundary and assert both phrases are absent, so the disclosure appears only for L1 bodies.

2. **De-emphasis overlay guard removed**
   - Mutant: `#1932`, `:850`. `if (!isArrivalAfterEncounter(cell, boundary)) continue;` is deleted, so every cell is darkened, not only the unsupported ones. [Siblings at `:873`, the curve's in-range test: `#1961` guard, `#1962` and `#1963` relational, `#1964` arithmetic, `#1965` nudge.]
   - Test that would kill it: use the same fixture with a recording 2D-context stub; `v2-dla-render` already stubs `getContext`. Record the `fillRect` calls made while `fillStyle === 'rgba(5,7,13,0.55)'`. Assert that they cover exactly the cells whose `depJD + tofDays >= encounterJd`: count and positions. For `:873`, assert the dashed path (`setLineDash([5,4])`) has a `moveTo` or `lineTo` for each departure column whose boundary TOF lies in the grid, including a column landing exactly on `tofMin`, and none for the others.

3. **"(unsupported region)" in Grid extremes blanked**
   - Mutant: `#text59`, `:1440`. The suffix ` encounter (unsupported region)` is blanked. [Sibling `#text58`, " · arrives after the ".]
   - Test that would kill it: use the fixture with `showGridExtremes: true` and the minimum-C3 cell placed after the encounter. Assert the extremes button text contains "arrives after the 2032 Feb 24 encounter (unsupported region)". Then move the minimum before the encounter and assert the suffix is absent.

4. **Non-elliptical refusal guard removed**
   - Mutant: `#1869`, `:721`. `if (propagation.propagatable === false) { …; return }` is deleted. The view then sends a hyperbolic orbit to the worker, which the S18 Item 1 comment says must never happen.
   - Test that would kill it: mount `PorkchopView` with `bodyElements` that have `e >= 1`, with a mock client whose `computeGrid` and `computeDualFamilyGrids` record calls. Assert the mock received 0 calls, the text shows `assessPropagation(elements).message`, and no "Loading screening data…" text remains. Today nothing renders a non-propagatable body through the view at all, so the refusal branch at `:1295` is also untested.

5. **RED "Dogleg required" advisory blanked**
   - Mutant: `#text70`, `:1533`. The AMBER advisory (`#text69`) is killed by `v2-dla-render`, but RED is not, so a refusal-to-price statement can vanish silently.
   - Test that would kill it: extend the `v2-dla-render` fixture with a cell whose `dlaDeg` exceeds the selected site's `dlaCeilingDeg`, then pin it. Assert the badge reads "Dogleg req." and the readout contains "not feasible at screening fidelity (no priced number". Also assert no km/s Δv figure is attached to that advisory.

6. **M=1 provenance-dot guard removed**
   - Mutant: `#1993`, `:906`. `if (cell.status !== 'ok' || cell.M !== 1) continue;` is deleted, so the "this cell is M=1" dots are drawn on every cell, including M=0 and failed cells. That breaks the DEC-5 per-cell provenance in "both" mode. [Sibling `#1994`.]
   - Test that would kill it: run with family toggle on and mode `both`, using a composite where exactly 2 of 9 cells have `M === 1`. With a recording context, count the dot `fillRect` calls of size `dotSize` and assert they equal the M=1 cells, excluding the checkerboard rule at `:915`. A one-cell-M=1 grid avoids the checkerboard entirely.

7. **Family label in C3 readouts blanked**
   - Mutant: `#text19`, `:1101`. `'single-revolution (M=0)'` is blanked. [Siblings `#text18`, "families M=0 + M=1", `:1099`, and `:1102`/`:1104`/`:1105`.]
   - Test that would kill it: the title must name what is on screen (the comment at `:1093`). Mount with the family toggle, switch to `m0`, `m1` and `both`, and assert that the Grid-extremes line includes "single-revolution (M=0)", "multi-revolution (M=1)" and "families M=0 + M=1" respectively. Without the toggle, set `props.M = 1` and assert "multi-revolution (M=1)".

8. **"Screening estimate" disclaimer blanked**
   - Mutant: `#text68`, `:1505`. The pinned-cell caveat "Screening estimate. Actual launch geometry may differ (see azimuth constraints)." becomes empty.
   - Test that would kill it: in `v2-dla-render`, after pinning, assert the pinned panel contains "Screening estimate.". One line in an existing test.

9. **"Lowest C3 is not the best mission" disclaimer blanked**
   - Mutant: `#text50`, `:1412`. The Grid-extremes framing sentence is blanked. [Siblings: the labels at `:1422`/`:1423`.]
   - Test that would kill it: with `showGridExtremes: true`, assert the panel text contains "Lowest departure C3 is not the best mission", "Lowest departure C3 in this grid" and "Highest departure C3 in this grid".

10. **Empty-grid state blanked**
    - Mutant: `#text52`, `:1417`. "No solvable cells in this grid." is blanked. [Sibling `#text51` "Computing…" at `:1415`; `#text33` "Loading screening data…" at `:1298`.]
    - Test that would kill it: use a mock client returning a grid where every cell has `status !== 'ok'`. Assert "No solvable cells in this grid." appears, and that neither "Lowest departure C3" nor a km²/s² value does. With a never-resolving mock, assert "Loading screening data…" and "Computing…".

11. **Pinned arrival date computed backwards**
    - Mutant: `#1662`, `:399`. `arrivalJD: cell.depJD + cell.tofDays` becomes `cell.depJD - cell.tofDays`. The pinned "Arrival" shows a date before departure, and `onPinnedCellChange` publishes it.
    - Test that would kill it: pin a cell with `depJD = 2461041.5` and `tofDays = 100`. Assert the readout's `arrivalJD === 2461141.5`, through the `onPinnedCellChange` callback (`v2-porkchop-honesty` K7 already captures these events). Also assert the "Arrival" row text equals `formatJdTdb(2461141.5)`, which needs entry 12.

12. **Displayed calendar dates shifted**
    - Mutant: `#1536`, `:266`. `jdTdb + 0.5` becomes `jdTdb - 0.5`, so every Departure, Arrival and axis date moves by one day. [Siblings: all 45 mutants in `jdTdbToDateParts` (`:266`–`:282`) survive. All 12 month-name blanks at `:48` (`#text3`–`#text14`) survive all 13 importing tests, so no test reads a formatted date.]
    - Test that would kill it: export `formatJdTdb`, or check through the DOM. Assert `2451545.0 → '2000 Jan 01'`, `2461041.5 → '2026 Jan 01'`, `2299160.5 → '1582 Oct 15'` (the Gregorian switch, exercising `:270`), and a 29 February date. Then assert one rendered "Departure" row matches.

13. **DLA contour levels lose their sign**
    - Mutant: `#1534`, `:259`. `{ value: -site.iMinDeg }` becomes `{ value: site.iMinDeg }`. The +iMin level is then contoured twice and the DLA = −iMin crossing is never drawn, which is exactly the Phase E audit M-D defect the comment at `:252` guards against. [Sibling `#1535`, `:261`, `-dlaCeilingDeg`.]
    - Test that would kill it: `buildDlaContourLevels` is exported. For a site with iMin 28.5 and ceiling 57, assert the returned values are exactly `[28.5, -28.5, 57, -57]` with strokes `#22c55e, #22c55e, #ef4444, #ef4444`. This is a direct unit test, no render needed.

14. **Hover readout labels blanked**
    - Mutant: `#text36`, `:1326`. "Solver status: " is blanked. [Siblings: `#text37` "Family: M=", and `:1330`/`:1331`.]
    - Test that would kill it: dispatch a `pointermove` on the canvas at a cell centre, with `getBoundingClientRect` stubbed as `v2-dla-render` already does. Assert the tooltip shows "Solver status: ok", "Family: M=0" and the cell's Departure and TOF. Dispatch `pointerleave` and assert the tooltip is gone. `handlePointerMove` currently runs in no test.

15. **Module-level family option labels blanked**
    - Mutant: `#text0`–`#text2`, `:39`–`:41`. 'Both (M=0 + M=1)', 'M=0 only' and 'M=1 only' survive all 13 importing tests.
    - Test that would kill it: mount with `showFamilyToggle: true` (`:659`). Assert the three option labels in the toggle, then click 'M=1 only' and assert the title switches to "… — M=1".

## Not chosen, and why

- About 330 argument swaps and constant nudges in canvas drawing code: stroke widths, dash lengths, marker offsets, tooltip clamping. They are real gaps but low value, and a test would mostly pin pixel constants.
- `findGlobalMinimumCell` `<` to `<=` (`:538`): it changes only which of two exactly-equal minima is chosen. Probably equivalent in practice.
- `buildPinnedReadout` guard (`:376`): with `selectedBranch === null`, the unguarded path produces the same nulls. It differs only for a non-ok cell that carries a branch index. Worth one test, but lower than the above.

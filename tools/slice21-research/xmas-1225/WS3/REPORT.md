# WS3. The departure date-range control

Run `xmas-1225`, revision A. Base `125cdc51395ac2b161da9423b30d9b26ec13ec4a` (origin/main, 2026-12-25). Host `vm`, Linux 6.18.44, 4 cores, Node v22.24.0, Chromium 159.0.8154.112 with a software renderer (SwiftShader). Every time in this report is CLOUD-RELATIVE.

## Status

- Stream: complete as research. Nothing in the product changed; the prototype exists only as three patch files. JPL requests sent by this stream: 0.
- Delivered: reader inventory (38 rows); prototype as three patches on the base (5 product files, 3 new test files with 26 tests, no protected path, no existing test changed); truth-sweep table; default-page proof; layout screenshots; copy tokens with their width at 382 px.
- Verify, fresh clone at the base: before 174 files, 748 tests, 0 failed; after the three patches 177 files, 774 tests, 0 failed (3 files and 26 tests added). [Measured] `data/proof-verify-summary.txt` (the two full logs, 8.6 MB each, stay in the store and are not in the branch).
- Mutants: 43 of 43 killed, each by a named test. The brief's three kinds and the fourth (a replaced result applied after a newer request) are among them.
- Truth sweep: 15 bodies by 6 ranges, 90 pages, 8,923 label checks against values recomputed by a separate route: no wrong label; 1 check fails for a measuring reason (the curve is hidden under contour lines) and passes the recheck.
- Default URL: 7 pages and 85 page states (15 bodies, on load and with 5 cells pinned): no line removed, every number and every plot pixel identical. The only new text is token lines: 3 for the control, 1 for LOCK-9.
- Bounds come from the loaded data: the same code gives 2040-12-30 as the last valid date with today's data and 2060-12-30 with WS2's 2060 data.
- Found and fixed inside the stream: after a range change, the earlier grid's lowest C3 stood under the new range's labels for one frame. My first measuring script missed it, and my first fix broke an existing test (section 9).
- Layout: the control fits at 382, 1024 and 1440 px in 8 states; nothing overlaps, nothing is cut.
- Rulings needed: 11 (section 11). The two with consequences outside this control: LOCK-9 says plus or minus 12.9 d and the page computes 12.847 d; with Earth data to 2060 the default page's return leg changes behind pins from mid-grid on.
- Not verified: any browser other than Chromium 159; touch date pickers; screen readers; the tour's own steps in a browser (section 13).
- Parked: P-WS3-1 to P-WS3-6 in `PARKED.md`.

## 1. What was asked and where each answer is

| Done when (dispatch) | Where |
|---|---|
| the inventory | `reader-inventory.tsv` (38 rows), raw search `reader-hits.tsv` (795 lines), `reader-hits-by-name.tsv`; section 3 |
| the patch set with tests and mutants | `patches/` (three files and `INDEX.tsv`), `mutants-ws3.tsv`, `history/fail-first-*.txt`; sections 4 and 8 |
| the truth-sweep table | `truth-sweep-by-label.tsv`, `truth-sweep-checks.tsv` (8,923 rows), control `truth-sweep-control-by-label.tsv`; section 5 |
| the default-page proof | `default-page-seven-*.tsv`, `default-page-15-bodies-*.tsv`; section 6 |
| the screenshots | `layout/` (33 pictures, `layout.tsv`); section 7 |
| the copy tokens with their width at 382 px | `copy-tokens.tsv`, `layout/token-widths.tsv`; section 10 |

## 2. The facts the dispatch asked to re-check

| Fact carried from 2026-12-19 | Re-checked | Evidence |
|---|---|---|
| Span 2026-01-01 to 2040-01-01, 5,113 d, 200 by 100 cells | [Measured] holds. `src/v2/porkchop/grid-span.ts:6-7` holds the two dates; the default page prints "200×100 grid · 25.7 d × 16.6 d steps"; 5,113 / 199 = 25.693 d | `reader-inventory.tsv` R01 to R03; `default-page-seven-prototype-added-lines.tsv` (step=25.693) |
| At a fixed cell count every span costs about what today's page costs | [Measured] holds on this host. Time from navigation to settled labels, p50 per range: 2,718 ms (default), 2,749, 2,798, 2,754, 2,750, 2,848 ms; worst single page 3,762 ms | `cost-by-range.tsv` (15 pages per range) |
| A second compute during a running one is refused with an error the page would show | [Measured] holds. `src/v2/porkchop/porkchop-client.ts:113, 139` throws "Porkchop client already has a compute in flight". A build of the prototype with its queue removed shows that refusal on the page in 12 of 12 trials when the second change comes 50 ms or 150 ms after the first | `supersede.tsv`, rows "known-bad M24 no queue" |
| `grid-span.ts` holds the span constants | [Measured] holds | R01 |

## 3. Step 1: the reader inventory

Method. `scripts/reader-hits.mjs` searches 35 names over `src/` and `mcp/src/` and, separately, over the tests. Each hit is classified by form: identifier, property access, object key (plain or shorthand), string literal, type member (failure class F14). Known-good: `GRID_PARAMS` must be found in `src/v2/app/porkchop/main.ts` (found). Known-bad: the name `GRID_PARAMZ` must give nothing (0 hits). Result: 410 product lines and 385 test lines (`reader-hits.tsv`). `scripts/reader-inventory.py` is the curated table built from that search: one row per place that reads or states the span, step or dates.

What the table says, in short [Measured, `reader-inventory.tsv`]:

- 38 rows: 32 readers or strings (R01 to R32) and the six carried items the lock names (B2, B3, B6, B12, B14 and the departure-window wording, row DW).
- On the porkchop page 7 readers had to change and are changed in the prototype (R02 to R07, R12). 8 already read the grid they are handed and needed no change (the plot's axis, extremes, pinned cell, caption, contours, curve, the return-leg panel and its export).
- 16 rows (R17 to R32) are untouched on purpose: Compare (5), the catalog footer, disclosure and row (3), the MCP and its README (3), two shared formatters, the 3D page's overlay plot, the smoke page and the design page. LOCK-1 keeps Compare ranges out of this slice.
- Two readers use a literal `'2026-01-01'` instead of the constant: the 3D page's overlay plot (R17) and Compare (R19). They are correct today and would not follow a change of the constant.
- No test file at the base names `boundaryCurveRuns`, `boundaryCaptionKind`, `buildContourSegments`, `getCellAtCoordinates` or `getNearestCellForTarget`, and none contains "Sampling grid" or "Pinned C3" (R03, R04, R11). The drawn curve and contours are checked only by this stream's sweep.
- The catalog footer says "the porkchop grid ends 2040-01-01" (R24, pinned by `tests/v2-derived-span-labels.test.mjs:58-60`). Once the span is page state that sentence is true of the default range only. It is a wording ruling (token `[[COPY-WS3-12]]`, not written, not in the patches).
- B14: while `formatGridDescriptor` prints "requested grid" for every grid, no surface that uses it can tell a custom range from the default. The prototype already hands it the range in effect (R05), so fixing B14 later cannot print the default span under a custom range.

## 4. Step 2: the prototype

Three patches on the base, generated from the committed history of a throwaway clone (`scripts/make-patches.sh`), listed in `patches/INDEX.tsv` with base, order, files, sha256 and proof.

| Patch | What it holds |
|---|---|
| `0001-departure-range-rules.patch` | The rules with no page change: `src/v2/porkchop/departure-range.ts` (URL contract, bounds from the loaded data, five refusals, 60-day minimum, the grid for a range), `serial-client.ts` (one compute at a time, the next one waits), a change in `dual-m-compute.ts` (a pair that is no longer wanted stops after the message in flight). 12 tests. |
| `0002-departure-range-control.patch` | The control on the page: `src/v2/app/porkchop/main.ts` and `src/v2/porkchop/porkchop-view.ts`. 13 tests. |
| `0003-lowest-c3-half-step.patch` | LOCK-9 on the porkchop page: one token line under the lowest C3 with the step and half the step of the grid on screen. 1 test. Can be ruled on separately. |

Protected paths touched: none (`src/v2/core/*`, hooks, `AGENTS.md`, `CLAUDE.md`, `INVARIANTS.md`, founding and locked files are all untouched). Existing test files changed: none.

### The brief's six decisions against what was measured

| Decision | In the prototype | Evidence |
|---|---|---|
| Recompute, never crop | A new range is a new 200 by 100 grid over that range | Sweep: "second route: first column is the from date" and "last column is the to date" 84 of 84; "sampling grid: cells" 90 of 90. Mutants M06, M07, M08 killed |
| Inputs outside the data are refused with a stated reason | Five refusals, each a token followed by the dates that explain it; nothing is clamped | `bounds-demo.tsv`; mutants M09 to M19 killed |
| Time of flight stays fixed | 182.5 to 1,826.25 d on every range | Sweep: "span sentence: flight-time range" 90 of 90; axis longest and shortest flight time 84 of 84 |
| `?body=...&from=...&to=...`; no `from`/`to` is today's page; the tour runs on the default range | The URL names the range in effect; the default range hands the plot the page's own grid object; the tour does not start on a custom range and its replay returns the page to the default range first | Section 6; mutants M21, M30, M31, M32 killed |
| Every label from the live range; a pinned cell outside a new range is cleared with a stated reason | Labels are computed from the grid in effect; a cleared pin prints `[[COPY-WS3-09]] departure=<date>` | Section 5; mutants M01 to M05, M26, M27 killed |
| Two date inputs plus a Reset button | `#porkchop-departure-from`, `#porkchop-departure-to`, `#porkchop-departure-reset` in the Grid panel | Section 7 |

### The five refusals

Checked in this fixed order, and every one that applies is listed [Measured, `bounds-demo.tsv`, probes on the build with today's data]:

| Refusal | Example URL | What the page shows |
|---|---|---|
| Malformed date | `?body=99942&from=2031-02-30` | no plot; `[[COPY-WS3-10]]` then `[[COPY-WS3-04]] from=2031-02-30` |
| `from` not before `to` | `from=2032-01-01&to=2030-01-01` | no plot; `[[COPY-WS3-05]] from=2032-01-01 to=2030-01-01` |
| Before the data | `from=2025-12-31` | no plot; `[[COPY-WS3-06]] from=2025-12-31 first=2026-01-01` |
| After the data | `to=2040-12-31` | no plot; `[[COPY-WS3-07]] to=2040-12-31 last=2040-12-30` |
| Span under 60 days | `from=2030-01-01&to=2030-03-01` | no plot; `[[COPY-WS3-08]] days=59 minimum=60` |

A page opened with a refused URL computes no grid and shows the refusal in the plot's place and beside the inputs. A refused edit on a page that already shows a grid leaves the grid, every label and the URL on the range in effect, shows the refusal beside the inputs, and adds `[[COPY-WS3-11]] from=<date> to=<date>` naming the range still on screen.

### The bounds come from the loaded data

The first and last valid dates are computed from the first and last sample of the Earth series the page loaded (`departureCoverage`). No date is written in the control. The last valid date is the last UTC midnight that is not after the last sample; UTC midnight is 69.184 s after TDB midnight, so data that ends at 2040-12-31 00:00 TDB gives 2040-12-30. That is the same reasoning as LOCK-6's "the last valid departure date is 2060-12-30".

[Measured, `bounds-demo.tsv`] The same ten probes on two builds:

| Probe | Build with today's data (prototype `5978c11`) | Build with WS2's 2060 data (bridge `d52a43b`) |
|---|---|---|
| Last valid date, read from the page's own refusal of `to=2099-01-01` | 2040-12-30 | 2060-12-30 |
| One day past it | refused, no plot | refused, no plot |
| The last 60 days of the data | computed: plot and lowest C3 shown | computed: plot and lowest C3 shown |
| `from=2045-01-01&to=2055-01-01` (same URL on both) | refused: `[[COPY-WS3-07]] from=2045-01-01 last=2040-12-30` and the same for `to` | computed: "Grid spans 2045-01-01–2055-01-01 departures", step 18.4 d. The page shows no lowest C3 line (the B2 state); [Likely] because the whole range lies after Apophis's 2029 encounter and the support filter is on |
| The day before the data, 59 days, `from` after `to`, not a date | refused, same lines on both builds | refused, same lines |

The 2060 build is the six prototype commits applied on WS2's loader head, plus one demonstration commit that makes the porkchop page load every Earth chunk. Its labels were swept too: 4 bodies by 5 ranges, 20 pages, 2,048 checks against values recomputed from 2060 data: match 2,014, match-none 32, 2 mismatches (`truth-sweep-2060-by-label.tsv`). Both mismatches are the encounter curve's brightness probe on the 35-year range and are measuring limits, not page faults (section 5).

### Superseding compute

The client now runs one compute at a time and holds the next request until the running one ends. A two-family compute that is no longer wanted stops after the message in flight (its second family is never sent). The view shows a result only while the request it answers is still the current one. Asking again for the range already in effect computes nothing.

[Measured, `supersede.tsv`] In a real browser with the real worker, 12 repeats of 5 cases (one change; a second change 0, 50, 150 and 400 ms after the first). The lowest-C3 number on screen was recorded at every DOM change and at every animation frame, and classified by value: the new grid's, the earlier grid's, or neither.

| Build | Settled | Refused | A replaced result shown | The earlier grid shown under new labels | p95 of time to the new number, per case |
|---|---|---|---|---|---|
| Prototype `5978c11` | 60 of 60 | 0 | 0 | 0 | 297, 286, 492, 404, 303 ms |
| Known-bad: no queue | 36 of 60 | 24 (12 of 12 at 50 ms and at 150 ms) | 0 | 0 | |
| Known-bad: replaced result applied | 60 of 60 | 0 | 24 (12 of 12 at 50 ms and at 150 ms) | 35 | |
| Known-bad: earlier grid kept | 60 of 60 | 0 | 0 | 35 (12, 11, 12 of 12 in the three cases where a grid was on screen) | |

### Pinned cell and tour

- A pin whose departure date lies outside the new range is cleared, and `[[COPY-WS3-09]] departure=<date>` states why. The note is withdrawn by the next accepted range or the next pin, and it survives a refused edit.
- A pin whose departure date lies inside the new range is kept: it moves to the nearest column of the new grid on the same time-of-flight row. Its departure date can therefore change by up to half a step of the new grid, and the page does not say that it moved. This is a choice of mine and needs a ruling (section 11, item 6).
- The tour does not start on a custom range. Its replay control returns the page to the default range first, then starts.

### Choices I made that the brief does not settle

Each is listed again in section 11 where it needs a ruling.

1. A missing side takes the default date (`?from=2030-01-01` alone means 2030-01-01 to 2040-01-01).
2. A refused URL computes nothing. It does not fall back to the default grid.
3. The URL always names the range in effect; the default range has no `from` and no `to`. The address is rewritten with `history.replaceState`, so the Back button does not step through ranges.
4. The inputs apply on `change`. There is no Apply button (the brief says two inputs and Reset).
5. The inputs carry no `min` or `max`. A date outside the data can be typed or picked and is then refused with its reason, instead of being made unreachable by the browser's picker.
6. The 60-day minimum is the difference between the two dates: 2030-01-01 to 2030-03-01 is 59 days and refused; to 2030-03-02 is 60 and accepted.
7. The link that switches body drops `from` and `to`.

## 5. Step 3: the truth sweep

Sample. 15 bodies by 6 ranges, 90 pages (`scripts/sweep-plan.json`). Bodies: the default body 2020 FK3; ten with an Earth encounter that draws a curve or darkens cells (99942, 101955, 25143, 162173, 469219, 2017 LD, 2062, 4947, 2008 DB, 2020 CD3); three without (433, 3200, 2024 XA1); one whose orbit the page refuses to propagate, so it has no grid at all (2015 D1). Ranges: the default; 2030 to 2032; the first 60 days of the data; the last 60 days; the whole coverage; 2028-03-01 to 2034-06-01.

Method. `scripts/sweep-recompute.mjs` recomputes every expected value from the chosen range by a second route: the MCP package's compiled code in an unmodified clone of the base, which never loads the page's code. `scripts/sweep-read.mjs` opens each page of the built prototype in a browser and reads every label, the plot's pixels (contours, curve) and five pinned cells. `scripts/sweep-compare.mjs` compares and decides. Outcomes are kept apart: match; match-none (none expected, none shown); MISMATCH; absent.

[Measured, `truth-sweep-by-label.tsv` (58 labels) and its sums `truth-sweep-by-group.tsv`, build `5978c11`] 90 of 90 pages settled. 8,923 checks: match 8,838; match-none 84; MISMATCH 1; absent 0.

| Label group | Checks | Wrong |
|---|---|---|
| Span sentence (from, to, flight-time range) | 270 | 0 |
| Sampling grid (cells, departure step, flight-time step) | 270 | 0 |
| Axis (start, end, longest and shortest flight time) | 336 | 0 |
| LOCK-9 line (step, half a step) | 168 | 0 |
| Lowest and highest C3 (value, date, flight time, step in the label, unsupported-region note) | 1,212 | 0 |
| Filter notices and the support filter (cells hidden, cells shown, solved cells among them) | 141 | 0 |
| Near-zero notice | 84 | 0 |
| Caption (kind, encounter date, encounter body) | 204 | 0 |
| Contours (drawn pixels on recomputed crossings, and the reverse) | 168 | 0 |
| Encounter curve (drawn along the recomputed line; not drawn 40 px away) | 70 | 1 (measuring limit, below) |
| Pinned cell, 13 labels by 420 cells | 5,460 | 0 |
| Inputs, URL, page outcome, first and last column, pages with no grid | 540 | 0 |

Controls in the same run:

- Known-bad comparison: each page compared with the expected values of the next range gives 5,736 mismatches and 312 absent (`truth-sweep-control-by-label.tsv`).
- Known-bad build: an earlier prototype commit with three labels made to read the constant, on 12 pages: exactly the mutated labels are flagged, 90 mismatches in 1,248 checks (`history/truth-sweep-known-bad-by-label.tsv`).

The one mismatch [Measured, `truth-sweep-curve-recheck.tsv`, `history/curve-probe-469219-R3.png`]. On 469219 over the first 60 days the dashed encounter curve is found on 14% of its columns. The DLA contour lines are drawn over it. With the DLA contours switched off the same curve is found on 81% of its columns, and the recheck of all 35 pages with a curve passes 35 of 35. The curve is where the recomputation puts it; the first probe could not see it through the contours.

The same limit on the 2060 build [Measured, `truth-sweep-2060-curve-recheck.tsv`, `data/curve-probe-99942-D5-2060.png`]. On 99942 over 2026 to 2060 the curve is on the recomputed line in 13 of 13 columns, and the control probe 40 px away is bright in 3 of 13 against a limit of 0.2. The three bright points are at (7.5, 315.1), (12.5, 334.5) and (22.5, 373.2) px; the white markers of the lowest and highest C3 sit at about (12.5, 328) and (22.5, 378). The probe hit the markers. The 0.2 limit is thin: Apophis on the default range has 6 of 32.

The sweep was read four times, once per prototype commit that changed the page: `f5ee656`, `1fcf376`, `42c3caa`, `5978c11`. The by-label table is identical in all four (`history/`).

## 6. Step 4: the default page

"Byte-for-byte today's page" cannot hold as written once a control exists: the control is on the default page too. What can be measured is that nothing the default page says has changed and that only token lines were added. That is what was measured; the wording of the criterion is P-WS3-2.

[Measured] `WS2/scripts/page-numbers.mjs` reads the visible text and a sha256 of every canvas of seven default pages at a fixed clock. `scripts/default-pages-read.mjs` does the same for the default porkchop page of 15 bodies, on load and after each of 5 cells is pinned (85 states). `scripts/default-page.mjs` compares two builds: lines removed, lines added, whether every added line is a token line, whether the numbers are the same multiset, whether the canvases are identical.

| Comparison | States | Lines removed | Lines added that are not tokens | Numbers | Plot pixels |
|---|---|---|---|---|---|
| Base against base, read twice (known-good) | 85 | 0 | 0 | identical | identical |
| Base against patches 0001 + 0002 | 85 and 7 pages | 0 | 0 | identical | identical |
| Base against all three patches | 85 and 7 pages | 0 | 0 | identical | identical |
| Base against a build whose default `to` is another date (known-bad, mutant M32) | 85 | 2 to 45 per state | 2 to 44 per state | different in 85 of 85 | different in 84 of 85 (the 85th has no plot) |

The 3D page, both Compare pages and the About page are identical in text and canvas.

Exactly what the default page gains, as tokens [Measured, `default-page-15-bodies-prototype-added-lines.tsv`]:

| Added line | From | On how many of the 85 states |
|---|---|---|
| `[[COPY-WS3-01]]` (label of the first date input) | patch 0002 | 85 |
| `[[COPY-WS3-02]]` (label of the second date input) | patch 0002 | 85 |
| `[[COPY-WS3-03]]` (the Reset button) | patch 0002 | 85 |
| `[[COPY-LOCK9-01]] step=25.693 d half=12.847 d` (under the lowest C3) | patch 0003 | 84 (the 85th has no grid) |

The two inputs also show 2026-01-01 and 2040-01-01 as their values; input values are not part of a page's text and were checked in the sweep instead ("input: from", "input: to", 90 of 90).

LOCK-9 on the default page: the patch changes no existing string. It adds one line. If Nova prefers to fold the half step into the existing label, the string that would change is the suffix "(200×100 grid · 25.7 d × 16.6 d steps)" that follows the lowest C3 (`src/v2/porkchop/porkchop-view.ts:1529` at the base, inventory row R09). Compare's and the MCP's "lowest C3" strings are not in this patch set; WS4 step 4 lists them.

The golden-numbers test (`tests/v2-golden/launch-vehicles.golden.test.mjs`, the CI's `golden-numbers` gate) is one of the files `npm run verify` runs. It passes before and after the patches: inside verify it is one of the files counted as passed on both sides (0 files failed), and run by itself it gives 11 of 11 tests passed on the unmodified base and 11 of 11 in the fresh clone with the three patches [Measured, `data/proof-golden.txt`].

### A consequence of WS2's data, measured here

[Measured, `default-page-15-bodies-2060.tsv`] On the build that gives the porkchop page Earth data to 2060, the default URL is identical to the base on load (15 of 15 bodies) and with a pin in column 0 or 37 (28 of 28 states). With a pin in column 100, 163 or 199 it is different in 42 of 42 states. The plot is identical in all 85. What changes is the return leg paired with the pin: returns that arrive at Earth after 2040-12-31 are no longer refused, so the panel can choose a different return. Example, 2020 FK3 with cell (100, 50) pinned: the base shows "Departs the asteroid 2036 Jan 04 · arrives at Earth 2039 Apr 13" and "3731 return cells refused: they arrive at Earth after 2040-12-31 00:00 TDB"; the 2060 build shows "Departs the asteroid 2036 Jul 07 · arrives at Earth 2041 Mar 30" and no such line.

[Measured, `default-page-15-bodies-ws2-loader.tsv`] WS2's loader patch set alone, which keeps the page on the 2040 span, is identical to the base in 85 of 85 states. The change comes from the longer data reaching the page and not from the loader or from this control. It needs a ruling before LOCK-6 data is given to the porkchop page (section 11, item 2).

## 7. Step 5: layout

[Measured, `layout/layout.tsv`, build `5978c11`] `scripts/layout.mjs` opens the built page at 382, 1024 and 1440 px in 8 states: default; a custom range; a refused edit (after the data); a refused edit with two reasons; a refused URL; a refused URL that is not a date; a refused URL of 59 days; a cleared pin. For the control's block and each of its parts it measures: inside the viewport, overlap with a sibling or a neighbour, text cut (scroll width against client width), and whether the page became wider than the viewport.

- 24 of 24 rows: the control fits, 0 parts outside the viewport, 0 overlaps, 0 parts with cut text, page width equal to the viewport.
- Known-bad: a 900 px line added to the block at 382 px is flagged (right edge at 935 px).
- 33 screenshots in `layout/`: one per state and width centred on the control, and one more per width for each refused URL showing the plot's place. Taken at 2 device pixels per CSS pixel at 382 px and at 1 at the two wide widths, to keep the files small.

At 382 px the two inputs sit side by side (134 px each) with the Reset button on the next line; refusal lines wrap inside 312 px.

## 8. Step 6: tests and mutants

26 tests in three new files: `tests/v2-departure-range.test.mjs` (12, the rules), `tests/v2-porkchop-date-range.test.mjs` (13, the page with a recording worker), `tests/v2-lowest-c3-accuracy.test.mjs` (1). They are behavioural: they mount the page or call the rules and assert on what is shown or sent. None reads source text and none compares a value with itself.

Failed first [Measured, `history/`]:

| Record | What failed before the code existed |
|---|---|
| `fail-first-both-test-files-on-125cdc5.txt.gz` | 23 of 23 tests of the first two files on the unmodified base |
| `fail-first-lock9-test-on-231cf71.txt` | the LOCK-9 test before patch 0003's code |
| `fail-first-cleared-pin-note-on-f5ee656.txt` | the cleared-pin note surviving a refused edit |
| `fail-first-first-render-on-1fcf376.txt` | the first render after a range change (the one-frame fault of section 9) |

No fail-first record was kept for the last test added ("a compute error is shown for the range that failed, and not under the next range's labels"). Its rule is held by mutant M42, which is killed.

Mutants [Measured, `mutants-ws3.tsv`, on `5978c11`]: control 26 passed on the unmutated clone; 43 mutants, 43 killed, 0 survived, 0 not applied; the clone was clean afterwards; the slowest took 28.2 s against a 120 s limit, so no kill is a timeout. Each row names the first failing test.

| The dispatch's kinds | Mutants |
|---|---|
| A label read from the constant | M01 (span sentence), M02 (sampling grid), M03 (pinned C3 row of the ΔV stack), M04 (LOCK-9 step), M16 and M18 (bounds) |
| The range ignored by one reader | M06 (the plot is handed the constant), M07 (the grid ignores the `to` date) |
| A refusal bypassed | M09 to M13 (the five), M14 (59 days), M15 (equal dates), M19 (fallback to the default grid) |
| A replaced compute's result applied after a newer request | M22, with M23 (the second family still sent), M24 (no queue), M25 and M36 to M38 (earlier grid, plot or pin under new labels) |
| Others (20) | M05, M08, M17, M20, M21, M26 to M35, M39 to M42, M44: cell count, the two bounds by one day, the URL after a refusal or a Reset, the pin rules, the tour, the default range, the one-frame rules, the error text |

Earlier runs are kept in `history/`: 32 mutants on `f5ee656` (2 survived: an unreachable guard, removed; a gap in the pin test, closed), 35 on `1fcf376` (0 survived), 44 on `42c3caa` (1 survived, section 9).

## 9. What went wrong inside this stream

Reported because each one changed the result or would have hidden something.

1. A one-frame truth fault in my prototype. At commit `1fcf376`, after every range change the earlier grid's lowest C3 stood under the new range's step and dates for one animation frame, and the old plot under the new axis dates: 35 of 36 trials where a grid was on screen (`history/supersede-prototype-1fcf376-previous-grid-for-one-frame.json`). Cause: the old cells were dropped in an effect, and the UI library runs effects after the next paint. Fix: each result carries the request it answers and is shown only while that request is current; the page clears its own pinned readout and paired return in the same render as the range. A failing test came first.
2. My first measuring script could not see that fault. It looked for the first range's step label; every label is live, so a wrong grid shows the wrong number under the right label. It scored a deliberately broken build as clean. It is kept with its three outputs in `history/supersede-first-detector/`. The second version classifies by value.
3. My first fix broke an existing test (`tests/v2-porkchop-view-survivors.test.mjs`, the M=1 stipple case, at commit `3010299`). The test was right: the fix delayed the two-family composite by one effect round on every load. The second fix (`42c3caa`) tags only what is rendered. The existing test was not touched.
4. A mutant survived on `42c3caa` (M43: the error text tagged with the request). The loading state already hides the error text, so the line was redundant. It was removed (`5978c11`), not papered over with a test.
5. After that fix, a replaced result applied late is no longer visible in the browser by itself: the request tag hides it (`history/supersede-M22-alone-on-42c3caa-masked-by-the-request-token.json`). Unit tests still catch it (the second family is never sent). The browser's known-bad for that fault is therefore two mutants together.
6. The curve check's first recheck criterion was wrong and is kept (`history/truth-sweep-curve-recheck-first-criterion.tsv`).
7. My WS3 scripts recorded the clone they measured but not the commit the build was made from. Found late; `scripts/build-stamped.sh` and `scripts/lib-run-info.mjs` now put the commit, host, Node, browser and renderer in every output, and every table in this report was read again from a stamped build of `5978c11`. The expected values (`data/sweep-expected.json.gz`) predate that field, so they were recomputed after the proof with the commit recorded (record `data/sweep-expected-again-compare.txt`, commit `125cdc5`): all 90 pages are identical in every value, and only the recorded milliseconds differ.
8. `CHECKPOINT.md` was not updated for about 50 minutes and again for about 23 minutes (rule 7.11). Recorded as deviation 4.

## 10. Copy tokens

This run writes no wording. Each token stands for a string Nova writes; the values after a token are computed by the page. Widths [Measured, `copy-tokens.tsv` and `layout/token-widths.tsv`] at a 382 px viewport: the box the text sits in, its font size, and how many characters of that font fit on one line.

| Token | Where | Plain meaning (not wording) | Values after it | Box at 382 px | Characters per line |
|---|---|---|---|---|---|
| `[[COPY-WS3-01]]` | label of the first date input | names the first departure date of the range | none | 134.0 px, 12 px font | 21 |
| `[[COPY-WS3-02]]` | label of the second date input | names the last departure date of the range | none | 134.0 px, 12 px | 21 |
| `[[COPY-WS3-03]]` | the button | returns the page to the default range | none | 104.7 px, 12 px | 17 |
| `[[COPY-WS3-04]]` | refusal line | the value is not a calendar date in YYYY-MM-DD form | `from=` or `to=` as typed | 312.0 px, 12 px | 51 |
| `[[COPY-WS3-05]]` | refusal line | the first date is not before the last | `from= to=` | 312.0 px, 12 px | 51 |
| `[[COPY-WS3-06]]` | refusal line | the date is before the first date the loaded data allows | the date, `first=` | 312.0 px, 12 px | 51 |
| `[[COPY-WS3-07]]` | refusal line | the date is after the last departure date the loaded data allows | the date, `last=` | 312.0 px, 12 px | 51 |
| `[[COPY-WS3-08]]` | refusal line | the range is shorter than the minimum | `days= minimum=60` | 312.0 px, 12 px | 51 |
| `[[COPY-WS3-09]]` | under the inputs | the pinned cell was cleared because its date is outside the new range | `departure=` | 312.0 px, 12 px | 51 |
| `[[COPY-WS3-10]]` | in the plot's place, above the refusal lines | no grid was computed for the range in the address | none | 332.0 px, 15 px | 43 |
| `[[COPY-WS3-11]]` | under a refused edit | the edit was refused; the grid on screen is still the earlier range | `from= to=` of the range in effect | 312.0 px, 12 px | 51 |
| `[[COPY-LOCK9-01]]` | under the lowest C3 | LOCK-9: the departure step, and that the date is accurate only to half a step | `step= d half= d` | 284.0 px, 12 px | 39 |
| `[[COPY-WS3-12]]` | catalog footer (not in the patches) | the footer's "the porkchop grid ends 2040-01-01" is true of the default range only | a ruling first | not measured: no element yet | |

Refusal lines in the plot's place have 332.0 px and 54 characters per line. With its two numbers the LOCK-9 token line is 45 characters and takes 2 lines at 382 px.

## 11. Rulings needed

1. **LOCK-9's number.** LOCK-9 and R-3 say "plus or minus 12.9 d on the default grid". The default grid's half step is 5,113 / 199 / 2 = 12.847 d [Measured, the LOCK-9 line on the default page]. To one decimal that prints 12.8. 12.9 is what rounding up gives. Rule: round half a step up so the stated accuracy is never understated (12.9), round to nearest (12.8), or print more decimals. The prototype prints three decimals as a placeholder. P-WS3-1.
2. **The default page once Earth data reaches 2060.** Section 6: identical on load, different behind pins from mid-grid on, because the return leg gains cells. Rule: accept it as the intended gain and say so in the slice's notes, or keep the return window at 2040-12-31 until a later slice. P-WS3-4.
3. **What "byte-for-byte" means for the default URL.** Proposed and measured: no line removed, numbers and plot pixels identical, only token lines added. P-WS3-2.
4. **A missing side.** The prototype fills it with the default date. With data to 2060, `?from=2045-01-01` alone is then refused as "from not before to". The alternative is to fill a missing side with the data's bound.
5. **A refused URL.** The prototype computes nothing and shows the reason. The alternative, the default grid with a notice, is closer to a fallback than R-4's "refuses and never clamps" allows; confirm.
6. **A kept pin moves.** A pin inside the new range moves to the nearest column of the new grid, by up to half a new step, without a word. Options: keep as is; state the move with a token; clear every pin on every range change.
7. **Decimals of the step.** The step label prints one decimal. On a 60-day range the step is 0.302 d and prints "0.3 d". Rule the decimals of the step and of LOCK-9's half step together with B12.
8. **Links.** The body-switch link drops `from` and `to`. Rule whether it, the Compare link and the demo link carry the range. Compare ranges are out of this slice (LOCK-1).
9. **The empty-extremes panel (B2) becomes common.** With the support filter on, 11 of the 46 swept pages on which the filter applies open with no extremes: 0 of 9 on the default range, 8 of 10 on the last 60 days of the data. On a range that starts after a body's encounter, B2's state is the first thing the page shows.
10. **The catalog footer** (`[[COPY-WS3-12]]`) and **LOCK-9 on Compare** (not prototyped here; Compare's lowest C3 comes from a 731 by 100 grid with a 7.0 d step, B3). P-WS3-3, P-WS3-6.
11. **How the two inputs show a date.** A date input is drawn by the browser in the visitor's locale. This Chromium shows `01/01/2026` and `01/01/2040` where every label on the page says 2026-01-01 and 2040-01-01 [Measured, `layout/layout-382-default.png`]. A date such as 03/04/2030 is then read as March by some visitors and April by others. The brief asks for two date inputs, so the prototype uses them; the alternative is two text inputs in the YYYY-MM-DD form the refusals already speak.

## 12. Leads, not acted on

- The DLA contour lines are drawn over the dashed encounter curve. On 469219 over 60 days only 14% of the curve's columns can be seen with the contours on [Measured]. A legibility lead for the plot's draw order.
- The white markers of the lowest and highest C3 can sit on the curve (Apophis, `data/curve-probe-99942-D5-2060.png`).
- On a long range for a body with an early encounter almost the whole plot is darkened (same picture: Apophis over 35 years). It is correct and it is most of what a reader sees.
- At the base, the return-leg panel lags by one frame after any unpin, and the plot's pixels lag the labels by one frame on load. Both predate this stream; only the range-change path was fixed here.
- Compare's existing refusal sentence (`src/v2/app/compare/main.ts:546`, inventory R23) is a candidate to reuse verbatim for the control's refusals.
- The curve check's control limit of 0.2 is thin where markers sit near the curve.

## 13. Limits: what this does not show

- One browser and one renderer: Chromium 159 with SwiftShader on a cloud host. A date input looks and behaves differently in Safari and Firefox and on touch screens; none was measured. P-WS3-5.
- The layout check measures boxes and cut text. It does not measure contrast, focus order, or what a screen reader says. The labels are tokens, so their length is not yet real.
- The tour is held by a unit test (it does not start on a custom range; the default page is unchanged). Its four steps were not run in a browser on the prototype.
- The sweep is a sample: 15 bodies of the catalog and 6 ranges. The return-leg panel under a custom range was not swept (inventory R13); it reads the pinned cell, not the range.
- In the browser, "nothing of the earlier grid for one frame" was measured on the lowest C3. The pinned C3, the ΔV stack, the plot, the error text and the return-leg panel are asserted in the unit test for the render before any effect runs, not sampled frame by frame.
- Every time is CLOUD-RELATIVE. The supersede p95 of 286 to 492 ms says the queue adds no long wait on this host; it is not a visitor's time.
- LOCK-9 is prototyped on the porkchop page only.
- LOCK-16 (shared components and tokens) is met only as far as the page already meets it. [Measured] The control is styled with literal colour values in the page's existing manner; the porkchop page at the base does not read the tokens module at all (0 references in `main.ts`). Of the 7 colours the patches use, 6 are values that exist in `src/v2/app/design/tokens.json` and 1 (`#d8e1f1`) is not a token but is already used 3 times in the base page. The control adds no new honesty component: its numbers are dates and day counts inside token lines. A landing dispatch should say whether the control must read the tokens module.

## 14. What would change this conclusion

| Conclusion | Would change if | Command |
|---|---|---|
| No label reads the constant under a custom range | any MISMATCH other than the curve row | `node scripts/sweep-compare.mjs <expected.json> <read.json> <prefix>` after `sweep-recompute.mjs` and `sweep-read.mjs` (RUNBOOK) |
| The default URL says what it said | any removed line, non-token added line, or changed number or canvas | `node scripts/default-page.mjs <base.json> <prototype.json> <prefix> --control <known-bad.json>` |
| Nothing of an earlier grid or a replaced result is shown | `previous_grid_*` or `other_result_*` above 0 on the prototype row | `node scripts/supersede.mjs <built clone> <out.json>` then `supersede-table.mjs` |
| The tests hold the rules | a mutant that survives | `node scripts/mutants.mjs <clone with the patches committed> scripts/mutants-ws3.json --out <file.tsv>` |
| The patches apply and verify stays green | `git apply --check` fails, or the after counts are not the before counts plus 3 files and 26 tests with 0 failed | `bash scripts/verify-proof.sh <store> patches <prototype clone>` |
| The bounds follow the data | the last valid date read from the page is not the day before the data's last TDB midnight | `node scripts/bounds-demo.mjs <built clone> <label> <out.json>` |
| The control fits | any row of `layout.tsv` with fits false, or a part outside, overlapping or cut; or a real Safari or Firefox shows otherwise | `node scripts/layout.mjs <built prototype> <built base> <out folder>` |

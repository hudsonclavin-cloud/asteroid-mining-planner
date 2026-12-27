# Writes reader-inventory.tsv: the curated table of step 1. One row per place that reads or states the porkchop
# grid's span, step or dates. Lines are at 125cdc5. The raw search behind it is reader-hits.tsv (reader-hits.mjs).
import sys
rows = []
def add(id, surface, where, name_form, prints, tests, must_read, prototype, b=''):
    rows.append([id, surface, where, name_form, prints, tests, must_read, prototype, b])

P = 'src/v2/app/porkchop/main.ts'
V = 'src/v2/porkchop/porkchop-view.ts'
C = 'src/v2/app/compare/main.ts'
# ---- the constants
add('R01', 'all', 'src/v2/porkchop/grid-span.ts:6-7', 'PORKCHOP_DEPARTURE_START_UTC, PORKCHOP_DEPARTURE_END_UTC (identifier; imported by 5 files)',
    "nothing itself; the two dates '2026-01-01' and '2040-01-01'",
    'tests/v2-derived-span-labels.test.mjs:61 (value); tests/v2-architecture.test.mjs:85-123 (no second 2040-01-01 literal; source regex); src/v2/porkchop/supported-filter.test.mjs:331-332 (reads the source text)',
    'stays: it becomes the DEFAULT range (what no from/to means). It must not be read as the bounds of what can be asked: those come from the loaded Earth data',
    'kept; departure-range.ts reads it as the default for a side that is not given')
add('R02', 'porkchop page', f'{P}:463-470', 'GRID_PARAMS (identifier, 11 product lines; no object-key, string or type-member form)',
    'nothing itself; the default grid: 200 x 100, 2026-01-01 to 2040-01-01, 182.5 to 1826.25 d',
    'tests/helpers/sample-return-total-harness.mjs:403; tests/v2-return-leg-panel.test.mjs:406,717; src/v2/porkchop/supported-filter.test.mjs:297-332; src/v2/porkchop/support-boundary.test.mjs:22 (comment)',
    'the default grid only. The grid in effect = page state (range) + the fixed flight-time axis and cell counts of GRID_PARAMS',
    'done: gridParams memo; the default range hands the view the GRID_PARAMS object itself, so the default request is the same object')
add('R03', 'porkchop page', f'{P}:471 -> 1081', 'PORKCHOP_GRID_LABEL (identifier)',
    '"Sampling grid: 200×100 grid · 25.7 d × 16.6 d steps"',
    'tests/v2-architecture.test.mjs:95 (source regex on the constant wiring); src/v2/boundary/c3-grid.test.mjs:158 (the formatter). No test at 125cdc5 contains "Sampling grid"; new: tests/v2-porkchop-date-range.test.mjs',
    'the grid in effect (formatJdC3GridLabel of the live grid)', 'done: gridLabelFor(gridParams); swept (sampling grid: 3 labels x 90 pages)')
add('R04', 'porkchop page, delta-V stack', f'{P}:471 -> 1504', 'PORKCHOP_GRID_LABEL (identifier)',
    '"Pinned C3" row: "{c3 6dp} km²/s² (200×100 grid · 25.7 d × 16.6 d steps)"',
    'none at 125cdc5 (no test contains "Pinned C3"); new: tests/v2-porkchop-date-range.test.mjs (mutant M03 killed)',
    'the grid in effect', 'done: liveGridLabel; swept (pinned cell: step in the delta-V stack label, 420 checks)')
add('R05', 'porkchop page, cost card', f'{P}:472-479 -> 1322, 1386', 'PORKCHOP_C3_GRID_DESCRIPTOR (identifier; object key spanStartUtc/spanEndUtc/departureStepLabel/tofStepLabel)',
    'through C3Value: today nothing of the span shows, because formatGridDescriptor prints "requested grid" for every grid with counts (B14) and both call sites pass includeGrid: false',
    'tests/v2-design-components.test.mjs:44; tests/v2-f2-characterization.test.mjs:13; tests/v2-vinf-value.test.mjs:32-68',
    'the grid in effect. Matters the day B14 is fixed: the descriptor would then print a span and steps, and a constant here would print the default under a custom range',
    'done: liveC3GridDescriptor (built from the range in effect); not visible, so not swept', 'B14')
add('R06', 'porkchop page', f'{P}:480 -> 1072', 'PORKCHOP_DEPARTURE_SPAN_LABEL (identifier, exported)',
    '"… Grid spans 2026-01-01–2040-01-01 departures and 182.5–1826.25 day flight times."',
    'tests/v2-derived-span-labels.test.mjs:51-52',
    'the range in effect (its two UTC dates as asked for, not re-derived from Julian dates)', 'done: departureSpanLabelFor; swept (span sentence: 3 labels x 90 pages)')
add('R07', 'porkchop page', f'{P}:1554', 'gridParams: GRID_PARAMS (object key)', 'the grid the plot computes and labels',
    'tests/v2-porkchop-date-range.test.mjs (new: the compute request recorded from the worker)', 'the grid in effect',
    'done; mutant M06 (plot handed the constant) killed')
# ---- the view: everything reads props.gridParams
add('R08', 'porkchop plot', f'{V}:1181-1184', 'props.gridParams.depStartJD / depEndJD / tofMinDays / tofMaxDays (property access)',
    'axis labels "2026 Jan 01" → "2040 Jan 01", "182.5 d", "1826.3 d"', 'tests/v2-porkchop-view-survivors.test.mjs (4 lines)',
    'already the prop: follows the grid in effect', 'no change needed; swept (axis: 4 labels x 84 pages)')
add('R09', 'porkchop plot, grid extremes', f'{V}:1529', 'formatJdC3GridLabel(props.gridParams)',
    '"Lowest / Highest departure C3 …: {c3} km²/s² (200×100 grid · 25.7 d × 16.6 d steps) · families … · Departure {date} · TOF {d}"',
    'tests/v2-porkchop-view-survivors.test.mjs:678,704; tests/v2-porkchop-filter-ui.test.mjs', 'already the prop',
    'no change needed; swept (lowest and highest C3: 5 labels each)', 'B2 (the panel with no extremes)')
add('R10', 'porkchop plot, pinned cell', f'{V}:1578', 'formatJdC3GridLabel(props.gridParams)', '"C3 {c3 6dp} km²/s² (200×100 grid · 25.7 d × 16.6 d steps)"',
    'tests/v2-porkchop-view-survivors.test.mjs:651', 'already the prop', 'no change needed; swept (pinned cell: 13 labels x 420 cells)', 'B12 (six decimals)')
add('R11', 'porkchop plot', f'{V}:713, 723, 728, 889, 1030, 1049, 1075, 1367', 'props.gridParams passed to boundaryCaptionKind, buildContourSegments, boundaryCurveRuns, getCellAtCoordinates, getNearestCellForTarget',
    'the caption under the plot, C3 and DLA contours, the dashed encounter curve, which cell a click pins', 'tests/v2-porkchop-filter-ui.test.mjs (the caption text). No test file names boundaryCurveRuns, boundaryCaptionKind, buildContourSegments, getCellAtCoordinates or getNearestCellForTarget: the drawn curve and contours are checked only by this stream\'s sweep',
    'already the prop', 'no change needed; swept (caption, contours, encounter curve)')
add('R12', 'porkchop plot', f'{V} compute effect (dependency list)', 'props.gridParams (identifier in an effect dependency list)',
    'nothing; decides WHEN the grid is recomputed', 'tests/v2-porkchop-date-range.test.mjs (new)', 'already the prop; a new range must replace the grid and never leave the old cells under new labels',
    'done: every result is tagged with the request it answers and is shown only while that request is current, so the first render after a range change already shows nothing of the earlier grid (before any effect runs); superseded results discarded; mutants M22, M25, M36, M37, M38 killed')
# ---- return leg (reads the pinned cell, not the constant)
add('R13', 'porkchop page, return-leg panel', 'src/v2/app/porkchop/return-leg-panel.ts:124-138, 345-346', 'meta.depStartJD / meta.depEndJD (property access; object keys spanStartUtc, spanEndUtc)',
    'the RETURN grid label and descriptor, built from the return grid that the pinned cell defines', 'tests/v2-return-leg-panel.test.mjs:717-723, 823-838',
    'already the return grid (it follows the pinned cell, so it follows the range)', 'no change needed; not swept (the sweep pins cells but does not open the return panel)')
add('R14', 'porkchop page, return-leg panel', 'src/v2/app/porkchop/return-leg-panel.ts:386-390; src/v2/porkchop/return-cell-counts.ts:43-75', 'earthSpanCells (property access), earthSpanRefusedText',
    '"{n} return cells refused: they arrive at Earth after 2040-12-31 00:00 TDB, beyond Aster\'s Earth positions."', 'tests/v2-return-leg-panel.test.mjs:640-643, 871, 954, 1179-1234; tests/v2-sample-return-total-2.test.mjs:15-16',
    'already the loaded Earth data (the cutoff is read from the series, SS9.19 item 1)', 'no change needed. With data to 2060 this sentence changes on the default page for late pins: see the 2060 section')
add('R15', 'porkchop page, return export', 'src/v2/porkchop/return-grid-export.ts:52-53, 90-91', "'grid.depStartJD', 'grid.depEndJD' (string-literal keys of the export's unit table; type members)",
    'the return grid span in the exported file', 'src/v2/porkchop/return-grid-export.test.mjs', 'already the return grid', 'no change needed')
add('R16', 'porkchop page, paired return', 'src/v2/porkchop/paired-return-controller.ts:43-44, 167-188; src/v2/porkchop/return-selection.ts:49-50', 'depStartJD / depEndJD (type member, object key)',
    'nothing; the return search window from the pinned arrival', 'src/v2/porkchop/paired-return-controller.test.mjs', 'already the pinned cell', 'no change needed')
# ---- other pages that draw a porkchop
add('R17', '3D page overlay plot', 'src/v2/app/ui-overlay/overlay.ts:159-170, 347', "buildPorkchopGridParams / PHASE_C_PORKCHOP_GRID_PARAMS (identifier); the start date is the literal '2026-01-01', not the constant",
    'the overlay plot (200 x 100): axis dates and pinned-cell labels through the same view', 'none found (no test file names PHASE_C_PORKCHOP_GRID_PARAMS or buildPorkchopGridParams)',
    'its own default grid (the ruling puts the control on the porkchop page only). The duplicated start-date literal is a second source of truth for the default start', 'untouched')
add('R18', 'smoke harness page', 'src/v2/app/porkchop-smoke/main.ts:7, 67', 'PORKCHOP_DEPARTURE_END_UTC (identifier)', 'a developer page; the default end date', 'none found', 'the default (not a user surface)', 'untouched')
# ---- Compare (LOCK-1: no compare ranges this slice)
add('R19', 'Compare', f'{C}:170-171, 183-190, 1595-1598', "DEPARTURE_WINDOW_START_UTC = '2026-01-01' (a literal, not the constant), DEPARTURE_WINDOW_END_UTC = PORKCHOP_DEPARTURE_END_UTC, COMPARE_GRID, N_DEP = 731, N_TOF = 100",
    'nothing itself; the Compare grid 731 x 100, M=0', 'tests/v2-architecture.test.mjs:90 (source regex); tests/v2-compare-data.test.mjs',
    'stays a constant this slice (LOCK-1: compare ranges are out). It shares the END constant with the porkchop page: if the default end ever moves, Compare moves with it',
    'untouched', 'B3')
add('R20', 'Compare', f'{C}:1183 -> 1217, 1289', 'compareGridLabel (identifier; shorthand object key at 1208)',
    '"global minimum {c3} (731×100 grid · 7.0 d × 16.6 d steps)" and "{c3} (731×100 grid · 7.0 d × 16.6 d steps) · single-revolution (M=0)"',
    'tests/v2-compare-filter-ui.test.mjs, tests/v2-compare-filter-truth.test.mjs ("global minimum"); src/v2/boundary/c3-grid.test.mjs:149 (the label)',
    'unchanged. LOCK-9 applies here: these are "lowest C3" lines and state the step (7.0 d) but not that the date is good to half a step (3.5 d)', 'untouched (LOCK-9 on Compare is a copy token for WS4)', 'B3')
add('R21', 'Compare', f'{C}:1408', 'DEPARTURE_WINDOW_START_UTC / DEPARTURE_WINDOW_END_UTC in a template string', '"Departure window — 2026-01-01 to 2040-01-01 (UTC)."',
    'none (no test file contains "Departure window")', 'unchanged (Compare has no range). A porkchop page on a custom range links to nothing on Compare that says the two differ in span', 'untouched', 'departure-window wording')
add('R22', 'Compare', f'{C}:192-199, 253, 880-889, 917', 'COMPARE_C3_GRID_DESCRIPTOR; return descriptor from grid.depStartJD / depEndJD', 'through C3Value / VInfValue: "(requested grid)" today (B14)',
    'tests/v2-compare-return-burn.test.mjs:164-177', 'unchanged', 'untouched', 'B14')
add('R23', 'Compare', f'{C}:546; src/v2/porkchop/compare-data.ts:297', 'refusal text for a window outside the Earth data',
    '"The requested departure window is not fully covered by the loaded Earth ephemeris, so no grid was computed. …"', 'tests/v2-compare-data.test.mjs (the refusal detail from compare-data.ts); no test contains the page sentence',
    'already the loaded data. An EXISTING refusal sentence for the same condition the control refuses (before / after the data)', 'not reused in the prototype (tokens only); a candidate to reuse verbatim')
# ---- catalog
add('R24', 'catalog footer', 'src/v2/app/catalog-list/honesty-disclosure.ts:16, 30-35', 'PORKCHOP_DEPARTURE_END_UTC in a template string',
    '"Patched-conic screen — cached departures through 2040-12-31; the porkchop grid ends 2040-01-01."', 'tests/v2-derived-span-labels.test.mjs:58-60',
    'the DEFAULT range\'s end, and the sentence must say so: once the span is page state "the porkchop grid ends 2040-01-01" is true only of the default range (a user can ask for departures to 2040-12-30 today)',
    'untouched; wording is a ruling (token COPY-WS3-12 in the copy list)', 'departure-window wording')
add('R25', 'catalog disclosure', 'src/v2/app/catalog-list/honesty-disclosure.ts:25-27, 38-49', 'screeningWindowLabel(window) (from the cache metadata, not the constant)',
    '"… screen across the 2026-01-01–2040-12-31 departure window."', 'tests/v2-derived-span-labels.test.mjs:50; tests/v2-public-copy.test.mjs:25',
    'already the cached screen\'s own metadata: a different grid from the page\'s, with a different end (2040-12-31)', 'untouched', 'departure-window wording')
add('R26', 'catalog row', 'src/v2/app/catalog-list/row.ts:53-58; threshold-disclosure.ts:5-10', 'spanStartUtc / spanEndUtc / departureStepLabel / tofStepLabel (object keys)',
    '"C3 {v} km²/s² (cached screen: 25.7 d × 16.6 d steps)"', 'src/v2/app/catalog-list/row.test.mjs; tests/v2-f2-characterization.test.mjs:12; tests/v2-vinf-value.test.mjs:68', 'already the cached screen\'s metadata', 'untouched')
# ---- shared formatters and components
add('R27', 'shared', 'src/v2/app/design/components/C3Value.ts:5-11, 31-37', 'formatGridDescriptor; GridDescriptor.spanStartUtc / spanEndUtc (type members)',
    '"requested grid" for every grid that has counts; "cached screen: … steps" only for a grid without counts', 'by its output "requested grid": tests/v2-f2-characterization.test.mjs:13, tests/v2-vinf-value.test.mjs:38-59, tests/v2-compare-return-burn.test.mjs:164-177, tests/v2-return-leg-panel.test.mjs:720-838 (no test names the function)',
    'its argument. While it prints "requested grid" a reader cannot tell a custom range from the default on any surface that uses it', 'untouched (B14 is its own item)', 'B14')
add('R28', 'shared', 'src/v2/boundary/c3-grid.ts (formatJdC3GridLabel, formatRequestedC3GridLabel, formatGridDimensions, formatStepDays, formatCachedC3GridDetails:116-123)', 'formatters (identifier)',
    '"{nDep}×{nTof} grid · {dep step 1dp} d × {tof step 1dp} d steps"; "departure span {start} through {end}"', 'src/v2/boundary/c3-grid.test.mjs (26 pinning lines)',
    'their argument. One decimal for the step: LOCK-9\'s half step needs a stated rounding (12.847 d prints 12.8, the lock says 12.9)', 'untouched', 'B12')
# ---- MCP
add('R29', 'MCP', 'mcp/src/tools/compute-shared.ts:62-90, 150-180', 'earthSpan, acceptedUtcDateBounds, earthSpanLabel, earthSpanHelp',
    '"2026-01-01 through 2040-12-30" in every refusal that names the accepted span', 'mcp/test/compute-tools.test.ts:325, 407; mcp/test/agent-text.test.ts:54, 65',
    'already the loaded fixture (first and last Earth sample). It is the second route for the control\'s bounds: the same two dates', 'untouched; the prototype\'s departureCoverage gives the same two dates')
add('R30', 'MCP', 'mcp/src/tools/porkchop-scan.ts:132-140, 253; explain-cell.ts:96-104, 198, 407; estimate-mission-cost.ts:97-105, 183, 316; dla-feasibility.ts:99-107, 148, 219', 'earthSpanLabel(computeContext.earthSpan) in refusal statements',
    '"Departure window {a} through {b} is outside the committed Earth ephemeris span 2026-01-01 through 2040-12-30."', 'mcp/test/compute-tools.test.ts; mcp/eval/* (2040-12-30 appears 3 + 1 times)',
    'already the loaded fixture', 'untouched. LOCK-9 on the MCP (the best cell states its step and half step) is not in these files today: porkchop-scan.ts has no "step" at all (WS4 item 2)')
add('R31', 'MCP docs', 'mcp/README.md:72, 77', 'literal dates in prose', '"the accepted departure window is 2026-01-01 through 2040-12-30 (UTC midnight)"', 'mcp/test/agent-text.test.ts:54 (the README sentence itself)',
    'a document: it must be regenerated or re-pinned when the data grows to 2060', 'untouched')
# ---- design tokens, the B items that are not a single reader
add('R32', 'design page', 'src/v2/app/design/tokens.json:534', 'literal "2026–2040" in a sample string', '"Patched-conic screen · 2026–2040" (a type-scale sample)', 'tests/v2-design-tokens.test.mjs (file shape, not this text)', 'a sample; not a statement about a grid', 'untouched')
add('B2', 'porkchop page', f'{V} (grid-extremes panel)', 'the panel when the filter leaves no extremes',
    'a notice in place of both extremes', 'tests/v2-porkchop-filter-ui.test.mjs', 'n/a. A range that starts after a body\'s encounter makes this state the common one: 11 of the 46 swept pages on which the support filter applies open with no extremes (0 of 9 on the default range, 8 of 10 on the last 60 days of the data, 2 of 7 on 2030 to 2032, 1 of 8 on 2028 to 2034)',
    'unchanged; measured in the sweep (filter notice: cells the filter hides, 11 pages)', 'B2')
add('B3', 'Compare vs porkchop', f'{C}:1183-1289 and {V}:1529', 'two different lowest-C3 for the same body', 'Compare: M=0, 731 x 100, 7.0 d; porkchop: M=0 + M=1, 200 x 100, 25.7 d',
    'tests/v2-compare-filter-truth.test.mjs', 'n/a. A custom range adds a third difference (the span); the porkchop step can now be FINER than Compare\'s (a 60-day range steps 0.3 d)', 'unchanged', 'B3')
add('B6', 'porkchop page', 'this stream', 'the date-range control', 'two date inputs and Reset', 'tests/v2-departure-range.test.mjs, tests/v2-porkchop-date-range.test.mjs (new)', 'page state from the URL', 'patches 0001-0002', 'B6')
add('B12', 'porkchop page', f'{V}:1529, 1578; {P}:1504', 'six-decimal C3 beside a date good to half a step', 'C3 to 6 decimals; step label to 1 decimal', 'tests/v2-porkchop-view-survivors.test.mjs',
    'n/a. LOCK-9 puts a date accuracy (half a step) next to a 6-decimal C3; the prototype prints step and half step to 3 decimals as placeholders', 'patch 0003 (token line with live numbers)', 'B12')
add('B14', 'shared, porkchop cost card, Compare', 'src/v2/app/design/components/C3Value.ts:5-11 (rows R05, R22, R27)', 'formatGridDescriptor returns "requested grid" for every grid',
    '"(requested grid)" wherever a grid descriptor is shown through C3Value / VInfValue', 'tests/v2-compare-return-burn.test.mjs:164-177 (the Compare text)',
    'n/a for the control itself. While it prints "requested grid" no surface that uses it can tell a custom range from the default; the day it prints a span, R05 must already read the range in effect (it does in the prototype)',
    'unchanged (its own item); the prototype feeds it the live range so that fixing B14 later cannot print the default span under a custom range', 'B14')
add('DW', 'catalog footer, catalog disclosure, Compare, return-leg panel', 'rows R24, R25, R21, R14', 'the departure-window wording: 2040-12-31 (the cached screen and the Earth data) against 2040-01-01 (the porkchop grid end)',
    'two different end dates, each true of a different thing: the cached catalog screen and the Earth data end 2040-12-31; the default porkchop grid ends 2040-01-01',
    'tests/v2-derived-span-labels.test.mjs:50, 58-60; tests/v2-public-copy.test.mjs:25; tests/v2-return-leg-panel.test.mjs:640-643',
    'the cached screen\'s lines keep reading the screen\'s own metadata. The footer\'s second half ("the porkchop grid ends 2040-01-01") is true only of the default range once the span is page state: a wording ruling (token COPY-WS3-12, not written). The control\'s own bound is a third date: the last valid departure, 2040-12-30 with today\'s data',
    'untouched; full copy inventory is WS4 step 4', 'departure-window wording')
cols = ['id', 'surface', 'file_and_line_at_125cdc5', 'name_and_form', 'what_it_prints_on_the_default_page', 'tests_that_pin_it', 'what_it_must_read_from_once_the_span_is_page_state', 'state_in_the_prototype', 'B_item']
with open(sys.argv[1], 'w') as f:
    f.write('\t'.join(cols) + '\n')
    for r in rows:
        assert len(r) == len(cols) and not any('\t' in c or '\n' in c for c in r)
        f.write('\t'.join(r) + '\n')
print(len(rows), 'rows')

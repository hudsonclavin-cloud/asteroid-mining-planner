# python3 make-mutants.py <prototype clone> <out.json>
# Writes the mutant list: one exact text replacement per mutant, against the prototype's last commit. Every anchor
# must occur exactly once there, or nothing is written.
import json, sys
PROTO, OUT = sys.argv[1], sys.argv[2]
T_RANGE = ["tests/v2-departure-range.test.mjs"]
T_PAGE = ["tests/v2-porkchop-date-range.test.mjs"]
T_LOCK9 = ["tests/v2-lowest-c3-accuracy.test.mjs"]
MAIN = "src/v2/app/porkchop/main.ts"
VIEW = "src/v2/porkchop/porkchop-view.ts"
RANGE = "src/v2/porkchop/departure-range.ts"
m = []
def add(name, rule, file, find, replace, tests): m.append(dict(name=name, rule=rule, file=file, find=find, replace=replace, tests=tests))

# --- the brief's mutant 1: a label read from the constant
add("M01-span-sentence-from-constant", "every label from the live range: the sentence under the title", MAIN,
    "  return grid === GRID_PARAMS ? PORKCHOP_DEPARTURE_SPAN_LABEL : `${range.fromUtc}–${range.toUtc}`;",
    "  return PORKCHOP_DEPARTURE_SPAN_LABEL;", T_PAGE)
add("M02-sampling-grid-label-from-constant", "every label from the live range: the Sampling grid line", MAIN,
    "  return grid === GRID_PARAMS ? PORKCHOP_GRID_LABEL : formatJdC3GridLabel(grid);",
    "  return PORKCHOP_GRID_LABEL;", T_PAGE)
add("M03-stack-row-label-from-constant", "every label from the live range: the Pinned C3 row of the delta-V stack", MAIN,
    "  const liveGridLabel = gridParams === null ? PORKCHOP_GRID_LABEL : gridLabelFor(gridParams);",
    "  const liveGridLabel = PORKCHOP_GRID_LABEL;", T_PAGE)
add("M04-lock9-step-from-default-grid", "LOCK-9: the step stated with the lowest C3 is the grid's on screen", VIEW,
    "  return grid.nDep <= 1 ? 0 : (grid.depEndJD - grid.depStartJD) / (grid.nDep - 1);\n}\n\nfunction formatNumber",
    "  return grid.nDep <= 1 ? 0 : 5113 / 199;\n}\n\nfunction formatNumber", T_LOCK9)
add("M05-lock9-half-not-halved", "LOCK-9: half a step is half the step", VIEW,
    "half=${(departureStepDays(props.gridParams) / 2).toFixed(3)} d",
    "half=${departureStepDays(props.gridParams).toFixed(3)} d", T_LOCK9)
# --- the brief's mutant 2: the range ignored by one reader
add("M06-plot-ignores-the-range", "recompute: the plot computes the range in effect", MAIN,
    "        gridParams,\n        M: 1,",
    "        gridParams: GRID_PARAMS,\n        M: 1,", T_PAGE)
add("M07-grid-ignores-the-to-date", "recompute: both ends of the grid come from the range", RANGE,
    "    depEndJD: range.depEndJD,\n    tofMinDays",
    "    depEndJD: utcMidnightToJdTdb(PORKCHOP_DEPARTURE_END_UTC),\n    tofMinDays", T_RANGE + T_PAGE)
add("M08-cell-count-follows-the-range", "time of flight and cell counts stay fixed (recompute, never crop)", RANGE,
    "    nDep: fixed.nDep,\n    nTof: fixed.nTof,\n  };",
    "    nDep: Math.max(2, Math.round((range.depEndJD - range.depStartJD) / 25.693467336683415) + 1),\n    nTof: fixed.nTof,\n  };", T_RANGE + T_PAGE)
# --- the brief's mutant 3: a refusal bypassed (one per refusal), and the clamp
add("M09-refusal-after-data-bypassed", "refused: a date after the data", RANGE,
    "  if (toIsDate && utcMidnightToJdTdb(toText) > coverage.lastSampleJdTdb) {\n    refusals.push({ reason: 'after-data', param: 'to' });\n  }",
    "", T_RANGE + T_PAGE)
add("M10-refusal-before-data-bypassed", "refused: a date before the data", RANGE,
    "  if (fromIsDate && utcMidnightToJdTdb(fromText) < coverage.firstSampleJdTdb) {\n    refusals.push({ reason: 'before-data', param: 'from' });\n  }",
    "", T_RANGE + T_PAGE)
add("M11-refusal-span-minimum-bypassed", "refused: a span under 60 days", RANGE,
    "  if (spanDays !== null && spanDays > 0 && spanDays < MIN_DEPARTURE_SPAN_DAYS) {\n    refusals.push({ reason: 'span-under-minimum', param: 'both' });\n  }",
    "", T_RANGE + T_PAGE)
add("M12-refusal-order-bypassed", "refused: from not before to", RANGE,
    "  if (spanDays !== null && spanDays <= 0) {\n    refusals.push({ reason: 'from-not-before-to', param: 'both' });\n  }",
    "", T_RANGE + T_PAGE)
add("M13-refusal-malformed-bypassed", "refused: a malformed date (2031-02-30 is not a date)", RANGE,
    "  return Number.isFinite(utcMillis) && new Date(utcMillis).toISOString().slice(0, 10) === text;",
    "  return Number.isFinite(utcMillis);", T_RANGE + T_PAGE)
add("M14-span-minimum-is-59", "the minimum span is 60 days", RANGE,
    "export const MIN_DEPARTURE_SPAN_DAYS = 60;", "export const MIN_DEPARTURE_SPAN_DAYS = 59;", T_RANGE + T_PAGE)
add("M15-equal-dates-accepted", "from must be before to: equal dates are refused", RANGE,
    "  if (spanDays !== null && spanDays <= 0) {", "  if (spanDays !== null && spanDays < 0) {", T_RANGE)
add("M16-bounds-from-the-constant", "the bounds come from the loaded data, not from a constant", RANGE,
    "    lastDateUtc: renderedLast,",
    "    lastDateUtc: '2040-12-30',", T_RANGE)
# (The first list had "the last date not moved back a day" as M17. It survived, and a search of 230,112 last-sample
#  instants (guard-search.mjs) showed that branch was never taken: it was removed from the prototype. M17 and M33
#  now move the last date a day either way.)
add("M17-last-date-one-day-late", "the last valid date is the last UTC midnight inside the data", RANGE,
    "    lastDateUtc: renderedLast,",
    "    lastDateUtc: shiftUtcDate(renderedLast, 1),", T_RANGE)
add("M33-last-date-one-day-early", "the last valid date is the last UTC midnight inside the data", RANGE,
    "    lastDateUtc: renderedLast,",
    "    lastDateUtc: shiftUtcDate(renderedLast, -1),", T_RANGE)
add("M34-first-date-not-moved-forward", "the first valid date is the first UTC midnight inside the data", RANGE,
    "    firstDateUtc: utcMidnightToJdTdb(renderedFirst) < firstSampleJdTdb ? shiftUtcDate(renderedFirst, 1) : renderedFirst,",
    "    firstDateUtc: renderedFirst,", T_RANGE)
add("M35-refused-edit-withdraws-the-pin-note", "a refused edit changes nothing on screen, the cleared-pin reason included", MAIN,
    "    setRangeRequest(next);\n  }, [rangeCoverage]);",
    "    setPinClearedByRange(null);\n    setRangeRequest(next);\n  }, [rangeCoverage]);", T_PAGE)
add("M18-after-data-check-against-the-default-end", "the bounds come from the loaded data, not from a constant", RANGE,
    "  if (toIsDate && utcMidnightToJdTdb(toText) > coverage.lastSampleJdTdb) {",
    "  if (toIsDate && utcMidnightToJdTdb(toText) > utcMidnightToJdTdb(PORKCHOP_DEPARTURE_END_UTC)) {", T_RANGE + T_PAGE)
add("M19-refused-url-falls-back-to-the-default-grid", "a refused range computes nothing (no clamp, no fallback)", MAIN,
    "  const rangeInEffect = rangeResolution === null ? null : lastAcceptedRange.current;",
    "  const rangeInEffect = rangeResolution === null ? null : (lastAcceptedRange.current ?? { fromUtc: PORKCHOP_DEPARTURE_START_UTC, toUtc: PORKCHOP_DEPARTURE_END_UTC, depStartJD: GRID_PARAMS.depStartJD, depEndJD: GRID_PARAMS.depEndJD, spanDays: 5113, isDefault: true });", T_PAGE)
add("M20-refused-edit-rewrites-the-url", "a refused edit leaves the URL on the range in effect", MAIN,
    "    if (resolution !== null && resolution.kind === 'range') {\n      // The URL names the range in effect; the default range is the URL without `from` and `to`.\n      const urlRequest = resolution.range.isDefault\n        ? DEFAULT_DEPARTURE_RANGE_REQUEST\n        : { from: resolution.range.fromUtc, to: resolution.range.toUtc };",
    "    if (resolution !== null) {\n      const urlRequest = next;", T_PAGE)
add("M21-reset-leaves-from-and-to-in-the-url", "Reset returns the URL to its default form", RANGE,
    "    .filter((pair) => pair !== '' && pairKey(pair) !== DEPARTURE_FROM_PARAM && pairKey(pair) !== DEPARTURE_TO_PARAM);",
    "    .filter((pair) => pair !== '' && (request.from === null || (pairKey(pair) !== DEPARTURE_FROM_PARAM && pairKey(pair) !== DEPARTURE_TO_PARAM)));", T_RANGE + T_PAGE)
# --- superseding
add("M22-superseded-result-applied", "a superseded compute's result is never applied after a newer request", VIEW,
    "    return () => {\n      cancelled = true;\n    };\n  }, [props.client, props.bodyId, props.bodyElements, props.gridParams, props.M, familyToggleEnabled, m1ContourLayerEnabled, propagation]);",
    "    return () => {\n      void cancelled;\n    };\n  }, [props.client, props.bodyId, props.bodyElements, props.gridParams, props.M, familyToggleEnabled, m1ContourLayerEnabled, propagation]);", T_PAGE)
add("M23-superseded-pair-still-sends-M1", "a superseded pair stops after the message in flight", "src/v2/porkchop/dual-m-compute.ts",
    "  if (isCurrent !== undefined && !isCurrent()) {", "  if (false) {", T_RANGE + T_PAGE)
add("M24-no-queue-second-request-refused", "a request during a running compute waits; it is not refused", "src/v2/porkchop/serial-client.ts",
    "    computeGrid: (args) => enqueue(() => client.computeGrid(args)),", "    computeGrid: (args) => client.computeGrid(args),", T_RANGE + T_PAGE)
add("M25-old-grid-stays-under-new-labels", "nothing computed for the old range is shown under the new range's labels", VIEW,
    "    pinCell(null);\n    setCells(null);\n    setHoverCell(null);", "    pinCell(null);\n    setHoverCell(null);", T_PAGE)
# --- the pinned cell
add("M26-pin-outside-range-kept", "a pinned cell outside a new range is cleared", VIEW,
    "    if (!isDepartureInsideGrid(repin.depJD, props.gridParams)) {\n      props.onPinnedCellOutsideRange?.(repin);\n      return true;\n    }",
    "", T_PAGE)
add("M27-pin-cleared-without-a-reason", "a cleared pin states its reason", VIEW,
    "      props.onPinnedCellOutsideRange?.(repin);\n      return true;", "      return true;", T_PAGE)
add("M28-page-keeps-the-old-pinned-readout", "the page's own pinned readout is cleared with the plot's", VIEW,
    "    pendingRepinRef.current = pinIntentRef.current;\n    pinCell(null);", "    pendingRepinRef.current = pinIntentRef.current;\n    setPinnedCell(null);", T_PAGE)
add("M29-pin-inside-range-dropped", "a pinned cell inside a new range stays pinned", VIEW,
    "    const cell = getNearestCellForTarget(repin.depJD, repin.tofDays, nextCells, props.gridParams);\n    if (cell !== null) {\n      pinCell(cell);\n    }\n    return true;",
    "    return true;", T_PAGE)
# --- the tour and the default page
add("M30-tour-starts-on-a-custom-range", "the guided tour runs on the default range only", MAIN,
    "    showDlaContours &&\n    gridParams === GRID_PARAMS;", "    showDlaContours;", T_PAGE)
add("M31-default-range-is-a-rebuilt-grid", "the default range is the page's own grid object (default page unchanged, tour state intact)", MAIN,
    "      : rangeInEffect.isDefault\n        ? GRID_PARAMS\n        : gridParamsForDepartureRange(rangeInEffect, GRID_PARAMS)),",
    "      : gridParamsForDepartureRange(rangeInEffect, GRID_PARAMS)),", T_PAGE)
add("M32-default-date-changed", "no from and no to is 2026-01-01 to 2040-01-01", RANGE,
    "  const toText = request.to ?? PORKCHOP_DEPARTURE_END_UTC;", "  const toText = request.to ?? coverage.lastDateUtc;", T_RANGE + T_PAGE)
# --- the first render after a change (added after the browser measurement found the one-frame flash)
add("M36-earlier-cells-shown-until-the-effect", "the first render after a range change shows no number of the earlier grid", VIEW,
    "  const cells = answered ? cellsState : null;", "  const cells = cellsState;", T_PAGE)
add("M37-earlier-plot-under-the-new-axis-dates", "the first render after a range change does not keep the earlier plot", VIEW,
    "  const loading = answered ? loadingState : true;", "  const loading = loadingState;", T_PAGE)
add("M38-earlier-pin-in-the-view-for-one-frame", "the first render after a range change shows no pinned C3 of the earlier grid", VIEW,
    "  const pinnedCell = answered ? pinnedCellState : null;", "  const pinnedCell = pinnedCellState;", T_PAGE)
add("M39-page-readout-kept-until-the-view-reports", "the page's own pinned readout goes in the same render as the range", MAIN,
    "        setPinnedReadout(null);\n        setPairedReturnState({ kind: 'empty' });", "        setPairedReturnState({ kind: 'empty' });", T_PAGE)
add("M40-earlier-return-leg-kept-for-one-frame", "the return leg paired with the earlier pin goes in the same render as the range", MAIN,
    "        setPinnedReadout(null);\n        setPairedReturnState({ kind: 'empty' });", "        setPinnedReadout(null);", T_PAGE)
add("M41-same-dates-recompute", "asking again for the range in effect is not a new grid", MAIN,
    "    [rangeInEffect === null, rangeInEffect?.isDefault, rangeInEffect?.fromUtc, rangeInEffect?.toUtc],", "    [rangeInEffect],", T_PAGE)
add("M42-compute-error-never-shown", "a compute error is shown for the range that failed", VIEW,
    "      setAnsweredToken(requestToken);\n      setError(nextError.message);", "      setError(nextError.message);", T_PAGE)
# M43 (the error text tagged with the request) survived every test at 42c3caa: the loading state already hides the
# error text, so the tagged line was redundant. It was removed from the prototype (5978c11) and the mutant with it.
add("M44-result-never-marked-as-answering", "a computed grid reaches the screen", VIEW,
    "      setAnsweredToken(requestToken);\n      setCells(result.cells);", "      setCells(result.cells);", T_PAGE)
# Every anchor must occur exactly once in the prototype at its last commit.
import subprocess
head = subprocess.run(['git', '-C', PROTO, 'rev-parse', '--short=7', 'HEAD'], capture_output=True, text=True).stdout.strip()
for mutant in m:
    text = subprocess.run(['git', '-C', PROTO, 'show', f'HEAD:{mutant["file"]}'], capture_output=True, text=True).stdout
    assert text.count(mutant['find']) == 1, (mutant['name'], text.count(mutant['find']))
print('anchors unique at', head)
json.dump(dict(note="WS3 mutants. Each is one exact text replacement in the prototype (tw/ws3-range at its last commit); the named test files must fail.", mutants=m),
          open(OUT, 'w'), indent=1, ensure_ascii=False)
print(len(m), 'mutants')

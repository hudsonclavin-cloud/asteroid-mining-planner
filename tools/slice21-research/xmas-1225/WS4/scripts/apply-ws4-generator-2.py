#!/usr/bin/env python3
"""python3 apply-ws4-generator-2.py <clone with apply-ws4-generator.py already applied>

Second edit of tools/build/precompute-lambert-screen.mjs (WS4 step 1), made after the first mutant run:
no body of the catalog has its best supported window in the longest time-of-flight row (0 of 41,906), so the
"longest row is an edge" term could not be tested on real data. A SUBSET run may now shorten the time-of-flight
grid with --tof-rows <n> (the first n rows of the same grid); the full run cannot. Asserted anchors.
"""
import pathlib, sys
file = pathlib.Path(sys.argv[1]) / 'tools/build/precompute-lambert-screen.mjs'
text = file.read_text()
pairs = [
(" * Subset run, for tests (never writes the fixture):\n *   node tools/build/precompute-lambert-screen.mjs --only <designation,designation> --out <file>\n",
 " * Subset run, for tests (never writes the fixture):\n *   node tools/build/precompute-lambert-screen.mjs --only <designation,designation> --out <file> [--tof-rows <n>]\n"
 " *   --tof-rows keeps the first n rows of the time-of-flight grid (subset runs only), so that a test can put a\n"
 " *   best window in the grid's longest row; metadata.tofMaxDays then states the last row kept.\n"),
("const SUBSET_DESIGNATIONS = onlyArgument === null ? null : onlyArgument.split(',');\n",
 "const SUBSET_DESIGNATIONS = onlyArgument === null ? null : onlyArgument.split(',');\n"
 "const tofRowsArgument = argumentValue('--tof-rows');\n"
 "const SUBSET_TOF_ROWS = tofRowsArgument === null ? null : Number(tofRowsArgument);\n"
 "if (tofRowsArgument !== null && (SUBSET_DESIGNATIONS === null || !Number.isInteger(SUBSET_TOF_ROWS) || SUBSET_TOF_ROWS < 1)) {\n"
 "  console.error('--tof-rows <n> is for subset runs only and takes a whole number of rows, at least 1');\n"
 "  process.exit(1);\n"
 "}\n"),
("for (let d = TOF_MIN_DAYS; d <= TOF_MAX_DAYS; d += TOF_GRID_SPACING_DAYS) {\n  tofDaysList.push(d);\n",
 "for (let d = TOF_MIN_DAYS; d <= TOF_MAX_DAYS; d += TOF_GRID_SPACING_DAYS) {\n"
 "  if (SUBSET_TOF_ROWS !== null && tofDaysList.length === SUBSET_TOF_ROWS) {\n    break;\n  }\n"
 "  tofDaysList.push(d);\n"),
("    ...(SUBSET_DESIGNATIONS === null ? {} : { subsetOf: SUBSET_DESIGNATIONS }),\n",
 "    ...(SUBSET_DESIGNATIONS === null ? {} : { subsetOf: SUBSET_DESIGNATIONS }),\n"
 "    ...(SUBSET_TOF_ROWS === null ? {} : { subsetTofRows: SUBSET_TOF_ROWS }),\n"),
]
for old, new in pairs:
    assert text.count(old) == 1, f'{old[:60]!r} occurs {text.count(old)} times'
    text = text.replace(old, new)
file.write_text(text); print('edited', file)

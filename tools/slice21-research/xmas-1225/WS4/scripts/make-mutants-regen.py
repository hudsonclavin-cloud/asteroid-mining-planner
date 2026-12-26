#!/usr/bin/env python3
"""python3 make-mutants-regen.py <clone with the WS4 regeneration patch set committed> <out.json>

WS4 step 1 mutants. Each is one exact text replacement; the anchor must occur exactly once in the clone's file or the
script stops. Three kinds:
  G  the generator (tools/build/precompute-lambert-screen.mjs): killed only if the new behavioural test fails
     (the provenance test is NOT run for these: any change of the script fails it for a different reason);
  D  the committed cache (tests/fixtures/v2/lambert-screen-cache.json) changed without the generator;
  P  the two rules the existing provenance test holds (script changed without the cache; shipped copy differs).
"""
import json, sys, pathlib

clone = pathlib.Path(sys.argv[1])
GEN = 'tools/build/precompute-lambert-screen.mjs'
CACHE = 'tests/fixtures/v2/lambert-screen-cache.json'
DOCS = 'docs/lambert-screen-cache.json'
NEW = ['tests/v2-screen-cache-supported-window.test.mjs']
OLD = ['tests/v2-screen-cache-provenance.test.mjs']
text = {p: (clone / p).read_text() for p in (GEN, CACHE, DOCS)}
cache = json.loads(text[CACHE])
rows = {b['designation']: b for b in cache['bodies']}
mutants = []

def add(name, rule, file, find, replace, tests):
    n = text[file].count(find)
    assert n == 1, f'{name}: anchor occurs {n} times in {file}: {find[:80]!r}'
    assert find != replace
    mutants.append({'name': name, 'rule': rule, 'file': file, 'find': find, 'replace': replace, 'tests': tests})

def row_text(designation):
    return json.dumps(rows[designation], separators=(',', ':'), ensure_ascii=False)

def changed_row(designation, **changes):
    row = dict(rows[designation]); row.update(changes)
    return json.dumps(row, separators=(',', ':'), ensure_ascii=False)

# ---- G: the generator
add('G01-edge-first-column-ignored', 'LOCK-10: a supported best in the first departure column is on the edge', GEN,
    '        ? supportedMinC3DepIdx === 0 ||', '        ? supportedMinC3DepIdx === -2 ||', NEW)
add('G02-edge-last-column-off-by-one', 'LOCK-10: a supported best in the last departure column is on the edge', GEN,
    '          supportedMinC3DepIdx === departureTdbs.length - 1 ||', '          supportedMinC3DepIdx === departureTdbs.length ||', NEW)
add('G03-edge-shortest-tof-ignored', 'LOCK-10: a supported best in the shortest time-of-flight row is on the edge', GEN,
    '          supportedMinC3TofIdx === 0 ||', '          supportedMinC3TofIdx === -2 ||', NEW)
add('G04-edge-longest-tof-off-by-one', 'LOCK-10: a supported best in the longest time-of-flight row is on the edge', GEN,
    '          supportedMinC3TofIdx === tofSecondsList.length - 1\n', '          supportedMinC3TofIdx === tofSecondsList.length\n', NEW)
add('G05-edge-flag-false-instead-of-null', 'LOCK-10: no supported window, no edge flag (null, not false)', GEN,
    '      supportedMinC3Date !== null\n        ? supportedMinC3DepIdx === 0 ||', '      true\n        ? supportedMinC3DepIdx === 0 ||', NEW)
add('G06-edge-index-not-recorded', 'LOCK-10: the edge flag is about the winning cell', GEN,
    '        supportedMinC3DepIdx = depIdx;\n', '', NEW)
add('G07-every-solved-cell-counts-as-supported', 'R-5: only cells the orbit supports compete for the supported best', GEN,
    "      const supported =\n        supportRule.kind === 'all' ||", "      const supported =\n        true ||", NEW)
add('G08-before-rule-flipped', 'R-5: an L1 body is supported where the arrival is BEFORE the encounter', GEN,
    "(supportRule.kind === 'before' && depJd + tofDays < supportRule.encounterJd)", "(supportRule.kind === 'before' && depJd + tofDays > supportRule.encounterJd)", NEW)
add('G09-l1-boundary-ignored', 'R-5: an L1 body with a boundary is not supported everywhere', GEN,
    "    return { kind: 'before', encounterJd: boundary.encounterJd };", "    return { kind: 'all' };", NEW)
add('G10-unsupported-record-treated-as-supported', 'R-5: a record the eligibility check fails has no supported window', GEN,
    "? { kind: 'none' } : { kind: 'all' }", "? { kind: 'all' } : { kind: 'all' }", NEW)
add('G11-supported-date-from-the-overall-best', 'R-5: the supported window carries its own date', GEN,
    '        supportedMinC3Date = departureDateStrings[depIdx];', '        supportedMinC3Date = minC3Date;', NEW)
add('G12-supported-tof-from-the-overall-best', 'R-5: the supported window carries its own time of flight', GEN,
    '        supportedMinC3TofDays = tofDays;', '        supportedMinC3TofDays = minC3TofDays;', NEW)
add('G13-tof-max-is-the-loop-bound', 'B4-F14: tofMaxDays is the last time of flight sampled', GEN,
    '    tofMaxDays: tofDaysList[tofDaysList.length - 1],', '    tofMaxDays: TOF_MAX_DAYS,', NEW)
add('G14-tier-hash-of-another-file', 'the artifact records the hash of the tier artifact it read', GEN,
    'const tierArtifactSha256 = sha256Buffer(TIER_BYTES);', 'const tierArtifactSha256 = sha256Buffer(NEA_BYTES);', NEW)
add('G15-host-not-recorded', 'the artifact records its host', GEN,
    '        host: os.hostname(),\n', '', NEW)
add('G16-subset-may-name-the-cache', 'a subset run never writes the cache: naming it as the output is refused', GEN,
    '  SUBSET_OUT_PATH !== null &&\n  (SUBSET_OUT_PATH === FIXTURE_OUT_PATH ||', '  false &&\n  (SUBSET_OUT_PATH === FIXTURE_OUT_PATH ||', NEW)
add('G17-subset-writes-the-cache', 'a subset run never writes the cache: it writes the named file', GEN,
    'const outPath = SUBSET_OUT_PATH ?? FIXTURE_OUT_PATH;', 'const outPath = FIXTURE_OUT_PATH;', NEW)
add('G18-subset-computes-other-bodies', 'a subset run computes the named bodies', GEN,
    '    : SUBSET_DESIGNATIONS.map((designation) => {\n        const found = catalogBodies.find((candidate) => candidate.designation === designation);',
    '    : SUBSET_DESIGNATIONS.map((designation, position) => {\n        const found = catalogBodies[position];', NEW)

# ---- G, continued: the subset-only row limit (added so that the longest-row edge can be tested: no body of the
# catalog has its best window there)
add('G19-row-limit-allowed-in-a-full-run', 'the row limit is for subset runs only', GEN,
    "if (tofRowsArgument !== null && (SUBSET_DESIGNATIONS === null || !Number.isInteger(SUBSET_TOF_ROWS) || SUBSET_TOF_ROWS < 1)) {",
    "if (tofRowsArgument !== null && (!Number.isInteger(SUBSET_TOF_ROWS) || SUBSET_TOF_ROWS < 1)) {", NEW)
add('G20-row-limit-of-zero-accepted', 'the row limit is at least one row', GEN,
    "!Number.isInteger(SUBSET_TOF_ROWS) || SUBSET_TOF_ROWS < 1)) {", "!Number.isInteger(SUBSET_TOF_ROWS) || SUBSET_TOF_ROWS < 0)) {", NEW)
add('G21-row-limit-fraction-accepted', 'the row limit is a whole number', GEN,
    "(SUBSET_DESIGNATIONS === null || !Number.isInteger(SUBSET_TOF_ROWS) || SUBSET_TOF_ROWS < 1)) {", "(SUBSET_DESIGNATIONS === null || SUBSET_TOF_ROWS < 1)) {", NEW)
add('G22-row-limit-keeps-one-row-more', 'the row limit keeps exactly that many rows', GEN,
    "  if (SUBSET_TOF_ROWS !== null && tofDaysList.length === SUBSET_TOF_ROWS) {", "  if (SUBSET_TOF_ROWS !== null && tofDaysList.length === SUBSET_TOF_ROWS + 1) {", NEW)
add('G23-row-limit-not-stated', 'an artifact made on a cut grid says so', GEN,
    "    ...(SUBSET_TOF_ROWS === null ? {} : { subsetTofRows: SUBSET_TOF_ROWS }),\n", "", NEW)

# ---- D: the committed cache, changed without the generator
md = cache['metadata']
add('D01-cache-says-tof-1826', 'B4-F14: the cache states the last time of flight it sampled', CACHE,
    f'"tofMaxDays":{md["tofMaxDays"]}', '"tofMaxDays":1826', NEW)
add('D02-cache-edge-flag-flipped', 'LOCK-10: the stored edge flag is the cell\'s own position', CACHE,
    row_text('21088'), changed_row('21088', supportedMinC3AtGridEdge=False), NEW)
add('D03-cache-supported-below-overall', 'R-5: the supported best is never below the best overall', CACHE,
    row_text('99942'), changed_row('99942', supportedMinC3=rows['99942']['minC3'] / 2), NEW)
add('D04-cache-date-without-a-value', 'R-5: value, date and time of flight are present together', CACHE,
    row_text('101955'), changed_row('101955', supportedMinC3=None), NEW)
add('D05-cache-window-moved-one-cell', 'the cache rows are what the generator writes', CACHE,
    row_text('2368'), changed_row('2368', supportedMinC3TofDays=rows['2368']['supportedMinC3TofDays'] + md['tofGridSpacingDays']), NEW)
add('D06-cache-tier-hash-wrong', 'the cache names the tier artifact it was made from', CACHE,
    f'"tierArtifactSha256":"{md["provenance"]["tierArtifactSha256"]}"', '"tierArtifactSha256":"' + '0' * 64 + '"', NEW)
add('D07-cache-host-missing', 'the cache names the host that made it', CACHE,
    f',"host":"{md["provenance"]["generator"]["host"]}"', '', NEW)
add('D08-cache-row-without-the-new-fields', 'every body row carries the four supported-window fields', CACHE,
    row_text('433'), json.dumps({k: v for k, v in rows['433'].items() if not k.startswith('supported')}, separators=(',', ':')), NEW)

# ---- P: what the existing provenance test already holds (the dispatch asks for the first by a mutant)
add('P01-script-changed-without-the-cache', 'provenance: the script changed and the cache was not regenerated', GEN,
    '#!/usr/bin/env node\n', '#!/usr/bin/env node\n// one more line\n', OLD)
add('P02-shipped-copy-differs', 'provenance: docs/ ships the same bytes as the fixture', DOCS,
    f'"tofMaxDays":{md["tofMaxDays"]}', '"tofMaxDays":1826', OLD)

spec = {'note': 'WS4 step 1 mutants: generator (G), committed cache (D), existing provenance rules (P).',
        'restore': [CACHE, DOCS, GEN], 'mutants': mutants}
pathlib.Path(sys.argv[2]).write_text(json.dumps(spec, indent=1, ensure_ascii=False) + '\n')
print(f'{len(mutants)} mutants written to {sys.argv[2]}')

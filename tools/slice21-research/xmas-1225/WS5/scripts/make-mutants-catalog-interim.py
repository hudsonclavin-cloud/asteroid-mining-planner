#!/usr/bin/env python3
"""python3 make-mutants-catalog-interim.py <clone at the tip of s21-catalog-interim> <out.json>

WS5: one mutant per comparison, boolean condition, boundary constant and early return in the source hunks that
s21-catalog-interim changes against 125cdc5 (src/v2/porkchop/best-window-support.ts, new; src/v2/app/catalog-list/row.ts).
Each mutant is one exact text replacement whose anchor must occur exactly once. The line number of the anchor is
written into the spec so that the table can name it. Mutants are kept type-correct; the spec's build step (the
project's own `npm run typecheck:v2`, the first gate of `npm run verify`) reports any that is not as DOES NOT BUILD
instead of as a test kill.
"""
import json, sys, pathlib
clone = pathlib.Path(sys.argv[1])
BWS = 'src/v2/porkchop/best-window-support.ts'
ROW = 'src/v2/app/catalog-list/row.ts'
TESTS = ['tests/v2-best-window-support.test.mjs', 'src/v2/app/catalog-list/row.test.mjs', 'tests/v2-a11y-floor.test.mjs']
text = {p: (clone / p).read_text() for p in (BWS, ROW)}
mutants = []
def add(name, kind, rule, file, find, replace):
    n = text[file].count(find)
    assert n == 1, f'{name}: anchor occurs {n} times in {file}: {find[:70]!r}'
    assert find != replace
    line = text[file][:text[file].index(find)].count('\n') + 1
    mutants.append({'name': name, 'kind': kind, 'rule': rule, 'file': file, 'line': line, 'find': find, 'replace': replace, 'tests': TESTS})

# ---- best-window-support.ts
add('B01-unreadable-date-not-refused', 'early return', 'an unreadable date is an error', BWS,
    "  if (!Number.isFinite(utcMillis)) {", "  if (false) {")
add('B02-readable-date-refused', 'boolean condition', 'a readable date is accepted', BWS,
    "  if (!Number.isFinite(utcMillis)) {", "  if (Number.isFinite(utcMillis)) {")
add('B03-tdb-offset-subtracted', 'boundary constant', 'TDB is 69.184 s ahead of UTC', BWS,
    "- UNIX_TO_J2000_SECONDS + TDB_MINUS_UTC_SECONDS;", "- UNIX_TO_J2000_SECONDS - TDB_MINUS_UTC_SECONDS;")
add('B04-tdb-offset-zero', 'boundary constant', 'TDB is 69.184 s ahead of UTC', BWS,
    "const TDB_MINUS_UTC_SECONDS = 69.184;", "const TDB_MINUS_UTC_SECONDS = 0;")
add('B05-j2000-at-midnight', 'boundary constant', 'J2000 is 2000-01-01 12:00, 946,728,000 s after the Unix epoch', BWS,
    "const UNIX_TO_J2000_SECONDS = 946_728_000;", "const UNIX_TO_J2000_SECONDS = 946_684_800;")
add('B06-departure-one-day-late', 'boundary constant', 'the departure is UTC midnight of the cached date', BWS,
    "  return J2000_TDB_JULIAN_DATE + tdbSecondsSinceJ2000 / SECONDS_PER_DAY;", "  return J2000_TDB_JULIAN_DATE + 1 + tdbSecondsSinceJ2000 / SECONDS_PER_DAY;")
add('B07-l0-body-judged', 'boolean condition', 'an L0 body has no window to judge', BWS,
    "  if (isNotAValidTarget(tier) || screen.minC3Date === null || screen.minC3TofDays === null) {",
    "  if (screen.minC3Date === null || screen.minC3TofDays === null) {")
add('B08-missing-flight-time-only', 'comparison', 'a row without a departure date has no window to judge', BWS,
    "  if (isNotAValidTarget(tier) || screen.minC3Date === null || screen.minC3TofDays === null) {",
    "  if (isNotAValidTarget(tier) || screen.minC3TofDays === null) {")
add('B09-missing-date-only', 'comparison', 'a row without a flight time has no window to judge', BWS,
    "  if (isNotAValidTarget(tier) || screen.minC3Date === null || screen.minC3TofDays === null) {",
    "  if (isNotAValidTarget(tier) || screen.minC3Date === null) {")
add('B10-all-three-required', 'boolean condition', 'any one of the three gives null', BWS,
    "  if (isNotAValidTarget(tier) || screen.minC3Date === null || screen.minC3TofDays === null) {",
    "  if (isNotAValidTarget(tier) && screen.minC3Date === null && screen.minC3TofDays === null) {")
add('B11-date-comparison-negated', 'comparison', 'a row WITH a departure date is judged', BWS,
    "  if (isNotAValidTarget(tier) || screen.minC3Date === null || screen.minC3TofDays === null) {",
    "  if (isNotAValidTarget(tier) || screen.minC3Date !== null || screen.minC3TofDays === null) {")
add('B12-flight-time-comparison-negated', 'comparison', 'a row WITH a flight time is judged', BWS,
    "  if (isNotAValidTarget(tier) || screen.minC3Date === null || screen.minC3TofDays === null) {",
    "  if (isNotAValidTarget(tier) || screen.minC3Date === null || screen.minC3TofDays !== null) {")
add('B13-no-window-reads-as-not-applicable', 'early return', 'no window to judge gives null, not a part', BWS,
    "    return null;\n  }\n  return orbitSupportPart(", "    return 'n/a';\n  }\n  return orbitSupportPart(")
add('B14-judged-at-departure', 'boundary constant', 'the window is judged at its arrival', BWS,
    "    tofDays: screen.minC3TofDays,", "    tofDays: 0,")
add('B15-verdict-always-false', 'boolean condition', "the verdict (Nova's reference check)", BWS,
    "  return support !== null && isFailing(support);", "  return false;")
add('B16-verdict-always-true', 'boolean condition', 'the verdict', BWS,
    "  return support !== null && isFailing(support);", "  return true;")
add('B17-every-judged-window-refused', 'boolean condition', 'only a failing part is not certified', BWS,
    "  return support !== null && isFailing(support);", "  return support !== null;")
add('B18-failing-negated', 'boolean condition', 'only a failing part is not certified', BWS,
    "  return support !== null && isFailing(support);", "  return support !== null && !isFailing(support);")

# ---- row.ts
IF = "  if (notCertified && data.screen.status === 'low_departure_c3') {"
add('R01-high-badge-suppressed-too', 'boolean condition', 'only the LOW C3 badge of a refused window is suppressed', ROW, IF, "  if (notCertified) {")
add('R02-every-low-badge-suppressed', 'boolean condition', 'a certified window keeps its LOW C3 badge', ROW, IF, "  if (data.screen.status === 'low_departure_c3') {")
add('R03-status-comparison-negated', 'comparison', 'only the LOW C3 badge of a refused window is suppressed', ROW, IF, "  if (notCertified && data.screen.status !== 'low_departure_c3') {")
add('R04-or-instead-of-and', 'boolean condition', 'both conditions are needed', ROW, IF, "  if (notCertified || data.screen.status === 'low_departure_c3') {")
# R02 and R04 as written above are refused by the compiler (TS2367 on the comparison two lines below: after the
# early return the status can no longer be 'low_departure_c3'). The same two changes with a cast compile:
add('R02b-every-low-badge-suppressed', 'boolean condition', 'a certified window keeps its LOW C3 badge (R02 in a form that compiles)', ROW, IF, "  if ((data.screen.status as string) === 'low_departure_c3') {")
add('R04b-or-instead-of-and', 'boolean condition', 'both conditions are needed (R04 in a form that compiles)', ROW, IF, "  if (notCertified || (data.screen.status as string) === 'low_departure_c3') {")
add('R05-refused-window-keeps-the-badge', 'early return', 'a refused window loses the LOW C3 badge', ROW, IF, "  if (false && notCertified) {")
add('R06-high-status-instead-of-low', 'boundary constant', 'the suppressed badge is the LOW one', ROW, IF, "  if (notCertified && data.screen.status === 'high_departure_c3') {")
NC = "  const notCertified = isBestWindowNotCertified(data.tier, data.screen);"
add('R07-row-never-flagged', 'boolean condition', 'the row asks the verdict', ROW, NC, "  const notCertified = isBestWindowNotCertified(data.tier, data.screen) && false;")
add('R08-row-always-flagged', 'boolean condition', 'the row asks the verdict', ROW, NC, "  const notCertified = isBestWindowNotCertified(data.tier, data.screen) || true;")
add('R09-badge-rule-not-told', 'boolean condition', 'the badge rule receives the verdict', ROW,
    "          isSuppressedQualityBadge(data, notCertified)", "          isSuppressedQualityBadge(data, false)")
ST = "                ...(notCertified ? { lineHeight: 1.1, marginTop: '2px' } : {}),"
add('R10-tight-lines-on-certified-rows', 'boolean condition', 'only a flagged row gets the tighter lines', ROW, ST,
    "                ...(!notCertified ? { lineHeight: 1.1, marginTop: '2px' } : {}),")
add('R11-flagged-row-not-tightened', 'boolean condition', 'a flagged row gets the tighter lines (the flag can take a third line in a fixed-height row)', ROW, ST,
    "                ...(notCertified && false ? { lineHeight: 1.1, marginTop: '2px' } : {}),")
FL = "              notCertified\n                ? h("
add('R12-flag-on-certified-rows', 'boolean condition', 'the flag is shown for a refused window only', ROW, FL, "              !notCertified\n                ? h(")
add('R13-flag-never-shown', 'boolean condition', 'a refused window shows the flag', ROW, FL, "              notCertified && false\n                ? h(")
BADGE = "StatusBadge({ status: 'not_certified', label: EL6_NOT_CERTIFIED_CHIP, title: tierDisclosure, compact: true }),"
add('R14-flag-without-hover-reason', 'boundary constant', "the flag's hover text is the tier sentence", ROW, BADGE,
    "StatusBadge({ status: 'not_certified', label: EL6_NOT_CERTIFIED_CHIP, compact: true }),")
add('R15-flag-not-compact', 'boundary constant', 'the flag is the compact badge', ROW, BADGE,
    "StatusBadge({ status: 'not_certified', label: EL6_NOT_CERTIFIED_CHIP, title: tierDisclosure, compact: false }),")
add('R16-flag-with-another-label', 'boundary constant', "the flag's text is the existing EL-6 chip text", ROW, BADGE,
    "StatusBadge({ status: 'not_certified', label: EL6_NOT_CERTIFIED_CHIP + ' ', title: tierDisclosure, compact: true }),")
add('R17-flag-may-break-between-words', 'boundary constant', 'the flag never breaks between its two words', ROW,
    "{ style: { whiteSpace: 'nowrap', marginLeft: '6px' } },", "{ style: { marginLeft: '6px' } },")
TD = "  const tierDisclosure = fullTierDisclosure(data.tier) ?? legendLineFor(data.tier.tier);"
add('R18-legend-line-always', 'boolean condition', 'the hover text is the full tier sentence when the record has its values', ROW, TD,
    "  const tierDisclosure = legendLineFor(data.tier.tier);")
add('R19-no-legend-fallback', 'boolean condition', 'the hover text falls back to the legend line', ROW, TD,
    "  const tierDisclosure = fullTierDisclosure(data.tier) ?? '';")

spec = {'note': 'WS5: s21-catalog-interim (d43c813) against 125cdc5; every changed source hunk.',
        'build': "npm run typecheck:v2",
        'mutants': mutants}
pathlib.Path(sys.argv[2]).write_text(json.dumps(spec, indent=1, ensure_ascii=False) + '\n')
print(len(mutants), 'mutants written to', sys.argv[2])

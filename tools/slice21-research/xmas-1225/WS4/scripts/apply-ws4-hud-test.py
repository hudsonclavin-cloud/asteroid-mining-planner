#!/usr/bin/env python3
"""python3 apply-ws4-hud-test.py <clone>

WS4 step 3, an OPTION that needs a ruling (it changes an existing test): tests/v2-ephemeris-hud.test.mjs names the
rolling window's dates as literals in seven places, so every roll must edit it by hand (PR #55 did) and the monthly
job's own verify fails on it. This edit makes the test read the window from the provenance record the roll writes
(tools/slice21-research/sky-roll/provenance.json, itself held to the data by tests/v2-rolling-provenance.test.mjs)
and build the expected HUD sentences from that date. Every sentence is still compared whole.
"""
import pathlib, sys
p = pathlib.Path(sys.argv[1]) / 'tests/v2-ephemeris-hud.test.mjs'
s = p.read_text()
def rep(old, new, count=1):
    global s
    assert s.count(old) == count, f'{old[:70]!r} occurs {s.count(old)} times, expected {count}'
    s = s.replace(old, new)
rep("const coverage = coverageFromRollingFixtures();\n",
    "const coverage = coverageFromRollingFixtures();\n"
    "// The window the data must cover is the one the roll recorded; a roll changes the record, not this test.\n"
    "const recordedWindow = JSON.parse(\n"
    "  fs.readFileSync(path.join(repoRoot, 'tools', 'slice21-research', 'sky-roll', 'provenance.json'), 'utf8'),\n"
    ").window;\n"
    "const endDate = recordedWindow.endDate;\n")
rep("  assert.equal(coverage.coverageStartDate, '2026-12-15');\n  assert.equal(coverage.coverageEndDate, '2027-05-14');\n",
    "  assert.match(recordedWindow.startDate, /^\\d{4}-\\d{2}-\\d{2}$/);\n"
    "  assert.match(endDate, /^\\d{4}-\\d{2}-\\d{2}$/);\n"
    "  assert.equal(coverage.coverageStartDate, recordedWindow.startDate);\n  assert.equal(coverage.coverageEndDate, endDate);\n")
rep("  assert.equal(hud.trackingText, 'NOT LIVE \\u00b7 clamped to 2027-05-14 TDB');\n",
    "  assert.equal(hud.trackingText, `NOT LIVE \\u00b7 clamped to ${endDate} TDB`);\n")
rep("    \"Current time is past this view's ephemeris coverage (ends 2027-05-14 TDB). Positions are shown for 2027-05-14, not now.\",\n",
    "    `Current time is past this view's ephemeris coverage (ends ${endDate} TDB). Positions are shown for ${endDate}, not now.`,\n", 2)
rep("`${base} (coverage ends 2027-05-14 TDB \\u2014 refresh due)`", "`${base} (coverage ends ${endDate} TDB \\u2014 refresh due)`")
rep("  assert.equal(afterEnd.trackingText, 'NOT LIVE · clamped to 2027-05-14 TDB');\n",
    "  assert.equal(afterEnd.trackingText, `NOT LIVE · clamped to ${endDate} TDB`);\n")
assert '2027-05-14' not in s and '2026-12-15' not in s
p.write_text(s)
print('edited', p)

# Applies the WS4 R-5 prototype edit to the throwaway generator. Exact-match replacements; fails loudly.
import sys
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        sys.exit(f'expected {count} match(es), found {n}: {old[:80]!r}')
    s = s.replace(old, new)

rep("""    path.join(repoRoot, 'src', 'v2', 'boundary', 'horizons.ts'),
  ],""", """    path.join(repoRoot, 'src', 'v2', 'boundary', 'horizons.ts'),
    // R-5: the support boundary and the eligibility check, compiled from the same sources the
    // planner, Compare and the MCP use.
    path.join(repoRoot, 'src', 'v2', 'porkchop', 'support-boundary.ts'),
    path.join(repoRoot, 'src', 'v2', 'porkchop', 'eligibility.ts'),
  ],""")

rep("""const { ingestSlice2Fixture } = await importJs('boundary/horizons.js');
""", """const { ingestSlice2Fixture } = await importJs('boundary/horizons.js');
const { supportBoundaryFor } = await importJs('porkchop/support-boundary.js');
const { isFailing, orbitSupportPart } = await importJs('porkchop/eligibility.js');
""")

rep("""const NEA_FIXTURE = path.join(repoRoot, 'tests', 'fixtures', 'v2', 'nea-catalog-slice9.json');
""", """const NEA_FIXTURE = path.join(repoRoot, 'tests', 'fixtures', 'v2', 'nea-catalog-slice9.json');
// R-5: the per-body tier artifact that carries each L1 body's support boundary.
const TIER_ARTIFACT = path.join(repoRoot, 'tools', 'slice18-research', 'tier-sizing-per-body.json');
""")

rep("""const NEA_BYTES = fs.readFileSync(NEA_FIXTURE);
""", """const NEA_BYTES = fs.readFileSync(NEA_FIXTURE);
const TIER_BYTES = fs.readFileSync(TIER_ARTIFACT);
""")

rep("""const precomputeScriptSha256 = sha256Buffer(SCRIPT_BYTES);
""", """const precomputeScriptSha256 = sha256Buffer(SCRIPT_BYTES);
const tierArtifactSha256 = sha256Buffer(TIER_BYTES);
""")

rep("""const departureDateStrings = departureTdbs.map((t) => tdbToUtcDateString(t));
""", """const departureDateStrings = departureTdbs.map((t) => tdbToUtcDateString(t));
// R-5: each departure as the cell tools build it from its date (UTC midnight, TT-TDB 69.184 s),
// so a cell's arrival here is the arrival the eligibility check reads.
const J2000_TDB_JULIAN_DATE = 2_451_545.0;
const departureJdTdbs = departureDateStrings.map((date) => {
  const utcSecondsSinceUnix = Date.parse(`${date}T00:00:00Z`) / 1000;
  return J2000_TDB_JULIAN_DATE + (utcSecondsSinceUnix - UNIX_TO_J2000_SECONDS + TDB_MINUS_UTC_SECONDS) / SECONDS_PER_DAY;
});
const maxDepJdDiffDays = Math.max(
  ...departureTdbs.map((t, i) => Math.abs(departureJdTdbs[i] - (J2000_TDB_JULIAN_DATE + t / SECONDS_PER_DAY))),
);
console.log(`  Departure JD (from date) vs grid TDB: max |diff| ${maxDepJdDiffDays} d`);
""")

rep("""const bodies = Object.values(canonicalCatalog.asteroids);
console.log(`  Catalog size: ${bodies.length}`);
""", """const bodies = Object.values(canonicalCatalog.asteroids);
console.log(`  Catalog size: ${bodies.length}`);

// R-5: which cells of a body the eligibility check's orbitSupport part passes. For an L1 body
// with a boundary the answer depends on the cell (arrival before the encounter); for every other
// record it does not, so one call to orbitSupportPart decides it for all cells.
const tierRecords = JSON.parse(TIER_BYTES.toString('utf8')).records;
const PROBE_CELL = { status: 'ok', depJD: J2000_TDB_JULIAN_DATE, tofDays: 0 };
function supportRuleFor(tier) {
  const boundary = supportBoundaryFor(tier);
  if (tier !== undefined && tier.tier === 'L1' && boundary !== undefined) {
    return { kind: 'before', encounterJd: boundary.encounterJd };
  }
  return isFailing(orbitSupportPart(tier, PROBE_CELL)) ? { kind: 'none' } : { kind: 'all' };
}
const supportRuleCounts = { all: 0, before: 0, none: 0, noTierRecord: 0 };
""")

rep("""  let minC3 = Number.POSITIVE_INFINITY;
  let minC3Date = null;
  let minC3TofDays = null;
""", """  let minC3 = Number.POSITIVE_INFINITY;
  let minC3Date = null;
  let minC3TofDays = null;
  const tier = tierRecords[body.designation];
  if (tier === undefined) {
    supportRuleCounts.noTierRecord += 1;
  }
  const supportRule = supportRuleFor(tier);
  supportRuleCounts[supportRule.kind] += 1;
  let supportedMinC3 = Number.POSITIVE_INFINITY;
  let supportedMinC3Date = null;
  let supportedMinC3TofDays = null;
""")

rep("""    const depTdb = departureTdbs[depIdx];
    const earth = earthStates[depIdx];
""", """    const depTdb = departureTdbs[depIdx];
    const earth = earthStates[depIdx];
    const depJd = departureJdTdbs[depIdx];
""")

rep("""      if (c3 < minC3) {
        minC3 = c3;
        minC3Date = departureDateStrings[depIdx];
        minC3TofDays = tofDays;
      }
""", """      if (c3 < minC3) {
        minC3 = c3;
        minC3Date = departureDateStrings[depIdx];
        minC3TofDays = tofDays;
      }
      // R-5: the same comparison over supported cells only. 'before' is isArrivalAfterEncounter
      // negated: arrival (depJD + tofDays) strictly before the encounter.
      const supported =
        supportRule.kind === 'all' ||
        (supportRule.kind === 'before' && depJd + tofDays < supportRule.encounterJd);
      if (supported && c3 < supportedMinC3) {
        supportedMinC3 = c3;
        supportedMinC3Date = departureDateStrings[depIdx];
        supportedMinC3TofDays = tofDays;
      }
""")

rep("""    minC3TofDays: anyOk ? minC3TofDays : null,
    isCoOrbital,
  };
""", """    minC3TofDays: anyOk ? minC3TofDays : null,
    isCoOrbital,
    // R-5: the best window whose arrival the eligibility check supports; null when there is none.
    supportedMinC3: supportedMinC3Date !== null ? supportedMinC3 : null,
    supportedMinC3Date,
    supportedMinC3TofDays,
  };
""")

rep("""console.log(`Co-orbital bodies tagged: ${coOrbitalCount}`);
""", """console.log(`Co-orbital bodies tagged: ${coOrbitalCount}`);
console.log(`Support rule per body: ${JSON.stringify(supportRuleCounts)}`);
""")

rep("""      precomputeScriptSha256,
      generator: {""", """      precomputeScriptSha256,
      tierArtifactSha256,
      generator: {""")

rep("""    feasibleC3MaxKm2S2: FEASIBLE_C3_MAX,
""", """    feasibleC3MaxKm2S2: FEASIBLE_C3_MAX,
    supportedWindowRule:
      'supportedMinC3* is the best cell that the orbitSupport part of src/v2/porkchop/eligibility.ts passes ' +
      '(L1: arrival before the support boundary); null when no cell passes',
""")
open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')

#!/usr/bin/env python3
"""python3 apply-ws4-generator.py <clone>

WS4 step 1, the generator edits made on top of the 2026-12-19 prototype (longrun-1219/WS4/patches: b4f14-guard.patch
then r5.patch, both applied first with git apply). Every anchor must occur exactly once or the script stops.

  1. the runtime guard goes back to 75 minutes (the 2026-12-19 raise was "throwaway only");
  2. LOCK-10 grid-edge rule: supportedMinC3AtGridEdge per body, gridEdgeRule in the metadata;
  3. the artifact records its host (Node and commit are already there);
  4. a subset mode for tests: --only <designations> --out <file>. It never writes the fixture.
"""
import sys, pathlib

clone = pathlib.Path(sys.argv[1])
path = clone / 'tools' / 'build' / 'precompute-lambert-screen.mjs'
s = path.read_text()

def rep(old, new):
    global s
    assert s.count(old) == 1, f'anchor occurs {s.count(old)} times: {old[:70]!r}'
    s = s.replace(old, new)

# 1. the guard
rep("const MAX_RUNTIME_SECONDS = 4 * 60 * 60; // WS4 throwaway only: guard raised from 75 * 60 for the measured run",
    "const MAX_RUNTIME_SECONDS = 75 * 60;")

# 4. subset mode: arguments, before anything is read or written
rep("""const gitStatusResult = spawnSync('git', ['status', '--porcelain'], {""",
    """// Subset mode, for tests: --only <designation,designation,...> --out <file>. It computes only the named bodies
// with the same loop and writes <file>. It never writes the fixture, so it may run from a tree with changes.
function argumentValue(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? null : (process.argv[index + 1] ?? '');
}
const onlyArgument = argumentValue('--only');
const outArgument = argumentValue('--out');
if ((onlyArgument === null) !== (outArgument === null) || onlyArgument === '' || outArgument === '') {
  console.error('--only <designations> and --out <file> go together, each with a value');
  process.exit(1);
}
const SUBSET_DESIGNATIONS = onlyArgument === null ? null : onlyArgument.split(',');
const FIXTURE_OUT_PATH = path.join(repoRoot, 'tests', 'fixtures', 'v2', 'lambert-screen-cache.json');
const SUBSET_OUT_PATH = outArgument === null ? null : path.resolve(outArgument);
if (
  SUBSET_OUT_PATH !== null &&
  (SUBSET_OUT_PATH === FIXTURE_OUT_PATH || SUBSET_OUT_PATH === path.join(repoRoot, 'docs', 'lambert-screen-cache.json'))
) {
  console.error('A subset run must not write the cache or its shipped copy');
  process.exit(1);
}

const gitStatusResult = spawnSync('git', ['status', '--porcelain'], {""")
rep("""if (gitStatusResult.stdout.trim() !== '') {
  console.error('Refusing to generate Lambert screen cache from a dirty tree:');""",
    """const treeClean = gitStatusResult.stdout.trim() === '';
if (!treeClean && SUBSET_DESIGNATIONS === null) {
  console.error('Refusing to generate Lambert screen cache from a dirty tree:');""")
rep("""const tempOutDir = path.join(repoRoot, '.tmp-tests', 'lambert-screen-precompute');""",
    """const tempOutDir = path.join(
  repoRoot,
  '.tmp-tests',
  SUBSET_DESIGNATIONS === null ? 'lambert-screen-precompute' : `lambert-screen-precompute-subset-${process.pid}`,
);""")
rep("""const bodies = Object.values(canonicalCatalog.asteroids);""",
    """const catalogBodies = Object.values(canonicalCatalog.asteroids);
const bodies =
  SUBSET_DESIGNATIONS === null
    ? catalogBodies
    : SUBSET_DESIGNATIONS.map((designation) => {
        const found = catalogBodies.find((candidate) => candidate.designation === designation);
        if (found === undefined) {
          console.error(`--only names a designation that is not in the catalog: ${designation}`);
          process.exit(1);
        }
        return found;
      });""")
rep("""if (coOrbitalCount !== 130) {""", """if (SUBSET_DESIGNATIONS === null && coOrbitalCount !== 130) {""")
rep("""        treeClean: true,""", """        treeClean,""")
rep("""const outPath = path.join(repoRoot, 'tests', 'fixtures', 'v2', 'lambert-screen-cache.json');""",
    """const outPath = SUBSET_OUT_PATH ?? FIXTURE_OUT_PATH;""")
rep("""    schemaVersion: 2,
    generatedAt: new Date().toISOString(),""",
    """    schemaVersion: 2,
    ...(SUBSET_DESIGNATIONS === null ? {} : { subsetOf: SUBSET_DESIGNATIONS }),
    generatedAt: new Date().toISOString(),""")

# 2. LOCK-10 grid-edge rule
rep("""  let supportedMinC3TofDays = null;""",
    """  let supportedMinC3TofDays = null;
  let supportedMinC3DepIdx = -1;
  let supportedMinC3TofIdx = -1;""")
rep("""        supportedMinC3TofDays = tofDays;""",
    """        supportedMinC3TofDays = tofDays;
        supportedMinC3DepIdx = depIdx;
        supportedMinC3TofIdx = tofIdx;""")
rep("""    supportedMinC3TofDays,
""",
    """    supportedMinC3TofDays,
    // LOCK-10: the best supported cell sits on the grid's edge (first or last departure column, first or last
    // time-of-flight row), so the true minimum may lie outside the grid; null when there is no supported cell.
    supportedMinC3AtGridEdge:
      supportedMinC3Date !== null
        ? supportedMinC3DepIdx === 0 ||
          supportedMinC3DepIdx === departureTdbs.length - 1 ||
          supportedMinC3TofIdx === 0 ||
          supportedMinC3TofIdx === tofSecondsList.length - 1
        : null,
""")
rep("""    supportedWindowRule:""",
    """    gridEdgeRule:
      'supportedMinC3AtGridEdge is true when the best supported cell is in the first or last departure column or ' +
      'the first or last time-of-flight row of this grid; null when no cell is supported',
    supportedWindowRule:""")

# 3. host
rep("""        osRelease: os.release(),""", """        osRelease: os.release(),
        host: os.hostname(),""")

# the header says what the file now writes
rep(""" *   - isCoOrbital: INV-016 amendment flag
""",
    """ *   - isCoOrbital: INV-016 amendment flag
 *   - supportedMinC3, supportedMinC3Date, supportedMinC3TofDays: the best cell that the orbitSupport part of
 *     src/v2/porkchop/eligibility.ts passes (R-5); null when no cell passes
 *   - supportedMinC3AtGridEdge: that cell is on the grid's edge (LOCK-10); null when there is none
""")
rep(""" * Run:
 *   node tools/build/precompute-lambert-screen.mjs
""",
    """ * Run:
 *   node tools/build/precompute-lambert-screen.mjs
 *
 * Subset run, for tests (never writes the fixture):
 *   node tools/build/precompute-lambert-screen.mjs --only <designation,designation> --out <file>
""")

# the temp folder of a subset run is removed at the end
assert s.rstrip().endswith("console.log(`\\nCache written: ${path.relative(repoRoot, outPath)} (${sizeKb} KB)`);"), s[-200:]
s = s.rstrip() + """
if (SUBSET_DESIGNATIONS !== null) {
  fs.rmSync(tempOutDir, { recursive: true, force: true });
}
"""
path.write_text(s)
print('generator edited:', path)

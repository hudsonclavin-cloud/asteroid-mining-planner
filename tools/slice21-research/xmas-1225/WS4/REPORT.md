# WS4. The slice-end kit

Run `xmas-1225`, revision A. Base `125cdc51395ac2b161da9423b30d9b26ec13ec4a` (origin/main, 2026-12-25). Host `vm`, Linux 6.18.44, 4 cores, Node v22.24.0 (CI pins Node 24), Chromium 159.0.8154.112 with a software renderer (SwiftShader). Every time and every pixel width in this report is CLOUD-RELATIVE. Claims are labelled [Measured] (with the file), [Likely] or [Speculative].

## Status

- Stream: complete as research. Nothing in the product changed; the four prototypes exist only as patch files. JPL requests sent by this stream: 22 (rows 239 to 260 of the run ledger; the run total is 260 of 1,000).
- Step 1, regeneration: done twice on a clean tree, 1,831 s each, all 41,906 body rows identical between the two runs. 4,334 bodies lose the LOW C3 chip, 3,026 are flagged at the grid edge, 1,259 have no supported window. The cache grows from 8.08 MB to 13.53 MB raw (1.05 MB to 1.51 MB gzip).
- Step 1, carried findings: B4-F14 is still open on `origin/main` and is fixed by the patch (the cache now says 1,802). B4-F15 is already fixed on `origin/main`; the existing provenance test fails when the script changes without the cache (mutant P01), so no new provenance test was added.
- Step 1, second route: 508 bodies recomputed. Displayed values exact on 508 of 508 by every route. `minC3` within 1e-12 on 508 of 508 by a separately written loop (largest 8.2e-16). The product's grid kernel differs by up to 1.2e-9 relative on 439 bodies; the cause is measured (its Julian-date time arithmetic moves each departure by 1.4e-5 s) and parked as P-WS4-1.
- Step 2, MCP 0.3.0 on main (`s21-mcp-021` was not fetched): two added fields, 144 added paths, 0 removed, 0 existing values changed by the code. The regenerated cache itself changes two existing things in the answers of today's server: `grid.tofMaxDays` 1826 to 1802 and the last digits of `minC3` for some bodies.
- Step 3, refresh job: drafted and run locally with JPL (22 requests, against 97 by hand), replayed without JPL to byte-identical files. **As drafted the job's own verify fails on the rolled data: 2 tests of 772, both in one file, so the job would open no pull request.** One existing test names the window dates; the optional fourth patch removes that, and needs a ruling.
- Step 4, copy inventory: 44 strings (36 on pages at 382 px, 8 in the MCP), source line found for all 44, 22 pinned by a test, 14 with no test at all. No wording written; 8 tokens.
- Patches: four, each proved with `git apply --check` in a fresh clone. Verify before: 174 files, 748 tests, 0 failed. After patch 01: 175 files, 756 tests, 0 failed. After patch 02: 174 files, 748 tests, 0 failed (MCP tests 80 to 89). After patch 03: 177 files, 773 tests, 0 failed.
- Mutants: regeneration 33 of 33 killed; MCP 22 of 24 killed and 2 do not compile; refresh job 34 of 34 killed after three tests were tightened (3 survived first).
- Rulings needed: 12 (section 8). Parked: P-WS4-1 to P-WS4-5 in `PARKED.md`.
- Not verified: the two workflows themselves (section 4, the exact list); Node 24; any browser but Chromium 159.

## 1. What was asked and where each answer is

| Done when (dispatch) | Where |
|---|---|
| Regeneration: report section, tables, patch with tests | section 2; `regen/` (counts, edge bodies, chip-lost bodies, size table, second-route tables, mutants); `patches/ws4-01-…`; the regenerated cache gzipped in `data/` |
| MCP 0.3.0: report section, tables, patch with tests | section 3; `mcp/` (recorded answers, four diffs, test and eval logs, mutants); `patches/ws4-02-…` |
| Refresh job: report section, tables, patch with tests | section 4; `refresh/` (run logs, ledger, 22 raw JPL bodies, replay, mutants); `patches/ws4-03-…` and the optional `ws4-04-…` |
| Copy inventory: report section and tables | section 5; `copy/` (`copy-inventory.tsv`, `copy-inventory-review.tsv`, `copy-tokens.tsv`, `copy-light-time-forms.tsv`, scan tables) |

## 2. Step 1: the regenerated screening cache (LOCK-10, LOCK-11)

### 2.1 The two carried findings

| Finding | On `origin/main` (125cdc5) | Ruling | In this patch |
|---|---|---|---|
| B4-F14: the cache says a longest time of flight of 1,826 d; the generator stops at 1,802 | OPEN. `tools/build/precompute-lambert-screen.mjs:103` sets `TOF_MAX_DAYS = 1826`, line 151 steps by 30 from 182 (last value 1,802), line 367 writes 1826 into the metadata. [Measured] | Charter S21-R4(a): "The regeneration adds R-5's supported window, fixes B4-F14 and B4-F15, and records host, Node and commit." (`S21_CHARTER_RULINGS_2026-12-16.md:73`) | Fixed: the metadata holds the last value the loop produced (1802). A test compares it with the lattice. |
| B4-F15: the cache's script hash does not match the script | FIXED SINCE. `tests/v2-screen-cache-provenance.test.mjs` (commit `89eea53`) hashes the script's bytes and compares them with the cache. [Measured] | the same line | Nothing to fix. Proved with a mutant: one changed character in the generator, cache untouched, and that test fails (P01 in `regen/mutants-regen.tsv`). So no second provenance test was added. |

`longrun-1219/WS2/ruling-rows.md` has 16 rows; neither finding is among them. [Measured: no match for either id in that file.] The ruling for both is the charter line above.

B4-F14 touches one string a user can see: the title on every catalog C3 value (`src/v2/boundary/c3-grid.ts:116-122`, row C14 of the inventory, 91 occurrences in the page scan). The sentence does not change; its last number comes from the cache and so changes with the regeneration. It is listed as `[[COPY-WS4-01]]` and not written here. The 40 existing tests that read the cache all pass on the regenerated cache: none pins the old number against the cache. [Measured] `regen/cache-tests-on-final-cache.txt`

### 2.2 What the generator now writes

Start: the two patches of `longrun-1219/WS4/patches` (`r5.patch`, `b4f14-guard.patch`), applied to the base. Added in this run:

- four fields on every body row: `supportedMinC3`, `supportedMinC3Date`, `supportedMinC3TofDays` (the 1219 prototype) and `supportedMinC3AtGridEdge` (LOCK-10: true when the best supported cell is in the first or last departure column or the first or last time-of-flight row; null when no cell is supported);
- `metadata.tofMaxDays` is the last time of flight sampled; `metadata.provenance.generator.host` is recorded beside Node, platform and commit; `metadata.provenance.tierArtifactSha256` names the tier file the support rule read;
- a subset mode (`--only <designations> --out <file>`): it computes the named bodies with the same code and writes them to a named file. It refuses to write the cache. It exists so that a test can run the real generator on eight bodies in 9 s;
- a row limit for subset runs only (`--tof-rows <n>`), explained in 2.7.

LOCK-11 is kept: the span is 2026-01-01 to 2040-12-31, 783 departure dates 7 d apart, 55 flight times from 182 to 1,802 d. [Measured] `regen/regen-counts.tsv`

One thing to decide before landing: the cache metadata carries two English sentences that describe the new fields, `supportedWindowRule` (from the 1219 prototype) and `gridEdgeRule` (added here in the same form). No page and no MCP tool reads them (0 uses in `src/` and `mcp/src/`). [Measured] If Nova counts text inside a data file as wording, drop the two keys before the landing regeneration: the script hash is bound to the cache, so a later edit costs another 30-minute run.

### 2.3 The runs

| | First run | Second run (the one kept) |
|---|---|---|
| Clone, commit, tree | `tw/ws4-regen`, `49a1d6b`, clean | same clone, `84fe313`, clean |
| Host, Node | `vm`, v22.24.0, one core | same |
| Start to end (UTC) | 2026-12-26 05:09:13 to 05:39:43 | 05:47:55 to 06:18:26 |
| Seconds (shell) | 1,830.3 | 1,831.0 |
| Seconds (generator's own count) | 1,827.6 | 1,827.4 |
| Lambert solves | 1,804,638,825 | 1,804,638,825 |
| Body rows | 41,906 | 41,906, **all identical to the first run** |
| Cache sha256 | `d642e07e…5588` | `66a2dbf6…0d3dac` |

The second run was needed because the generator's bytes changed after the first (the row limit), and the cache must name the script that made it. The two files differ only in time, seconds, commit and script hash. [Measured] So the result is reproducible on this host. Logs: `$S/logs/ws4-regen-run.log`, `ws4-regen-run-2.log` (store).

Against the cache on `origin/main` (made 2026-12 on Windows, Node v26.7.0): status, date, time of flight, co-orbital flag and identity differ on **0** bodies. `minC3` is bit-identical on 40,165 of 41,906 and differs by at most 1.5e-13 relative on the rest. [Measured] `regen/regen-existing-fields.tsv`. [Likely] the cause is the other Node version's arithmetic library; it was not isolated.

The landing machine must regenerate: the generator refuses a dirty tree and writes its own commit into the cache. The patch therefore does not carry the cache. A gzip of this run's cache is in `data/lambert-screen-cache.regenerated.json.gz` (1,545,106 bytes; sha256 of the unpacked file `66a2dbf6…0d3dac`) so that every number here can be rechecked without a 30-minute run.

### 2.4 The counts the dispatch asked for

All [Measured], `regen/regen-counts.tsv` (72 rows with definitions); per-body lists in `regen/regen-chip-lost.tsv` (4,334 bodies) and `regen/regen-edge-bodies.tsv` (3,026 bodies).

| Question | Count | Of which |
|---|---|---|
| Bodies with the LOW C3 chip today | 41,412 | |
| Bodies that keep it under R-5 and LOCK-10 | 37,078 | |
| **Bodies that lose the chip** | **4,334** | 1,601 by R-5 alone: 1,150 have no supported window, 451 have a supported best above 25 km²/s² (1,003 L1, 432 Jupiter-crossers, 161 comets, 5 measured-but-unbounded). 2,733 only by the edge rule (647 L1, 2,086 L2-unmeasured). |
| Bodies that gain the chip | 0 | |
| **Supported window flagged at the grid edge** | **3,026** | first departure date 604, last departure date 138, shortest flight time 2,433, longest flight time 0, on two edges 149. 2,733 of them are at or below the threshold. 900 L1, 2,126 L2-unmeasured. |
| **Bodies with no supported window** | **1,259** | 11 L0, 553 L1, 7 measured-but-unbounded, 206 comets, 482 Jupiter-crossers. 1,248 of them are not L0 and do have an overall window. |
| Overall best shown "not certified" | 8,095 | no supported window, or the supported best is another cell |
| Non-L0 bodies with no headline C3 under LOCK-10 | 4,274 | no supported window, or a supported best on the edge |
| Supported best is the overall best cell | 33,800 | differs: 6,847; supported below overall: 0 |

Control in the same run: the eleven counts that the 2026-12-19 prototype also reported (another host, another run, R-5 alone) are equal on 11 of 11. A wrong edge flag would show as a disagreement between the flag and the cell's own date and flight time: 0 of 41,906.

Against the fetched interim branch. `s21-catalog-interim` (not on `origin/main`) flags the overall best "not certified" with the existing constant `EL6_NOT_CERTIFIED_CHIP` (`src/v2/porkchop/eligibility-copy.ts:84`) and drops the LOW chip from every body whose overall best is refused; its own test counts 8,095 flagged and 7,987 without the LOW badge. The 8,095 equals this run's count from the regenerated cache. [Measured here: 8,095; the branch's 7,987 is run in WS5.] Under LOCK-10 the chip follows the supported window instead, so 4,334 lose it against today, which is 3,653 fewer than under the interim rule: for those bodies the regenerated cache gives a headline back.

What the edge numbers say. [Measured] 2,433 of the 3,026 edge bodies sit on the **shortest flight time** (182 d): for them the grid's lower bound, not the sky, sets the minimum. Not one body sits on the longest flight time. [Likely] A flight-time floor below 182 d would move more headline numbers than any extension of the departure span; that is a grid change and is outside this slice (LOCK-11).

A lead, not acted on: 4,491 L1 bodies have their supported best in a cell whose grid neighbour arrives at or after the encounter (401 of them are also on the edge). For these the "best supported" value is set by where the support boundary falls between two grid points. `regen/regen-counts.tsv`, rows `lead.*`.

### 2.5 Size

| | Raw bytes | gzip -9 | brotli 11 | JSON.parse, median of 7 |
|---|---|---|---|---|
| Cache on `origin/main` | 8,081,586 | 1,054,003 | 760,328 | 15.9 ms |
| Regenerated (four fields on every row) | 13,531,238 (+67 %) | 1,509,312 (+43 %) | 1,034,941 | 20.4 ms |
| The same information, four fields only where the supported window is not the overall best | 11,105,198 (+37 %) | 1,219,903 (+16 %) | 901,336 | 18.1 ms |

[Measured] `regen/cache-size-variants.tsv`; the second encoding was checked to round-trip to the first, and a lossy variant was refused by the same check. The repository holds the cache twice (`tests/fixtures/v2/` and `docs/`), so the tree grows by 10.9 MB raw with the format as generated. The compact encoding is a format choice with a reader to change; it is listed as a ruling, not proposed.

### 2.6 The second route

500 bodies drawn with a fixed seed (20261226) plus eight named ones, recomputed in a base clone that does not hold the patch. [Measured] `regen/route2-summary.tsv` and one table per route.

| Route | What it does not share with the generator | Displayed values exact | `minC3` within 1e-12 | Largest relative difference |
|---|---|---|---|---|
| separate loop | the loop, the grid construction, the best-cell selection, the support rule's caller and the edge rule are written again; the Lambert routine, the propagator and the Earth interpolation are the generator's | 508 of 508 | 508 of 508 | 8.2e-16 |
| product grid kernel | `src/v2/porkchop/grid-compute.ts`: its own grid, time arithmetic, Earth-state path and Lambert routine (`lambert-multi-rev.ts`) | 508 of 508 | 69 of 508 | 1.2e-9 (9.0e-9 km²/s² absolute; 1.8e-10 km/s in v-infinity) |

"Displayed values" are the date, the flight time, the edge flag and C3 at six decimals (the precision readout surfaces show, LOCK-16). Each run also scored three known-bad rows (a window moved one flight-time step, a flipped edge flag, a C3 raised 1 %): 3 of 3 flagged in every run.

The dispatch expected `minC3` within 1e-12 relative. The kernel route misses that on 439 bodies. The cause was isolated with two more runs:

- the kernel with only its Lambert routine replaced by the generator's: every one of 1,016 values bit-equal to the kernel's own. The Lambert routine is not the cause.
- the separate loop with only one change, each departure time taken through a Julian date as the kernel does: every one of 1,016 values **bit-equal to the kernel route**. A double holds a Julian date near 2,464,000 to about 4e-5 s; the measured shift of the departure time is 1.4e-5 s (p50 and max over the 783 columns), which moves Earth by about 0.4 m. [Measured] `regen/route2-primitives-jd-500.json` (`againstRoute`), `regen/kernel-probe.txt`

So the two routes agree on what a user sees and disagree in the twelfth digit for a reason that is now measured. This is tripwire (f) all the same (two routes beyond the stated tolerance), so it is parked as P-WS4-1 with both texts. It is also a small finding about the product: the planner's grid and the catalog's cache place the same departure date 14 microseconds apart.

### 2.7 Tests, fail-first, mutants

One new test file, `tests/v2-screen-cache-supported-window.test.mjs`, eight tests. It runs the real generator in subset mode and compares its rows with a loop written again inside the test; it checks every one of the 41,906 committed rows against the rules (supported never below overall; value, date and flight time present together; the flag equal to the cell's own position); and it checks that the committed rows of eight bodies equal what the generator writes for them now.

- On the base: 7 of 8 fail. [Measured] `regen/fail-first-v2-screen-cache-supported-window-on-125cdc5.txt`
- With the patch and the regenerated cache: 8 of 8 pass; with the 40 existing cache-reading tests, 48 of 48. [Measured] `regen/cache-tests-on-final-cache.txt`
- Mutants: 33, each one exact text replacement; **33 killed, 0 survived**. 23 in the generator, 8 in the cache, 2 for the existing provenance test. [Measured] `regen/mutants-regen.tsv`

The first mutant run had three survivors, and they changed the design. No body in the catalog has its best window on the longest flight time, so no real row could fail a mutant that ignores that edge. Rather than write a test against invented data, the generator got a subset-only switch that keeps the first n rows of the flight-time grid: on a three-row grid Apophis has its supported best in the longest row kept and no edge column, so the flag must be true, and 21088 sits in the middle row, so it must be false. The switch is refused in a full run and for 0, a negative number, a fraction or a word (five mutants hold those refusals). The other two survivors (supported date and flight time copied from the overall best) needed a body whose overall best departs before its supported best; 466 exist, and 52760 joined the sample.

Not covered by any test, said plainly: the refusal of a full run on a dirty tree (it would need a 30-minute run to exercise), and the choice of "before" against "at or before" at the encounter, which is the support rule's own and is tested where it lives (`src/v2/porkchop/eligibility.ts`).

## 3. Step 2: MCP 0.3.0 (LOCK-13)

Prototyped on main: `s21-mcp-021` was not on the remote at Phase 0. Consequence: the null-DLA fix that WS2 of the 1219 run ruled (WS2-R13) is not in this patch; it belongs to the 0.2.1 branch.

What was added, and nothing else:

- `supportedWindow` on each body summary and on the full record, beside `bestWindowEligibility`: `state` (`window`, `none`, `not_computed`), and for a window `minC3`, `minC3Date`, `minC3TofDays` (each with unit, confidence and source id, as the existing fields have) and `atGridEdge`. `not_computed` is the answer on a cache that has no supported-window fields, so 0.3.0 can ship before the regenerated cache without saying something false. A row with some of the fields and not the others is refused with an error.
- `minC3DateResolution`: `departureStepDays` and `halfStepDays`, on body summaries and records (the cache's step: 7 and 3.5 d) and on the `porkchop_scan` summary (the requested grid's step). This is R-3's number for LOCK-9.
- the version string, 0.2.0 to 0.3.0, in `mcp/package.json` and its lock file.

No tool description, assumption, note or other sentence was touched: MCP text is read by agents and counts as wording. The two fields need a README paragraph each; those are tokens `[[COPY-WS4-06]]` and `[[COPY-WS4-07]]`.

The existing test "V3: get_body lists an L0 body with its screening fields null" pins the exact shape of the `screening` object. My first version put the new fields inside it and that test failed; the test was right, and the fields moved to the top level of the record.

### The proof that nothing existing changes

Twenty-two answers were recorded from each server over the same JSON-RPC line the eval uses: `initialize`, `tools/list`, the ten eval pairs, and ten more calls chosen to reach every tool that returns a body or a grid. [Measured] `mcp/answers-*.json`, diffs `mcp/diff-*.tsv`

| Compared | Added | Removed | Changed | What changed |
|---|---|---|---|---|
| 0.2.0 twice (control: the diff tool on two recordings of the same server) | 0 | 0 | 0 | |
| 0.2.0 to 0.3.0, cache of `origin/main` | 144 | 0 | 23 | 1 version string; 22 `provenance[n].commit` ids (the commit that last touched a changed source file). All 144 additions are the two new fields. `tools/list` unchanged. |
| 0.2.0 to 0.3.0, regenerated cache | 144 | 0 | 23 | the same 23 |
| **0.2.0, cache of `origin/main` to regenerated cache** (no code change) | 0 | 0 | 76 | 68 times `grid.tofMaxDays` 1826 to 1802 (B4-F14, as ruled); 8 times the last digits of a `minC3.value` (two bodies, 16th significant digit) |

So "added fields only" holds for the code. The cache is another matter, and LOCK-13 does not speak of it: the MCP hands out `minC3` as a full double, so the regeneration changes the last digits for the bodies whose value moved (1,741 of 41,906 in the whole cache, at most 1.5e-13 relative), and it changes `tofMaxDays`. An agent that compares answers across the release bit for bit will see both. Listed as a ruling (round `minC3` in the MCP, or state it in the release note).

On the regenerated cache the new field takes all its states in the recorded answers: 26 windows not at the edge, 4 at the edge, 4 with none, 1 null (an L0 body). On the cache of `origin/main` all 34 are `not_computed`. [Measured] `mcp/answers-030-*.json`

MCP tests: 80 on the base, 89 with the patch (9 new, one file), on both caches. Eval 10 of 10 PASS and the pass assertion exits 0, on both caches. The two eval files changed only in `generatedAt` and `origin` and were restored. [Measured] `mcp/mcp-test-030*.log`, `mcp/mcp-eval-030*.log`, `mcp/eval-files-diff-before-restore.txt`

Fail-first: on the base the new test file does not compile (the module it tests is absent) and `npm --prefix mcp test` exits 1. [Measured] `mcp/fail-first-supported-window-test-on-125cdc5.txt`

Mutants: 24. 22 killed by a named test. C03 and C04 do not compile (TypeScript's narrowing rejects them); they are reported as "does not build", not as kills, and three compiling mutants of the same rule (C22 to C24) were added and killed. 0 survived. [Measured] `mcp/mutants-mcp.tsv`, `mcp/mutants-mcp-c22-c24.tsv`

## 4. Step 3: the refresh job (LOCK-12, S21-R6, S21-R7)

### What was drafted

| File | What it is |
|---|---|
| `tools/build/horizons-fetch.mjs` | the one fetcher: a queue that lets one request run at a time, the LOCK-12 User-Agent with the version read from `package.json`, back-off on 429, 5xx and network errors (10 s, 30 s, 90 s, 270 s; five attempts; `Retry-After` honoured up to ten minutes), a minimum interval, a record mode (raw body gzip, sha256, URL, UTC time) and a replay mode that sends nothing and refuses a body whose hash is wrong |
| four existing fetchers (`tools/slice{2,3,4,6}-research/fetch-horizons.mjs`) | 8 lines of diff each: they call the shared fetcher instead of `fetch`, and take `--only=` so that the job downloads the 22 files the builders read and not the 97 of a hand roll |
| `tools/build/refresh-rolling-sky.mjs` | the job's script: computes the window (151 days, starting the day before the run), runs the fetchers and the four builders, checks each built file against the one it replaces (same bodies, first and last sample on the window, same sample count, even spacing, seven finite numbers per sample, same source, frame and time scale) and rewrites `tools/slice21-research/sky-roll/provenance.json` |
| `tools/build/check-rolling-coverage.mjs` | the weekly check: reads the four committed files, takes the series that ends first, exits 1 when fewer than 60 days are left |
| `.github/workflows/refresh-rolling-sky.yml` | monthly (06:17 UTC on the 2nd) and by hand: install, refresh, `npm run verify`, the golden check, the coverage check, then a commit on a new branch `bot/rolling-sky-<start>` and `gh pr create` |
| `.github/workflows/rolling-coverage.yml` | weekly (Mondays 06:43 UTC): the coverage check, read-only |
| three test files | 25 tests: the fetcher against a local stub server with a fake clock, the window and the file checks, the coverage check |

### The local run

In a throwaway clone at the draft's commit, with JPL reachable. `NODE_USE_ENV_PROXY=1` was set so that Node's `fetch` uses the container's proxy; it is a proxy setting, not an `ASTER_*` override.

- Started 2026-12-26T05:26:22Z, ended 05:26:46Z, exit 0. **22 Horizons requests**, one at a time, all HTTP 200. The hand roll of 2026-12-17 sent 97 and left 113 MB of intermediates; this one left 10.7 MB. [Measured] `refresh/refresh-run.log`, `refresh/horizons-ledger.tsv`, `refresh/intermediates.tsv`; the 22 raw bodies are in `refresh/jpl/`.
- Window written: 2026-12-25 to 2027-05-24 TDB, 151 days. Four data files and the provenance record rewritten. [Measured] `refresh/provenance-after-roll.json`, `refresh/rolled-files.sha256`
- Replay in a second clone from the recorded responses: exit 0 in 1.8 s, the four files byte-identical, no request sent. A replay asked for a window that was never recorded: exit 1, tree unchanged. [Measured] `refresh/replay-run.log`, `refresh/replay-unrecorded-window.log`
- The workflow's own commit lines were run by hand in that clone: the pre-commit hook admitted the commit (`1461ddf`, five paths). The two lines after it, `git push` and `gh pr create`, were not run. [Measured] `refresh/commit-step-local.log`

### Verify and the golden check on the rolled data

On the tree the job produced (branch `bot/rolling-sky-2026-12-25`, `1461ddf`, clean), exactly as drafted:

- `npm run verify`: **exit 1. 177 files, 176 passed, 1 failed; 770 tests passed, 2 failed.** Both failures are in `tests/v2-ephemeris-hud.test.mjs`: "tracking one day past coverage mounts NOT LIVE and the exact clamped-date warning" and "coverage line gains a refresh-due notice in the last 14 days of coverage only". Nothing else fails. [Measured] `data/proof-verify-summary.txt`
- the golden check (`node --test tests/v2-golden/launch-vehicles.golden.test.mjs`): exit 0.
- `tests/v2-rolling-provenance.test.mjs`, which holds the data to its provenance record: 4 of 4 pass on the rolled data. [Measured] `refresh/tests-after-roll.txt`

So the monthly job, as LOCK-12 words it ("runs verify and the golden check inside the job, opens a PR"), stops at its verify step every month and opens nothing.

The cause is one existing test. `tests/v2-ephemeris-hud.test.mjs` names the window's dates as literals in seven places, and every past roll edited it by hand. A job that may only regenerate data cannot pass its own verify. Three ways out, for a ruling:

1. patch 04 (optional, in `patches/`): the test reads the window from the provenance record instead of naming it. It keeps its four tests. Mutants H1 to H4 (the HUD naming the wrong end of the window, the refresh notice shown always) are killed by the edited test exactly as by the original. [Measured] `refresh/hud-mutants-*.tsv`. It changes an existing test, which rule 7.4 tells me to presume right, so it is flagged and not applied by default.
2. the job rewrites the seven literals each month (a generated edit to a test file);
3. the job opens its pull request with verify red and a person fixes the test.

Coverage check on both sides of the line, by the command the workflow runs, with a fixed clock:

| Data | Clock (`--now`) | Days left | Exit |
|---|---|---|---|
| rolled (ends 2027-05-24) | 2026-12-26 | 148.77 | 0 |
| rolled | 2027-03-25T00:00:00Z | 59.99 | 1 |
| committed (ends 2027-05-14) | 2026-12-26 | 138.77 | 0 |

The test puts the clock exactly on the line (60 days: passes) and one second past it (fails), through the function and through the command. The data's samples are TDB, 69.184 s ahead of UTC; a mutant that drops the offset is killed.

Mutants: 34 across the three modules. First run: 31 killed, **3 survived** (an unreadable `--now`; a series resampled at twice the step, which keeps its ends and its even spacing; an infinite value written as `1e999`). Three tests were tightened; then 34 of 34 killed. [Measured] `refresh/mutants-refresh.tsv` (first run), `refresh/mutants-refresh-after-test-fix.tsv`, `refresh/mutants-refresh-final.tsv` (all 34 again, against the tightened tests)

Fail-first: on the base each of the three new test files fails at import (the module is absent). [Measured] `refresh/fail-first-*.txt`

### What stays unverified, exactly

The two workflow files have never run. Nothing below was observed; each line says what would settle it.

1. That GitHub accepts the two files (syntax, `permissions`, `concurrency`). Settled by: one `workflow_dispatch` run.
2. That `GITHUB_TOKEN` may open a pull request in this repository. It needs the setting "Allow GitHub Actions to create and approve pull requests". Settled by: the first run's last step.
3. **Whether a person closing and reopening the bot's pull request starts CI.** S21-R6 relies on it. [Likely] yes: a reopen by a person is a `pull_request` event with that person as actor. Not observed here. Settled by: doing it once on the first bot pull request.
4. That `ci.yml` triggers on `reopened` at all (the default `pull_request` types include it; the file was not changed). Settled by: the same action.
5. The schedule: GitHub delays cron runs under load and stops schedules in a repository with no activity for 60 days. [Likely] not a risk while the monthly job itself commits. Settled by: watching two months.
6. Node 24 on the runner against Node 22 here. The fetcher uses only `fetch`, `zlib` and `crypto`. Settled by: the first run.
7. That JPL answers a GitHub-hosted runner as it answered this host (22 of 22 HTTP 200 here). Settled by: the first run; the back-off and the five-attempt limit are tested against a stub, never against a real refusal.
8. The job's wall time on a runner (here: 24 s of fetching and about 13 minutes of verify; the job's limit is 90 minutes).
9. That the pre-commit hook runs on a runner at all. If `core.hooksPath` is not set there, the `.dispatch-scope` lines in the commit step do nothing and harm nothing.
10. The minimum interval between requests holds inside one process. The four fetchers are four processes run one after another; one request at a time holds because the script waits for each process, not because of the interval. Stated so that nobody reads more into it.

### Where the draft and the rulings do not meet

- LOCK-12 says the job "opens a PR and never pushes". A pull request needs a branch on the remote. The draft pushes one new branch, `bot/rolling-sky-<start>`, and nothing else; it never pushes to `main`. Parked as P-WS4-3 with both texts.
- S21-R7(a) says the window starts "in the week the PR merges". The draft starts it the day before the run, so that the first day is complete in every time zone. A ruling can change one constant.
- The job does not rebuild `docs/`. The built site keeps the old window until a build runs. The pull-request text says so.
- `INVARIANTS.md:290` and `STATUS.md:42` name the window's dates. The job does not touch them (`INVARIANTS.md` is a protected path), so both go stale on every roll, as they do today between hand edits.

## 5. Step 4: the copy inventory (LOCK-15, S21-R12)

Method. The built pages of the base (a clean build in a throwaway clone, served under `/asteroid-mining-planner/` with caching off) were opened at a 382 px wide viewport in 17 states: the home page, the planner on four bodies with and without a pinned cell, Compare in three states, the 3D page with the screen-limits popover open and with a row selected, and the older pages. Every visible text, title and aria-label was matched against four groups (lowest C3; the departure window's dates; light time; time-of-flight range). The matcher was scored in the same run on four texts it must find and five it must not (among them "flight time", which a first version matched as "light time"): 4 of 4 and 0 of 5. Then each text was split into the literal pieces that occur in source, and the tests that hold those pieces were listed. Controls: the light-time line resolves to `light-time.ts:75` and its test; an invented sentence resolves to nothing.

Result. [Measured] `copy/copy-inventory.tsv` (one row per string: file and line, exact text, where it renders, tests that pin it literally, tests that only name its function or constant, content width, font size, characters, lines at 382 px, characters that fit one line), `copy/copy-inventory-pins.tsv` (the pinning line of each test), `copy/copy-scan.tsv` (250 hits).

- 44 strings: 36 on pages, 8 in the MCP (read from source; they render in no page). A source line was found for all 44.
- 22 are pinned literally by at least one test. **14 have no test of any kind**; among them the sampling disclosure `C3_GRID_SAMPLING_DISCLOSURE` (`src/v2/boundary/c3-grid.ts:32`), which is the one sentence that already says "lowest sampled point" and renders on the planner and on Compare.
- Hand review (`copy/copy-inventory-review.tsv`, a judgement and labelled so): 31 strings are clearly touched by a ruling, 11 need a ruling on whether they are (the return-leg note, the guided-tour step, three MCP assumption lines about the Lambert branch, the threshold line under the catalog, and others), 1 keeps its text while its rule changes (the chip), 1 is not about C3 at all (a legacy page's "Lowest cost").

The three things the dispatch named:

| | Where | Today at 382 px | Room |
|---|---|---|---|
| LOCK-9 label on the default page | `src/v2/porkchop/porkchop-view.ts:1173`, "Lowest departure C3 in this grid" | 32 characters, 1 line | 36 characters fit that line (284 px at 13 px). The filtered form of the same label (`supported-filter-copy.ts:196`) is already 78 characters on 3 lines. |
| Window wording | the footer `honesty-disclosure.ts:33` states both ends in one line (2040-12-31 for the cache, 2040-01-01 for the planner's grid); eleven more strings name one of the two | 95 characters, 2 lines | 48 characters per line |
| Light-time line | `src/v2/app/solar-system/light-time.ts:75`, caveats at lines 30, 32, 38, refusal at 42; pinned by `tests/v2-light-time.test.mjs` | 43 to 44 characters on 1 line without a caveat; 116 to 136 on 3 lines with a tier caveat; refusals 18 to 35 | 47 characters fit one line (344 px at 12 px) |

The light-time forms were produced by the product's own function compiled from the clone, not typed: `copy/copy-light-time-forms.tsv`.

A lead for the LOCK-15 rewording. [Measured] The line formats its numbers with `toPrecision(2)`. That prints exponent notation from 100 upward: a body at 30 au reads "2.5e+2 min" today (row 5 of the forms table), and a distance in km, which LOCK-15 adds, would read "1.5e+8" for one astronomical unit. "Two significant figures stay" needs a formatter that keeps two figures without the exponent. Uranus and Neptune are not in the 3D scene, so today this shows only for a far body such as a comet [Likely].

Compare's threshold column is 73 px wide at 382 px: 13 characters per line, and its cells already run to 5 or 6 lines. Any LOCK-9 addition there is a layout question before it is a wording question.

No wording was written. Tokens for the strings the rulings will need, with place, plain meaning and room: `copy/copy-tokens.tsv` (8 tokens and the LOCK-15 row).

While the pages loaded, the page itself asked for `aster-proxy.hudsonclavin.workers.dev` and the container's proxy refused it (403). That is the page's own request; it was not retried and nothing in the inventory depends on it.

## 6. Patches and proof

`patches/INDEX.tsv` has the base, the order, the files and the sha256 of each patch. Each was checked with `git apply --check` in a clone made fresh for it (`git clone --no-hardlinks`, base checked out, `node_modules` linked from a clone with the same lock files).

| Patch | Product files | Tests added | Existing tests changed | Protected paths | `apply --check` | Verify after |
|---|---|---|---|---|---|---|
| `ws4-01-screen-cache-supported-window.patch` | 1 (the generator) | 1 file, 8 tests | 0 | none | ok | 175 files, 756 tests, 0 failed (with the regenerated cache unpacked into both paths) |
| `ws4-02-mcp-0.3.0-added-fields.patch` | 5 | 1 MCP file, 9 tests | 0 | none | ok | 174 files, 748 tests, 0 failed; MCP tests 89 of 89; eval 10 of 10 PASS, assertion exit 0 |
| `ws4-03-rolling-sky-refresh-job.patch` | 9 (3 new scripts, 4 fetchers, 2 workflows) | 3 files, 25 tests | 0 | none | ok | 177 files, 773 tests, 0 failed |
| `ws4-04-optional-hud-test-reads-the-window-from-the-data.patch` | 0 | 0 | **1** | none | ok, alone and on top of 03 | the changed test: 4 of 4, on the committed window and on a rolled one |

Verify before, in the first proof clone at the base: 174 files, 748 tests, 0 failed. The other proof clones are the same commit on the same host with the same `node_modules`; the before count was not run again in each. [Measured] `data/proof-verify-summary.txt`; the full logs stay in the store.

All four together, in a fifth fresh clone, applied in order with `git apply --check` before each and the cache unpacked: the twelve affected test files 81 of 81, MCP tests 89 of 89, `npm run typecheck:v2` exit 0. A full verify of the four together was not run. The tightened refresh tests also pass on the rolled tree (25 of 25).

Patch 01 without the cache fails, as it must: the new test reads fields the old cache does not have. Landing order: patch 01, the 30-minute regeneration on the landing machine, then verify.

## 7. What went wrong inside this stream

- My first second-route script judged displayed values and the 1e-12 tolerance in one verdict, and its control failed. It was rewritten to report them apart, and then extended twice to find the cause of the kernel route's differences.
- The MCP prototype first put the new fields inside `screening`; an existing test failed and was right (section 3).
- The first answer diff exited 1 on 23 changed paths. They are the version string and 22 commit ids, which a code change must move; they are now declared with `--allow` and listed, not hidden.
- Three generator mutants survived the first run, and three refresh-job mutants survived theirs (sections 2.7 and 4). Each led to a better test; the generator ones also led to a second 30-minute regeneration, because the generator changed.
- Two MCP mutants do not compile. They are not counted as kills.
- The copy scanner matched "flight time" as "light time"; the matcher got word boundaries and a known-bad control for it. The first join of texts to source lines mapped short shared runs to wrong lines; it was reworked to literal pieces with nine hand-named anchors, each of which must occur exactly once.
- A regeneration start time was once written in the checkpoint from memory ("about 05:14Z"); the log says 05:09:13Z, and the checkpoint was corrected. The checkpoint was written less often than every five minutes on four occasions in this stream (the longest gap 22 minutes, 06:10Z to 06:32Z).
- `gzip -9` on the command line gives 1,545,106 bytes for the regenerated cache and Node's zlib at level 9 gives 1,509,312. Both are in this report, each named.

## 8. Rulings needed

1. **The refresh job cannot pass its own verify** while `tests/v2-ephemeris-hud.test.mjs` names the window's dates. Patch 04, a generated edit each month, or a red pull request (section 4).
2. LOCK-12's "never pushes" against the branch a pull request needs (P-WS4-3).
3. The window's first day: the day before the run (draft) or "the week the PR merges" (S21-R7a).
4. Whether the job rebuilds `docs/`, and who updates `INVARIANTS.md:290` and `STATUS.md:42` after each roll.
5. The regenerated cache changes two existing values in MCP answers (`tofMaxDays`, last digits of `minC3`). Accept and say so in the release note, or round `minC3` in the MCP (section 3).
6. Cache format: four fields on every row (+43 % gzip) or only where the supported window differs (+16 %), with a reader to change (section 2.5).
7. The two rule sentences in the cache metadata: keep or drop before the landing regeneration (section 2.2).
8. The 1,248 non-L0 bodies with an overall window and no supported one: LOCK-10 says the overall best is shown "not certified"; it does not say what stands where the headline C3 was. A refusal state is needed (LOCK-16); token `[[COPY-WS4-04]]`.
9. The 2,733 bodies that lose the chip only because their supported best is on the edge are 6.6 % of today's chips, and 2,433 edge bodies sit on the shortest flight time. Is the floor of 182 d to be revisited in Slice 22?
10. The eleven strings of the inventory marked "needs a ruling": are they inside LOCK-9 and the window wording or not (`copy/copy-inventory-review.tsv`).
11. The light-time formatter prints exponent notation from 100 upward; LOCK-15's km makes that the normal case (section 5).
12. The pull-request title and body the job writes are a working text (`[[COPY-WS4-08]]`).

## 9. Leads, not acted on

- The planner's grid and the catalog's cache place the same departure date 1.4e-5 s apart (Julian-date rounding in `grid-compute.ts`). Harmless at six decimals; it is why a bit-for-bit comparison of the two never matches.
- 4,491 L1 bodies have a supported best next to the support boundary (section 2.4).
- 14 user-facing strings touched by this slice's rulings have no test at all (section 5).
- The cache on `origin/main` and a regeneration on another Node differ in the last digits of `minC3` for 4 % of bodies. A provenance test that compared values across machines would fail for that reason alone.
- The hand roll downloads 97 files and the builders read 22.

## 10. Limits: what this does not show

- The regeneration ran on one host and one Node (v22.24.0). CI pins Node 24 and the committed cache came from Node 26 on Windows. Displayed values were identical across that difference for all 41,906 bodies; the last digits were not.
- The second route's 508 bodies are 1.2 % of the catalog. The whole-cache test covers the rules for every row, and the two full runs cover every value against each other, but an error shared by the generator and the separate loop's primitives (the Lambert routine, the propagator) would pass all of it. The kernel route does not share the loop or the time arithmetic; it does produce the same Lambert velocities.
- The MCP diff covers 22 recorded answers, not every possible call.
- The workflows never ran (section 4).
- Pixel widths and characters per line come from a software renderer with its own fonts.

## 11. What would change this conclusion

| Conclusion | Would change if | Command |
|---|---|---|
| The regenerated cache is reproducible | a full run on the landing machine gives a body row that differs from `data/lambert-screen-cache.regenerated.json.gz` in a displayed value | `node tools/build/precompute-lambert-screen.mjs`, then `node tools/slice21-research/xmas-1225/WS4/scripts/counts.mjs <new> <old> <tier file> - <out>` and read `existing.displayed_fields_different` |
| 4,334 bodies lose the chip | the chip rule on landing differs from "tier not L0, supported best at or below 25, not on the edge" | the same `counts.mjs`; rows `chip_*` |
| The edge rule is held by tests | a mutant of the four edge conditions survives | `python3 scripts/make-mutants-regen.py <clone> m.json && node scripts/mutants.mjs <clone> m.json` |
| The kernel's differences are Julian-date rounding | `route2.mjs primitives-jd … --against <kernel json>` reports fewer than all values bit-equal | RUNBOOK, `route2.mjs` |
| MCP 0.3.0 changes no existing field | `diff-answers.mjs` reports a removal or a change outside the version string and the commit ids on the same cache | RUNBOOK, `mcp-answers.mjs` then `diff-answers.mjs` |
| The refresh job fails its own verify | `npm run verify` passes on a tree rolled by `refresh-rolling-sky.mjs` without patch 04 | `node tools/build/refresh-rolling-sky.mjs --replay <dir> && npm run verify` |
| Reopening the bot's pull request starts CI | the first bot pull request, reopened by a person, shows no CI run | on GitHub, once |
| 14 touched strings have no test | a test is found that pins one of them | `node scripts/copy-inventory.mjs <clone> <copy-scan.json> <out>`; column `tests_pinning_the_text` |

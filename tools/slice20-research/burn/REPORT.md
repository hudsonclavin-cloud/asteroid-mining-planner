# S20_BURN run report

COPY-VERSION: S20-BURN-2026-11-28-A. Host: the laptop (Windows 11, PowerShell), Claude Code (Sonnet 5.5), one agent, no sub-agents.
Branch `s20-burn`, worktree `C:\Users\hudso\aster-burn`, created from `origin/main` = `d0f1fc8`.
Node v26.7.0, npm 11.19.0 (the dispatch expected a Node 24-class runtime; recorded, not a gate).

## V. Verify main (read-only; `d0f1fc8`)

| Check | Result |
|---|---|
| V1 `npm run verify` (typecheck + `tools/run-tests.mjs`) | exit 0. 115 files discovered / 115 passed / 0 failed / 0 load-timeouts; 384 tests passed / 0 failed; wall clock 423.2 s. Nova measured 115 / 384 on Linux Node 24: identical, no difference. |
| V2 `npm --prefix mcp test` | exit 0. 29 tests, 29 pass, 0 fail. |
| V2 `npm --prefix mcp run eval` | exit 0. "Eval complete: 10/10 PASS". It rewrote `mcp/eval/slice15-eval-report.json` and `mcp/eval/slice15-eval-summary.md`; the diff was only `generatedAt` and `origin` lines, so both were restored with `git checkout --`. |
| V3 `git diff --name-only 0e54367 d0f1fc8 -- docs` | EMPTY (0 paths). Front B merged without deploying; nothing in `docs/` changed. |
| V4 `git diff 0e54367 d0f1fc8 -- tests/v2-dla-render.test.mjs` | Exactly one added line, `+      direction: message.direction,` inside `FakeWorker`'s `grid-result` emit; no removed lines (Hudson's ruling). |

Raw output: `C:\Users\hudso\s20-burn-store\v1-verify.txt`, `v2-mcp-test.txt`, `v2-mcp-eval.txt` (STORE, not committed).

DONE WHEN (V1-V4 recorded with numbers): met.

## T. Chores

Each chore is its own commit; `npm run verify` was green before every commit (numbers below are files / tests / failures).

| Task | Result | Commit | verify before commit |
|---|---|---|---|
| T1 roadmap into `strategy/` | **SKIPPED**: `ASTER_ROADMAP_2026-11.md` was not attached to this session and is not on the laptop or in any git ref (searched Downloads, Desktop, Documents, OneDrive, the second-brain vault, `.claude`, TEMP, every `aster-*` worktree's `strategy/`, and `git log --all`). The required sha256 `edbf6401...2154` therefore could not be checked. | - | - |
| T2 supersession banner on the August roadmap | **SKIPPED**: it points at the file T1 would have added. | - | - |
| T3 `TRADEMARKS.md` + README note | done; README diff is 3 added lines, 0 removed | `3987f41` | 115 / 384 / 0 |
| T4 `CITATION.cff` | done; parses as YAML (PyYAML 6.0.3, `python -I`), `license` reads MIT | `1624f28` | 115 / 384 / 0 |
| T5 mutation-survivor tests | 15 new tests in 3 commits (below) | `f844ff5`, `f0e0179`, `11ae1ed` | 116 / 389 / 0; 117 / 394 / 0; 118 / 399 / 0 |

### T5: how the survivors were treated

Source list: `tools/slice20-research/longrun/lr3-mutation/SURVIVORS.md`, 951 survivors, risk-ranked. Worked in order until 15 tests existed.

**Re-plant.** A throwaway clone of `s20-burn` at `d0f1fc8` under STORE, `npm ci`, LR3's own `mutate.mjs enumerate` re-run there (2550 fresh mutants; LR3 had 2364 before Front B), each survivor matched to exactly one fresh mutant by file, function, operator and original source line, and applied by AST offset. For every re-planted survivor I ran `tsc --noEmit` (the typecheck half of `npm run verify`) and every one of the 115 test files, with the files run in parallel instead of one after another. The parallel runner was first checked on the unmutated clone: 115 files / 384 tests / 0 failed, the same as `npm run verify`. Re-planting uses that runner and not the literal `npm run verify` because 17 serial verifies would have cost about two hours; the file set, the compile step inside each test and the typecheck are the same.

**Result of the re-plant of survivors 1-17 on `d0f1fc8`:** every one survived typecheck (exit 0) and the full suite (0 of 115 files failed). So Front B's new tests killed none of them: **already-killed = 0**.

**Proof for the new tests.** In a second clone: all 15 new tests pass unmutated (15 / 15), and under each planted mutant exactly its own test fails while the other 14 pass (typecheck exit 0 each time). Per-mutant records: `C:\Users\hudso\s20-burn-store\mut\proof-<n>.json` (not committed).

| Survivor | Where | Outcome | Commit |
|---|---|---|---|
| 1 | `asteroids.ts:66` `toAsteroidBodyId` | killed-new | `f844ff5` |
| 2 | `asteroids.ts:77` `deriveAsteroidDiameterKmFromAbsoluteMagnitude` | killed-new | `f844ff5` |
| 3 | `asteroids.ts:91` `eccentricityBandForBody` | killed-new | `f844ff5` |
| 4 | `asteroids.ts:107` `hasOrbitLineForBody` | killed-new | `f844ff5` |
| 5 | `asteroids.ts:122` `createAsteroidCatalogIndex` (invalid body id) | killed-new | `f844ff5` |
| 6 | `asteroids.ts:125` (id/designation mismatch) | killed-new | `f0e0179` |
| 7 | `asteroids.ts:130` (wrong frame) | killed-new | `f0e0179` |
| 8 | `asteroids.ts:139` (eccentricity band mismatch) | killed-new | `f0e0179` |
| 9 | `asteroids.ts:146` (orbit-line flag mismatch) | killed-new | `f0e0179` |
| 10 | `asteroids.ts:152` (duplicate body id) | killed-new | `f0e0179` |
| 11 | `asteroids.ts:155` (duplicate designation) | **needs-Nova**: equivalent mutant | - |
| 12 | `asteroids.ts:158` (duplicate SPK id) | killed-new | `11ae1ed` |
| 13 | `frames/transform.ts:206` identity transform | killed-new | `11ae1ed` |
| 14 | `interpolators/hermite.ts:87` empty sample series | killed-new | `11ae1ed` |
| 15 | `lambert/hyp2f1b.ts:31` series stop rule | killed-new (bit-exact pin; see below) | `11ae1ed` |
| 16 | `lambert/izzo.ts:126` no_convergence | killed-new | `11ae1ed` |
| 17-951 | | not-reached (cap) | - |

Counts: **killed-new 15, already-killed 0, needs-Nova 1, not-reached 935** (total 951). The per-survivor record for all 951 is `tools/slice20-research/burn/t5-outcomes.json`. Survivor 17 (`tMinForM(lambda, 0)`) was re-planted too and still survives; it is the first one to do next.

**Survivor 11 is an equivalent mutant.** Guard `asteroids.ts:125` forces `bodyId === 'asteroid-' + designation`, so a record with an already-seen designation always has an already-seen body id and guard `:152` throws first; `:155` can never fire. Checked empirically: compiled main against the same code with guard 155 deleted over 400,000 random catalogs (bad ids, frames, bands, flags, duplicate designations, duplicate SPK ids): 0 outcomes differ, and main never once reports "Duplicate asteroid designation". Not killable without changing `src`, so it is recorded for Nova (delete the dead guard, or keep it as defence in depth).

**Survivor 15 needed a different test from the one LR3 suggested.** LR3 suggested pinning `hyp2f1b` at x = 0.9 to 1e-9. That cannot kill this mutant: deleting the 1e-15 early return only changes the last digits. Measured with a replica of the series: x = 0.5 stops at iteration 50 (2.3561944901923444 stopped, 2.356194490192346 not stopped, relative difference 7.5e-16); x = 0.9 stops at iteration 323 (difference 7.4e-15); x = 0.95 stops at 651 (1.7e-14); at x = 0.99 and 0.999 neither version stops early, so they are identical. A 1e-9 tolerance at x = 0.9 sits five orders of magnitude above the difference. The test I committed pins the double results at x = 0.25, 0.3 and 0.5 exactly. The series uses only IEEE `+`, `*`, `/`, so those doubles are the same on every engine. It is a characterization pin on the stopping rule, not an accuracy test, and its comment says so. Nova to rule whether to keep it.

**What the new tests are.** Three files, 15 `node:test` tests, named `LR3 #<n> ...`: `tests/v2-lr3-survivors-asteroid-guards.test.mjs` (1-5), `tests/v2-lr3-survivors-asteroid-catalog.test.mjs` (6-10), `tests/v2-lr3-survivors-core-guards.test.mjs` (12-16). Each drives the guard with the defect it refuses and asserts the thrown message (or returned value), next to a valid-input control. No existing test file or assertion was edited; no `src` file changed.

DONE WHEN (T5: every survivor has a recorded outcome): met, via `t5-outcomes.json`.

## G. Groundwork for Slices 21-30 (research only; LEADS-grade)

Ten packs, one commit each, `tools/slice<N>-research/prepack/PREPACK.md`, in the order the dispatch gave (G21, G25, G27, G22, G23, G24, G26, G29, G28, G30). Each has the eight required sections. `npm run verify` was green before every commit: **118 files / 399 tests / 0 failed** each time (wall clock 335.7-380.7 s). No `src`, `docs`, protected-path or founding-doc file was touched.

| Pack | Commit | Probes (requests: ok / failed) | What the pack found that matters most |
|---|---|---|---|
| G21 Horizon | `11792cf` | 8: 8 / 0 | Horizons reaches 2041 for all seven bodies in the repo's own record format (31 rows each, the same regexes parse, one-day seam ratio 1.00003 for Earth). The `horizonsFixtureSha256` pin `b278dd55…` re-verified on the LF blob. The generator tool still writes to `tests/fixtures/…`, a path the fixture left at `197adfd`. Guard lines are now `precompute-lambert-screen.mjs:111-112, 315-321` (STATUS.md still says `:96-97`). |
| G25 Prospect | `a3b385b` | 2: 2 / 0 | Catalog 52,969,826 B raw, 8,116,234 B gzip (Node default), 41,906 bodies. Four page paths and `get_body` need one body but load all of it. The About page has no MCP mention; insertion point `about/main.ts:366-377`. NOTICE has no licence line for SBDB or Horizons. |
| G27 Momentum Bank | `39d136f` | 0 | The K2 branch is **already merged** (PR #1). K2's README still says its prerequisite K1 (return porkchop) "does not exist"; Front B built it. `rev_a.json` is outside the repo; its git blob at Skyhook `34935cb` hashes to K2's pin `d0828c1e…`. No tether number quoted. K2's v∞ histogram is an OUTBOUND proxy from a 2026-05-30 cache. |
| G22 Gravity | `c28fd83` | 4: 4 / 0 (+4 searches) | Slice 18's drift numbers quoted with paths; seven candidate force terms, none isolated by any measurement; the 20-body, 7-day, Sun-centred truth fixture described with what it cannot validate; no long-span Jupiter or Saturn ephemeris exists in the repo (151 days only). |
| G23 Mission View | `bfc6010` | 0 | DEC-18-4 quoted in full; Slice 11's measurement of an eager long-span swap quoted (loader ~48x, heap ~67x); the 3D scene's time domain is the 151-day rolling window; no cross-page hand-off exists for a pinned cell. |
| G24 Living Sky | `f93db8e` | 1: 1 / 0 | `vendor/naif/pck00010.tpc` is byte-identical to NAIF's copy; all eight planets' pole and prime-meridian lines quoted with line numbers; **no pole constants exist in `src/v2`**; orientation is two hard-coded render tilts; Uranus and Neptune are absent. The page says so itself (`runtime.ts:997`). |
| G26 Dossier | `511822f` | 0 | Envelope fields inventoried with lines; **no envelope code exists in the web app**; four pinned-cell readout types listed. |
| G29 Ledger + Family Link | `0916526` | 0 | Seven MCP tools, one slot left (INV-029); a table of what a cross-lens call cannot express today (no caller identity, no upstream-envelope `SourceRef` kind). **"Family Link" has no definition in committed text.** |
| G28 Low-Thrust | `2192acd` | 4: 2 / 2 | The scaffold branch is unmerged and came from the session that prompted the §2.1 amendment. Edelbaum needs no integrator, Sims-Flanagan needs an optimizer, only direct integration needs Slice 22's. The first NTRS request timed out (the retry returned 200); the Edelbaum DOI returned 403 (not worked around). |
| G30 Launch Day | `a8d2357` | 9: 8 / 1 | Terms quoted from CelesTrak, Space-Track, OpenSky (docs), NOAA CDO and Copernicus pages; OpenSky's terms page returned 403 (MISSING). CelesTrak stopped serving 6-digit catalog numbers in TLE format on 2026-07-11. The reference repo is MIT for code only, with an explicit third-party-data carve-out. No satellite, aircraft or SGP4 code exists in `src/v2`. |

**Network totals (`probe-log.jsonl` in this directory, one line per request):** 28 requests, 25 returned HTTP 200, 1 timed out (retried, then 200), 2 returned HTTP 403 (neither retried nor worked around). 13 `WebSearch` calls (G22 four, G28 four, G30 five) found pages and bibliographic leads; no search summary is used as a terms statement.

**Roadmap-dependent text.** Section 1 of every pack, and the roadmap half of section 8, say MISSING because `strategy/ASTER_ROADMAP_2026-11.md` was not supplied. Each pack gives the nearest committed scope text instead and labels it as not the roadmap. Once the file exists, those two sections are the only ones to rewrite.

**Reference integrity check.** A script read all ten packs and tested every `path:line` and `path:a-b` reference: 325 distinct references, **0 out of range** (157 full paths, 106 short names that resolve to one tracked file, 57 short names with several candidates of which at least one is long enough, 2 read from the unmerged scaffold branch via `git show`). It checks that the line exists, **not** that the line says what the pack says; content was checked by reading the line while drafting, and each draft was re-read against its sources before its commit. That second read corrected a wrong total (a line count), wrong line numbers, a gate quoted for the wrong lens (Survey's text attributed to Traffic), and claims I had made that the page I opened did not support (kernel units, an author affiliation, which tools a function serves). Five references abbreviate a file (`MASTER_PLAN.md` and `CHARTERS.md` for the `strategy/ASTER_FAMILY_*` files in packs 25, 29 and 30; one scaffold-branch test path); the full names appear earlier in the same packs.

DONE WHEN (each PREPACK has all eight sections, every file:line was read, every probe has its record or MISSING): met, with the roadmap sections MISSING as above.

## Z. Close

### Where this run departed from the dispatch text

1. **0.1** The dispatch arrived inline in chat, so there was no file to `Select-String`; line 3 was checked by inspection and line 2 ("Reviewed by Nova: 2026-11-28") is present.
2. **T1 and T2 skipped** (roadmap not supplied; see T).
3. **T5 re-plant** used a parallel per-file runner plus `tsc --noEmit` instead of a literal `npm run verify` per mutant (about 2 hours saved); the runner was first checked against the unmutated clone (115 / 384 / 0). `npm run verify` itself ran before every commit.
4. **Z1 wording.** The dispatch's replacement for the "This record" row names "roadmap" among the contents. T1 was skipped, so the row says "TRADEMARKS.md, CITATION.cff, mutation-survivor tests, Slice 21-30 pre-research packs". Everything else in Z1 is the dispatch text.
5. **Two extra data files** sit beside REPORT.md and LOG.md and go in the same commit: `t5-outcomes.json` (the recorded outcome of all 951 survivors) and `probe-log.jsonl` (the network record).
6. **No sub-agents, no Workflow, no second session**, although the session's default asked for orchestration: the dispatch and `AGENTS.md` §2.1 forbid it for a file-editing run.
7. The laptop runs Node v26.7.0 (the dispatch's numbers are Node 24-class); every count matched anyway.

### Nova to rule

1. **Roadmap.** Re-supply `ASTER_ROADMAP_2026-11.md` (expected sha256 `edbf6401f3699cf861b6c48f0d36bd45ec57c62d337b8d133ab693f976502154`); T1 and T2 are then a two-commit follow-up, and section 1 and the roadmap half of section 8 of ten packs need filling.
2. **Z1 wording**: confirm that leaving "roadmap" out of the STATUS row was right, and restore it when T1 lands.
3. **Survivor 11** (`asteroids.ts:155`): an equivalent mutant (unreachable duplicate-designation guard). Delete the dead guard or keep it as defence in depth.
4. **Survivor 15** (`hyp2f1b.ts:31`): keep the bit-exact characterization pin I committed, or drop it; LR3's suggested `x = 0.9, 1e-9` test cannot kill it.
5. **T5 cap.** 935 survivors are "not-reached"; survivor 17 (`tMinForM(lambda, 0) === 0`) still survives on `d0f1fc8` and is the first to do.
6. **Slice numbering.** The August roadmap, the 2026-11-03 ephemeris ruling, the unmerged scaffold draft (Slice 21 "Horizon & Propulsion Scaffolds") and the dispatch's G21-G30 use different numbers for the same ideas; which governs?
7. **"Family Link"** has no committed definition; the nearest text is the unmerged `origin/aster-family` hub branch.
8. **The scaffold branch** `infra/next-slice-scaffold-20261106` (18 commits, unmerged, from the session that violated the later §2.1 rules): adopt, rebase and audit, or discard?
9. **Terms still MISSING:** OpenSky (403), the Space-Track User Agreement, SBDB, Horizons, SMASS/NEOWISE, adsb.lol, FAA airspace, NAIF kernel licence, DE440/441 licence.
10. **Stale statements found, not fixed (outside this run's scope):** `STATUS.md:464` (generator lines `:96-97`, now `:111-112`); `tools/k2-momentum-research/README.md:3-6` ("K1 … does not exist"); `INVARIANTS.md:52-53` ("90-day runtime fixture"; it is the 151-day rolling window); `tools/slice10-research/extend-horizons-fixture.mjs:8-13` (old output path); `strategy/SLICE21_QOL_BACKLOG_TRIAGED.md` C2 (`runtime.ts:447`, now `:361`).

### Surprises

- The roadmap file the whole G phase is meant to quote was not anywhere on the machine or in git.
- K2's branch was already merged and its stated prerequisite now exists.
- Survivor 11's guard is unreachable, and LR3's suggested test for survivor 15 could not have worked.
- The committed 20-body Horizons truth ends 2045-12-28, not 2046-01-01 (7-day step).
- CelesTrak's policy page says TLE-format GP data stopped covering new objects on 2026-07-11.
- Skyhook's `rev_a.json` on disk is CRLF and hashes differently from K2's pin; the git blob matches.

### Revert map (one line per commit on `s20-burn` from `d0f1fc8`)

| Commit | What it did | To revert |
|---|---|---|
| `3987f41` | `TRADEMARKS.md` added; 3 lines appended to `README.md` | `git revert 3987f41` |
| `1624f28` | `CITATION.cff` added | `git revert 1624f28` |
| `f844ff5` | 5 tests, `tests/v2-lr3-survivors-asteroid-guards.test.mjs` | `git revert f844ff5` |
| `f0e0179` | 5 tests, `tests/v2-lr3-survivors-asteroid-catalog.test.mjs` | `git revert f0e0179` |
| `11ae1ed` | 5 tests, `tests/v2-lr3-survivors-core-guards.test.mjs` | `git revert 11ae1ed` |
| `11792cf`, `a3b385b`, `39d136f`, `c28fd83`, `bfc6010`, `f93db8e`, `511822f`, `0916526`, `2192acd`, `a8d2357` | the ten pre-research packs (G21, G25, G27, G22, G23, G24, G26, G29, G28, G30), one new file each | `git revert <sha>` each, or delete the file |
| the report commit (this file, `LOG.md`, `t5-outcomes.json`, `probe-log.jsonl`) | records only | `git revert` |
| the STATUS commit (last) | four lines in `STATUS.md` | `git revert` |

No `src/`, `docs/`, `INVARIANTS.md`, `AGENTS.md`, `CLAUDE.md`, `.githooks/` or founding-doc path was changed by any commit. Scratch lives in `C:\Users\hudso\s20-burn-store` (two mutation clones, raw probe bodies, verify logs) and is not committed.

# WS2: the recon-0c rows at e574724, specified

Long run 1219, stream WS2. Run 2026-12-19 in a cloud container. Node v24.24.0 (the store's copy). The throwaway clone was detached at e574724 after `npm ci`. Nothing outside `tools/slice21-research/longrun-1219/` is changed in the repository.

## 1. Verdict

All 29 OPEN rows are still open at e574724. They come down to 23 distinct fixes; the other 6 rows are duplicates.

**The 23 fixes, as replayed in the throwaway clone:**
- Each fix has a test that **fails on e574724** and **passes with a prototype fix**.
- Every planted mutant is **killed**: 29 mutants, at least one per fix.
- Sizes: 21 are S and 2 are M (B4-F14, C4-F32).
- One fix must land before the R-5 regeneration: **B4-F14**.
- One fix changes user-visible text: **B4-F14**. The recon did not flag this. The catalog row's details read "TOF 182–1826 d" today, and the grid stops at 1,802.

**The 16 NEEDS-RULING rows** are still as the recon found them. They are written up as rulings, with option (a) recommended throughout, in `ruling-rows.md`.

No tripwire fired. Tripwire (d) was never needed: every row has a test that fails on e574724.

## 2. Method

- **Replay.** `scripts/run-row.sh <row>` replays one row in the throwaway clone. It:
  - copies the row's test in as `tests/ws2-<row>.test.mjs` and runs it on e574724 (expect FAIL);
  - applies `fix.patch` and runs the test plus the repo tests listed in `target.txt` (expect PASS);
  - applies each `mutant-*.patch` on top of the fix and runs again (expect FAIL, meaning the mutant is killed).

  It runs `node --test --test-concurrency=1`. Concurrency 1 is needed because parallel files raced on the shared `.tmp-tests` build.
- **Building the patches.** `scripts/mk.py` builds them from find/replace specs. Each anchor must match exactly once.
- **Where to look.** Every log is in `drafts/<row>/run.txt`, and every test is in `drafts/<row>/test.mjs.txt`. The `.txt` suffix keeps it out of any runner; `tools/run-tests.mjs` scans only `tests/` and `src/v2/` in any case.
- **FIX-TEST rows whose product is correct.** For these the honest failing test is a **mutation guard**:
  1. plant the recon's mutant in the clone;
  2. run the row's repo test in a child process;
  3. restore the file;
  4. require the child to have gone red.

  The guard fails on e574724, because the weak repo test stays green, and passes once the repo test is corrected. This applies to C4-F03, B1-F05, B2-F11, B3-F11, C4-F04 (inverse form) and C4-F32. The guard child deletes `NODE_TEST_CONTEXT`; without that, a nested `node --test` reports to the parent and exits 0, so a guard could never fail.
- **Doc and evidence rows.** Their tests recompute the truth from committed inputs: git, the raw fixture, the ledgers, the compiled production solver. They then check the doc or artifact against it. The mutant re-introduces the defect.
- **Tests that read source text** (A3-F12, A4-F12, B2-F08, B4-F13 and the wiring half of C4-F32) are labelled as such in `open-rows.tsv`. They guard a sentence, not behaviour. Where a behavioural test was possible, it was written (C4-F32's occlusion rule, B3-F11, B1-F05, B4-F14, A4-F10, C2-F01, A2-F03).

## 3. Status re-confirmation at e574724

- **Changes since the recon.** `git diff --stat c24ad88 e574724` over every file the 52 rows name touches only two of them:
  - `tools/run-tests.mjs` (B16/B17). A3-F12's header lines are unchanged and the row replays as open.
  - `INVARIANTS.md`, which gained the additive INV-040 block below :208.
- **Data directories.** The data directories the rows read (`mcp/`, `tools/slice16-harness/`, `tools/slice13-research/`, `tools/slice11-research/`, `src/v2/core/`) are unchanged. `src/v2/data/` changed only in the rolling sky files.
- **Re-run here, for the ruling rows:**
  - D2-F06/D2-F07: the ledger tallies, 312 primary + 156 control.
    - The primary arm has one prefix fingerprint, 71ec9e6e426337f8; the control arm has one, c663abcd8c5a2cd8.
    - harnessCommit is 5fed9c6 on 64 rows and 7175ef5 on 248 + 156.
    - harnessDirty is true on all 468.
    - `git rev-list --count 670b039..5fed9c6 -- tools/slice16-harness` gives 5.
  - A4-F17: `aster-audit-reports` holds 0 tracked files.
  - B1-F04: the only `37.5` hits are slice-7 data.
  - The quoted lines of every ruling row were re-read (`ruling-rows.md` quotes them as they stand).
- **The other rows:**
  - B4-F15 is still FIXED-SINCE: the script sha256 60f3a3fc… equals `precomputeScriptSha256` in the cache.
  - The REFUTED and NEEDS-HOST rows were not re-run; the dispatch scopes WS2 to OPEN and NEEDS-RULING.

## 4. The OPEN rows

Full detail, one row per recon row, is in `open-rows.tsv`: files and lines, the change, test, mutants, size, protected path, user-visible text and cache. In summary:

| Row (duplicates) | Kind | Size | Test kind | Mutants killed | Flags |
|---|---|---|---|---|---|
| C4-F03 | test | S | guard | 1 (M-C4F03) | — |
| A2-F03 (A2-F04, B2-F09, B5-F03) | evidence | S | recompute from fixture | 2 | regenerates an artifact |
| A4-F09 | evidence | S | constants check | 1 | — |
| B2-F02 (B5-F01, B5-F02) | evidence | S | text | 1 | — |
| B5-F08 | evidence | S | recompute from JSON | 1 | recon said M; the note-only fix is S |
| B5-F09 | evidence | S | text | 1 | footers read by eye |
| C4-F04 | test | S | inverse guard | 1 | — |
| A2-F14 | evidence | S | text | 1 | agent-facing skill text |
| A3-F12 | evidence | S | text | 1 | — |
| A4-F10 (B2-F05) | evidence | S | recompute from solver | 2 | regenerates an artifact |
| A4-F12 | test | S | text | 1 | comment in `panel.ts` only |
| B1-F05 | test | S | guard + independent quadrature | 1 | doc half is protected (`src/v2/core/lambert/hyp2f1b.ts`) |
| B2-F08 | evidence | S | text | 1 | — |
| B2-F11 | test | S | guard + literal pin | 1 | — |
| B3-F11 | test | S | guard + sweep | 1 | — |
| B4-F13 | evidence | S | text | 1 | — |
| **B4-F14** | test | **M** | grid rebuilt from generator constants | 2 | **user-visible; screening cache; before R-5** |
| B5-F21 | test | S | text + git ancestry | 1 | — |
| C1-F12 | test | S | recompute radius | 1 | — |
| C1-F14 | evidence | S | `git ls-files -ci` | 1 | — |
| C2-F01 | evidence | S | recompute from CAD | 1 | regenerates an artifact |
| **C4-F32** | test | **M** | behavioural (three.js) + guard | 4 | refactor in `runtime.ts`, no behaviour change |
| D2-F08 | evidence | S | text | 1 | — |

**Before the R-5 regeneration.**
- **B4-F14.** The prototype writes the last sampled TOF, 1,802, and leaves the loop and every window as they are. The generator's sha256 changes from 60f3a3fc… to ea9b759f…, and the cache metadata and the provenance test must follow it. That is why it rides the one regeneration.
  - In WS2 the regeneration is **emulated** by rewriting line 1 of both cache copies.
  - The real run is WS4.
  - With the emulation, the repo's provenance, catalog-row and threshold-disclosure tests stay green.
  - The other fix, a grid that reaches 1,826, would change every window and is not what R-5 asks for.
- **B4-F15** is FIXED-SINCE. Any script change, including B4-F14, re-arms it: the cache must be regenerated by the changed script, never hand-edited, at landing.

**Protected paths.** Only B1-F05's documentation half (`src/v2/core/lambert/hyp2f1b.ts`) touches one. The test half is in `tests/` and was replayed. The protected half is grouped with B1-F03 and B1-F04 in ruling WS2-R11.

**User-visible text.**
- **B4-F14** changes the catalog row's grid details, built by `src/v2/boundary/c3-grid.ts:117-122` `formatCachedC3GridDetails`, from "TOF 182–1826 d" to "TOF 182–1802 d". Under S21-R12 that string change is data-driven (the metadata), not a copy edit. It still needs the layout gate.
- A4-F12 changes a code comment only.
- None of the other OPEN fixes changes rendered text. The user-visible ruling rows are B1-F02 and B5-F15.

**Regenerated artifacts** (each prototype reran the committed script):
- **A2-F03.** The artifact now records sha256 b278dd55… and 7,214,102 bytes, and per-year maxima of about 11.89 km/s.
- **A4-F10.** Only `keplerSweep` changes: worst wrapped residual 1.3322676295501878e-15 rad at e = 0.1, against the raw 6.283185307179586.
- **C2-F01.** rowsTotal goes from 49,629 to 49,652 and rowsInCatalog from 48,471 to 48,470. ge_1e7 moves from 1,088 to 1,089, ge_1e6 from 10,173 to 10,171, and within_5M from 2,645 to 2,647. The 7/10/0 validation split is unchanged. `dv-scope-per-body.json`, which `tier-assignments.ts` consumes, regenerates identical apart from `generatedAtUtc`, so it is left as committed.

## 5. Found along the way (not in the recon's rows)

1. **B4-F14 is user-visible** (above). [Certain]
2. **The wrong fixture hash c91f4e50… is a CRLF checkout.** Converting the committed blob's 295,920 LF line ends to CRLF reproduces sha256 c91f4e50… and 7,510,022 bytes exactly. [Certain]
3. **C1-F10's INVARIANTS.md citation is at :179, not :172**, at both c24ad88 and e574724. [Certain]
4. **A4-F10: three routes, three numbers.** The prose says 1.8e-15. This run and the recon both get 1.33e-15. `tools/audit/sanity-69472a3` reports a wrapped 1.776e-15. All three agree the solver is at about 1e-15. [Certain] that the committed script, once wrapped, gives 1.33e-15.
5. **C2-F01: the founding doc's count matches neither artifact.** `src/v2/SLICE_18_FOUNDING.md:107` cites 10,152 for ≥ 1e6 km. The committed artifact says 10,173 and the regenerated one 10,171. The founding text predates the 2026-09-11 CAD snapshot. It was not edited. [Certain] for the three numbers.
6. **D2-F08: the RUNBOOK's command runs almost nothing.** Its own directory form, `node --test tools/slice16-harness/test/`, gives "tests 1, fail 1" on Node 24. The glob form runs 191 tests: 190 pass and 1 fails (A7-4). [Certain] on Node 24.24.0.
7. **B3-F11: the colormap's luminance is not monotonic.** It dips by a fraction of a level near C3 = 5.8, where linear interpolation runs between viridis stops. The green channel is monotonic. Not a defect for a sequential map, but a luminance-order test would fail. [Certain]
8. **C4-F32: part of the fix is still a text check.** After the refactor the occlusion rule is tested on real three.js objects. The call site (which meshes are passed as occluders) is still checked by a regex, now with comments stripped. [Certain] about what is and is not behavioural.

## 6. What would change these conclusions

- **A prototype fix that fails review.** The fixes are prototypes, reviewed only by their tests. Each would get its own review when it lands.
- **Regenerations on another host.** The artifact regenerations (A2-F03, A4-F10, C2-F01) ran on Linux and Node 24.24.0. A regeneration on Hudson's Windows host could differ in the last bits of floating-point output. [Speculative] that it would differ; the tests compare at tolerances that absorb that.
- **The real regeneration.** If WS4's regeneration showed that the generator never samples 1,802 (it does: 182 + 30·54), B4-F14's fix would be wrong. WS4 records the real metadata.
- **B5-F09's footers.** These were read by eye from screenshots. OCR or the live site (unreachable here) could disagree on the one footer hidden by the taskbar.

## 7. Files

- `open-rows.tsv`: 29 rows × 16 columns, one per OPEN row, duplicates included and pointing at their fix.
- `ruling-rows.md`: the 16 NEEDS-RULING rows as rulings asked.
- `drafts/<row>/`, 23 folders. Each holds:
  - `test.mjs.txt`, the test;
  - `fix.patch`, the prototype fix against e574724;
  - `mutant-*.patch`, the mutants, applied on top of the fix;
  - `run.txt`, the replay log;
  - `target.txt`, the repo tests run with the fix, where any.
- `drafts/DUPLICATES.txt`.
- `scripts/`:
  - `run-row.sh`, `mk.py`, `guard.mjs.part.txt`;
  - the four specs written after the stream's restart (`spec-a4f10.json`, `spec-b4f14.json`, `spec-c2f01.json`, `spec-c4f32.json`);
  - `b4f14-emulate.py`, `c2f01-perbody.py`.

  Earlier rows' specs were overwritten as the stream went. Their `fix.patch` and mutant patches are the record.

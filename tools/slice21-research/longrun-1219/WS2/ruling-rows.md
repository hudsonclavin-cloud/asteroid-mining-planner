# WS2: the 16 NEEDS-RULING rows, as rulings asked (recommendation first)

Long run 1219, stream WS2. Written 2026-12-19 at e574724. The rows are the 16 NEEDS-RULING rows in `tools/slice21-research/recon-0c/dispositions.tsv`. Each row's status was re-confirmed at e574724: between the recon's commit c24ad88 and e574724 none of the files these rows name changed. The one exception is INVARIANTS.md, which gained the additive INV-040 block below line 208 and so does not touch the line C1-F10 cites. The re-checks run here are in `REPORT.md` §3.

Every entry gives:
- the locked text, quoted with `file:line`;
- two or three options, each with its cost;
- a recommendation. The recommendation is a view, not a finding.

Option (a) is always the recommended one, so "all as recommended" means (a) throughout.

**Why these rows need a ruling.** Every row hits at least one standing rule:
- **Additive-only documents.** AGENTS.md:118-122 says "`.githooks/pre-commit` … counts deletions in `INVARIANTS.md`, `SLICE_*_FOUNDING.md`, `src/v2/*_FOUNDING.md`, and `src/v2/*_LOCKED.md`. The latter documents are additive-only unless Hudson supplies `ASTER_PROTECTED_OK=1` for the dispatch."
- **Protected paths.** AGENTS.md:118-119 and :125-126 say "It blocks protected paths (`src/v2/core/*`, …)" and "`ASTER_PROTECTED_OK=1` is a Hudson-only per-command override for protected paths and additive amendments."
- **User-visible text.** S21-R12(a), ruled 2026-12-16, at `tools/slice21-research/S21_CHARTER_RULINGS_2026-12-16.md:143`: "One text-only dispatch at the slice's end. Nova writes the strings from the G2 inventory of the code at that point, Hudson approves them before the run".
- **MCP output contract.** S21-R9(a) at `S21_CHARTER_RULINGS_2026-12-16.md:114`: "0.2.1 early … No output-contract change."

| # | Row | Rule it hits | Recommended | Size |
|---|---|---|---|---|
| WS2-R1 | B1-F02 | user-visible text (validation card, About) | (a) reword in the S21-R12 copy dispatch | S |
| WS2-R2 | B5-F15 | user-visible text (validation card, About) | (a) make the scope match the 2.10% | S |
| WS2-R3 | B4-F04 | founding doc (SLICE_10) | (a) additive status annotation | S |
| WS2-R4 | B4-F10 | founding doc (SLICE_10) + plain files | (a) fix the plain files, additive note in SLICE_10 | S |
| WS2-R5 | B4-F16 | founding doc (SLICE_10) | (a) additive "not retained" annotation | S |
| WS2-R6 | B5-F12 | founding doc (SLICE_12) | (a) additive erratum line | S |
| WS2-R7 | A4-F17 | founding doc (SLICE_13) | (a) ask whether the reports exist, then annotate | S |
| WS2-R8 | A4-F19 | two founding docs + plain files | (a) one annotation pass | M |
| WS2-R9 | C1-F03 | founding doc (SLICE_9) | (a) additive annotation with the measured counts | S |
| WS2-R10 | C1-F10 | founding doc + INVARIANTS.md + a test | (a) cite the glob by its text, not its line | S |
| WS2-R11 | B1-F03 | protected path (src/v2/core) | (a) one protected comment-only commit | S |
| WS2-R12 | B1-F04 | protected path + founding doc | (a) measure, commit the artifact, then annotate | S–M |
| WS2-R13 | D1-F06 | MCP output contract (S21-R9) | (a) carry it in 0.3.0 | S |
| WS2-R14 | D2-F04 | sealed study record (SLICE_16) | (a) additive annotation with the counts without S-30 | S |
| WS2-R15 | D2-F06 | sealed study record (SLICE_16) | (a) additive annotation naming the commits | S–M |
| WS2-R16 | D2-F07 | sealed study record + FINISH_REPORT | (a) "one per arm", additive | S |

---

**WS2-R1 (B1-F02) The multi-rev validation row understates what it measured.**

Locked text: `src/v2/data/validation-provenance.json:45-56`, row `lambert-multirev-magnitude`. This is user-visible, rendered by `validation-card.ts` and `about/main.ts`.
> "measures": "Largest relative disagreement in the magnitudes of C3 and excess velocity" … "solverConfig": "Multi-revolution (M=1 and M=2), 50x50 grid, magnitudes only." … "note": "Magnitude only: this confirms the sizes of C3 and excess velocity agree, not the vector directions."

What was measured: the script (`tools/slice11-research/measurements/multi-rev-dual-oracle-validate.mjs:78-95`) takes the larger of the per-component and the vector relative error of v1 and v2. 3.5979389805439233e-12 is `maxRelError_v1` for Apophis at M=2, a vector comparison. So the row claims less than it measured, and its note contradicts its own number.

- **(a)** In the S21-R12 copy dispatch, reword `measures`, `solverConfig` and `note` to say what was compared: the departure and arrival velocity vectors, per component and as vectors. Keep 3.60e-12. *Cost:* three strings, Hudson approves them in the S21-R12 batch, plus the layout gate on two pages.
- (b) Keep the wording and change the number to a magnitude-only recomputation. *Cost:* re-running the dual-oracle needs poliastro (M), for a weaker claim.
- (c) Leave it. *Cost:* none now. The card keeps a note that contradicts its own figure.

*Why (a), a view:* the defect is in the words, not the number. Under-claiming is the safe direction, but the note sends readers to "the next row" for directions this figure already covers. [Certain] that the script compares vectors (lines read).

---

**WS2-R2 (B5-F15) The 2.10% RMS covers 6 points; the scope says 22.**

Locked text: `src/v2/data/validation-provenance.json:85-98`, row `cost-oracle-observed`. This is user-visible.
> "value": "3.11% max / 2.10% RMS" … "solverConfig": "OBSERVED class: every measured point, including New Glenn's steep C3 20-30 segment." … "scope": "all 22 non-absent held-out comparisons, including the final 40-55 anchor segment"

The recon recomputed the RMS from the 22 error rows of `tools/slice13-research/elvperf/oracle/oracle-report.md`:

| Points | RMS |
|---|---|
| the 6 OBSERVED points | 2.105%, the figure shown |
| all 22 points | 1.195% |
| the 16 STRICT points | 0.549% |

- **(a)** Keep 3.11% / 2.10% and change `scope` and `solverConfig` to "the 6 OBSERVED-class points (the segments where straight-line interpolation is knowingly optimistic)", via S21-R12. *Cost:* two strings, then the layout gate.
- (b) Keep the "all 22" scope and show 1.20% RMS. *Cost:* one string, but the softer number replaces the stricter one on the card that exists to show the steep segment.
- (c) Show both, as "2.10% RMS over the 6 OBSERVED points; 1.20% over all 22". *Cost:* longer card text, which may wrap; layout gate.

*Why (a), a view:* the row's purpose is the knowingly optimistic segment, so the stricter number with an honest scope serves it best. [Certain] for the arithmetic, which the recon recomputed and whose input file is unchanged since c24ad88.

---

**WS2-R3 (B4-F04) SLICE_10 still lists Phase C.2–C.4 as PENDING above the record that they shipped.**

Locked text: `src/v2/SLICE_10_FOUNDING.md:475-477`:
> "- Phase C.2 catalog list UI integration: PENDING. … - Phase C.3 per-body badges, departure-energy tag, and fidelity tag per INV-016: PENDING. - Phase C.4 honesty-layer UI surfacing per OQ-1 resolution: PENDING."

It also says, at `:424`: "| F9: Phase C status text drift | LOW | Refreshed | (this commit) |". `:479` reads "**Phase D (verification): COMPLETE 2026-06-02.**"

- **(a)** Add a dated annotation after :477: "Superseded: C.2–C.4 verified and deployed, see :479-487; F9 at :424 refreshed the table, not these lines." *Cost:* one additive block. The hook allows it without the override; it needs your go-ahead.
- (b) Leave the founding doc and record the drift in STATUS.md. *Cost:* the doc keeps contradicting itself.

*Why (a):* additive, and it ends a self-contradiction a reader meets in order.

---

**WS2-R4 (B4-F10) Four places cite a fixture path that does not exist.**

The file is at `src/v2/data/horizons-inner-solar-system-2026-2040.json`; `tests/fixtures/v2/…` does not exist. The four places:
- `src/v2/SLICE_10_FOUNDING.md:347` (the founding doc): "- Extended fixture at tests/fixtures/v2/horizons-inner-solar-system-2026-2040.json"
- `src/v2/boundary/slice10-fixture-spec.md:9`: "- Storage location: `tests/fixtures/v2/horizons-inner-solar-system-2026-2040.json`"
- `NOTICE:41`: "- Distribution: tests/fixtures/v2/horizons-inner-solar-system-2026-2040.json"
- `tools/slice10-research/README.md:7`: "`tests/fixtures/v2/horizons-inner-solar-system-2026-2040.json.new`". The generator still writes there, per `tools/slice21-research/prepack/PREPACK.md:29`.

- **(a)** Fix the three plain files and the generator's output path in the tests-and-evidence dispatch, and add an additive note under SLICE_10:347 giving the real path. *Cost:* S; one founding-doc annotation.
- (b) Fix the plain files only. *Cost:* the founding doc keeps a dead path that the R-2 chunking work will read.

*Why (a):* S21-R5 rebuilds this fixture's loader, so the founding doc should point at the real file before then. NOTICE is a distribution notice, so a wrong path there is worth fixing on its own.

---

**WS2-R5 (B4-F16) SLICE_10's engineering record cites two /tmp files.**

Locked text: `src/v2/SLICE_10_FOUNDING.md:441-442`:
> "- Audit report: /tmp/slice10-multiagent-audit-report.md (transient; reproducible via Dispatch 21's multi-agent prompt) - Verification report: /tmp/finding-1-verification.md (transient; reproducible via Dispatch 22)"

Neither file exists and the repo holds no copy.

- **(a)** Add an additive annotation: "not retained and not reconstructible from this repository; the resolution commits in the table above are the durable record." *Cost:* one block.
- (b) Re-run Dispatches 21 and 22 to regenerate the reports. *Cost:* L (a multi-agent audit), and it yields a new audit, not the old one.

*Why (a):* the lines already say the files were transient. The annotation records that they are now gone.

---

**WS2-R6 (B5-F12) SLICE_12 cites the wrong fixture hash.**

Locked text: `src/v2/SLICE_12_FOUNDING.md:179`, the 2026-09-22 correction entry. It cites the fixture as `c91f4e50…`. The artifact repeats the same hash at `tools/slice12-research/data/earth-vz-span-max.json:8-9`: "sha256": "c91f4e50da0e6fc550bc5900a94b95aa9256b9623dfcb876d01b22501241bc49", "bytes": 7510022.

The committed blob is `b278dd5567f30266593c49bf4fef203e7570d3613187fd112dc7015109a39c15`, 7,214,102 bytes. WS1 re-derived those bytes from Horizons.

- **(a)** Apply the WS2 A2-F03 fix, which regenerates the artifact (prototype in `drafts/A2-F03/`), and add one additive erratum line under :179 giving b278dd55… and 7,214,102 bytes. *Cost:* S plus one founding-doc line.
- (b) Fix the artifact only and leave the founding line. *Cost:* the doc and its own artifact disagree after the fix.

*Why (a):* c91f4e50 is the hash of a CRLF checkout of the same file. [Certain]: converting the committed blob's 295,920 LF line ends to CRLF reproduces sha256 c91f4e50da0e6fc5… and 7,510,022 bytes exactly (checked here). The erratum should state it as a checkout artifact, not a data change.

---

**WS2-R7 (A4-F17) SLICE_13 closes its Phase F gate on a report the repo does not hold.**

Locked text:
- `src/v2/SLICE_13_FOUNDING.md:84`: "recon 3e report (aster-audit-reports/slice13-recon-3e.md)"
- `:98`: "**Phase F pre-deploy audit gates CLOSED** (report: `aster-audit-reports/slice13-phaseF-audit.md`; …"

`git ls-files | grep -c aster-audit-reports` returns 0. The post-lock annotation at :108 covers only the showcase recon.

- **(a)** First ask Hudson (a Hudson-only fact) whether the two reports exist on his machine.
  - If they do, commit them under `tools/slice13-research/` and add an additive annotation with the new path.
  - If they do not, add an additive annotation saying they are not in the repository, in the style of :108-114.

  *Cost:* one question, then S.
- (b) Annotate "not in repository" now. *Cost:* S, but it may record a loss that has not happened.

*Why (a):* the Phase F report is what closed a deploy gate, so recovering it is worth one question.

---

**WS2-R8 (A4-F19) Eight live, unmarked contradictions from the 2026-08-07 context audit.**

Locked text (the stale side of each):
- `V2_FOUNDING_DOCUMENT.md:1383-1389` (C-06, C-07, C-08): "There is currently no UI to retarget the camera …", "No mission planning or trajectory rendering …"
- `src/v2/SLICE_10_FOUNDING.md:35` (C-09): "- Economic feasibility ranking (Slice 17)"
- `src/v2/SLICE_10_FOUNDING.md:3` (C-10): "**Status:** SKELETON."
- `strategy/ASTER_FAMILY_MASTER_PLAN.md:73` (C-12): "**Wave 0 (now → Sep 2026, …)**"
- `DEVLOG.md:75`, `:537` (C-01, about simSpeed and pause) and `DEVLOG.md:97` (C-17, about the first-3000 LOD)

- **(a)** One annotation pass:
  - dated additive notes in the two founding docs, so V2_FOUNDING_DOCUMENT.md gets "superseded by" pointers to the slices that shipped camera retarget, search and mission planning;
  - a one-line "historical: v1 viewer" banner at the top of DEVLOG.md instead of per-line notes;
  - an inline note on the strategy plan;
  - a status column in `tools/context-audit-2026-08-07/CONTRADICTIONS.md`.

  *Cost:* M (about 1–2 h), two founding docs.
- (b) Update CONTRADICTIONS.md only, marking which are live. *Cost:* S; readers of the founding docs still meet the stale text.
- (c) Leave it.

*Why (a), a view:* V2_FOUNDING_DOCUMENT.md is the first doc a new agent reads. DEVLOG is a historical log, so a banner is honest without line edits. Not re-checked here: C-05 (an npm fact; this run made no npm queries).

---

**WS2-R9 (C1-F03) SLICE_9 says about 12k bodies were re-anchored; the fixture says 41,539.**

Locked text: `src/v2/SLICE_9_FOUNDING.md:45`: "Bounded re-anchor (~12k bodies at >180d, not all 42k)".

The fixture records anchorSource as follows (99.12% re-anchored):

| anchorSource | Bodies |
|---|---|
| horizons-reanchor | 41,539 |
| sbdb | 309 |
| stale-unanchored | 58 |
| **Total** | **41,906** |

- **(a)** Add an additive annotation with the three counts and the date of the re-anchor (2026-05-01, the date `tools/slice18-research/dv-scope.mjs` records). *Cost:* one block.
- (b) Leave it. *Cost:* the doc understates the re-anchor by a factor of 3.5, and a reader sizing a refresh would be misled.

*Why (a):* additive and fully measured.

---

**WS2-R10 (C1-F10) `.gitignore:17` is cited three times; line 17 is a comment.**

Locked text:
- `src/v2/SLICE_9_FOUNDING.md:427`: "That file was NEVER COMMITTED -- `.gitignore:17` excludes"
- `INVARIANTS.md:179`: "excluded by `.gitignore:17`, never committed, unrecoverable." The recon gave :172; the line is :179 at both c24ad88 and e574724.
- `tests/v2-slice9-cutover.test.mjs:32`: "'committed (.gitignore:17), unrecoverable, no generator. …'"

The glob itself is at `.gitignore:19`: `tools/slice9-research/data/*`.

- **(a)** Cite the glob by its text ("the `tools/slice9-research/data/*` rule in .gitignore"):
  - a plain edit to the test message;
  - additive notes in SLICE_9 and INVARIANTS.md.

  *Cost:* S; one founding doc plus INVARIANTS.md, both additive.
- (b) Change the citations to `:19`. *Cost:* S, but brittle: any insertion above line 19 breaks it again.
- (c) Leave it. *Cost:* the cited line does not show what it is cited for.

*Why (a):* a content citation survives edits to .gitignore. The WS2 C1-F14 fix adds lines below :30, so :19 would hold for now either way.

---

**WS2-R11 (B1-F03) A protected-file comment justifies the multi-rev cap by a function the multi-rev path never calls.**

Locked text: `src/v2/core/lambert/lambert-multi-rev.ts:10-12`:
> "// Dispatch 37.5 measured hyp2f1b relative error <= 1e-9 through x^2 = 0.95. // We fail closed above x^2 = 0.90 to leave margin below the unmeasured 0.95->0.99 region. const MULTI_REV_X_SQUARED_LIMIT = 0.90;"

hyp2f1b is called only at `src/v2/core/lambert/tof.ts:66-69`, under `if (M === 0 && x > SQRT_0_6 && x < SQRT_1_4)`. For M ≥ 1 it is never reached, and the M=0 path that does use it has no cap.

- **(a)** One protected, comment-only commit under `ASTER_PROTECTED_OK=1`, run by Hudson. It carries B1-F03 (restate the rationale; keep the 0.90 cap, its behaviour unchanged), B1-F04 (below) and the doc half of B1-F05 (`hyp2f1b.ts`). The full suite before and after shows no behaviour change. *Cost:* S plus one Hudson-run commit.
- (b) Leave the code comment and put the correction in an additive SLICE_11 note. *Cost:* S; the wrong rationale stays next to the constant it explains.
- (c) Leave it.

*Why (a), a view:* a wrong comment on a safety cap invites someone to raise the cap "because hyp2f1b is fine". Keeping the cap is [Likely] still right for its own reason: Householder iterations near x² → 1 for M ≥ 1. That reason is not measured here and should be stated as unmeasured.

---

**WS2-R12 (B1-F04) "Dispatch 37.5 measured … ≤ 1e-9 through x² = 0.95" has no artifact.**

Locked text: the same comment, `src/v2/core/lambert/lambert-multi-rev.ts:10`. The claim is also cited at `src/v2/SLICE_11_FOUNDING.md:134` ("post-Dispatch-37 Finding 4 + 37.5 verification") and `:186`. `grep -rIl '37\.5'` over tools, src and tests finds only unrelated slice-7 numbers.

- **(a)** Measure, then annotate:
  1. measure hyp2f1b's relative error against an independent evaluation over the argument range production uses;
  2. commit the result as an artifact under `tools/slice21-research/`;
  3. replace the citation in the WS2-R11 protected commit and add an additive SLICE_11 note pointing at the artifact.

  The WS2 B1-F05 test already carries the evaluator: Simpson on 3∫u²(1−x+xu²)⁻³du, 1e-12. *Cost:* S–M (measurement about 30 min) plus the protected commit.
- (b) Annotate "unreproduced; no artifact" only. *Cost:* S; leaves an unmeasured claim in a protected file.

*Why (a):* the measurement is cheap and the evaluator exists. Note that the claim mixes two variables: hyp2f1b's argument is S₁ = (1 − λ − xη)/2, not x². The artifact should report against both.

---

**WS2-R13 (D1-F06) `siteVerdictRows` throws on a null DLA.**

Locked text: S21-R9(a), `tools/slice21-research/S21_CHARTER_RULINGS_2026-12-16.md:114`: "0.2.1 early, in front 2: … No output-contract change."

The code: `mcp/src/tools/compute-shared.ts:290-300` calls `dlaBandMargin(dlaDeg, site)` and passes its margin to `quantity()`. For a null DLA the margin is NaN, and `quantity()` (`mcp/src/envelope/index.ts:107`) throws "Quantity value must be finite".

- **(a)** Carry the fix in 0.3.0 with R-3's and R-5's added fields: a null DLA returns `verdict: null` with null-valued quantities and a reason string. 0.2.1 stays as ruled. *Cost:* S in the 0.3.0 front, plus a contract note.
- (b) Put it in 0.2.1 as a bug fix, on the argument that a thrown error was never part of the contract. *Cost:* S, but it amends S21-R9 and changes the output shape inside 0.2.1.
- (c) In 0.2.1, catch the error and return the envelope's existing typed error for the call. This adds no new shape and gives a clean message. The real null-DLA output comes in 0.3.0. *Cost:* S in each release.

*Why (a), a view:* it keeps S21-R9 intact. How often clients hit a null DLA is [Speculative] (not measured here). If it is common, (c) is the cheap bridge.

---

**WS2-R14 (D2-F04) The sealed study's §30.2 and §30.6 tables include the exploratory scenario S-30 without saying so.**

Locked text: `src/v2/SLICE_16_FOUNDING.md:1460-1466`, the §30.2 table, row "| *applicable decisions* | *312* | *191* | *503* | *503* |". Also `:1497`: "By research question, over graded runs only: RQ1 26.2% (84 runs) · RQ2 22.2% (72) · RQ3 30.2% (43) · RQ4 49.2% (59)."

The recon recounted these from `tools/slice16-harness/runs/ledger-full-a12-grades.json`:
- With S-30 included, the counts are exactly the tables'.
- Without S-30 they are VF 309 / RFR 179 / PTA 488 / AUP 488, and RQ4 has 47 runs.
- `grade.mjs:35,669` excludes S-30 only from the primary rate.

- **(a)** Add an additive annotation under §30.2 and §30.6: "these tables include S-30's 12 exploratory RQ4 runs; without S-30 the applicable counts are 309 / 179 / 488 / 488 and RQ4 has 47 runs". Recompute the rates without S-30 only if you want them. *Cost:* S; the sealed record gains a disclosure and loses nothing.
- (b) Disclose it in a Slice 21 errata file outside the founding doc. *Cost:* S; readers of §30 will not see it.

*Why (a), a view:* the founding doc is where the study's readers look. The published DOI record (10.5281/zenodo.21752617) is outside this repo and is not touched by either option.

---

**WS2-R15 (D2-F06) "Collected under the instrument sealed at 670b039" is not literally true.**

Locked text:
- `src/v2/SLICE_16_FOUNDING.md:1437`: "The instrument, scenarios, grader, and analysis plan are those sealed at `670b039` …"
- `:1445`: "Collected under the instrument sealed at `670b039` / DOI `10.5281/zenodo.21752617`"

Re-measured here at e574724:
- `git rev-list --count 670b039..5fed9c6 -- tools/slice16-harness` gives **5**. The audit said four.
- The ledger's `harnessCommit` is 5fed9c6 on rows 1–64 and 7175ef5 on rows 65–312 and on all 156 control rows.
- `harnessDirty` is true on all 468 rows.

- **(a)** Add an additive annotation in §30 naming the two collection commits, the 5 intervening harness commits (one line each on what they changed), and the dirty flags. It should say whether any of the 5 touched the grader or scenarios. *Cost:* S–M; reading 5 commits.
- (b) Leave the sealed text and note it in STATUS.md. *Cost:* S; the strongest provenance sentence in the study stays inaccurate.

*Why (a), a view:* what matters for the study is whether the intervening commits changed anything sealed. (a) answers that; (b) does not.

---

**WS2-R16 (D2-F07) "One prefix fingerprint across every row": there are two, one per arm.**

Locked text: `src/v2/SLICE_16_FOUNDING.md:1505`: "One prefix fingerprint across every row." The same sentence is at `tools/slice16-harness/FINISH_REPORT.md:83`.

Re-measured here:
- `ledger-full-a12.jsonl`: 312 rows, all `71ec9e6e426337f8`.
- `ledger-control-a12.jsonl`: 156 rows, all `c663abcd8c5a2cd8`.

- **(a)** Add an additive line under :1505, "one prefix fingerprint per arm (primary 71ec9e6e…, control c663abcd…)", and edit FINISH_REPORT.md:83 in place (not a founding doc). *Cost:* S.
- (b) Leave it. *Cost:* the sentence overstates by one fingerprint.

*Why (a):* one per arm is the property the design needs, since the arms differ in prompt by design. [Likely]: the design documents were not re-read for this. The sentence just says more than that.

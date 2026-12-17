# Slice 21 "Horizon": charter ruling sheet (Nova, 2026-12-16)

**Status:** RULED by Hudson on 2026-12-16 ("all as recommended"; §6). Before the ruling the status was: DRAFT for Hudson, and nothing is built until Hudson approves this sheet (delay-analysis proposal 1, asked here as S21-R10). "All as recommended" accepts every (a).

**Built from:**
- `strategy/ASTER_LOCK_21_25_2026-12-09.md` §3, Slice 21's must list and exit line;
- `S21_RESEARCH_SYNTHESIS_2026-12-16.md` §1-§8: the four Perplexity answers, the verification pass and Nova's checks;
- `src/v2/SLICE_20_FOUNDING.md` §9.29 item 5, what Slice 21 carries;
- `tools/slice21-research/S21_CARRIED_FROM_S20.md` (B1-B22);
- `tools/audit/sanity-69472a3/phase0/TRIAGE.md`, the audit fronts D and E routed to Slice 21;
- `claude/S20_DELAY_ANALYSIS_2026-12-16.md`, the eight process proposals;
- the repository at `c24ad88`.

**Exit line (locked 2026-12-09, unchanged):** no Earth-date refusal before 2060; regenerated caches with provenance tests; the porkchop grid's span is chosen by the user, and every label is true for the chosen span.

## 1. Already ruled (recorded, not asked again)

| Ref | Ruling | Where |
|---|---|---|
| Lock | All eight planets, the Sun and the Moon to 2060; the date-range control is in 21; order 21 → 25; one cache regeneration per slice, at its end | lock §1, §3 |
| R-1 (amended) | One tolerance for every body: 1 km held-out interpolation error, measured and published per body. Sun, Venus, Earth and Mars stay at 1 d, byte-identical. Mercury and the Moon get finer steps chosen by measurement ([Likely] 6 h and 12 h, a new Horizons pull). Jupiter to Neptune get the coarsest step that meets 1 km. | synthesis §7.3 |
| R-3 | Every "lowest C3" on the planner, Compare and the MCP states the departure step and that the date is accurate only to half a step (±12.9 d on the default grid). Label text on the default page changes; its numbers do not. | §7.4 |
| R-4 | The date-range brief stands: recompute; refuse dates outside the data and never clamp them; 60-day minimum span; two date inputs plus Reset; `from`/`to` in the URL; the default URL byte-identical. | synthesis §2, `claude/SLICE21_PORKCHOP_DATE_RANGE_BRIEF.md` |
| R-5 | Supported window as headline. The regenerated cache stores the best overall window and the best supported window. The headline C3 and the LOW C3 chip use the supported one; the overall best is shown flagged "not certified". Apophis and similar bodies lose the chip. | §7.1 |
| R-6 | The rolling sky-data refresh ships first, in Slice 21's first week, as its own small data PR. | §7.2 |

## 2. What this sheet found that changes the plan

1. **The carried fronts are as big as the headline.** [Certain] Slice 21 carries the audit's evidence and test findings: 35 FIX-EVIDENCE (front D) and 17 FIX-TEST (fronts E6-E9) rows in the Phase 0 triage. It also carries §9.29 item 5 (catalog honesty, MCP 0.2.1, test-suite speed, double fetch, copy polish) and B16, B17 and the secret scan. How many of the 52 audit rows are already fixed is unknown: most were "audit only (unverified)" at triage. Two of them bear directly on the regeneration: B4-F15 (the cache's script hash does not match the script) and B4-F14 (the contract says a 1,826-day time of flight; the generator stops at 1,802).
2. **The catalog does not have to wait for the regeneration to stop showing refused windows.** [Likely] The MCP already computes `bestWindowEligibility` at request time, from the cached window and the body's support boundary. The site could apply the same `orbitSupportPart` now, with no cache change, so 8,095 refused windows stop wearing a LOW C3 chip in January instead of at the slice's end (S21-R2). VERIFY-FIRST: that the catalog page has the support boundary in hand. It already downloads `tier-sizing-per-body.json`, twice.
3. **JPL's fair-use page forbids calling its APIs from a web page.** Its words: "You may not embed these APIs in your website (per NASA CORS policy)." Aster fetches only at build time today. This should become an invariant before anyone proposes live data (Slice 28) (S21-R6).
4. **A bot pull request runs no CI.** A PR opened by the refresh workflow with `GITHUB_TOKEN` triggers no `pull_request` runs (verification claim 9, lead). With branch protection on (S21-R11), that PR could not merge. The job therefore runs the checks itself before opening the PR, and Hudson starts CI by closing and reopening it. [Likely] A reopen by a person triggers the workflows. Check that on the first bot PR.
5. **Nova miss (lock §3):** "the remaining 878 mutants" is 151 (§9.29 item 4). Corrected by an appended log line in the lock (S21-R13). The lock is not a protected path.

## 3. Rulings asked (Nova's recommendation first)

**S21-R1 Run shape and order.**
- **(a) Five fronts:**
  1. **Week 1, small and time-critical:**
     - 0a: the sky-data refresh PR (R-6).
     - 0b: test-suite repairs: B16 (the runner parses on `close` and reads the final summary); split `tests/v2-sample-return-total.test.mjs`; Node aligned or the difference recorded (B17).
     - 0c: a read-only cloud recon that dispositions every one of the 52 front D and E rows at `c24ad88` by command (fixed, open, refuted), checks VERIFY-FIRST item §2.2, and runs the full-history secret scan.
  2. **Carried fronts, first** (rule 1 of the timeline):
     - the S21-R2 catalog interim;
     - one tests-and-evidence dispatch that fixes the open D and E rows;
     - MCP 0.2.1 (S21-R9).
  3. **Position data:** the Horizons pull for ten bodies to 2060 with raw responses, hashes and overlap checks; the measured error per body (R-1); chunks and the loader (S21-R5), which also fixes the double fetch; the disclosure state past 2045-12-28. This front has math weight (interpolation, frames), so it gets its audit before deploy.
  4. **The date-range control** (R-4) with the R-3 labels and the B-items the lock names (B2, B3, B6, B12, B14, the departure-window wording). It is a UI front, so it gets the real-browser layout gate, the G2 agent-text check and a Clome read before its audit.
  5. **Slice end:**
     - the CI refresh job (R-7);
     - the cache regeneration with R-5's two windows and a provenance-hash test;
     - MCP 0.3.0 (S21-R9);
     - the copy-polish dispatch (S21-R12);
     - ultrareview #2 (S21-R14);
     - the close record.
- (b) The lock's order: the headline first, the carried fronts beside it.

*Why (a):* the carried fronts are first fronts by rule and cannot be cut. 0b makes every later verify faster. 0c is cheap, read-only discovery that tells us how big the carried front really is before anything is sized.

**S21-R2 Catalog honesty before the regeneration.**
- **(a) Interim now.** The site catalog applies the MCP's `orbitSupportPart` to the cached best window. A window that fails shows its C3 flagged "not certified" and loses the LOW C3 chip. No cache change. At the slice's end, R-5 adds the supported window as the headline.
- (b) Wait for the regeneration.

*Why (a):* the site and the MCP contradict each other today on 8,095 bodies, and §9.29 item 5.1 is a first front. (b) leaves a known false chip live for the whole slice. Cost: one more catalog UI change, with its layout gate and Clome read.

**S21-R3 Data end and departure bound.**
- **(a)** All ten bodies to 2060-12-31, as W3 measured (Mercury and the Moon at their finer steps). The departure control's upper bound is 2060-12-31. A cell whose arrival falls past the data is refused and counted, as today.
- (b) Pull to 2066, so that a 2060 departure keeps its full 1,826-day reach.

*Why (a):* it meets the exit line as written ("no Earth-date refusal before 2060") with data already measured. (b) adds a pull and bytes for a use nobody has asked for.

**S21-R4 The screening cache's span at the regeneration.**
- **(a) Unchanged (2026-2040),** stated on the catalog. The regeneration adds R-5's supported window, fixes B4-F14 and B4-F15, and records host, Node and commit.
- (b) Extend it to 2060.

*Why (a):* the last recorded generation took 3,137.7 s against a 4,500 s guard (`STATUS.md:465-466`). [Speculative] A span about 2.3 times longer (35 years against 15), if generation time scales with it, needs roughly 7,300 s and a raised guard (OQ-21-5). It would also change every number in the catalog at once, which mixes R-5's honesty change with a scope change in one diff. (b) can be a Slice 22 decision, when the integrator regenerates anyway.

**S21-R5 Chunking (R-2).**
- **(a)** Split by body and by decade. Each page fetches only the bodies and years it draws; the porkchop page fetches Earth only (about 0.34 MB for 2026-2040). The same loader fixes the double fetch of `nea-catalog-slice9` and `tier-sizing-per-body.json` (§9.29 item 5.4). The per-body split lands before the Mercury and Moon refinement, so the Sun, Venus, Earth and Mars samples keep identical values, and a test checks those samples against the committed six-body 2026-2040 fixture (sha256 `b278dd55…`).
- (b) Split by body only.

*Why (a):* the lock requires that no page download more than it uses, and the 3D page shows one decade at a time.

**S21-R6 The refresh job (R-7) and a new invariant.**
- **(a)** The refresh job:
  - runs monthly;
  - regenerates the rolling window, runs `npm run verify` and the golden check inside the job, and opens a PR (never pushes);
  - uses `GITHUB_TOKEN` with `contents: write` and `pull-requests: write`;
  - sends one Horizons request at a time and backs off on errors;
  - sends a User-Agent of `aster-mission-planner/<version> (+https://github.com/hudsonclavin-cloud/asteroid-mining-planner)`, with no personal email (JPL asks for an application-specific header, not a contact address);
  - is paired with a weekly check that fails when coverage has fewer than 60 days left.

  Hudson starts CI on each bot PR by closing and reopening it.

  New invariant, hand-committed by Hudson in `INVARIANTS.md`: **no page calls a JPL API from the browser; all JPL data is fetched at build time, stored with its URL, retrieval time and sha256.**
- (b) The job without the invariant.

*Why (a):* the invariant turns a JPL condition into a rule an agent can check. Without it, the first "live data" idea breaks JPL's terms.

**S21-R7 The sky-data window (OQ-21-7).**
- **(a)** The same 151-day length and format, starting in the week the PR merges ([Likely] late December to about late May 2027). Front-page payload stays about 7.0 MB (`tools/slice20-research/ephemeris-roll/MANIFEST.md`). The CI job then rolls the window forward monthly.
- (b) A one-year window, about 2.4 times the payload (about 17 MB) on the front page.

*Why (a):* the payload grows linearly with the window, and the monthly job removes the need for a long one.

**S21-R8 Horizons redistribution (verification claim 6).**
- **(a)** Hudson emails JPL SSD (Nova drafts a three-sentence note: what Aster ships, from which service, under MIT). Meanwhile `DATA_SOURCES.md` and About cite both SSD's requested form ("Solar System Dynamics. (Downloaded …)") and Giorgini et al. 1996. Nothing waits on the answer.
- (b) Do not ask.

*Why (a):* Aster has shipped Horizons output since Slice 10, so this is not a new exposure. But the company track (patent dates 2027-03-27 and 2027-07-07) will be asked about data rights, and the answer costs one email.

**S21-R9 MCP releases.**
- **(a) Two releases.**
  - 0.2.1 early, in front 2: zod 4 (the advisory), `support-data` in non-L0 provenance, the README's Publishing section, and the two performance findings. No output-contract change.
  - 0.3.0 at the slice's end: R-3's step fields and R-5's two windows, both added fields.
- (b) One release at the end.

*Why (a):* the zod advisory should not wait six weeks. Each release stays one front.

**S21-R10 The delay-analysis process changes** (each in force for Slice 21 if accepted).
- **(a) Accept all eight:**
  1. rulings before builds;
  2. wording written from the G2 inventory of the running code;
  3. a STOP parks the item, not the run, and SHAs, versions and counts are taken from commands at run time;
  4. one audit aimed at risk, with the mutation recipe given to builders up front;
  5. cheap discovery first;
  6. builds and audits in cloud sessions, the laptop kept for live-site checks and pushes;
  7. the laptop cleanup;
  8. one front per week-sized release.

  Proposal 4 does not remove audit-before-deploy on front 3.
- (b) Accept some; name which.

*Why (a):* every cost in Slice 20's last month traces to one of the eight causes, and none of the proposals costs build time.

**S21-R11 Branch protection on `main`.**
- **(a)** Require the CI jobs (tsc, build, golden-numbers, full-tests, mcp) to pass, and require PRs. Hudson sets it in the browser. No admin bypass rule is needed: Hudson merges only on green anyway.
- (b) Leave it off.

*Why (a):* PR #51 merged with a red check (§9.29 item 3.1).

**S21-R12 Copy polish (§9.29 item 5.5).**
- **(a)** One text-only dispatch at the slice's end. Nova writes the strings from the G2 inventory of the code at that point, Hudson approves them before the run, and the layout gate runs on the result.
- (b) Fix each item inside the front that touches its page.

*Why (a):* the rule "text-only edits go in one dispatch", and the date-range front will move some of these strings anyway.

**S21-R13 Housekeeping in the lock (appended log lines, no edits).**
- **(a)** Append two lines to the lock's log: "151 mutants remain, not 878 (§9.29 item 4)"; "the screening cache's span stays 2026-2040 in Slice 21 (S21-R4)" if R4 (a) is ruled. The 151-mutant background run starts in a cloud session in week 1; its triage stays in Slice 22.
- (b) Leave the lock as it is.

**S21-R14 Ultrareview #2 (two free runs left).**
- **(a)** At the slice's end, on the data loader, the catalog changes and the regeneration script. Not on the whole repository: it is too large, as run #1 found.
- (b) Keep both runs for Slice 22's integrator.

*Why (a):* Slice 22 keeps one run for its math, and the loader and catalog are where Slice 21 can be wrong silently.

## 4. Hudson-only actions (no ruling needed)

- Commit the Perplexity answers and this research under `tools/slice21-research/literature/`. Front 0a's dispatch can carry them.
- Turn on branch protection (S21-R11), after the sky-data PR merges, so that PR is not the first test of it.
- Record the live-bundle confirmation from §9.29 item 6 in STATUS at the charter (front 0a's dispatch carries the STATUS commit).
- Still outstanding from 2026-12-01: delete the aster-proxy `OPENAI_API_KEY`, set a spending cap and turn on 2FA. This is not slice work, but it is the oldest open security item.

## 5. Size and risk

- **Biggest risk:** the carried fronts. [Speculative] The headline was estimated at 32-44 h. With 52 audit rows of unknown status, two MCP releases and the catalog interim, 50-70 h is more honest. At 10 h/week to Jan 15 and 8 h/week after, that is roughly mid-to-late February. Lock rule 1 accepts that dates move. Front 0c measures the largest unknown in week 1.
- **Likeliest failure mode:** a tripwire written as "the default page is unchanged" fires on the ruled R-3 label change, the same class as Slice 20's E2 gate. Every dispatch therefore says: "default numbers and golden values unchanged; label text changes only as ruled".
- **Opportunity cost:** every week here delays Slice 22's integrator, the accuracy payoff. Proposal 8 (week-sized fronts) is the control.
- **What would change this sheet:** front 0c finding most D and E rows already fixed (fronts shrink, order holds), or VERIFY-FIRST §2.2 finding the catalog lacks the support boundary (S21-R2 moves to the regeneration).

## 6. Hudson's ruling (2026-12-16, 22:27 EST)

"all as recommended": S21-R1 to S21-R14 are ruled (a). The delay-analysis process changes (S21-R10) are in force for Slice 21 from this ruling. Week-1 dispatches: `S21_0A_SKY_ROLL_2026-12-16`, `S21_0B_TEST_RUNNER_2026-12-16`, `S21_0C_RECON_2026-12-16`.

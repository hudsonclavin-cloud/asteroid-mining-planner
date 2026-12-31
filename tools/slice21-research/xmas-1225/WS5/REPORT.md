# WS5. Mutation survey of the overnight code

Run `xmas-1225`, revision A. Branch surveyed: `s21-catalog-interim` at `d43c81389d06f6cf418715d6342211eea9be6264` (six commits on `125cdc5`; not on `origin/main`). Host `vm`, Linux 6.18.44, 4 cores, Node v22.24.0 (CI pins Node 24; the branch's own record was made on host HUD with Node v26.7.0), Chromium 159.0.8154.112 with a software renderer. Every pixel number from this machine is CLOUD-RELATIVE: the page asks for the system font, and here that is Inter.

## Status

- Stream: complete for the one branch that could be fetched. `s21-ui-fixes` and `s21-mcp-021` are ABSENT and parked (P-WS5-1, P-WS5-2). Nothing in the product changed; no JPL request was sent.
- `s21-catalog-interim`: 39 mutants over every changed source hunk. **33 killed by the branch's own tests, 4 survived, 2 refused by the compiler** (both were restated in a form that compiles, and both restated forms are among the 33).
- The verdict code (`best-window-support.ts`) is held well: 17 of 18 killed. The survivor is the 69.184 s time-scale offset, which changes no verdict on any of the 41,906 committed bodies.
- The three other survivors are layout rules of the "not certified" flag in `row.ts`. A unit test cannot see layout, so each was measured in a browser: one breaks the flag across two lines on 203 of 225 flagged rows at a 382 px window (R17), one pushes a row past its fixed height (R11), one moves a pixel (R15).
- A proposed test for each survivor is in one patch on the branch tip. Each passes on the unmutated code and fails on its mutant. With the patch, 0 of 39 mutants survive.
- `npm run verify` on the unmutated tip: 175 files, 756 tests, 0 failed (the branch's own record says the same). With the patch: 175 files, 760 tests, 0 failed.
- Nova's reference check reproduced: forcing the verdict to always-false fails 8 of the 20 tests in the branch's two test files.
- Parked (P-WS5-3): the branch's record says no flagged row overflows at 382 px. On this machine's font 31 of 225 sampled flagged rows do, by up to 9 px. Both are right for their font. Neither is a phone.
- Went wrong: one test run hung for 16 minutes and was stopped by hand (not reproduced); the first layout run was stopped to add row-by-row output; one control of mine was wrong and was restated. Section 8.

## 1. What was asked

> For each fetched branch of `s21-ui-fixes`, `s21-catalog-interim` and `s21-mcp-021`: take every changed source hunk against `125cdc5`; make one mutant per comparison, boolean condition, boundary constant and early return in it; run the tests that should kill it (then the full verify once per branch on the unmutated tip). Table: branch, file, line, mutant, killed by which test or SURVIVED. For each survivor, a proposed test as a patch that kills it and passes on the unmutated code.

Fetched: `s21-catalog-interim` only (Phase 0, `git ls-remote`). The other two have no remote ref and no bundle on this host.

## 2. What the branch changes, and what was mutated

`git diff --stat 125cdc5 d43c813` [Measured]:

| Part | Files | Mutated |
|---|---|---|
| `src/v2/porkchop/best-window-support.ts` (new, 51 lines) | 1 | yes: 18 mutants (B01 to B18) |
| `src/v2/app/catalog-list/row.ts` (23 lines added, 4 removed, in 7 hunks) | 1 | yes: 19 mutants (R01 to R19), plus R02b and R04b |
| `src/v2/app/catalog-list/row.test.mjs`, `tests/v2-best-window-support.test.mjs` | 2 | no: these are the tests |
| `STATUS.md` | 1 | no: text |
| `docs/` rebuild | 16 | no: build output |
| `tools/slice21-research/night-1224/catalog/` (two scripts, two sweep files, 12 screenshots) | 16 | no: research files, not product source. Read as evidence in section 5 |

One mutant is one exact text replacement whose anchor occurs exactly once (`scripts/make-mutants-catalog-interim.py` writes the list and refuses otherwise). By kind: 5 comparisons, 21 boolean conditions, 10 boundary constants, 3 early returns. Import lines and comments carry none of the four kinds. Of the seven hunks in `row.ts`: the import hunk has nothing to mutate; the badge rule carries R01 to R06; the two new values at the top of `renderRow` carry R07, R08, R18 and R19; the call of the badge rule R09; the tier chip's hover text has no condition of its own (it reads the value R18 and R19 mutate); the second line's style R10 and R11; the flag element R12 to R17.

For every mutant: the project's own typecheck (`npm run typecheck:v2`, the first gate of `npm run verify`), then three test files in one `node --test` run: `tests/v2-best-window-support.test.mjs` (4 tests), `src/v2/app/catalog-list/row.test.mjs` (16) and `tests/v2-a11y-floor.test.mjs` (2). 22 tests. A mutant the compiler refuses is reported as such and is not counted as killed by a test.

Controls in the same run (rule 7.5): the unmutated clone must pass all 22 first (it does); a mutant whose anchor is not found exactly once is "not applied", never "killed" (none); the clone must be clean afterwards (it is).

The whole list was run twice. First with the WS4 harness, which names only the first failing test (`mutants/first-run/`). Then with the WS5 copy, which names every failing test and tells the branch's tests from the proposed ones (`mutants/mutants-s21-catalog-interim.tsv`). The two runs agree on all 39 outcomes. [Measured]

## 3. Table: `s21-catalog-interim`

The full table, with the exact change of each mutant and every test that fails on it, is `mutants/mutants-s21-catalog-interim.tsv` (columns: branch, file, line, kind, mutant, rule, change, result, killed by, how many, proposed test, first run, note). Here: one line each. "Tests" is how many of the branch's own tests fail.

`src/v2/porkchop/best-window-support.ts`

| Mutant | Line | Kind | Result | Tests |
|---|---|---|---|---|
| B01 an unreadable date is not refused | 19 | early return | KILLED | 1 |
| B02 a readable date is refused | 19 | boolean condition | KILLED | 17 |
| B03 time-scale offset subtracted instead of added | 22 | boundary constant | KILLED | 3 |
| **B04 time-scale offset set to 0** | 14 | boundary constant | **SURVIVED** | 0 |
| B05 J2000 placed at midnight (12 h off) | 13 | boundary constant | KILLED | 4 |
| B06 departure one day late | 23 | boundary constant | KILLED | 4 |
| B07 an L0 body is judged | 34 | boolean condition | KILLED | 3 |
| B08 only a missing flight time gives "nothing to judge" | 34 | comparison | KILLED (the file as a whole) | 1 |
| B09 only a missing date gives "nothing to judge" | 34 | comparison | KILLED (the file as a whole) | 1 |
| B10 all three conditions required | 34 | boolean condition | KILLED | 2 |
| B11 date comparison negated | 34 | comparison | KILLED | 6 |
| B12 flight-time comparison negated | 34 | comparison | KILLED | 6 |
| B13 "nothing to judge" reads as not applicable | 35 | early return | KILLED | 3 |
| B14 judged at departure, not arrival | 40 | boundary constant | KILLED | 4 |
| B15 verdict always false | 50 | boolean condition | KILLED | 8 |
| B16 verdict always true | 50 | boolean condition | KILLED | 10 |
| B17 every judged window refused | 50 | boolean condition | KILLED | 9 |
| B18 verdict negated | 50 | boolean condition | KILLED | 11 |

`src/v2/app/catalog-list/row.ts`

| Mutant | Line | Kind | Result | Tests |
|---|---|---|---|---|
| R01 the HIGH badge is suppressed too | 32 | boolean condition | KILLED | 1 |
| R02 every LOW badge suppressed | 32 | boolean condition | DOES NOT BUILD | |
| R02b the same, written with a cast | 32 | boolean condition | KILLED | 7 |
| R03 status comparison negated | 32 | comparison | KILLED | 3 |
| R04 "or" for "and" | 32 | boolean condition | DOES NOT BUILD | |
| R04b the same, written with a cast | 32 | boolean condition | KILLED | 7 |
| R05 a refused window keeps its badge | 32 | early return | KILLED | 3 |
| R06 HIGH status for LOW | 32 | boundary constant | KILLED | 3 |
| R07 no row is flagged | 70 | boolean condition | KILLED | 5 |
| R08 every row is flagged | 70 | boolean condition | KILLED | 7 |
| R18 the legend line always, never the tier sentence | 71 | boolean condition | KILLED | 2 |
| R19 no legend line when the sentence is missing | 71 | boolean condition | KILLED | 1 |
| R09 the badge rule is not told about the verdict | 174 | boolean condition | KILLED | 3 |
| R10 certified rows get the tight second line too | 251 | boolean condition | KILLED | 1 |
| **R11 a flagged row is not tightened** | 251 | boolean condition | **SURVIVED** | 0 |
| R12 the flag on certified rows | 266 | boolean condition | KILLED | 6 |
| R13 the flag never shown | 266 | boolean condition | KILLED | 5 |
| **R17 the flag may break between its two words** | 269 | boundary constant | **SURVIVED** | 0 |
| R14 the flag without its hover reason | 270 | boundary constant | KILLED | 2 |
| **R15 the flag is not the compact chip** | 270 | boundary constant | **SURVIVED** | 0 |
| R16 the flag with another label | 270 | boundary constant | KILLED | 5 |

By kind [Measured]: early returns 3 of 3 killed; comparisons 5 of 5; boolean conditions 18 killed, 1 survived, 2 refused by the compiler; boundary constants 7 killed, 3 survived.

Which tests do the work [Measured, `mutants/mutants-s21-catalog-interim.tsv`]: "S21-R2: every committed row, counted: 8,095 flagged, 7,987 without the LOW badge, 108 with the HIGH badge" fails on 23 of the 33 killed mutants. The parity test against the MCP and the count test of the support module each fail on 11. Six of the 33 are killed by exactly one test (B01, B08, B09, R01, R10, R19).

Notes on four lines of the table:

- R02 and R04 are refused by the compiler (TS2367: once the first condition has returned, the status can no longer be `low_departure_c3`, so the comparison two lines below is "unintentional"). That is the compiler doing a test's work. R02b and R04b make the same change with a cast; the tests kill both.
- B08 and B09 are killed by the test file failing as a whole, not by a named test: the test file compiles the module under `--strict` before any test starts, and that compile refuses both mutants (TS2345: a `string | null` passed where a `string` is needed; `mutants/b08-file-failure.txt`). The project's own typecheck is not strict and lets them through. So they are killed by the test file, but by its compile step, not by an assertion. On the committed cache the two conditions never differ: 1 body has no date and no flight time, 0 bodies have only one of them missing (`mutants/null-date-and-flight-time.txt`). [Measured] B10, B11 and B12 fail the same compile and are also killed by named tests of the row file.
- B18: see section 8, item 1.

## 4. The four survivors

### B04. The time-scale offset (`best-window-support.ts` line 14)

`const TDB_MINUS_UTC_SECONDS = 69.184;` set to `0`. All 22 tests pass. [Measured]

Why nothing sees it: the offset moves a departure by 69 s. A verdict changes only when a flight's arrival lies within 69 s of the body's encounter time. On the committed cache (departures at UTC midnight, flight times in whole days) no body is that close: with the mutant, the parity test against the MCP and both count tests still pass over all 41,906 bodies. [Measured] So the mutant is harmless on today's data, and would stay harmless on almost any grid. [Likely: a random arrival lands within 69 s of an encounter with probability about 0.0008 per day of closeness.]

It is still a line that says "by the arithmetic the MCP uses" with no test holding it to that. Proposed test: a flight that ends 30 s before the encounter must pass and one that ends 30 s after it must be refused, and the MCP's own function must say the same for both. Without the offset the second flight ends 39 s before the encounter and passes, so the test fails. [Measured: kills B04, passes on the tip.]

### R17. The flag may break between its words (`row.ts` line 269)

`whiteSpace: 'nowrap'` removed from the flag's wrapper. All 22 tests pass. [Measured]

In a browser [Measured, CLOUD-RELATIVE, `layout/layout-summary.tsv`]: at a 382 px window (320 px rows) the flag breaks into two line boxes on **203 of 225** flagged rows. On the unmutated tip: 0 of 225. At 1150 px (400 px rows): 0 of 226 either way. This is the survivor with the largest visible effect. The comment above the line says "It never breaks between its two words"; nothing checked it.

Proposed test: the flag's wrapper forbids wrapping, keeps a gap before the flag, and holds the flag itself.

### R11. A flagged row is not tightened (`row.ts` line 251)

The line that gives a flagged row's second line a 1.1 line height and a 2 px top margin, switched off. All 22 tests pass (R10, the opposite mutant, is killed). [Measured]

In a browser [Measured, CLOUD-RELATIVE, `layout/layout-transitions.tsv`]: in the sweep, at 1150 px one of 226 flagged rows stops fitting its 76 px height (`2017 HU49`, 3 px over), and at 382 px one of 225 (`73P/Schwassmann-Wachmann 3`, 3 px). Of the four bodies looked up by name, `2000 SG344` stops fitting at 1150 px and `3552 Don Quixote` at 382 px, each by 3 px. At 382 px the overflow also grows on 32 rows that already did not fit, by up to 3 px (largest overflow 12 px against 9 px). The row that fails at 1150 px would fail the repository's own layout gate rule (`row.scrollHeight <= row.clientHeight + 1`), if the gate's sweep happened to render that row; the gate was not run here (section 10).

Proposed test: a flagged row's second line has a line height of at most 1.1 and a top margin of at most 2 px at the unchanged 11 px text size; a certified row keeps 4 px and sets no line height.

### R15. The flag is not the compact chip (`row.ts` line 270)

`compact: true` set to `false`: the flag's text goes from 9 px to 10 px and its padding from `1px 5px` to `2px 6px`. All 22 tests pass. [Measured]

In a browser [Measured, CLOUD-RELATIVE]: the flag is 93.4 px wide instead of 83.9 px. No row changes between fitting and not fitting at either width. At 382 px the overflow grows by 1 px on 32 rows that already overflow. This is the weakest of the four: a real change of a pixel.

Proposed test: the flag has the compact chip's size and is smaller than the HIGH C3 chip of the same row (five flagged rows with a HIGH chip are compared).

### What the three layout tests are, and are not

They assert on the rendered tree (a style value on a node), as the branch's own N2 test does, whose comment says: "tools/layout-gate measures the real widths in a browser; the rendered tree pins the rule". They hold the rule in place. They do not prove the rule is enough: a tree test passes just as well when the font is wider and the row overflows anyway (section 5). They are not source-text tests: each renders a committed body's row and reads the result.

## 5. The browser measurement

`scripts/layout-flag-rows.mjs` opens the 3D page's catalog list from a built site, sweeps the list through 60 scroll positions and measures every row it renders, at window widths 382 px (rows 320 px wide) and 1150 px (rows 400 px wide). Five builds: the base `125cdc5`, the branch tip, and the tip with R11, R15 or R17 applied (each built with `npm run build` in a throwaway clone and undone). The same rows are then compared between builds (`scripts/layout-compare.mjs`).

Controls in every run [Measured]: known-good, every unflagged row fits at 1150 px (5 of 5 runs); known-bad, a row given a 40 px line height in the page is reported as not fitting, and a flag allowed to wrap inside 30 px is reported as broken (caught at every width of every run where a flag exists); no page error. Outcome at every width: "value" (the list was there and had rows).

| Build | Window | Rows | Flagged | Flagged not fitting | Unflagged not fitting | Largest overflow, flagged | Flag broken | Flag width |
|---|---|---|---|---|---|---|---|---|
| base | 382 | 1,157 | 0 | | 80 | | | |
| tip | 382 | 1,157 | 225 | 31 | 49 | 9 px | 0 | 83.9 px |
| R11 | 382 | 1,157 | 225 | 32 | 49 | 12 px | 0 | 83.9 px |
| R15 | 382 | 1,157 | 225 | 31 | 49 | 10 px | 0 | 93.4 px |
| R17 | 382 | 1,157 | 225 | 31 | 49 | 9 px | 203 | (two lines) |
| base | 1150 | 1,166 | 0 | | 0 | | | |
| tip | 1150 | 1,166 | 226 | 0 | 0 | 0 px | 0 | 83.9 px |
| R11 | 1150 | 1,166 | 226 | 1 | 0 | 3 px | 0 | 83.9 px |
| R15 | 1150 | 1,166 | 226 | 0 | 0 | 0 px | 0 | 93.4 px |
| R17 | 1150 | 1,166 | 226 | 0 | 0 | 0 px | 0 | 83.9 px |

What the branch itself changed, on this machine's font [Measured, CLOUD-RELATIVE]:

- At 1150 px nothing: every row fits on the base and on the tip.
- At 382 px the same 80 rows do not fit before and after. No row went from fitting to not fitting. The overflow grew on 30 rows, by up to 4 px, and shrank on 1.
- At 382 px, on 31 of 225 flagged rows the flag's lower edge lies below the row's lower edge, by up to 7.5 px. The rows of `99942 Apophis` and `2000 SG344` are among them (`layout/shot-tip-99942-382-cloud.png`). The row's overflow is `visible`, so the flag is drawn, across the row's border and into the next row's space.

What the branch's own sweep says [quoted from the branch, host HUD, installed Chrome, all 41,906 rows; `tools/slice21-research/night-1224/catalog/sweep-before.json` and `sweep-after.json`]: at 382 px, 3,161 rows not fitting before and 1,661 after, none of them flagged; at 1,024 and 1,440 px none. Its screenshot of the Apophis row at 382 px shows the flag inside the row with a pixel or two to spare.

The two measurements disagree about flagged rows at 382 px, and the reason is the font. The page's font family is `system-ui, -apple-system, sans-serif` [Measured: computed style]. On HUD that is a Windows font; here it is Inter (`fc-match system-ui`), which is wider, so the chips of the Apophis row take two lines here and one there. Both measurements are right for their machine. Parked as P-WS5-3, because the width in question is a phone's and a phone has a third font. [Speculative: no phone was measured by anyone.]

## 6. The patch and its proof

`patches/ws5-01-catalog-interim-proposed-tests.patch`. Base: the branch tip `d43c813`, not `origin/main`. Two test files, both appended to (79 lines, 4 tests); no existing line is changed; no product file; no protected path.

| Proposed test | File | Kills |
|---|---|---|
| the TDB minus UTC offset decides a flight that ends within a minute of the encounter, and the MCP agrees | `tests/v2-best-window-support.test.mjs` | B04 |
| S21-R2 layout: a flagged row tightens its second line; a certified row keeps its 4px margin and sets no line height | `src/v2/app/catalog-list/row.test.mjs` | R11 |
| S21-R2 layout: the flag is the compact chip, smaller than the status chip a flagged row keeps | same | R15 |
| S21-R2 layout: the flag never breaks between its two words and keeps a gap before it | same | R17 |

- Each proposed test fails on its own mutant and on no other survivor's; all four pass on the unmutated tip. [Measured, `mutants/survivors-with-proposed-tests.tsv`]
- All 39 mutants with the patch in place: 0 survive every test. [Measured]
- Rule 7.4 asks that a test fail first. These tests are for behaviour that already exists, so on the unmutated code they pass by design (the dispatch asks for exactly that). "Fails first" is here: fails on the mutant it was written for.
- Proof in a fresh clone at the tip (`tw/ws5-proof`): `git apply --check` ok. `npm run verify` before: 175 files, 756 tests, 0 failed (the branch's own record says the same). After: 175 files, 760 tests, 0 failed. [Measured, `proof-verify-summary.txt`]

## 7. Nova's reference check

> Nova's own check, for reference: forcing the verdict in `src/v2/porkchop/best-window-support.ts` to always-false failed 8 of 20 tests.

Reproduced as B15 (`return false;` in place of line 50). 8 of the branch's tests fail: 3 of the 4 in the support test file and 5 of the 16 in the row test file; the two tests of the a11y file pass. That is 8 of 20 in the branch's two files, 8 of 22 over the three files run here. [Measured] The branch's own `STATUS.md` says the same ("An always-pass mutant fails 8 tests, parity and both count tests among them").

## 8. What went wrong in this stream

1. **A test run that did not end.** In the first run, mutant B18's test process sat at full CPU for 16 minutes after its tests had failed. It did not react to SIGTERM, neither mine nor the harness's own ten-minute limit, and was stopped by hand with SIGKILL. Three later runs of the same mutant ended normally: 12 s directly, 25 s in the harness, and in the final run. Not reproduced; cause not found. What is measured: under B18 the parity test prints every disagreeing designation, a failure message of 1.75 MB (`mutants/b18/`). The WS5 harness now stops a test run with SIGKILL after 300 s.
2. **A command I did not mean to run.** While diagnosing B18 I started the repository's whole test runner (`node tools/run-tests.mjs`) in the throwaway clone with the mutant applied. It was stopped by its 240 s limit. Nothing from it is used; the clone was restored and is clean.
3. **The first layout run was stopped** (2026-12-26T08:37Z, by me) after three builds, to add row-by-row output. Its files are kept in `layout/first-run-stopped/`. Its three summaries agree with the second run on every count they share.
4. **A wrong control.** The layout script's first known-good was "every unflagged row fits at every width". On the base commit, at 382 px, 80 unflagged rows do not fit on this machine. The control was restated to the widest window. The first run's files carry the old control with the value false.
5. **A wrong build step.** The first mutant list compiled the two files alone under `--strict`; that fails on the unmutated branch (a strictness the project does not use), so the control failed and nothing ran. Replaced by `npm run typecheck:v2`.

## 9. Rulings needed, and leads

Rulings:

1. Take the proposed tests? Recommended: B04, R17 and R11. R15's test holds a size whose measured effect is one pixel; it is in the patch and can be dropped.
2. P-WS5-3: must a flagged row fit at a phone's width on fonts other than the Windows one? If yes, the row height or the line count has to give, and that is a design ruling. One look at the Apophis row on a real phone would say whether there is anything to rule on.
3. For the slice end: LOCK-10 replaces the interim's badge rule (the chip follows the supported window; WS4 section 2.4). The flag itself stays ("the overall best is shown flagged"), so the three layout tests stay useful; the count test "8,095 flagged, 7,987 without the LOW badge" will need new numbers when the regenerated cache lands (WS4 measured 4,334 chips lost under LOCK-10).

Leads (not acted on):

- L1. On `origin/main`, at a 382 px window, rows overflow their 76 px height: 80 of 1,157 sampled here, 3,161 of 41,906 in the branch's own sweep on Windows. The branch says so itself ("Still there from `main`"). The repository's layout gate measures at 1150, 1400 and 1900 px only, so no gate sees it.
- L2. The parity test's failure message lists every disagreeing body. When the verdict breaks broadly that is 1.75 MB of names. A count and the first twenty would read better.
- L3. The layout gate drives installed Chrome (`channel: 'chrome'`). A machine with only Playwright's Chromium cannot run it; this one could not.

## 10. Limits

- One branch of three. Nothing is known here about the tests of `s21-ui-fixes` or `s21-mcp-021`.
- Four kinds of mutant, one change each. No mutant removes a whole statement, changes a text constant other than a label, or touches the built `docs/`. A surviving combination of two changes is possible and was not looked for.
- The layout numbers are from one machine with a wider font than the branch's and a software renderer, and from a sample: 60 scroll positions, about 1,160 of 41,906 rows, 225 of 8,095 flagged rows. Counts are for the sample. The branch's own sweep covers every row on one Windows machine.
- The repository's layout gate (G1) was not run (L3). "Would fail the gate's rule" in section 4 is the rule applied by my script, not a run of the gate.
- Verify ran on Node 22; CI pins 24.

## 11. What would change this conclusion

- "33 of 39 killed, 4 survived": `python3 scripts/make-mutants-catalog-interim.py <tw> spec.json && node scripts/mutants.mjs <tw> spec.json --out t.tsv` on a clone of the tip. A different count on the same tip means the tests or the mutant list changed. A mutant kind not in the list (section 10) could add survivors.
- "B04 changes no verdict today": it stops being true when any body's best-window arrival is within 69.184 s of its encounter. The proposed test makes that case explicit; on a regenerated cache, the parity test with `TDB_MINUS_UTC_SECONDS = 0` would then fail on that body.
- "R17 breaks the flag on 203 of 225 rows at 382 px" and the other pixel numbers: `XMAS_PW_DIR=<playwright> node scripts/layout-flag-rows.mjs <built docs> <label> --out f.json` on another machine. A narrower font will give smaller counts; the direction (R17 breaks flags where rows are 320 px wide, R11 costs up to 3 px, R15 one) should hold. If R17 breaks no flag on the laptop at 382 px, the test for it protects less than stated here.
- "Flagged rows overflow at 382 px" (P-WS5-3): false on the branch's Windows machine by its own sweep; true here. It becomes a product finding only if a phone shows it.

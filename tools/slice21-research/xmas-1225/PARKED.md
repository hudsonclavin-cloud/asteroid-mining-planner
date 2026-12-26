# Parked items, run xmas-1225 (S21-XMAS-BURN-2026-12-25-A)

One entry per parked item: what it is, the measured condition that parked it, both texts when the dispatch and the repository disagree, and what would unpark it. Nothing here was guessed around.

The condition behind most entries, measured once in Phase 0 on 2026-12-25 (command output in `CHECKPOINT.md`):

```
git ls-remote --heads origin s21-ui-fixes s21-mcp-021 research/s21-night-1224 s21-catalog-interim
d43c81389d06f6cf418715d6342211eea9be6264  refs/heads/s21-catalog-interim
```

Only `s21-catalog-interim` exists on the remote. `s21-ui-fixes`, `s21-mcp-021` and `research/s21-night-1224` have no remote ref, and the cloud container has no bundle of them (tripwire a: an input is absent).

## WS1

### P-WS1-1. Loose end L1 (the selected mark at the 10 px floor, three phase angles, three treatments)

- What: screenshots of the selected mark as built, unlit at the floor size only, and with an outline ring, at three phase angles.
- Condition: the dispatch places L1 on the branch ("each needs `s21-ui-fixes`, park if ABSENT"). Branch ABSENT. Whether main has any part of the mark was not examined: the three treatments are changes to the branch's code.
- Unpark: `s21-ui-fixes` pushed to the remote or handed over as a bundle; then `git fetch origin s21-ui-fixes` and a throwaway clone of its tip.

### P-WS1-2. Loose end L2 (legacy page: leftover bottom edge of the old "v2 simulator" link; what the banner fix moved)

- What: element positions at 382, 1024 and 1440 px before and after the banner fix.
- Condition: the banner fix is a commit of `s21-ui-fixes`. Branch ABSENT, so there is no "after" to measure.
- Unpark: as P-WS1-1.

### P-WS1-3. Loose end L3 (Apophis outlier in the orbit-line check: day 137.5, 0.1 AU, detector 13.8 px against geometric 0.24 px)

- What: reproduce the outlier and explain it with a control; verdict detector artifact or real.
- Condition: the check and the orbit-line change it tests are on `s21-ui-fixes` and in the Night B evidence under `research/s21-night-1224`. Both ABSENT. Main's orbit lines are the older fixed batch, so a reproduction on main would test a different renderer.
- Unpark: both branches reachable (remote or bundle).

### P-WS1-4. "The three UI-R1 tests of `tests/v2-runtime-live-propagation.test.mjs` still pass" (WS1 step 5)

- What: run that test file against each prototype.
- Condition: `git cat-file -e origin/main:tests/v2-runtime-live-propagation.test.mjs` fails (the file is on `s21-ui-fixes` only).
- Done instead, and labelled as a stand-in: the 2026-12-19 UI-R1 test (`tools/slice21-research/longrun-1219/WS3/data/ui-r1.test.mjs.txt`) run in the clone that carries the exact patch files on the UI-R1 reconstruction (3 of 3 pass, `WS1/data/tests/ui-r1-standin-on-final-uir1.txt`). It tests the function that decides what to send, which the patch set does not change, so it could not have failed; see `WS1/REPORT.md` section 6.
- Unpark: `s21-ui-fixes` reachable; then `node --test tests/v2-runtime-live-propagation.test.mjs` in a clone of its tip with the WS1 patch set applied.

### P-WS1-5. The known-bad case is a reconstruction, not the branch

- What: every "unfixed" number in WS1 comes from main at 125cdc5 plus the 2026-12-19 UI-R1 prototype (`longrun-1219/WS3/patches/ui-r1.patch`, re-anchored because its first hunk no longer applies). The dispatch allows this when the branch is ABSENT and asks that it be said.
- Not measured because of it: any per-reply work that exists only on `s21-ui-fixes` (dispatch 4.2 names changes in `asteroid-orbits.ts`, `asteroid-renderer.ts`, `render/index.ts`). The patch set is proven to apply on main, not on the branch tip.
- Unpark: `s21-ui-fixes` reachable; then `git apply --check` of `WS1/patches/*.patch` on its tip and one `laptop-confirm.mjs` run there.

## WS2

### P-WS2-1. Uranus and Neptune in the product (LOCK-6: "all ten bodies to 2060-12-31")

- What: wiring the Uranus and Neptune series into the loader prototype and the pages.
- Dispatch text: "all ten bodies to 2060-12-31".
- Repository text: `src/v2/core/constants/bodies.ts` `BodyId` has 21 bodies (Sun, Mercury, Venus, Earth, Moon, Mars, Phobos, Deimos, Jupiter, Io, Europa, Ganymede, Callisto, Saturn, Titan, Rhea, Iapetus, Tethys, Dione, Mimas, Enceladus) and no Uranus or Neptune; the two words appear in product code only in `src/v2/render/atmosphere.ts`. `ingestHorizonsTarget` takes a `BodyId`, so a series for either cannot be loaded without new entries in a protected path (`src/v2/core/*`: radius, colour, cadence, error bar, invariant id).
- Done instead: both bodies were pulled, checked against midpoints (pass, worst 0.386 km for Uranus) and chunked like the other eight; their files are committed as research data (`WS2/data/grid-chunks/uranus-*.bin`, `neptune-*.bin`). The product patch set ships chunks for the Sun, Venus, Earth and Mars only.
- Needs a ruling (tripwire d): are Uranus and Neptune to become product bodies (which needs constants and bars in `src/v2/core/constants/bodies.ts`), or are they data kept for later.
- Unpark: the ruling; then `node tools/ephemeris-chunks/build-chunks.mjs` in a clone with the two bodies added to its list.

### P-WS2-2. The 3D page's time control clamps (LOCK-8: "it refuses dates outside the data and never clamps them")

- What: changing the 3D page so that a time outside the data is refused.
- Repository text: `src/v2/app/solar-system/runtime.ts:1967` (`scrubTime`) and `:2343` (LIVE) clamp the time into the data's range, and `src/v2/app/solar-system/ephemeris-status.ts:83-88` says so on the page ("NOT LIVE · clamped to ${end} TDB", "Positions are shown for ${end}, not now.").
- Dispatch text: LOCK-8 is written for "the date-range control" of the porkchop page; WS2 step 5 says "a date outside loaded data refused, never clamped (LOCK-6, LOCK-8)".
- Done: the loader prototype refuses (it throws a typed refusal before any fetch, and the series it returns refuses a time outside itself; tests and mutants in `WS2/patches/0002`, `0004`). The 3D page's own scrub and LIVE clamp were not changed: the page discloses the clamp today, and removing a disclosed behaviour is a design decision.
- Needs a ruling (tripwire d): does "never clamps" cover the 3D page's scrub and LIVE, or only the porkchop date-range control.
- Unpark: the ruling.

### P-WS2-3. The 3D page does not gain a single day from ten bodies to 2060

- What: "Each page fetches only the bodies and years it draws" for the 3D page.
- Measured condition: the 3D page's time range is the intersection of all 21 series (`runtime.ts:902-907`), and 13 of them are moons that are outside LOCK-6's ten bodies and exist only as 150-day rolling files (2026-12-15 to 2027-05-14 TDB). With the ten bodies to 2060 and the moons unchanged, the page's range stays 150 days.
- Size of the alternative, computed from `BODY_CADENCE_SECONDS` (`src/v2/core/constants/bodies.ts:163-185`): the 13 moons from 2026-01-01 to 2060-12-31 at today's cadences are 2,569,396 records, 123.3 MB as raw Float64, against 10.4 MB for the ten bodies. Not pulled: no ruling asks for it, and it is at least 455 JPL requests (13 moons x 35 years, if Horizons accepts a year of a 30-minute body in one request, which was not tried).
- Needs a ruling (tripwire d): moons to 2060 as well, moons drawn only inside a short window with planets alone outside it, or the 3D page keeps its rolling window.
- Unpark: the ruling.

### P-WS2-4. Whether the host compresses `.bin` chunk files

- What: the bytes a visitor downloads for a binary chunk on the live site.
- Condition: the live site is `*.github.io`, which this run may not touch (dispatch 7.6, 7.7 and the refused-host rule). The size table therefore gives raw, gzip and brotli bytes side by side and does not say which one a visitor gets.
- Why it matters: [Likely] GitHub Pages compresses `.json` and `.js` and does not compress `application/octet-stream`. If so, an Earth chunk set costs a visitor its raw 613,904 bytes, not its gzip 432,509, while the same data as JSON would cost its gzip 736,065: binary still wins, by less.
- Unpark, on Hudson's laptop after any `.bin` file is on the site (the star catalog `assets/star-catalog-tycho2-mag75-*.bin` is one today): `curl -sI -H "Accept-Encoding: br, gzip" <url of the .bin> | findstr /i "content-encoding content-length"`. No `content-encoding` line means the raw column applies.

## WS3

### P-WS3-1. LOCK-9's "plus or minus 12.9 d" against the page's own half step (tripwire b: two texts disagree)

- What: the number the LOCK-9 line states on the default grid.
- Dispatch text (LOCK-9, R-3): "every "lowest C3" on the planner, Compare and the MCP states the departure step and that the date is accurate only to half a step (plus or minus 12.9 d on the default grid)."
- Measured: the default grid is 2026-01-01 to 2040-01-01 over 200 columns, so its step is 5,113 / 199 = 25.693 d and half of it is 12.847 d. The prototype's line on the default page reads `[[COPY-LOCK9-01]] step=25.693 d half=12.847 d` (`WS3/default-page-15-bodies-prototype-added-lines.tsv`, 84 of 84 states with a grid). To one decimal 12.847 prints as 12.8; 12.9 is what rounding up gives (and also half of the rounded step, 25.7 / 2 = 12.85, rounded again).
- Why it matters: the line is an accuracy statement. Rounding to nearest understates it by 0.047 d; a test that pins "12.9" would fail against a formatter that rounds to nearest.
- Not guessed around: the prototype prints three decimals as a placeholder and its test checks the two numbers, not a wording.
- Unpark: a ruling on the rounding (up, nearest, or more decimals), together with B12 (decimals of the step and of the C3 beside it). Check after any change: `node --test tests/v2-lowest-c3-accuracy.test.mjs` in a clone with patch 0003.

### P-WS3-2. "The default URL byte-identical" once a control exists (tripwire d: needs a ruling)

- What: the criterion for the default page.
- Dispatch text (LOCK-8): "`from`/`to` in the URL; the default URL byte-identical." The brief: "with no `from`/`to` the page is byte-for-byte today's page".
- Measured: the control is on the default page too, so the page's text gains three token lines (two input labels and the button), and patch 0003 adds the LOCK-9 line. Nothing else differs: 85 page states and 7 pages, 0 lines removed, every number and every canvas identical (`WS3/default-page-15-bodies-prototype.tsv`, `WS3/default-page-seven-prototype.tsv`). The page's HTML bytes are not identical and cannot be.
- Unpark: a ruling that "identical" means: no existing line removed or changed, numbers and plot pixels identical, added text limited to the listed tokens. The command that checks exactly that: `node WS3/scripts/default-page.mjs <base.json> <prototype.json> <prefix> --control <known-bad.json>`.

### P-WS3-3. LOCK-9 on Compare (tripwire d)

- What: LOCK-9 names three surfaces. WS3 prototypes the porkchop page; WS4 step 2 drafts the MCP fields; Compare is in neither.
- Measured: Compare's lowest C3 comes from its own grid, 731 by 100 cells with a 7.0 d step and one transfer family (inventory rows R19, R20; carried item B3), so its half step is 3.5 d and not 12.847 d. LOCK-1 keeps Compare ranges out of this slice, and a LOCK-9 line on Compare is new wording.
- Unpark: a copy token for Compare's lowest-C3 line and a ruling on whether B3 (two different lowest C3 for one body) is stated beside it. WS4 step 4 lists the strings.

### P-WS3-4. The default page's return leg once Earth data reaches 2060 (tripwire d)

- What: whether the default URL may show different return-leg numbers when the porkchop page is given Earth data past 2040-12-31.
- Dispatch texts: LOCK-6 "all ten bodies to 2060-12-31. A cell whose arrival falls past the data is refused and counted." LOCK-7 "Each page fetches only the bodies and years it draws; the porkchop page fetches Earth only." LOCK-8 "the default URL byte-identical."
- Measured (`WS3/default-page-15-bodies-2060.tsv`): on a build where the porkchop page loads Earth to 2060, the default URL is identical to the base on load (15 of 15 bodies) and with a pin in column 0 or 37 (28 of 28), and different with a pin in column 100, 163 or 199 (42 of 42). The plot is identical in all 85 states. The paired return leg changes because returns that arrive after 2040-12-31 stop being refused. WS2's loader patch set alone keeps the page on the 2040 span and is identical in 85 of 85 (`WS3/default-page-15-bodies-ws2-loader.tsv`).
- Why it matters: the three locks cannot all hold as written for the return leg. Either the return leg uses the longer data (the default page's numbers behind late pins change, in the reader's favour) or the default page keeps a 2040-12-31 return horizon.
- Unpark: a ruling on which Earth years the return leg may use on the default URL. Check: `XMAS_PW_DIR=<pw> node WS3/scripts/default-pages-read.mjs <built clone> WS3/scripts/sweep-plan.json <out.json>` on the base and on the build, then `default-page.mjs`.

### P-WS3-5. Browsers other than Chromium (tripwire a: an input is absent)

- What: how the two date inputs render and behave in Safari, Firefox and on touch screens.
- Condition: this host has one browser, Chromium 159.0.8154.112 with a software renderer. A date input is drawn by the browser: its width, its picker and what it does with a typed invalid date differ between engines.
- Measured here only: fit, overlap and cut text at 382, 1024 and 1440 px in Chromium (`WS3/layout/layout.tsv`).
- Unpark, on Hudson's laptop with the three WS3 patches applied in a throwaway clone and built: `XMAS_PW_DIR=<playwright folder> node WS3/scripts/layout.mjs <built prototype> <built base> <out folder>` after changing `chromium` to `webkit` and to `firefox` on the script's launch line, and one look at a real phone.

### P-WS3-6. The catalog footer's "the porkchop grid ends 2040-01-01" (tripwire d, LOCK-15: no wording in this run)

- What: `src/v2/app/catalog-list/honesty-disclosure.ts:30-35` prints "Patched-conic screen — cached departures through 2040-12-31; the porkchop grid ends 2040-01-01." (pinned by `tests/v2-derived-span-labels.test.mjs:58-60`).
- Measured: once the span is page state the second half is true of the default range only; the control accepts departures to 2040-12-30 today and to 2060-12-30 with WS2's data (`WS3/bounds-demo.tsv`).
- Unpark: wording for token `[[COPY-WS3-12]]` (not written, not in the patches) and the change of the pinning test with it.

## WS4

### P-WS4-1. "`minC3` within 1e-12 relative" by the product's grid kernel (tripwire f: two routes disagree beyond the stated tolerance)

- What: the dispatch expects the second route to give displayed values exact and `minC3` within 1e-12 relative.
- Condition (measured, 508 bodies, `WS4/regen/route2-summary.tsv`): a separately written loop over the generator's primitives agrees within 8.2e-16 on 508 of 508. The product's grid kernel (`src/v2/porkchop/grid-compute.ts`) gives displayed values exact on 508 of 508 and `minC3` beyond 1e-12 on 439 (p50 7.0e-12, p95 8.7e-11, max 1.2e-9 relative; max 9.0e-9 km²/s²).
- Cause, measured: the kernel takes each departure time through a Julian date; a double holds a Julian date near 2,464,000 to about 4e-5 s, and the departure moves by 1.4e-5 s. The separate loop with that one change reproduces the kernel's numbers bit for bit on 1,016 of 1,016 values (`WS4/regen/route2-primitives-jd-500.json`, key `againstRoute`). The kernel's own Lambert routine is not the cause: swapped for the generator's, every value stays bit-equal.
- Why it matters: nothing a user sees changes (six decimals). A bit-for-bit comparison of a planner grid against the cache can never match.
- Unpark: Hudson or Nova accepts the measured cause and states the tolerance per route (the kernel route passes at 1e-8 relative), or asks for the kernel's time arithmetic to be changed, which is product code outside this run. Command: `node route2.mjs primitives-jd <base clone> <cache> 500 20261226 <out.json> <out.tsv> --against <kernel route json>`.

### P-WS4-2. The two workflow files never ran (tripwire a: the environment cannot run them)

- What: `.github/workflows/refresh-rolling-sky.yml` and `rolling-coverage.yml` of patch `ws4-03`.
- Condition: a research run cannot push a branch or start a workflow. The script the monthly job runs, the commit lines of its last step, verify, the golden check and the coverage check were all run locally (`WS4/refresh/`); `git push` and `gh pr create` were not.
- Unverified, exactly: the ten lines of `WS4/REPORT.md` section 4 ("What stays unverified, exactly"), first among them whether a person closing and reopening the bot's pull request starts CI.
- Unpark: one `workflow_dispatch` run of each file after they land, and one close-and-reopen of the first bot pull request.

### P-WS4-3. LOCK-12 "opens a PR and never pushes" (tripwire b: the text contradicts what the action needs)

- Text 1 (LOCK-12 and S21-R6a): "regenerates the rolling window, runs verify and the golden check inside the job, opens a PR and never pushes".
- Text 2 (what GitHub needs): a pull request compares two branches of the remote; the job's commit has to be pushed to a branch before `gh pr create` can name it.
- The draft: pushes exactly one new branch per run, `bot/rolling-sky-<window start>`, never `main`, never a force push; `permissions: contents: write` as S21-R6a itself lists.
- Unpark: a ruling that "never pushes" means "never pushes to `main`", or another way to open the pull request.

### P-WS4-4. The refresh job fails its own verify on rolled data (tripwire d: needs a ruling)

- What: `tests/v2-ephemeris-hud.test.mjs` names the rolling window's dates as literals in seven places; every past roll edited it by hand.
- Condition (measured): on the tree the job produces, `npm run verify` fails in that one file (`WS4/REPORT.md` section 4, `WS4/data/proof-verify-summary.txt`).
- Three ways out: patch `ws4-04` (the test reads the window from the provenance record; it changes an existing test, so it is not applied by default); the job rewrites the literals each month; the job opens its pull request with verify red.
- Unpark: Hudson or Nova picks one.

### P-WS4-5. `s21-mcp-021` was not on the remote (tripwire a: an input is absent)

- What: LOCK-13's prototype was to be made on `s21-mcp-021` "if fetched, otherwise on main (stated)".
- Condition: the branch was absent at Phase 0. The MCP 0.3.0 patch is on `125cdc5`.
- Consequence: the 0.2.1 changes are not under it; in particular the null-DLA fix (WS2-R13 of the 2026-12-19 run) is not in this patch, and the patch may not apply cleanly on top of 0.2.1 where both touch `mcp/src/tools/catalog-shared.ts` or `porkchop-scan.ts`.
- Unpark: fetch the branch, `git apply --check WS4/patches/ws4-02-mcp-0.3.0-added-fields.patch` on its tip, then `node WS4/scripts/mcp-answers.mjs` on both and `diff-answers.mjs`.

## WS5

### P-WS5-1. Mutation survey of `s21-ui-fixes` (tripwire a: an input is absent)

- What: WS5 asks for one table per fetched branch of `s21-ui-fixes`, `s21-catalog-interim` and `s21-mcp-021`.
- Condition: `s21-ui-fixes` has no remote ref (Phase 0, the `git ls-remote` output at the top of this file) and no bundle is on this host. ABSENT.
- Unpark: the branch pushed or handed over as a bundle; then `python3 WS5/scripts/make-mutants-catalog-interim.py` is the model for its mutant list (one mutant per comparison, boolean condition, boundary constant and early return in each changed source hunk against `125cdc5`), and `node WS5/scripts/mutants.mjs <clone> <spec>` runs it.

### P-WS5-2. Mutation survey of `s21-mcp-021` (tripwire a: an input is absent)

- What: the same, for the MCP 0.2.1 branch.
- Condition: `s21-mcp-021` has no remote ref and no bundle is on this host. ABSENT. The branch `s21-catalog-interim` names it in its `STATUS.md` ("MCP 0.2.1, three of four parts done, not published"), so it exists somewhere this run cannot reach.
- Unpark: as P-WS5-1. The MCP's tests are compiled, so its spec needs `build` and `testCwd` (see `WS4/scripts/mutants-mcp.json` for the form).

### P-WS5-3. Whether a flagged catalog row fits its 76 px height at a 382 px window (tripwire f: two routes disagree)

- What: the branch's own record says of its layout sweep "no flagged row overflows" at 382, 1024 and 1440 px. This run's browser, on the same build and the same rule (`row.scrollHeight <= row.clientHeight + 1`), finds 31 of 225 sampled flagged rows not fitting at 382 px, by up to 9 px, with the flag's lower edge up to 7.5 px below the row's lower edge. At 1150 px both agree: every row fits.
- Both texts. Branch `STATUS.md` (host HUD, installed Chrome, 2026-12-24): "Every row measured in headless Chrome at 382, 1024 and 1440 px (`tools/slice21-research/night-1224/catalog/`): no flagged row overflows. G1 passed 45/45. Still there from `main`: at 382 px, 1,661 unflagged rows with long names overflow the fixed 76 px row height." This run (`WS5/layout/layout-summary.tsv`, host vm, Chromium 159, 2026-12-26): tip, 382 px, 225 flagged rows measured, 31 not fitting.
- Condition: the page's font is `system-ui, -apple-system, sans-serif`, so each machine draws the rows with its own font. On this machine that is Inter (`fc-match system-ui`), which is wider than the Windows font of the branch's sweep: here the chips of the Apophis row take two lines where the branch's screenshot shows one. The two measurements are both right for their font. Neither is a phone: 382 px is a phone width, and a phone brings its own system font. CLOUD-RELATIVE.
- What is not known: whether the rows fit on an iPhone or an Android phone. Nothing in this run or on the branch measures that.
- Unpark: `node WS5/scripts/layout-flag-rows.mjs <built docs> tip --out <file> --widths 382` on the laptop and, better, the branch's own `sweep.mjs` in a browser set to a phone's font; or one look at the Apophis row on a real phone. Whether a wider font must fit is Hudson's ruling (item 2 of the WS5 report).

## WS6

### P-WS6-1. The 198-body truth set (tripwire a: an input is absent)

- What: the ladder on the 198 sampled bodies of 2026-12-24. It is the one measurement that would settle the full-catalog question.
- Condition: `research/s21-night-1224` is not on the remote and no bundle of it is on this host. ABSENT. The number quoted from it (195 of 198 within 100,000 km) was not checked here.
- Unpark: fetch the branch, point `loadTruth` in `scripts/lib.mjs` at its truth file (same record form), run `scripts/ladder.mjs`. No new JPL request.

### P-WS6-2. Non-gravitational terms for the comets and Apophis (tripwire a)

- What: rung 5 for 12P, 3D, 323P, and the same term for Apophis.
- Condition: neither the truth fixture nor `nea-catalog-slice9.json` stores A1, A2, A3 or the model. Getting them is one JPL request per body, which LOCK-14 rules out in this run.
- Unpark: a ruling that allows four requests (one per body); the force term is already in `scripts/lib.mjs` (`nongrav`, inverse-square form only; comets need JPL's own distance law).

### P-WS6-3. Three of JPL's 16 large asteroids have no stored state (tripwire a)

- What: 65 Cybele, 87 Sylvia, 107 Camilla in rung 4.
- Condition: their masses are in the stored kernel, their states are in no repository file. They are 3.7% of the 16 masses' sum.
- Unpark: three states from JPL, if a ruling wants them. [Likely] no body here changes class because of them.

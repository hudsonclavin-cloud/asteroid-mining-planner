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

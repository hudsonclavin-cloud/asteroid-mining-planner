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

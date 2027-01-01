# S21 mutants-1230 run log

COPY-VERSION: S21-MUTANTS-REST-2026-12-30-B (dispatch `S21_MUTANTS_REST_2026-12-30B.md`, "Reviewed by Nova: 2026-12-30").
One worker (Claude Sonnet 5.6), host HUD, Windows 11 Home 10.0.26300. Times are UTC unless marked.

## Phase 0

- Canonical tree: `origin` is the project repository; `git fetch origin`; `origin/main` = `7d844e3` (PR #70).
  `git diff --stat eba8f36 origin/main -- <the two files>` is empty, so `origin/main` is used.
- STATUS.md match rule (AGENTS §2): `7d844e3` is a merge whose first parent is `eba8f36` (first row) and whose second parent
  `da6f10a` is a `docs(status):` commit on `s21-lock`. Holds under (iii).
- Worktree `C:\Users\hudso\aster-mutants-1230`, branch `research/s21-mutants-1230` from `origin/main`; neither existed before.
  Toplevel is that folder; `git status --porcelain` empty; `npm ci --include=dev` done; `core.hooksPath` = `.githooks`.
- `node -v` = v26.7.0. 16 logical cores. Free memory 11.3 GB of 31.4 GB (floor: 10 GB).
- Both input files have the dispatch's sha256 (computed in Node). Copies are in this folder.
- Power: on AC; the active scheme never sleeps on AC, so no keep-awake process was started.
  `CLAUDE_CODE_DISABLE_BG_SHELL_PRESSURE_REAP` is not set in this session.

## Steps 1 and 3

- Clones `%TEMP%\mut1230\c0` and `c1`: `git clone --no-hardlinks` of the worktree at `7d844e3`, `origin` removed,
  `npm ci --include=dev`, `npm --prefix mcp ci`, marker `.lr3-throwaway-copy`. `git status --porcelain`: only the marker.
- `prepare.mjs`: `order-1230.json` (143 ids, `return-leg-panel.ts` first) and the two control files.
- All 143 pass the runner's own source comparison, and every stored line matches. **One is cut:** `porkchop-view.ts#742`
  (argument swap, line 1384) spans 5,453 characters; the runner's `enumerate` keeps 200 characters of `original` and
  `replacement`, so `run` would splice a truncated replacement into the file. See the step 7 section.

## Step 2: baselines

Run through `guarded.mjs` (the QUIET / IDLE order of `laptop-turns.mjs`), both clones at once.

- Started 05:30:49, done 06:34:00 (63 min). **181 of 181 test files pass unmutated in both clones**; no rerun was needed.
  181 is the dispatch's count. Total test time 3,782 s (c0) and 3,781 s (c1).
- A QUIET request (stamped 05:53:04) arrived while the baselines ran. A baseline is not paused; the other worker had to
  wait until 06:34:00, about 41 minutes.

## Step 4: controls (clone c0, one after the other, through `guarded.mjs`)

- Waited for the other worker's quiet turn (06:34:33 to 06:44:18).
- Positive: `porkchop-view.ts#185` **killed** by `tests/v2-porkchop-honesty.test.mjs` (`killKind` test, 15 s). Still at its
  stored place (line 323); it did not have to be moved. `control-positive.ndjson`.
- Identity (same mutant, replacement equal to original): **survived** all 9 test files that execute the function (688 s).
  `control-identity.ndjson`.
- c0 afterwards: only the marker.
- A surviving mutant of `porkchop-view.ts` can therefore take over 11 minutes. The runner looks at `--max-seconds` between
  mutants only, so a slice (and the other worker's wait) can run well past ten minutes.

## Step 5: run

Started 06:56 with the dispatch's command (`--out` this folder; the input is this folder's copy, same sha256).
`full-742.mjs` built the full-length `#742` meanwhile (no test run): the runner's 200 characters are the start of the 5,453.

| time (UTC) | done / 143 | outcomes | notes |
|---|---|---|---|
| 07:12 | 0 | none | waiting since 06:56: a quiet turn is on (requested 06:48) |
| 07:28 | 0 | none | still waiting on the quiet turn requested 06:48 (40 min) |
| 07:44 | 10 | killed 9, survived 1 | quiet turn over 07:29; first slice 07:29 to 07:41 (both time-box); quiet again (requested 07:34) |
| 07:59 | 10 | killed 9, survived 1 | waiting: quiet turn requested 07:34 (25 min) |
| 08:15 | 10 | killed 9, survived 1 | waiting: quiet turn requested 07:34 (40 min) |
| 08:31 | 25 | killed 23, survived 2 | quiet turn over 08:17; slice 08:17 to 08:30 (both time-box); next slice running |
| 08:47 | 33 | killed 29, survived 4 | slice 08:30 to 08:43 (both time-box); running |
| 09:03 | 41 | killed 36, survived 5 | slice 08:43 to 08:54; next slice running (52 result lines so far) |
| 09:19 | 54 | killed 47, survived 7 | slice 08:54 to 09:10; next slice running (59 result lines) |
| 09:35 | 71 | killed 61, survived 10 | slices 09:10 to 09:22 and 09:22 to 09:32; running |
| 09:51 | 81 | killed 70, survived 11 | slice 09:32 to 09:44; running (86 result lines) |
| 10:07 | 93 | killed 81, survived 12 | slice 09:44 to 09:57; running (96 result lines) |
| 10:23 | 98 | killed 83, survived 15 | slice 09:57 to 10:13 (survivors are slow); running (107 result lines) |
| 10:39 | 109 | killed 92, survived 16, timeout 1 | slice 10:13 to 10:28; running (113 result lines) |
| 10:55 | 114 | killed 95, survived 18, timeout 1 | slice 10:28 to 10:39; running (125 result lines) |
| 11:11 | 126 | killed 105, survived 20, timeout 1 | slice 10:39 to 11:01; running (128 result lines) |
| 11:27 | 130 | killed 107, survived 22, timeout 1 | slice 11:01 to 11:15; running (132 result lines) |
| 11:40 | 143 | killed 116, survived 26, timeout 1 | DONE (turn script exit 0); no clone ever needed restoring |

The other worker's quiet turns held the run 06:56 to 07:29 and 07:41 to 08:17; no other wait is in `slices.log`.

## Steps 7 and 8

- Timeout rerun alone in c0 (11:40 to 11:43): `porkchop-view.ts#376` timed out again. `timeouts-rerun.ndjson`.
- Extra, not asked: `#742` with its full replacement (`full-742.ndjson`): killed by a test. The 143-mutant results are unchanged.
- c0 and c1 afterwards: only the marker.
- `make-summary.mjs` wrote the tables and `survivors-1230.csv`; `SUMMARY.md` is the hand-written part followed by the tables.

# S21 mutants-1210 run log

COPY-VERSION: S21-MUTANTS-NIGHT-2026-12-10-A (dispatch `S21_MUTANTS_NIGHT_2026-12-10.md`, "Reviewed by Nova: 2026-12-10"). LEADS-grade.
Times are EST (UTC-5).

## Phase 0 (01:10–01:20, 2026-12-10)

- `git fetch origin` in `C:\Users\hudso\asteroid-mining-planner`: `origin/main` = `1ab8a4f` (PR #38). `1ab8a4f` is `origin/main`, so
  `git diff --stat 1ab8a4f origin/main -- <five files>` is empty; `git diff --stat 65aef1b origin/main -- <five files>` is also empty.
- Worktree `C:\Users\hudso\aster-mutants-1210`, branch `research/s21-mutants-1210` from `origin/main`. `pwd` = toplevel =
  `C:/Users/hudso/aster-mutants-1210`; origin = `https://github.com/hudsonclavin-cloud/asteroid-mining-planner.git`;
  `git status --porcelain` empty; `git stash list` = one entry, `stash@{0}: On main: skill drift, pre-0.5` (untouched).
  `git config core.hooksPath` = `.githooks`. `node -v` = `v26.7.0`.
- Power: AC (battery 100 %, status 2). No `pw.x`; the python processes are idle MCP servers. Kernel-Power sleep log before
  the run: last events 506 at 2026-12-09 21:20:19 and 507 at 21:47:55; nothing since. Keep-awake: process-scoped
  `SetThreadExecutionState(ES_CONTINUOUS|ES_SYSTEM_REQUIRED)` in a PowerShell process, PID 37660, started 01:15:55.
- Recorded differences:
  - This session is Claude Opus 5.5; the dispatch names Sonnet. It is not a coordinator session and starts no others.
  - STATUS.md's Git State record is `origin/main` `50272cc` (refreshed 2026-12-01); `1ab8a4f` does not match it under the
    record's own rule. The dispatch's Phase 0 (Nova-checked `1ab8a4f`) was applied, as on the 12-09 and 12-10 night runs.
  - The runner needs `--copy <clone>` on every subcommand. The dispatch's command lines omit it; it is added.

## Steps 1–4

- Clones: `git clone --no-hardlinks` of the worktree at `1ab8a4f` into `%TEMP%\mut1210\c0..c3`, remote `origin` removed
  (as on 12-09), `npm ci` rc 0 in each, marker `.lr3-throwaway-copy` written. `git status --porcelain` in each: only the marker.
- Mutant list: `run` takes one `--mutants` file; `order-tiered.json` mixes ids from both files, so they were merged.
  `mutants-all.json` = 967 (mutants-lr3) + 77 (mutants-text) = 1,044 unique ids; every id of `order-tiered.json` is in it.
- `order-1210.json`: 1,044 − 166 already run = 878 ids, in their tiered relative order, grouped: paired-return-controller 15,
  return-cell-counts 13, return-grid-export 6, porkchop-view 711, return-leg-panel 133.
- Baselines started 01:22 in all four clones at once. The runner discovers 140 test files (the dispatch expected 139).
- Baselines finished 01:52 (c1, c2 01:52:15; c0 01:52:21; c3 01:52:29): **140/140 test files pass unmutated in every clone**
  (total 2,055–2,069 s of test time per clone). `baseline-c0..3.json`; coverage scratch in `%TEMP%\mut1210\cov-c<k>`.

## Step 5: controls (clone c0, scratch `--out` in `%TEMP%\mut1210\ctl`, copied to `controls-c0.ndjson`)

- Positive: `porkchop-view.ts#185` **killed** by `tests/v2-porkchop-honesty.test.mjs` (13 s).
- New tests seen: `porkchop-view.ts#457` (12-09 SURVIVORS.md entry 1, "Non-elliptical refusal guard removed"; survivors.csv
  row: survived, 4 tests run). `tests/v2-porkchop-view-survivors.test.mjs` (PR #34) section "survivor 1: the non-elliptical
  refusal" was written for it. Now **killed** by `tests/v2-porkchop-view-survivors.test.mjs`, after
  `v2-porkchop-honesty.test.mjs` ran and passed (34 s).
- `git status --porcelain` in c0 after the controls: only the marker.

## Step 6: run

Started 01:54. Four workers, `node mutate-win.mjs run --copy %TEMP%\mut1210\c<k> --mutants mutants-all.json
--baseline baseline-c<k>.json --order order-1210.json --out results-w<k>.ndjson --worker <k> --of 4 --max-seconds 27000`
(runner: `tools/slice20-research/night-1209/w3/runner/mutate-win.mjs`, read-only). Node PIDs: w0 24428, w1 18420,
w2 34368, w3 9292. The time-box ends about 09:24 (the runner checks it between mutants, so the last mutant can run past it).

## Step 7: watch (per-worker results done, outcomes, sleep events, exits)

| time | w0 | w1 | w2 | w3 | done / 878 | outcomes | src mismatch | notes |
|---|---|---|---|---|---|---|---|---|
| 01:54 | 9 | 2 | 1 | 1 | 13 | killed 13 | 0 | alive w0,w1,w2,w3; sleep events since 01:15: 0 |

**Interruption, about 01:55.** Claude Code stopped all four worker shells, the keep-awake (PID 37660) and the watch cycle,
reporting that the system was critically low on memory. No worker node process survived; 16 mutants had been recorded
(killed 15, survived 1; source mismatch 0). Each clone was left with the in-flight mutant written into its file (the kill
skipped the runner's restore): c0 `porkchop-view.ts`, c1–c3 `paired-return-controller.ts`. Restored with
`git checkout -- src/v2` in each clone; afterwards each shows only the marker. The in-flight mutants had no result line,
so a resumed worker reruns them. At 01:55:33 free memory was 21.8 GB of 32 GB. The run is paused, waiting for Hudson.

**Resumed 12:51 (2026-12-10).** Hudson answered the pause question at about 12:50 and chose "restart 4 workers". Keep-awake
restarted (PID 39068). The four workers were restarted with the same arguments (new PIDs: w0 41332, w1 41012, w2 39356,
w3 40024). They resume and skip the 16 recorded mutants. `--max-seconds 27000` counts from the restart, so the time-box
now ends about 20:21 (daytime, not overnight). Kernel-Power events 42/506/507/107 between 01:15 and the restart: 12:49:37 507;04:37:52 506;.
Free memory is now in each watch row.

| time | w0 | w1 | w2 | w3 | done / 878 | outcomes | src mismatch | notes |
|---|---|---|---|---|---|---|---|---|
| 12:56 | 13 | 11 | 8 | 9 | 41 | killed 34, survived 6, timeout 1 | 0 | alive w0,w1,w2,w3; free 18755 MB; sleep events since 12:51: 0 |
| 13:01 | 16 | 12 | 10 | 11 | 49 | killed 38, survived 10, timeout 1 | 0 | alive w0,w1,w2,w3; free 16864 MB; sleep events since 12:51: 0 |

**Quarantine, 13:02–13:04 (Hudson's instruction, about 13:02).** Hudson asked that the results written while memory was short
(while "the other training job" was running) be moved out of the results files, so that the runner redoes them.
- The window could not be placed from this log: LOG.md records no training job, the result lines carry no wall-clock time,
  and at 13:02 no training process was visible on the Windows side (the python processes are idle uv-launched MCP servers,
  each under 10 MB). A WSL VM (`vmmemWSL`, PID 2788) was running; this session did not start it and did not inspect or stop it.
  Hudson's fallback was applied: **every line written before the 12:51 restart** was quarantined, i.e. the window is the
  first run, 01:54:02 to its interruption about 01:55 (the 01:55:33 status, taken with no worker alive, gave 12 / 2 / 1 / 1).
- The four workers (PIDs 41332, 41012, 39356, 40024) were stopped with `taskkill /T /F` at 13:02:28 so the files could be
  rewritten safely and the runner would re-read them; each clone was restored with `git checkout -- src/v2` (marker only after).
  Their in-flight mutants had no result line and are rerun.
- Moved, as the first lines of each file, to `quarantine-w<k>.ndjson` (same folder, kept):

| worker | lines before | quarantined | killed | survived | kept in results |
|---|---|---|---|---|---|
| w0 | 16 | 12 | 11 | 1 | 4 |
| w1 | 14 | 2 | 2 | 0 | 12 |
| w2 | 12 | 1 | 1 | 0 | 11 |
| w3 | 11 | 1 | 1 | 0 | 10 |
| total | 53 | 16 | 15 | 1 | 37 |

- Kept in the results files after the quarantine: 37 (killed 25, survived 11, timeout 1); 841 of 878 remain to run, including
  the 16 quarantined ids. The workers were restarted with the same arguments (`--max-seconds 27000` again counts from this restart).

| time | w0 | w1 | w2 | w3 | done / 878 | outcomes | src mismatch | notes |
|---|---|---|---|---|---|---|---|---|
| 13:03 | 4 | 12 | 11 | 10 | 37 | killed 25, survived 11, timeout 1 | 0 | restarted after the quarantine at 13:02:59; PIDs w0 18696, w1 7944, w2 38264, w3 41688; the time-box now ends about 20:33 |
| 13:03 | 12 | 14 | 12 | 11 | 49 | survived 11, killed 37, timeout 1 | 0 | alive w0,w1,w2,w3; free 18468 MB; sleep events since 12:51: 0; exit w0 rc=1 2026-12-10T13:02:26-05:00;exit w1 rc=1 2026-12-10T13:02:27-05:00;exit w2 rc=1 2026-12-10T13:02:27-05:00;exit w3 rc=1 2026-12-10T13:02:27-05:00; |
| 13:06 | 16 | 14 | 13 | 11 | 54 | survived 12, killed 41, timeout 1 | 0 | alive w0,w1,w2,w3; free 16822 MB; sleep events since 12:51: 0; exit w0 rc=1 2026-12-10T13:02:26-05:00;exit w1 rc=1 2026-12-10T13:02:27-05:00;exit w2 rc=1 2026-12-10T13:02:27-05:00;exit w3 rc=1 2026-12-10T13:02:27-05:00; |
| 13:08 | 17 | 15 | 16 | 12 | 60 | survived 16, killed 43, timeout 1 | 0 | alive w0,w1,w2,w3; free 17778 MB; sleep events since 12:51: 0 |
| 13:13 | 22 | 16 | 17 | 13 | 68 | survived 20, killed 47, timeout 1 | 0 | alive w0,w1,w2,w3; free 17182 MB; sleep events since 12:51: 0 |
| 13:13 | 22 | 16 | 17 | 13 | 68 | survived 20, killed 47, timeout 1 | 0 | alive w0,w1,w2,w3; free 17006 MB; sleep events since 12:51: 0 |
| 13:17 | 23 | 17 | 18 | 18 | 76 | survived 24, killed 51, timeout 1 | 0 | alive w0,w1,w2,w3; free 16276 MB; sleep events since 12:51: 0 |
| 13:22 | 24 | 19 | 21 | 24 | 88 | survived 31, killed 56, timeout 1 | 0 | alive w0,w1,w2,w3; free 16552 MB; sleep events since 12:51: 0 |
| 13:27 | 25 | 20 | 22 | 25 | 92 | survived 35, killed 56, timeout 1 | 0 | alive w0,w1,w2,w3; free 16246 MB; sleep events since 12:51: 0 |
| 13:32 | 28 | 21 | 23 | 26 | 98 | survived 38, killed 59, timeout 1 | 0 | alive w0,w1,w2,w3; free 17042 MB; sleep events since 12:51: 0 |
| 13:37 | 29 | 24 | 25 | 28 | 106 | survived 43, killed 62, timeout 1 | 0 | alive w0,w1,w2,w3; free 16771 MB; sleep events since 12:51: 0 |
| 13:42 | 31 | 26 | 30 | 29 | 116 | survived 48, killed 67, timeout 1 | 0 | alive w0,w1,w2,w3; free 16383 MB; sleep events since 12:51: 0 |
| 13:47 | 32 | 27 | 31 | 30 | 120 | survived 51, killed 68, timeout 1 | 0 | alive w0,w1,w2,w3; free 16916 MB; sleep events since 12:51: 0 |
| 13:52 | 32 | 28 | 33 | 34 | 127 | survived 54, killed 72, timeout 1 | 0 | alive w0,w1,w2,w3; free 15868 MB; sleep events since 12:51: 0 |
| 13:57 | 37 | 30 | 34 | 35 | 136 | survived 58, killed 77, timeout 1 | 0 | alive w0,w1,w2,w3; free 16659 MB; sleep events since 12:51: 0 |
| 14:02 | 39 | 32 | 35 | 35 | 141 | survived 60, killed 80, timeout 1 | 0 | alive w0,w1,w2,w3; free 16381 MB; sleep events since 12:51: 0 |
| 14:07 | 41 | 33 | 36 | 38 | 148 | survived 64, killed 83, timeout 1 | 0 | alive w0,w1,w2,w3; free 16170 MB; sleep events since 12:51: 0 |
| 14:12 | 42 | 35 | 38 | 39 | 154 | survived 68, killed 85, timeout 1 | 0 | alive w0,w1,w2,w3; free 16403 MB; sleep events since 12:51: 0 |
| 14:17 | 43 | 36 | 39 | 42 | 160 | survived 70, killed 89, timeout 1 | 0 | alive w0,w1,w2,w3; free 16340 MB; sleep events since 12:51: 0 |
| 14:22 | 44 | 38 | 40 | 44 | 166 | survived 74, killed 91, timeout 1 | 0 | alive w0,w1,w2,w3; free 15886 MB; sleep events since 12:51: 0 |
| 14:27 | 45 | 38 | 45 | 46 | 174 | survived 77, killed 96, timeout 1 | 0 | alive w0,w1,w2,w3; free 16075 MB; sleep events since 12:51: 0 |
| 14:32 | 46 | 42 | 49 | 50 | 187 | survived 82, killed 104, timeout 1 | 0 | alive w0,w1,w2,w3; free 16098 MB; sleep events since 12:51: 0 |
| 14:37 | 47 | 43 | 50 | 50 | 190 | survived 85, killed 104, timeout 1 | 0 | alive w0,w1,w2,w3; free 16597 MB; sleep events since 12:51: 0 |
| 14:42 | 51 | 45 | 50 | 54 | 200 | survived 88, killed 111, timeout 1 | 0 | alive w0,w1,w2,w3; free 15714 MB; sleep events since 12:51: 0 |
| 14:47 | 53 | 48 | 56 | 56 | 213 | survived 90, killed 122, timeout 1 | 0 | alive w0,w1,w2,w3; free 16728 MB; sleep events since 12:51: 0 |
| 14:52 | 57 | 50 | 57 | 57 | 221 | survived 94, killed 126, timeout 1 | 0 | alive w0,w1,w2,w3; free 16495 MB; sleep events since 12:51: 0 |
| 14:57 | 59 | 51 | 58 | 58 | 226 | survived 97, killed 128, timeout 1 | 0 | alive w0,w1,w2,w3; free 16163 MB; sleep events since 12:51: 0 |
| 15:01 | 59 | 52 | 61 | 62 | 234 | survived 101, killed 132, timeout 1 | 0 | alive w0,w1,w2,w3; free 16283 MB; sleep events since 12:51: 0 |
| 15:07 | 62 | 53 | 62 | 62 | 239 | survived 104, killed 134, timeout 1 | 0 | alive w0,w1,w2,w3; free 16668 MB; sleep events since 12:51: 0 |
| 15:11 | 63 | 58 | 64 | 63 | 248 | survived 109, killed 138, timeout 1 | 0 | alive w0,w1,w2,w3; free 16071 MB; sleep events since 12:51: 0 |
| 15:16 | 65 | 60 | 65 | 65 | 255 | survived 113, killed 141, timeout 1 | 0 | alive w0,w1,w2,w3; free 16862 MB; sleep events since 12:51: 0 |
| 15:21 | 68 | 61 | 66 | 69 | 264 | survived 116, killed 147, timeout 1 | 0 | alive w0,w1,w2,w3; free 16029 MB; sleep events since 12:51: 0 |
| 15:26 | 69 | 62 | 67 | 70 | 268 | survived 120, killed 147, timeout 1 | 0 | alive w0,w1,w2,w3; free 16421 MB; sleep events since 12:51: 0 |
| 15:31 | 70 | 63 | 68 | 72 | 273 | survived 124, killed 148, timeout 1 | 0 | alive w0,w1,w2,w3; free 16892 MB; sleep events since 12:51: 0 |
| 15:36 | 71 | 66 | 68 | 73 | 278 | survived 127, killed 150, timeout 1 | 0 | alive w0,w1,w2,w3; free 15792 MB; sleep events since 12:51: 0 |
| 15:41 | 73 | 68 | 70 | 74 | 285 | survived 131, killed 153, timeout 1 | 0 | alive w0,w1,w2,w3; free 15773 MB; sleep events since 12:51: 0 |
| 15:46 | 75 | 70 | 71 | 75 | 291 | survived 135, killed 155, timeout 1 | 0 | alive w0,w1,w2,w3; free 16194 MB; sleep events since 12:51: 0 |
| 15:51 | 76 | 71 | 73 | 75 | 295 | survived 137, killed 157, timeout 1 | 0 | alive w0,w1,w2,w3; free 16191 MB; sleep events since 12:51: 0 |
| 15:56 | 77 | 71 | 74 | 76 | 298 | survived 139, killed 158, timeout 1 | 0 | alive w0,w1,w2,w3; free 15454 MB; sleep events since 12:51: 0 |
| 16:01 | 79 | 72 | 79 | 77 | 307 | survived 143, killed 163, timeout 1 | 0 | alive w0,w1,w2,w3; free 15855 MB; sleep events since 12:51: 0 |
| 16:06 | 80 | 73 | 80 | 78 | 311 | survived 147, killed 163, timeout 1 | 0 | alive w0,w1,w2,w3; free 15066 MB; sleep events since 12:51: 0 |
| 16:11 | 82 | 75 | 81 | 83 | 321 | survived 151, killed 169, timeout 1 | 0 | alive w0,w1,w2,w3; free 15747 MB; sleep events since 12:51: 0 |
| 16:16 | 84 | 77 | 82 | 86 | 329 | survived 154, killed 173, timeout 2 | 0 | alive w0,w1,w2,w3; free 14033 MB; sleep events since 12:51: 0 |
| 16:21 | 85 | 78 | 83 | 87 | 333 | survived 158, killed 173, timeout 2 | 0 | alive w0,w1,w2,w3; free 11867 MB; sleep events since 12:51: 0 |
| 16:26 | 87 | 80 | 85 | 88 | 340 | survived 162, killed 176, timeout 2 | 0 | alive w0,w1,w2,w3; free 13672 MB; sleep events since 12:51: 0 |
| 16:31 | 88 | 82 | 86 | 89 | 345 | survived 166, killed 177, timeout 2 | 0 | alive w0,w1,w2,w3; free 15134 MB; sleep events since 12:51: 0 |
| 16:36 | 89 | 83 | 88 | 90 | 350 | survived 170, killed 178, timeout 2 | 0 | alive w0,w1,w2,w3; free 15582 MB; sleep events since 12:51: 0 |
| 16:41 | 91 | 87 | 90 | 94 | 362 | survived 174, killed 186, timeout 2 | 0 | alive w0,w1,w2,w3; free 13911 MB; sleep events since 12:51: 0 |
| 16:46 | 92 | 91 | 92 | 95 | 370 | survived 178, killed 190, timeout 2 | 0 | alive w0,w1,w2,w3; free 13339 MB; sleep events since 12:51: 0 |
| 16:51 | 93 | 96 | 97 | 97 | 383 | survived 182, killed 199, timeout 2 | 0 | alive w0,w1,w2,w3; free 12206 MB; sleep events since 12:51: 0 |
| 16:56 | 94 | 97 | 100 | 98 | 389 | survived 186, killed 201, timeout 2 | 0 | alive w0,w1,w2,w3; free 12192 MB; sleep events since 12:51: 0 |
| 17:01 | 95 | 98 | 105 | 99 | 397 | survived 190, killed 205, timeout 2 | 0 | alive w0,w1,w2,w3; free 13232 MB; sleep events since 12:51: 0 |
| 17:06 | 96 | 100 | 108 | 100 | 404 | survived 194, killed 208, timeout 2 | 0 | alive w0,w1,w2,w3; free 12668 MB; sleep events since 12:51: 0 |
| 17:11 | 97 | 101 | 109 | 101 | 408 | survived 197, killed 209, timeout 2 | 0 | alive w0,w1,w2,w3; free 12540 MB; sleep events since 12:51: 0 |
| 17:15 | 98 | 102 | 112 | 102 | 414 | survived 201, killed 211, timeout 2 | 0 | alive w0,w1,w2,w3; free 13159 MB; sleep events since 12:51: 0 |
| 17:20 | 102 | 106 | 115 | 105 | 428 | survived 206, killed 220, timeout 2 | 0 | alive w0,w1,w2,w3; free 12395 MB; sleep events since 12:51: 0 |
| 17:25 | 103 | 107 | 120 | 107 | 437 | survived 209, killed 226, timeout 2 | 0 | alive w0,w1,w2,w3; free 12785 MB; sleep events since 12:51: 0 |
| 17:30 | 106 | 108 | 121 | 111 | 446 | survived 214, killed 230, timeout 2 | 0 | alive w0,w1,w2,w3; free 12718 MB; sleep events since 12:51: 0 |
| 17:35 | 113 | 110 | 122 | 112 | 457 | survived 218, killed 237, timeout 2 | 0 | alive w0,w1,w2,w3; free 12875 MB; sleep events since 12:51: 0 |
| 17:40 | 114 | 111 | 126 | 114 | 465 | survived 222, killed 241, timeout 2 | 0 | alive w0,w1,w2,w3; free 12733 MB; sleep events since 12:51: 0 |
| 17:45 | 115 | 114 | 129 | 115 | 473 | survived 226, killed 245, timeout 2 | 0 | alive w0,w1,w2,w3; free 12185 MB; sleep events since 12:51: 0 |
| 17:50 | 119 | 115 | 130 | 120 | 484 | survived 232, killed 250, timeout 2 | 0 | alive w0,w1,w2,w3; free 12528 MB; sleep events since 12:51: 0 |
| 17:55 | 120 | 116 | 131 | 121 | 488 | survived 235, killed 251, timeout 2 | 0 | alive w0,w1,w2,w3; free 12518 MB; sleep events since 12:51: 0 |
| 18:00 | 121 | 117 | 133 | 122 | 493 | survived 239, killed 252, timeout 2 | 0 | alive w0,w1,w2,w3; free 12508 MB; sleep events since 12:51: 0 |
| 18:05 | 125 | 118 | 136 | 124 | 503 | survived 244, killed 257, timeout 2 | 0 | alive w0,w1,w2,w3; free 13134 MB; sleep events since 12:51: 0 |
| 18:10 | 126 | 119 | 138 | 126 | 509 | survived 248, killed 259, timeout 2 | 0 | alive w0,w1,w2,w3; free 13102 MB; sleep events since 12:51: 0 |
| 18:15 | 127 | 123 | 139 | 133 | 522 | survived 252, killed 268, timeout 2 | 0 | alive w0,w1,w2,w3; free 12826 MB; sleep events since 12:51: 0 |
| 18:20 | 131 | 124 | 140 | 134 | 529 | survived 256, killed 271, timeout 2 | 0 | alive w0,w1,w2,w3; free 12441 MB; sleep events since 12:51: 0 |
| 18:25 | 132 | 126 | 142 | 135 | 535 | survived 260, killed 273, timeout 2 | 0 | alive w0,w1,w2,w3; free 13027 MB; sleep events since 12:51: 0 |
| 18:30 | 133 | 129 | 144 | 136 | 542 | survived 263, killed 277, timeout 2 | 0 | alive w0,w1,w2,w3; free 12724 MB; sleep events since 12:51: 0 |
| 18:35 | 134 | 130 | 145 | 139 | 548 | survived 267, killed 279, timeout 2 | 0 | alive w0,w1,w2,w3; free 12257 MB; sleep events since 12:51: 0 |
| 18:40 | 135 | 132 | 146 | 141 | 554 | survived 270, killed 282, timeout 2 | 0 | alive w0,w1,w2,w3; free 12374 MB; sleep events since 12:51: 0 |
| 18:44 | 136 | 134 | 147 | 145 | 562 | survived 275, killed 285, timeout 2 | 0 | alive w0,w1,w2,w3; free 12403 MB; sleep events since 12:51: 0 |
| 18:49 | 139 | 136 | 150 | 146 | 571 | survived 279, killed 290, timeout 2 | 0 | alive w0,w1,w2,w3; free 12093 MB; sleep events since 12:51: 0 |
| 18:54 | 141 | 137 | 151 | 147 | 576 | survived 283, killed 291, timeout 2 | 0 | alive w0,w1,w2,w3; free 11328 MB; sleep events since 12:51: 0 |
| 18:59 | 144 | 139 | 153 | 148 | 584 | survived 287, killed 295, timeout 2 | 0 | alive w0,w1,w2,w3; free 12307 MB; sleep events since 12:51: 0 |
| 19:04 | 148 | 143 | 154 | 150 | 595 | survived 292, killed 301, timeout 2 | 0 | alive w0,w1,w2,w3; free 11714 MB; sleep events since 12:51: 0 |
| 19:09 | 149 | 144 | 155 | 155 | 603 | survived 298, killed 303, timeout 2 | 0 | alive w0,w1,w2,w3; free 12204 MB; sleep events since 12:51: 0 |
| 19:14 | 150 | 146 | 156 | 159 | 611 | survived 302, killed 307, timeout 2 | 0 | alive w0,w1,w2,w3; free 12440 MB; sleep events since 12:51: 0 |
| 19:19 | 152 | 147 | 157 | 160 | 616 | survived 306, killed 308, timeout 2 | 0 | alive w0,w1,w2,w3; free 12298 MB; sleep events since 12:51: 0 |
| 19:24 | 154 | 148 | 162 | 161 | 625 | survived 310, killed 313, timeout 2 | 0 | alive w0,w1,w2,w3; free 12378 MB; sleep events since 12:51: 0 |
| 19:29 | 156 | 149 | 163 | 162 | 630 | survived 314, killed 314, timeout 2 | 0 | alive w0,w1,w2,w3; free 12667 MB; sleep events since 12:51: 0 |
| 19:34 | 157 | 150 | 165 | 167 | 639 | survived 318, killed 319, timeout 2 | 0 | alive w0,w1,w2,w3; free 12938 MB; sleep events since 12:51: 0 |
| 19:39 | 158 | 151 | 169 | 168 | 646 | survived 323, killed 321, timeout 2 | 0 | alive w0,w1,w2,w3; free 12892 MB; sleep events since 12:51: 0 |
| 19:44 | 159 | 152 | 170 | 170 | 651 | survived 327, killed 322, timeout 2 | 0 | alive w0,w1,w2,w3; free 12700 MB; sleep events since 12:51: 0 |
| 19:49 | 160 | 153 | 172 | 171 | 656 | survived 331, killed 323, timeout 2 | 0 | alive w0,w1,w2,w3; free 12777 MB; sleep events since 12:51: 0 |
| 19:54 | 162 | 155 | 174 | 172 | 663 | survived 336, killed 325, timeout 2 | 0 | alive w0,w1,w2,w3; free 12306 MB; sleep events since 12:51: 0 |
| 19:59 | 163 | 156 | 176 | 174 | 669 | survived 340, killed 327, timeout 2 | 0 | alive w0,w1,w2,w3; free 12810 MB; sleep events since 12:51: 1 |
| 19:59 | | | | | | | | Kernel-Power 506 (entering Modern Standby) at 19:57:44 with the keep-awake (PID 39068) still alive; no 507 yet at 19:59:39; the workers were alive and recording at 19:59 |
| 20:04 | 165 | 161 | 177 | 175 | 678 | survived 345, killed 331, timeout 2 | 0 | alive w0,w1,w2,w3; free 12851 MB; sleep events since 12:51: 1 |
| 20:09 | 166 | 162 | 179 | 176 | 683 | survived 349, killed 332, timeout 2 | 0 | alive w0,w1,w2,w3; free 12796 MB; sleep events since 12:51: 1 |
| 20:14 | 169 | 164 | 180 | 180 | 693 | survived 353, killed 338, timeout 2 | 0 | alive w0,w1,w2,w3; free 13013 MB; sleep events since 12:51: 1 |
| 20:19 | 171 | 164 | 183 | 182 | 700 | survived 358, killed 340, timeout 2 | 0 | alive w0,w1,w2,w3; free 12026 MB; sleep events since 12:51: 1 |
| 20:24 | 174 | 165 | 184 | 187 | 710 | survived 363, killed 345, timeout 2 | 0 | alive w0,w1,w2,w3; free 11349 MB; sleep events since 12:51: 1 |
| 20:29 | 175 | 170 | 185 | 189 | 719 | survived 366, killed 351, timeout 2 | 0 | alive w0,w1,w2,w3; free 11752 MB; sleep events since 12:51: 1 |
| 20:34 | 176 | 171 | 186 | 192 | 725 | survived 369, killed 354, timeout 2 | 0 | alive w0,w3; free 12066 MB; sleep events since 12:51: 1; exit w1 rc=0 2026-12-10T20:33:24-05:00;exit w2 rc=0 2026-12-10T20:33:01-05:00; |
| 20:36 | 177 | 171 | 186 | 193 | 727 | survived 370, killed 355, timeout 2 | 0 | alive none; free 12898 MB; sleep events since 12:51: 1; exit w0 rc=0 2026-12-10T20:36:27-05:00;exit w1 rc=0 2026-12-10T20:33:24-05:00;exit w2 rc=0 2026-12-10T20:33:01-05:00;exit w3 rc=0 2026-12-10T20:34:52-05:00; |

## Step 8: end of the time-box (20:33–20:36)

All four workers exited `state: time-box`, rc 0: w2 20:33:01 (175 processed since 13:03), w1 20:33:24 (159), w3 20:34:52
(183), w0 20:36:27 (173). `git status --porcelain` in each clone afterwards: only the marker. Results: 727 of 878 run
(killed 355, survived 370, timeout 2, error 0); 151 not run (porkchop-view 25, return-leg-panel 126). Source mismatches: 0.
Kernel-Power events from 01:15 to 20:36: 506 at 04:37:52, 507 at 12:49:37 (the pause), 506 at 19:57:44 with no 507
logged by 20:36 (the workers kept recording through it). `SUMMARY.md`, `survivors-1210.csv` (from `make-summary.mjs`) written.

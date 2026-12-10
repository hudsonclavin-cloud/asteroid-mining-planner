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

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

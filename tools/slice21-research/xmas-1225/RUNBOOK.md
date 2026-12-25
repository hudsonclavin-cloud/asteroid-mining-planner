# Runbook, run xmas-1225

One command per script. `<store>` is a folder outside any git tree (this run: `/root/aster-xmas-1225-A`). `<tw>` is `<store>/tw`, the folder of throwaway clones made with `git clone --no-hardlinks`. Nothing here is run inside the canonical tree, and nothing here pushes.

Browser scripts need Playwright installed outside the repository and `XMAS_PW_DIR` pointing at its package folder (cloud: `/opt/node-tools/node_modules/playwright`). They serve a clone's built `docs/` on 127.0.0.1 under `/asteroid-mining-planner/` with caching off, and never open the live site.

## WS1 (`tools/slice21-research/xmas-1225/WS1/scripts/`)

| Script | One command | What it prints |
|---|---|---|
| `frames.mjs` | `XMAS_PW_DIR=<pw> node frames.mjs --clone <tw>/<clone> --label <name> --mode live --seconds 60 --out <file.json>` | Frame-time distribution, replies accepted, handler script ms, LIVE lag, renderer string. `--mode paused` or `--mode scrub`; `--delay-replies 300` emulates a slow worker pass; `--heap` adds JS heap and live WebGL buffer count; `--diag` reads the timers of an instrumented clone. |
| `batch-frames.sh` | `XMAS_PW_DIR=<pw> bash batch-frames.sh <tw> <out folder> batch-prototypes.list` | Runs `frames.mjs` once per list line, one after another, and logs each summary line. |
| `summarize-frames.mjs` | `node summarize-frames.mjs <out.tsv> <out folder>/*.json` | One table row per result file. |
| `diag-instrument.mjs` | `node diag-instrument.mjs <tw>/<clone>` | Adds `// TEMP DIAGNOSTIC` timers to that throwaway clone (then `npm run build` there). Never applied to the run branch. |
| `node-cost.mjs` | `node node-cost.mjs <tw>/<clone> --replies 240 --out <file.json>` | Second route, no browser: script ms of one applied reply with the real catalog, the idle control, and decisive checks (i) and (ii). `--diag` for the pieces on an instrumented clone. |
| `leaf-changes.mjs` | `node leaf-changes.mjs <tw>/<clone> --sets live02,live1,scrub1800 --out <file.json>` | Decisive check (iii): bodies that change leaf cell per reply, LIVE and scrub. |
| `correctness.mjs` | `node correctness.mjs <tw>/ws1-bad <tw>/<prototype clone> --out <file.json>` | Prototype against unfixed on the same inputs: drawn instances at 20 times, visible counts, 200 pick rays; known-good and two known-bad controls in the same run. Exit 2 if a control fails. |
| `l4-hyperbolic.mjs` | `node l4-hyperbolic.mjs <tw>/ws1-main` | Loose end L4: catalog bodies with e of 1 or more and what main's runtime does with them; 433 Eros as the control. |
| `mutants.mjs` | `node mutants.mjs <tw>/<patched clone> mutants-ws1.json --out <file.tsv>` | Runs the named test files unmutated (control), then once per mutant: one exact text replacement, `node --test`, restore with `git checkout`. Exit 2 if a mutant survives or does not apply. |
| `make-tables.mjs` | `node make-tables.mjs <WS1>/data <WS1>` | Writes `cost-split.tsv`, `decisive-checks.tsv`, `leaf-changes.tsv`, `correctness.tsv`, `thresholds.tsv` from the result files. |
| `frames.mjs --heap` | `XMAS_SECONDS=600 XMAS_PW_DIR=<pw> bash batch-frames.sh <tw> <out folder> batch-memory.list` | Ten minutes of LIVE per clone: JS heap after a forced collection and live WebGL buffers at start and end. `--focus-row <text>` first clicks a catalog row. |
| `laptop-confirm.mjs` | `$env:XMAS_PW_DIR="<pw>"; node laptop-confirm.mjs <built clone> --main <built clone of main>` | The laptop gate: LIVE and paused frame-time distributions in installed Chrome, the renderer string, and the numbers set against Nova's proposed thresholds (no ruling). |

How a throwaway clone is made and built (every clone in this run):

```
git clone --no-hardlinks <run clone or remote> <tw>/<name>
cd <tw>/<name> && git checkout --detach 125cdc51395ac2b161da9423b30d9b26ec13ec4a
npm ci --include=dev && npm run build
```

How the WS1 patch set is checked:

```
cd <tw>/<fresh clone at 125cdc5>
for p in 0001 0002 0003 0004; do git apply --check <run>/tools/slice21-research/xmas-1225/WS1/patches/$p-*.patch && git apply <run>/tools/slice21-research/xmas-1225/WS1/patches/$p-*.patch; done
npm run verify
```

0004 is optional: leave it out of the loop to check the set without it. On a tree that already has UI-R1, use `reference/0003-p3-on-ui-r1-port.patch` in place of `0003-*.patch`.

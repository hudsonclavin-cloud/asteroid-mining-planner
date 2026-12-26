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

## WS2 (`tools/slice21-research/xmas-1225/WS2/scripts/`)

All commands run from that folder. `<store>` is the folder outside the repository that holds raw JPL bodies, the per-body grid and the throwaway clones (`XMAS_STORE`, default `/root/aster-xmas-1225-A`). `<compiled>` is a tsc build of two product files, made by `compile-product.mjs`.

| Script | One command | What it does |
|---|---|---|
| `fetcher.mjs` | (library; used by the pull scripts) | The run's one JPL fetcher: one request at a time, at least 1.1 s apart, the LOCK-12 User-Agent, 60 s back-off and one retry, then stop. Stores each raw body (gzip), its sha256, the sha256 of the block between `$$SOE` and `$$EOE`, the URL and the UTC time; appends to `<store>/jpl/ledger.tsv`; refuses to pass 900 requests. |
| `pull-all.mjs` | `node pull-all.mjs` | 112 requests for the stored grid (10 bodies, 2026-01-01 to 2060-12-31 TDB, LOCK-5 steps) and 112 for the same span at every interval midpoint. Resumable: skips ids already ok in `pull-manifest.tsv` and `midpoint-manifest.tsv`. |
| `pull-control.mjs` | `node pull-control.mjs` | One request: Earth 2030 at the grid's own epochs, in the CSV layout (the known-good control of the midpoint check). |
| `compile-product.mjs` | `node compile-product.mjs <tw>/ws1-main <compiled> src/v2/boundary/horizons.ts src/v2/porkchop/earth-index.ts` | Builds the product's loader and lookup with the flags the repository's tests use; writes `COMPILED-FROM.json` (commit, clean or not). |
| `build-grid.mjs` | `node build-grid.mjs` | Raw responses to one grid file per body in `<store>/ws2work/grid/`; writes `grid-checks.tsv` (counts, spacing, year seams). |
| `midpoint-check.mjs` | `node midpoint-check.mjs <compiled> --out <file.json>` | Step 1. Interpolates the grid with the product's own code at every midpoint and compares with Horizons. Writes `midpoint-errors.tsv`, `-by-span.tsv`, `-by-year.tsv`. Known-good, known-bad and refusal controls in the same run. |
| `midpoint-check.mjs --committed` | `node midpoint-check.mjs <compiled> --committed ../data` | The same check from the files committed under `WS2/data` (no store, no JPL); exits 0 only if it reproduces the committed tables byte for byte. |
| `offmid-check.mjs pull` | `node offmid-check.mjs pull` | 10 requests: one year per body at 0.211 of each interval (where a cubic Hermite's velocity error peaks). |
| `offmid-check.mjs check` | `node offmid-check.mjs check <compiled> [--committed ../data]` | Position and velocity error at those points, against what the midpoint error predicts. Writes `offmid-errors.tsv`. |
| `chunk-lib.mjs` | (library) | The four encodings and the span boundaries. |
| `chunk-encodings.mjs` | `node chunk-encodings.mjs` | Step 2. 10 bodies x 4 spans x 4 encodings: bytes raw, gzip -9, brotli 11, decode time, round trip. Writes `chunk-sizes.tsv`, `chunk-totals.tsv`, `fixture-identity.tsv`. |
| `pack-data.mjs` | `node pack-data.mjs` | Writes the grid, the midpoint truth and the off-midpoint truth into `WS2/data` in the delta-shuffled encoding, with `SHA256SUMS.tsv`; decodes each file again and compares. |
| `page-requests.mjs` | `XMAS_PW_DIR=<pw> node page-requests.mjs <built clone> --out <file.json>` | Steps 3 and 4. Serves the clone's `docs/` under `/asteroid-mining-planner/`, cache disabled; per page the server's access log and the browser's request events with the script that started each; requests to any other host; a control for that list. |
| `payload-table.mjs` | `node payload-table.mjs <log of main.json> <log of prototype.json> <tw>/ws1-main <tw>/ws2-loader` | Step 3 tables: `page-payload.tsv` and `page-payload-files.tsv` (file bytes and gzip -6 bytes). |
| `page-numbers.mjs` | `XMAS_PW_DIR=<pw> node page-numbers.mjs <built clone> --out <file.json>` | Step 5. Visible text and canvas hashes of seven pages at a fixed clock. |
| `compare-page-numbers.mjs` | `node compare-page-numbers.mjs <a.json> <b.json>` | Compares two readings; exits 0 only if every page is the same. Run main against main (known-good), main against the prototype, main against the known-bad build. |
| `lookup-cost.mjs` | `node lookup-cost.mjs <compiled> --out <file.json>` | Audit map: the product's two lookups give the same state; cost of one lookup at 151, 12,784 and 51,133 nodes; node times are whole seconds. Needs `core/interpolators/hermite.ts` compiled as well (it is, as a dependency). |
| `token-widths.mjs` | `XMAS_PW_DIR=<pw> node token-widths.mjs <tw>/ws1-main --out <file.tsv>` | Step 6: width at a 382 px viewport of each place a copy token would sit. |
| `mutants-ws2.json` | `node ../../WS1/scripts/mutants.mjs <tw>/ws2-loader mutants-ws2.json --out <file.tsv>` | Step 7: 17 mutants of the loader patch set, each must make a named test fail. |

How the WS2 patch set is checked (the two scripts that ran it are kept as `WS2/data/tests/verify-proof.sh.txt` and `verify-proof2.sh.txt`):

```
git clone --no-hardlinks <run clone> <tw>/ws2-proof && cd <tw>/ws2-proof && git checkout 125cdc51395ac2b161da9423b30d9b26ec13ec4a
npm ci --include=dev && npm run verify
for p in 0001 0002 0003 0004; do git apply --check <WS2>/patches/$p-*.patch && git apply <WS2>/patches/$p-*.patch; done
npm run verify
```

To regenerate the chunk files of patch 0003 instead of applying them: apply 0001 and 0002, commit, then `node tools/ephemeris-chunks/build-chunks.mjs <folder of per-body grid JSON> sun,venus,earth,mars` in that clone; the output must equal the patch's files byte for byte (`manifest.json` lists each sha256).

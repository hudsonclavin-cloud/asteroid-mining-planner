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

## WS3 (`tools/slice21-research/xmas-1225/WS3/scripts/`)

All commands run from that folder. `<store>` as above. `<pw>` is the Playwright folder (`XMAS_PW_DIR`). `<proto>` is a throwaway clone with the three WS3 patches applied and committed; `<base>` is a clone of 125cdc5 with `npm ci` done and `npm --prefix mcp run build` done (the second route reads `mcp/dist`). Build every clone that a browser script reads with `build-stamped.sh`, so the output names the commit it measured.

| Script | One command | What it does |
|---|---|---|
| `build-stamped.sh` | `bash build-stamped.sh <clone> <build log> [--mutated "<what>"]` | `npm run build` in a throwaway clone and a stamp beside `docs/` (commit, host, Node, sha256 of the built files). Refuses a clone with uncommitted source unless the deliberate change is named (known-bad builds). |
| `lib-run-info.mjs` | (library) | What every measurement records about itself: host, Node, browser, renderer string, the build stamp. |
| `reader-hits.mjs` | `node reader-hits.mjs <base> <out.tsv>` | Step 1, raw search: 35 names by form (identifier, property, object key, string literal, type member) over product code and, separately, tests. Known-good and known-bad names in the same run. |
| `reader-inventory.py` | `python3 reader-inventory.py <out.tsv>` | Step 1, the curated table (38 rows). |
| `guard-search.mjs` | `node guard-search.mjs <compiled departure-range.js>` | Searches 20 years of dates for one the date check accepts and the calendar does not (how the unreachable guard of the first mutant run was shown unreachable). |
| `make-patches.sh` | `bash make-patches.sh <proto> <out folder> <scratch clone path>` | The three patch files from the prototype's committed history, each with its base in the first line. |
| `verify-proof.sh` | `bash verify-proof.sh <store> <patch folder> <proto>` | Rule 7.3: fresh clone at the base, verify before, `git apply --check` and apply 0001 to 0003, tree compared with the prototype head, verify after. Run it alone on the machine (about 30 minutes). |
| `make-index.py` | `python3 make-index.py <patch folder> <proof summary> <proto>` | `patches/INDEX.tsv`; refuses unless the proof summary shows the same three files checked and applied. |
| `sweep-plan.json`, `sweep-plan-2060.json` | (data) | Bodies, ranges and probe cells of the two sweeps. |
| `sweep-recompute.mjs` | `node sweep-recompute.mjs <base> sweep-plan.json <expected.json>` | Step 3, second route: every expected label, extreme, contour crossing, curve point and pinned cell, recomputed with the MCP package's compiled code. |
| `sweep-read.mjs` | `XMAS_PW_DIR=<pw> node sweep-read.mjs <built proto> <expected.json> <read.json>` | Step 3: opens each page and reads every label, the plot's pixels and five pinned cells. Decides nothing. |
| `sweep-compare.mjs` | `node sweep-compare.mjs <expected.json> <read.json> <prefix> [--control rotate]` | Step 3: the comparison. Writes `<prefix>-checks.tsv` and `<prefix>-by-label.tsv`. `--control rotate` compares each page with the next range (must mismatch). |
| `sweep-groups.py` | `python3 sweep-groups.py <prefix>` | The by-label table summed into the report's label groups. |
| `sweep-curve.mjs` | `XMAS_PW_DIR=<pw> node sweep-curve.mjs <built proto> <expected.json> <out.json> <out.tsv>` | Step 3, recheck of the encounter curve with the DLA contours off; records which control points were bright. |
| `curve-probe.mjs` | `XMAS_PW_DIR=<pw> node curve-probe.mjs <built clone> "<query>" <y> <out.png>` | Diagnostic picture of one plot. |
| `sweep-cost.mjs` | `node sweep-cost.mjs <read.json> <out.tsv>` | Settle time per range (the "every span costs about the same" re-check). |
| `bounds-demo.mjs` | `XMAS_PW_DIR=<pw> node bounds-demo.mjs <built clone> "<label>" <out.json>` | Step 2: ten probes of the bounds and refusals; the last valid date is read from the page, not passed in. Run on the 2040 build and on the 2060 build. |
| `bounds-demo-table.mjs` | `node bounds-demo-table.mjs <out.tsv> <json> <json>` | One row per probe and build. |
| `supersede.mjs` | `XMAS_PW_DIR=<pw> node supersede.mjs <built clone> <out.json> [--repeats 12] [--label name]` | Step 2: superseding in a real browser, classified by value at every DOM change and animation frame. Run alone on the machine. |
| `supersede-table.mjs` | `node supersede-table.mjs <out.tsv> <json> ...` | One row per build and case. |
| `default-pages-read.mjs` | `XMAS_PW_DIR=<pw> node default-pages-read.mjs <built clone> sweep-plan.json <out.json>` | Step 4: the default page of 15 bodies, on load and with five cells pinned (text and canvas hashes). |
| `default-page.mjs` | `node default-page.mjs <base.json> <prototype.json> <prefix> [--control <known-bad.json>]` | Step 4: lines removed, lines added, token-only, numbers, canvases. Reads the output of `default-pages-read.mjs` or of `WS2/scripts/page-numbers.mjs`. |
| `layout.mjs` | `XMAS_PW_DIR=<pw> node layout.mjs <built proto> <built base> <out folder>` | Step 5: 8 states at 382, 1024 and 1440 px; fit, overlap, cut text, page width; screenshots; token widths; a known-bad 900 px line. |
| `copy-tokens.py` | `python3 copy-tokens.py <layout folder> <out.tsv>` | The token list with widths read from the layout measurement. |
| `make-mutants.py` | `python3 make-mutants.py <proto> mutants-ws3.json` | The 43 mutants; stops unless every anchor occurs exactly once at the prototype's head. |
| `mutants.mjs` | `node mutants.mjs <proto> mutants-ws3.json --out <file.tsv>` | Step 6: control on the unmutated clone, then each mutant must make a named test fail. |
| `collect-ws3.sh` | `bash collect-ws3.sh <store> <run clone>` | How this folder was assembled from the work folder. |
| `explore.mjs`, `pick-bodies.mjs` | (exploratory) | Used to choose the sample bodies and to look at one page; not part of any result. |

Known-bad builds used by WS3 (each is the prototype head with one or two mutants of `mutants-ws3.json` applied by hand and built with `--mutated`): no queue (M24), replaced result applied (M22 + M36), earlier grid kept (M36), default date changed (M32).

## WS4 (`tools/slice21-research/xmas-1225/WS4/scripts/`)

`<store>` is the run's store folder; `<tw>` a throwaway clone made with `git clone --no-hardlinks`. Scripts that import `../../WS1/scripts/lib-serve.mjs` must be run from this folder. Nothing here writes into the run clone or the canonical tree.

| Script | One command | What it does |
|---|---|---|
| `apply-ws4-generator.py`, `apply-ws4-generator-2.py` | `python3 apply-ws4-generator.py <tw>` then `python3 apply-ws4-generator-2.py <tw>` | How the generator was edited after `git apply` of the two 2026-12-19 patches: supported window, edge flag, last sampled time of flight, host, subset mode; then the subset-only row limit. Asserted anchors. History: the patch `ws4-01` is the result. |
| (the generator itself) | `node tools/build/precompute-lambert-screen.mjs` in `<tw>` with a clean tree | The full regeneration: 30 minutes on one core here. Subset: add `--only 99942,433 --out <file>`; three-row grid: add `--tof-rows 3`. |
| `counts.mjs` | `node counts.mjs <regenerated cache> <committed cache> <tier artifact> <1219 counts.tsv or -> <out dir>` | The counts of section 2.4, the per-body lists, the comparison of existing fields, and the control against the 2026-12-19 counts (exit 1 on any difference). |
| `cache-size-variants.mjs` | `node cache-size-variants.mjs <regenerated cache> <committed cache> <out.tsv>` | Bytes raw, gzip, brotli and parse time of the cache as generated and of two compact encodings; checks that they round-trip and that a lossy one is refused. |
| `route2.mjs` | `node route2.mjs <primitives|kernel|kernel-izzo|primitives-jd> <base clone with mcp built> <cache> 500 20261226 <out.json> <out.tsv> [designation ...] [--against <other route json>]` | The second route. Reports displayed values and the 1e-12 tolerance apart; three known-bad rows in every run. |
| `kernel-probe.mjs` | `node kernel-probe.mjs <base clone with mcp built>` | Four cells of 101955: both Lambert routines side by side, and the kernel's inputs against the generator's arithmetic. |
| `make-mutants-regen.py` | `python3 make-mutants-regen.py <tw with the regenerated cache committed> <out.json>` | The 33 regeneration mutants (generator, cache, provenance test). |
| `mutants.mjs` | `node mutants.mjs <tw> <spec.json> --out <file.tsv>` | Control on the unmutated clone, then one text replacement per mutant, the named tests, restore. Spec keys `build`, `testCwd`, `restore`. A mutant that does not build is not a kill. Exit 2 when anything survived. |
| `apply-ws4-mcp.py` | `python3 apply-ws4-mcp.py <tw> ../prototype-files/mcp` | How the MCP 0.3.0 prototype was made. History: the patch `ws4-02` is the result. |
| `mcp-answers.mjs` | `node mcp-answers.mjs <clone with mcp built> <out.json> --extra mcp-extra-calls.json` | Records `initialize`, `tools/list`, the ten eval pairs and ten more calls from the server over its JSON-RPC line. |
| `diff-answers.mjs` | `node diff-answers.mjs <before.json> <after.json> <out.tsv> [--allow <regex>]...` | Every added, removed and changed path between two recordings; exit 1 on a removal or a change outside `--allow`. |
| `mutants-mcp.json` | `node mutants.mjs <tw with the MCP patch> mutants-mcp.json --out <file.tsv>` | The MCP mutants (build step and eval-file restore in the spec). |
| `apply-ws4-refresh.py`, `apply-ws4-hud-test.py` | `python3 apply-ws4-refresh.py <tw> ../prototype-files/refresh`; `python3 apply-ws4-hud-test.py <tw>` | How the refresh draft and the optional HUD-test edit were made. History: patches `ws4-03` and `ws4-04`. |
| (the refresh script) | in `<tw>` with patch `ws4-03`, clean tree: `NODE_USE_ENV_PROXY=1 HORIZONS_RECORD_DIR=<dir> node tools/build/refresh-rolling-sky.mjs`; without JPL: `HORIZONS_REPLAY_DIR=<WS4/refresh/jpl> node tools/build/refresh-rolling-sky.mjs --today 2026-12-26` | The monthly job's path. With `HORIZONS_RECORD_DIR` each raw body is stored gzip with sha256, URL and UTC time; with `HORIZONS_REPLAY_DIR` responses come from such a recording and nothing is sent. Both are variables of the draft's own fetcher, not `ASTER_*` overrides. `NODE_USE_ENV_PROXY=1` lets Node's `fetch` use the container's proxy. 22 requests. `--keep-intermediates` keeps the downloaded files. |
| (the coverage check) | `node tools/build/check-rolling-coverage.mjs [--now <ISO time>]` | Exit 1 when the rolling data has fewer than 60 days left. |
| `mutants-refresh.json` | `node mutants.mjs <tw with patch ws4-03> mutants-refresh.json --out <file.tsv>` | The 34 refresh-job mutants. |
| `copy-scan.mjs` | `XMAS_PW_DIR=<playwright folder> node copy-scan.mjs <built clone> <out dir> --width 382` | 17 page states at 382 px; every text, title and aria-label matched against the four groups; matcher control in the same run; the light-time forms table. |
| `copy-inventory.mjs` | `node copy-inventory.mjs <clone> <out dir>/copy-scan.json <out dir>` | Joins each string to its source line and to the tests that pin it; known-good and known-bad control. |
| `proof-chain.sh` | `sh proof-chain.sh` (paths inside are this run's store) | The five full verify runs of section 6, one after another, with nothing else running. |

## WS5 (`tools/slice21-research/xmas-1225/WS5/scripts/`)

`<tw>` is a throwaway clone of the branch `s21-catalog-interim` at its tip `d43c813`, made with `git clone --no-hardlinks`, with `node_modules` in place. Nothing here writes into the run clone or the canonical tree. The browser scripts need `XMAS_PW_DIR` (the Playwright package folder, outside the repository) and import `../../WS1/scripts/lib-serve.mjs`.

| Script | One command | What it does |
|---|---|---|
| `make-mutants-catalog-interim.py` | `python3 make-mutants-catalog-interim.py <tw> <spec.json>` | Writes the mutant list: one mutant per comparison, boolean condition, boundary constant and early return in the two source files the branch changes against `125cdc5` (39 entries: 37 plus two that restate a mutant the compiler refused). Each anchor must occur exactly once; the line number goes into the list. |
| `mutants.mjs` | `node mutants.mjs <tw> <spec.json> --out <file.tsv>` | Applies each mutant, runs the project typecheck (a mutant the compiler refuses is not a kill), runs the three test files, names every failing test, restores the file. Control: the unmutated clone must pass first. A test run is stopped after 300 s. With `proposedTests` in the list it tells apart "killed by the branch's own tests" and "killed only by a proposed test". Exit 0 when no mutant survives every test. |
| `apply-ws5-proposed-tests.py` | `python3 apply-ws5-proposed-tests.py <tw>` | Appends the four proposed tests to the branch's two test files (the same change as `patches/ws5-01-catalog-interim-proposed-tests.patch`). |
| `layout-flag-rows.mjs` | `XMAS_PW_DIR=<playwright> node layout-flag-rows.mjs <built docs dir> <label> --out <file.json> [--widths 382,1150] [--steps 60]` | Opens the 3D page's catalog list from a built site and measures every row it renders while sweeping the list: the layout gate's fit rule, overflow in px, lines of the second line, the flag's box. Known-good and known-bad in the same run. Exit 2 when a control fails. |
| `layout-all.sh` | `XMAS_PW_DIR=<playwright> sh layout-all.sh <store>` | The five builds as run: base (`tw/ws1-main/docs`), the tip, and the three layout mutants, each built with `npm run build` in `<store>/tw/ws5-layout` and undone afterwards. The paths are the store's. |
| `layout-compare.mjs` | `node layout-compare.mjs <folder with layout-<label>.json> --out <folder>` | Writes `layout-summary.tsv` (one line per build and width) and `layout-transitions.tsv` (the same rows in two builds: base to tip, tip to each mutant). |
| `layout-shot.mjs` | `XMAS_PW_DIR=<playwright> node layout-shot.mjs <built docs dir> <out.png> <search text> <width> --json <file>` | One screenshot of the catalog panel after a search, with the row's boxes and the declared font family. |
| `proof-chain-ws5.sh` | `sh proof-chain-ws5.sh` (paths inside are this run's store) | The full verify on the unmutated branch tip, then `git apply --check`, the patch, and the full verify again, in one fresh clone, with nothing else running. |

## WS6 (`tools/slice22-research/xmas-1225/scripts/`)

`<repo>` is a clean clone at `125cdc5` with `node_modules`, `<run>` is this branch's clone (for WS2's ten-body data), `<build>` is a folder outside both for the compiled product modules. No script here sends a network request. Every script below takes `--repo <repo> --product <build> --run <run> --out <folder>` unless its line says otherwise.

| Script | One command | What it does |
|---|---|---|
| `run-all.sh` | `sh run-all.sh <repo> <run> <build>` | The whole stream in order, 71 s here. Stops if the control does not pass. |
| `constants.mjs` | `node constants.mjs --repo <repo> --product <build> --ws6 <WS6 folder> > constants.tsv` | Every constant used, with the file it was read from. |
| `control-two-body.mjs` | `node control-two-body.mjs --repo <repo> --product <build> --out <folder>` | Step 1: the document's 119 cells by the repository's code and by both integrators; known-bad. Exit 1 if it fails. |
| `tolerance-study.mjs` | `node tolerance-study.mjs --repo <repo> --product <build> --out <folder>` | Both integrators at several tolerances against exact two-body: error, energy drift, closure, force calls. |
| `ladder.mjs` | `node ladder.mjs ...` | Steps 2 to 5: rungs 1 to 4, second routes, closure, known-good, known-bad, counts, cost. |
| `tables.mjs` | `node tables.mjs --repo <repo> --out <ladder folder>` | Apophis, close approaches, years within each distance, from the ladder's per-epoch table. |
| `nearest-planet.mjs` | `node nearest-planet.mjs ...` | Smallest distance of each body to the Sun and each perturber at the weekly samples. |
| `sensitivity.mjs` | `node sensitivity.mjs ... --earth-j2 0.00108262545` | One change at a time to rung 4 (or 3): Sun GM, planet GM, interpolation, Moon, oblateness, asteroids, Mercury. |
| `residual-rtn.mjs` | `node residual-rtn.mjs ... --bodies "99942,323P" [--gm-sun de440]` | The distance from JPL split into radial, along-track and normal parts. |
| `nongrav-fit.mjs` | `node nongrav-fit.mjs ... --earth-j2 0.00108262545` | The Apophis diagnostic: two numbers fitted before the 2029 pass, tested after it. |
| `from-catalog-anchor.mjs` | `node from-catalog-anchor.mjs ... [--gm-sun de440]` | The same comparison started from the catalog's stored states. |
| `anchored-two-body.mjs` | `node anchored-two-body.mjs --repo <repo> --product <build> --out <folder>` | The 91-day anchored two-body method on the same 20 bodies. |
| `catalog-run.mjs` | `node catalog-run.mjs ... --shard 0 --of 4` (one process per shard) | NOT run on the catalog, only on 17 bodies with `--designations`. Integrates every stored body and lists its closest passes. About 0.6 h of one core [Likely]. |
| `lib.mjs`, `lib-ladder.mjs` | (imported) | Loaders, interpolation, force model, both integrators; model builder. |

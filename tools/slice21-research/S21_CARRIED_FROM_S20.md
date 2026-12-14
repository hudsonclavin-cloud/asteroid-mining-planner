# Slice 21 — what Slice 20 hands over (started 2026-12-09)

Status: a running list, LEADS-grade, not a charter. Nova, 2026-12-09, from `SLICE_20_FOUNDING.md` §9.12–§9.21, the
night and burn runs, and this session. Every item names where it was decided. The Slice 21 charter places or cuts each
one (reread `strategy/ASTER_ROADMAP_2026-11.md` first: Slice 21 is "Horizon", accuracy first). Add to it; do not edit
an item's origin.

Not on this list: Fronts E and F, which stay in Slice 20 (Hudson, 2026-12-09, §9.20 item 4).

## A. Already on the Slice 21 charter list (before this session)

1. Earth position data past 2040-12-31 00:00 TDB (26.5% of paired-return cells refused, §9.4; JPL Horizons is
   reachable from the laptop and the cloud).
2. Position fidelity beyond each body's support date (NHATS pilot; night run W2: about 40% of L1 pins get no
   supported return because every return departs at or after the encounter).
3. Low-thrust and live data (scaffold branch parked, unmerged).
4. Rolling sky data expires 2027-03-31: regenerate it or ship the CI cron (roadmap §3).
5. Thermal perihelion limit (deferred to a Slice 21/22 DEC).

## B. Deferred by ruling during Slice 20 Fronts C and D

| # | Item | Origin |
|---|---|---|
| 1 | "Supported through {date}" wording: 232 (relative) / 229 (absolute) best transfers arrive on the encounter date before the instant (counts are filter-off) | §9.12 item 6, §9.13 |
| 2 | The empty-extremes panel state (C-16 and C-5 shown when no extremes are) | §9.12 item 6 |
| 3 | Compare's minimum C3 differs from the porkchop's for the same body (M=0 731×100 vs M=0+M=1 200×100) beside compare's "same solver" sentence | §9.12 item 6 |
| 4 | Support boundaries already in the past (391508: 2026-06-01) | §9.12 item 6 |
| 5 | Darkening cannot be seen when every cell is darkened (2026 CS3) | §9.12 item 6 |
| 6 | A user-chosen porkchop departure date range (Hudson's idea; brief `claude/SLICE21_PORKCHOP_DATE_RANGE_BRIEF.md`) | §9.12 item 6 |
| 7 | Catalog class tag and C3 join in copied text ("APOC3"): accessibility | §9.13 item 3.2 |
| 8 | Display precision for Δv where Aster's own positions move it (median 15 m/s, tail to 0.78 km/s) | §9.13 item 1.5 |
| 9 | The return heatmap view | §9.14 item 6 |
| 10 | Gzip download of the return grid export (15 MB) | §9.15 item 2.1 |
| 11 | A build-commit stamp in exports (the Dossier needs it) | §9.15 item 2.2 |
| 12 | Six-decimal readout precision ruling, including the panel's Earth-arrival v∞ at 3 decimals against the ΔV stack's 6 | §9.15 item 2.8 |
| 13 | The catalog parser's silent `?? 'sbdb'` default for a missing `anchorSource` | §9.16 item 4 |
| 14 | `formatGridDescriptor` returns "requested grid" for every grid (design-system honesty) | §9.18 item 2 |
| 15 | GM_SUN: verify-before-lock of the kernel's 1.32712440018e11 against DE440's 1.3271244004127942e11; align test fixtures | §9.18 item 4 |
| 16 | `tools/run-tests.mjs`: parse on `close`, not `exit`, and read the final summary, not the first "pass N" | §9.18 item 5, re-audit NOTE 3 |
| 17 | Laptop Node v26.7.0 against CI's Node 24: align, or record the difference as accepted | re-audit NOTE 5 |
| 18 | The remaining 151 mutants of the night run's 1,044 (mutants-1210, PR #40, ran 727 of 878), as a background run | §9.20 item 6 |
| 19 | NHATS declinations use the mean obliquity of date, not J2000 (oracle note) | burn run W1 |
| 20 | Oracle refresh with lamberthub's three solvers; poliastro 0.17 needs `numpy<2` in Claude Science's laptop VM | this session, 2026-12-07 |
| 21 | A "best sample-return window" readout, if wanted (Front E keeps only the pinned cell's total) | §9.21 item 2 (E-R4) |
| 22 | A sample-return mode for compare (a new feature and a contract change) | §9.21 item 2 (E-R5) |

## C. Hudson's own recommendations and requests: status at 2026-12-09

From this session (2026-12-03 to 2026-12-09):

| Recommendation | Status |
|---|---|
| C-1 should say how many windows are affected, and "get that error down" later | Done, live: "11 of the 13 windows that qualify without the filter…" (Front C tail, `da62f8a`) |
| Check the repo's security after the Cloudflare and Anthropic secrets news | Partly done: `.claude/settings.local.json` is gitignored and was never committed; a pattern scan of tracked files was clean. **Open:** a full-history scan with gitleaks or trufflehog |
| Run audits in a separate terminal session | Done; standing practice |
| Spend the remaining quota on a long, useful run | Done: burn run `burn-1205` (its branch is being merged as a tools-only PR) |
| A date range control for the porkchop plot | Written up (brief); here as B6 |
| An Opus coordinator running Sonnet worker sessions | Done: AGENTS §2.1 amendment 2026-12-06 (merged with PR #31) |
| The burn run's six rulings, "all as recommended" | Done: §9.13 |
| Always thank the agents | In every dispatch since 2026-12-09; **not yet a written standing rule** (proposed for the next AGENTS amendment) |
| Turn on Claude Science and see what it adds | Done: evaluated; lamberthub used by the night run's W4; B20 |
| A long nightly run with an Opus coordinator and Sonnet workers | Done: night run 2026-12-09 (merging as a tools-only PR) |
| Keep Fronts E and F in Slice 20 | Recorded, §9.20 item 4 |
| E-R1: offer an estimate, or the way to find the answer, beside a refused total | Recorded, §9.21 item 1; built in Front E |

From earlier sessions and the project:

| Recommendation | Status |
|---|---|
| Aster becomes the company; the IP and patent track starts now (2026-11-27) | Started (roadmap §6); clinic email drafted. **Unknown:** whether a clinic was contacted. Patent grace dates about 2027-03-27 and 2027-07-07 |
| Account security: delete the aster-proxy `OPENAI_API_KEY`, set a spending cap, turn on 2FA | **Outstanding** (handoff 2026-12-01) |
| Project instructions: "the plan lives in" the 2026-11 roadmap, not `ASTER_TIMELINE.md` | **Not done**: the project instructions still name `ASTER_TIMELINE.md`, and their "Open work" block is from 2026-11-15 |
| God's-eye view (`bilawalsidhu/gods-eye-view`) as a future Aster Atlas | Parking list (roadmap §7) |
| Earth with a live satellite catalog | Slice 30 (Launch Day) and the parking list |
| Aster Idea Bank (51 ideas) | Parking list; idea 51 parked to the Slice 29 charter |
| Keep the repo public and MIT, put commercial parts in private repos (2026-11-25) | **Unknown** whether acted on |

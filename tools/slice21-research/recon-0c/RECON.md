# S21 0C recon — carried-front dispositions, catalog-eligibility feasibility, secret scan

COPY-VERSION `S21-0C-2026-12-16-A` · branch `s21-recon-0c` from `origin/main` · read-only recon; no tracked file changed except this report directory.

## Status (five lines)

1. DONE. All 52 carried rows (35 FIX-EVIDENCE, 17 FIX-TEST) dispositioned by a command I ran; none taken on audit text alone. Two rows could not be settled here (NEEDS-HOST), and 16 need a ruling.
2. Part B: yes, the catalog can apply the eligibility check now; it changes 8,095 of 41,895 evaluated rows (matches §9.29 item 5.1 exactly); the build cost is about +0.03 kB.
3. Part C: gitleaks 8.30.0 over full history and working tree found 1 hit, a false positive (a localStorage key name). 0 findings need Hudson.
4. Part D: verify is green (146 files, 676 tests, 0 failed); clean wall time and ten slowest files below; OQ-21-6 reader list below.
5. Deviations: ran as Sonnet 5.5, not Opus; one row (C1-F13) is REFUTED where the dispatch's rule would say FIXED-SINCE; the first verify run's timing was contaminated by my own concurrent probes, so a second, quiet run supplies the figures below (757 s against 791 s, so the effect was small).

## Environment

- HEAD (origin/main): `c24ad887f4ce7ffa13936b378416438fe00266a7`; full clone (not shallow); `git status --porcelain` empty before the report.
- Node v22.23.5, Linux. `npm ci` ok. Repository git hooks were not active in this session (`core.hooksPath` unset); standing rules enforced by hand (protected paths untouched, additive-only docs untouched, no `--no-verify`, no push).
- Probes and mutants ran only in throwaway clones under the session scratchpad; each was restored (`git status` clean) after every probe.

## Part A — dispositions (`dispositions.tsv`, `mutants.tsv`)

Totals recomputed from the TSV: 52 rows.

| Status | Rows |
|---|---|
| OPEN | 29 (size S 26, M 3) |
| NEEDS-RULING | 16 (S 15, M 1) |
| REFUTED | 3 (B1-F10, B2-F12, C1-F13) |
| FIXED-SINCE | 2 (B4-F15, A4-F14) |
| NEEDS-HOST | 2 (C2-F14, C4-F09) |

Sizes over actionable rows (OPEN + NEEDS-RULING + NEEDS-HOST = 47): S 43, M 4 (B4-F14, B5-F08, C4-F32, A4-F19; no L); the 5 rows with size `-` are the 3 REFUTED and 2 FIXED-SINCE. Nova's counts of 35 FIX-EVIDENCE and 17 FIX-TEST reproduce exactly from `tools/audit/sanity-69472a3/phase0/TRIAGE.md` (326 table rows parsed; other dispositions: FIX-USER 86, FIX-CONTROL 82, DOC-ANNOTATE 49, LEGACY-QUARANTINE 34, RULING 20, ALREADY-FIXED 3).

**Regeneration rows (touch the screening cache or its generator):** B4-F14 (OPEN, M: the generator's last TOF sample is 1802 d against the 1826 d contract; regeneration needed to change the grid, or the contract text changes instead) and B4-F15 (FIXED-SINCE: script sha256 equals the cache metadata; guarded by `tests/v2-screen-cache-provenance.test.mjs`; the hash matches only on an LF checkout). No other row touches the cache or generator.

**Mutants (FIX-TEST rows, planted in throwaway clones):** 14 records in `mutants.tsv`. Tests stayed green on the planted defect for B1-F05, B2-F11, B3-F11, B4-F14, C1-F12, C4-F03, C4-F32 (so those tests do not guard what the audit says they guard: the row stands). Tests went red for B1-F10 and C1-F13 (rows REFUTED). C4-F04's test went red on a harmless edit (over-strict). A4-F12 is a citation defect with no behavioural mutant; C4-F09 needs the host.

**Rows worth reading first**
- C4-F03 (HIGH, OPEN, S): top-down camera test compares the preset against the same production constant; a preset pointing along the x axis stayed green.
- B1-F03 / B1-F04 / B1-F05 touch `src/v2/core/lambert/*` (protected). B1-F05: `hyp2f1b` receives negative arguments in production (675 of 1,710 calls in my probe) and a mutant that breaks them passes all 13 `tests/v2-lambert` files. Any fix needs Hudson's explicit go-ahead.
- B1-F02 and B5-F15 are user-visible text: "magnitudes only" is wrong for 3.5979e-12 (it is a vector comparison); the 2.10% RMS covers 6 observed points, whereas over all 22 it is 1.195% and over the 16 STRICT 0.549%.
- A2-F04 / B5-F03: `measure-earth-vz.mjs:130` compares m/s to km/s; with the unit fixed, every year 2026–2040 gives 11.886–11.897 km/s against the committed 1.8–2.0.
- D1-F06: `siteVerdictRows(null, …)` throws; any fix changes behaviour against S21-R9's "no output-contract change", hence a ruling.
- D2-F08: `RUNBOOK.md` counts are stale. Separately, the harness suite (`tools/slice16-harness`, not in `npm run verify`) now has 191 tests with 1 failing, "A7-4: Google emits no non-string enum member"; I did not investigate the cause.
- A3-F12 (confirmed): `tools/run-tests.mjs:3,6` cites 209 files; the runner discovers 146. Comment-only fix.
- C2-F01: re-running `dv-scope.mjs` with remapped paths gives rowsTotal 49652 vs the committed 49629 and small differences in the ≥1e6/≥1e7 counts; the committed numbers do not reproduce exactly.

Notes on judgement calls:
- C1-F13 is REFUTED, not FIXED-SINCE: the dispatch maps "red = FIXED-SINCE" but no fixing commit exists; the tier split 41558/0/348 has been pinned since 72793d8, and a coordinated mutant went red.
- B5-F09: I opened 1 of the 6 cited screenshots (it shows "Page updated: 29 February 2024"); the other five were not opened. Row stays OPEN, evidence partial.
- C4-F09: I did not fetch the PDS page (AGENTS.md §2.1 rule 6 forbids network use beyond the dispatch). The repo asserts A-ring outer 136,770,000 m as "exact PDS value"; from memory PDS lists 136,775 km [Likely, unchecked].
- C2-F14: "disintegrated in 2015" is an external fact; the repo already tiers it L0 with `cannot-propagate-hyperbolic-orbit`, pinned in `tests/v2-compare-eligibility.test.mjs:217`.

## Part B — can the catalog apply the eligibility check now?

**1. Does each catalog row have the inputs? Yes.** `orbitSupportPart(tier, cell)` is at `src/v2/porkchop/eligibility.ts:111`; it needs the `TierAssignment` (incl. `tier.encounter.jd` for L1) and a cell `{status, depJD, tofDays}`. At render time `buildRowData()` (`src/v2/app/catalog-list/panel.ts:100-125`) already puts `screen` (best-window `minC3Date`, `minC3TofDays`; `lambert-screen-cache.ts:41-51`) and `tier` into every row (`CatalogListRowData`, `types.ts`). The MCP does exactly this in `mcp/src/tools/best-window.ts:24` (`bestWindowEligibility`): departure = `utcMidnightToJdTdb(minC3Date)` (`mcp/src/tools/compute-shared.ts:130`, UTC midnight plus 69.184 s), arrival = depJD + tofDays, compared with `encounter.jd` (`support-boundary.ts:49`). The site needs its own browser-safe copy of the date conversion (a local one exists at `src/v2/app/ui-overlay/overlay.ts:147`); `mcp/` should not be imported from the site. The status chips are chosen at `row.ts:31` (`low_departure_c3` / `high_departure_c3`).

**2. Bundle graph and size.** `eligibility.ts` is already in the compare page's graph (`src/v2/app/compare/main.ts`) and its imports are pure (`eligibility-copy`, `support-boundary`, `tier-disclosure`, `launch-vehicles`, `core/lambert/feasibility`). One-time build in a throwaway clone (`vite build`, 4.3 s), with `panel.ts` importing `orbitSupportPart`: `solarSystemV2` 105.08 → 105.11 kB (gzip 34.82 → 34.85), `porkchopV2` 53.39 → 53.40, `compareV2` 31.99 → 32.01; 23 assets before and after. Cost is negligible. Observation: the baseline `porkchopV2` asset is `porkchopV2-CekCBOGl.js`, not the `porkchopV2-C5IlOkqJ.js` named in the Slice 20 close record (§9.29 item 6); `solarSystemV2-BMMrB5S7` and `compareV2-CPKJz9Tt` match. I did not investigate why (shared-chunk hash, OS, or a newer commit are all possible) [Speculative].

**3. How many rows change?** Bundled the real `bestWindowEligibility` and ran it over `tests/fixtures/v2/lambert-screen-cache.json` and `tools/slice18-research/tier-sizing-per-body.json`: 41,906 bodies; 11 skipped (L0, no window); **41,895 evaluated; 8,095 fail**: L1 7,400, Jupiter-crossing 482, comet 206, measured-but-unbounded 7. Of the 8,095, 7,987 carry the LOW C3 chip and 108 the HIGH chip. This matches §9.29 item 5.1 (8,095 / 41,895; 7,400 L1; 482; 206; 7) exactly, so there is no discrepancy to report. [Certain]

**4. Why two fetches on the solar-system page (cause only).** `mountSolarSystem` loads the NEA catalog and tier artifact itself (`src/v2/app/solar-system/runtime.ts:838,840`). The overlay it mounts then loads both again: `ui-overlay/overlay.ts:122` (`ensureCatalogLoaded`, called at :423, which only checks the overlay's own store, and `setCatalog` is called nowhere but there) and `catalog-list/panel.ts:89` (module-scope `loadTierAssignments()`). Neither loader memoises (`boundary/slice9-nea-catalog.ts:488`, `boundary/tier-assignments.ts:56`), so each call is a fresh `fetch`. The porkchop page loads each once (`porkchop/main.ts:639-640`). Not confirmed in a real browser; HTTP caching may hide the second transfer, although the Slice 20 record saw it in the resource list.

## Part C — secret scan (redacted)

gitleaks 8.30.0 (release tarball sha256 `79a3ab579b53f71efd634f3aaf7e04a0fa0cf206b7ed434638d1547a2470a66e`), `gitleaks git --redact -v` over full history (1,459 commits scanned; the clone has 1,478 on this branch, difference likely merge commits without a diff [Speculative]) and `gitleaks dir --redact` over the working tree. One finding in each, the same one:

| Rule | File | Commit | Line | Judgement | Reason |
|---|---|---|---|---|---|
| generic-api-key | `src/v2/app/porkchop/fk3-guided-tour.ts` | `6c9d7f9d75` | 6 | false positive | the match is `FK3_TOUR_STORAGE_KEY`, a localStorage key name, not a credential |

0 findings need Hudson. No secret value was printed, written or committed.

## Part D — lists

**1. `npm run verify`** (typecheck + `tools/run-tests.mjs`): exit 0; 146 files discovered, 146 passed, 0 failed, 0 LOAD-TIMEOUT; 676 tests, 0 failed. Clean-run wall clock and the ten slowest files (node-reported per-file duration, files run sequentially): **757.1 s** by the runner (760.2 s including typecheck), from a quiet second run in a throwaway clone. The first run took 790.6 s while I ran light probes alongside, so contamination was about 4%. Linux, Node v22.23.5.

| Seconds | File |
|---|---|
| 71.7 | `tests/v2-porkchop-filter-ui.test.mjs` |
| 64.9 | `tests/v2-compare-filter-ui.test.mjs` |
| 47.1 | `tests/v2-return-leg-panel.test.mjs` |
| 45.8 | `tests/v2-sample-return-total.test.mjs` |
| 42.7 | `tests/v2-eligibility-card.test.mjs` |
| 28.7 | `tests/v2-compare-honesty.test.mjs` |
| 16.8 | `tests/v2-compare-filter-truth.test.mjs` |
| 12.1 | `tests/v2-ui-store.test.mjs` |
| 11.4 | `src/v2/boundary/c3-grid.test.mjs` |
| 10.4 | `src/v2/porkchop/paired-return-controller.test.mjs` |

Those ten files account for about 352 s of the 752 s the files reported. The runner prints no per-file times; I read each file's node-reported `# duration_ms` in discovery order (the files run one after another, and the durations sum to 752.1 s against 757.1 s wall).

**2. OQ-21-6, readers of `PORKCHOP_DEPARTURE_END_UTC`** (`src/v2/porkchop/grid-span.ts:7`, value `2040-01-01`; start `:6` is `2026-01-01`):
- `src/v2/app/ui-overlay/overlay.ts:8,162`
- `src/v2/app/porkchop-smoke/main.ts:7,67`
- `src/v2/app/compare/main.ts:141,171` (→ `DEPARTURE_WINDOW_END_UTC`, used at :185, :194, :1408, :1596)
- `src/v2/app/catalog-list/honesty-disclosure.ts:16,34`
- `src/v2/app/porkchop/main.ts:79,465,474`
- tests: `src/v2/porkchop/supported-filter.test.mjs:331-332`, `tests/v2-derived-span-labels.test.mjs:60-61`
- tooling: `tools/slice21-research/ephemeris-coverage/measure.mjs:61,82`, `tools/slice20-research/front-c/gap/measure-gap.mjs:52`, `.../front-c/regression/probe.mjs:68-69`, `.../night-1209/w2/measure.mjs:135,177,188,367`, `.../night-1209/w4/dump.mjs:100,115`, `.../night-1210/w1/page-harness.mjs:347`

User-visible strings quoting the span or the 2040 end:
- `src/v2/app/catalog-list/honesty-disclosure.ts:32-34` (catalog footer): "Patched-conic screen — cached departures through ${window.endUtc}; the porkchop grid ends ${PORKCHOP_DEPARTURE_END_UTC}." The cache says **2040-12-31**, the grid **2040-01-01**; the footer shows both, so the two ends visibly differ by a year.
- `src/v2/app/compare/main.ts:1408`: "Departure window — 2026-01-01 to 2040-01-01 (UTC)." (`DEPARTURE_WINDOW_START_UTC` at :170).
- Span descriptors passed to `C3Value` (`porkchop/main.ts:473-474`, `compare/main.ts:193-194, 884-885`, `return-leg-panel.ts:127-128`, `catalog-list/row.ts:53-54`); `C3Value.ts:5-6` declares them but I did not find a rendered string in that component.
- Data-file names `horizons-inner-solar-system-2026-2040.json` (`overlay.ts:101`, `porkchop-smoke/main.ts:23`, `compare/main.ts:146`, `porkchop/main.ts:131`) are paths, not displayed text. No `2040` string in `index.html` or `v2/**/index.html`.

**3. Double fetch cause:** Part B item 4.

## Anything surprising

- The harness suite (`node --test tools/slice16-harness/*.mjs`) has 1 failing test of 191 (A7-4); it is not part of `npm run verify`, so the green verify says nothing about it.
- The provenance test for the screening script passes only on an LF checkout: the stored sha256 matches the script's LF bytes, and a CRLF checkout would differ. `.gitattributes` forces `eol=lf`, which is why it holds here.
- Several docs claim narrower things than the code: B2-F08 (the obliquity rotation appears in at least 4 files, not "exactly two"); B2-F02/B5-F01/B5-F02 (DLA summary §3 and §4 are unannotated).
- `porkchopV2` asset hash differs from the Slice 20 close record (Part B item 2).
- Dispatch says "Opus session"; this ran on Sonnet 5.5.
- Tool-reported connection failures for unrelated connectors (Asana, Linear, …) did not affect this work.

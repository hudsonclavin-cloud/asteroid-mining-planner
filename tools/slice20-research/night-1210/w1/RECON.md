# W1 RECON: Front E eligibility check (Slice 20)

COPY-VERSION of the dispatch: S21-NIGHT-RESEARCH-2026-12-10-A (reviewed by Nova 2026-12-09). Everything in this file is LEADS-grade until Nova reviews it.
Nothing here is a ruling and no copy is proposed.

Repository state: worktree `C:\Users\hudso\aster-night-1210`, branch `research/s21-night-1210`, `origin/main` = `47ba67d` [measured, Phase 0]. Node v26.7.0 [measured].
Tags: `[measured]` I ran it here; `[read]` I read it in a file (path:line); `[inferred]` reasoning, not a test.

Read-only on all code: the only things written are under `tools/slice20-research/night-1210/w1/`. Compiled output went to `mcp/dist/` and `.tmp-tests/` (both gitignored) and to the session scratch folder.

## 0. What the check has to cover

Hudson's ruling (lock log, `strategy/ASTER_LOCK_21_25_2026-12-09.md:139-142`) [read]: one eligibility check before any delivered mass, ranking or export, covering **solver status, orbit support, vehicle-site pairing, payload-curve coverage**, shared by the porkchop planner, Compare and the MCP package.

Two facts about the starting position, both [measured] below:

1. The planner's mass card, the MCP cost tools and Compare each already read some of the four signals, but no two surfaces read the same set (matrix in section 2).
2. The MCP package has no access to the orbit-support signal at all: it does not import the tier module, the support-boundary module or the tier artifact, and the published `0.1.0` tarball does not contain them.

## 1. Every place a delivered mass, feasibility verdict, ranking or export is computed or shown

Line numbers are at `47ba67d`. "Tests" lists the test files that exercise the surface (counts of `test(` calls where I counted them). Where a surface has no test, it says so.

### 1a. Shared pure code

| file:line | what it computes | inputs | what it returns | tests |
|---|---|---|---|---|
| `src/v2/porkchop/launch-vehicles.ts:244-273` `payloadAtC3` | piecewise-linear payload at C3 | vehicle curve, C3 | kg, or sentinel `BEYOND_CURVE` (c3 below first or above last anchor), or `NON_FINITE_C3` (`:43-47`) | `src/v2/porkchop/launch-vehicles.test.mjs` (8), `tests/v2-golden/launch-vehicles.golden.test.mjs` (2) |
| `launch-vehicles.ts:275-321` `deliveredMassKg` | rocket-equation mass; curve check first, then input hardening | vehicle, C3, ΔV budget, mode | kg, or `BEYOND_CURVE`, `INVALID_INPUT`, `NON_FINITE_C3` (`:52-54`) | same two files |
| `launch-vehicles.ts:68-187` `LAUNCH_VEHICLES` | 8 vehicle records | n/a | data (`site` is a free string, section 5) | same |
| `src/v2/core/lambert/feasibility.ts:73-85` `classifyFeasibility`, `:98-106` `dlaBandMargin` | DLA band GREEN / AMBER / RED / null per site | DLA deg, `LaunchSite` | band, margin | `tests/v2-lambert/feasibility.test.mjs`, `feasibility-margin.test.mjs` |
| `src/v2/porkchop/support-boundary.ts:30-56` `supportBoundaryFor`, `isArrivalAfterEncounter` | L1 support boundary; arrival `>=` encounter JD is unsupported | tier record, cell | boundary or undefined | `support-boundary.test.mjs` (4), `support-edge.test.mjs` |
| `src/v2/porkchop/supported-filter.ts:135,357-388` `segmentWithSupportFilter`, `filterCellsForReadouts` | mask-then-segment; readout filter | cells, boundary, `hideUnsupported` | filtered windows and extremes | `supported-filter.test.mjs`, `compare-support.test.mjs` |
| `src/v2/porkchop/propagation-guard.ts` `assessPropagation` | refuses non-elliptical elements (the one hyperbolic body, 2015 D1) | elements | verdict with sentence | `propagation-guard.test.mjs` |
| `src/v2/porkchop/grid-compute.ts:51,67,236-248` | per-cell solver status `ok / no_solution / stall / through-sun` (return adds `earth-span`) | elements, grid | cells | `grid-compute.test.mjs`, `through-sun-status.test.mjs` |

### 1b. Porkchop planner (`src/v2/app/porkchop/`, `src/v2/porkchop/porkchop-view.ts`)

| file:line | computes | inputs | shows | tests |
|---|---|---|---|---|
| `src/v2/app/porkchop/main.ts:495-542` `costCardState` (`:526` `payloadAtC3`, `:527` `deliveredMassKg`) | delivered mass for the **pinned** cell | `pinnedReadout` (`status`, `c3`, `vInfArr`, `feasibility` band from the selected site), `selectedVehicle`, `selectedMode` | card `:803-1035`: headline kg, or "Not feasible at screening fidelity" (RED, `:869-879`), or a no-mass state | `tests/v2-dla-render.test.mjs` (renders the real compiled page in a fake DOM; covers GREEN, AMBER, RED, beyond-curve, near-zero), `src/v2/porkchop/delta-v.test.mjs:94` (source-string check); **no test pins an unsupported-arrival cell on the card** |
| `main.ts:478-493` `stackState` | ΔV stack total for the pinned cell (no mass) | same pinned readout | ΔV stack section `:1038-1130` | `delta-v.test.mjs`, `tests/v2-dla-render.test.mjs` |
| `porkchop-view.ts:1541-1640` pinned-cell panel; `:1410-1436` hover | solver status line, DLA band badge with site name, advisories, and the unsupported-cell sentence | pinned or hover cell, `supportBoundary` | text (section 6) | `tests/v2-porkchop-filter-ui.test.mjs` (18 support references), `tests/v2-porkchop-view-survivors.test.mjs` |
| `porkchop-view.ts:693-721`, `:1480-1540` "Grid extremes" | the lowest and highest C3 cells (a ranking) | readout cells after `filterCellsForReadouts` | two buttons with the "(unsupported region)" suffix when the filter is off | `tests/v2-porkchop-filter-ui.test.mjs`, `supported-filter.test.mjs` |
| `porkchop-view.ts:846-880` heatmap | colours cells by C3; darkens or outlines unsupported cells; DLA overlay | cells, boundary, site | canvas | `tests/v2-porkchop-filter-ui.test.mjs` |
| `src/v2/app/porkchop/return-leg-panel.ts:170` plus `src/v2/porkchop/return-grid-export.ts:255-289` `buildReturnGridExport` | the **export** (JSON blob download) of the paired return grid | return families, `supportBoundary`, `hideUnsupported` | file with `status`, `refusalReason`, `departureAfterSupport` per cell and the boundary; **no mass, vehicle or site in it** | `return-grid-export.test.mjs` (10), `tests/v2-return-leg-panel.test.mjs`, `return-cell-counts.test.mjs`, `paired-return-controller.test.mjs` |

On this `main` the sample-return mode of the mass card still uses the symmetric departure burn (`main.ts:514-515`); Front E's own switch to the computed paired return is a separate build and is not on `main`.

### 1c. Compare (`src/v2/porkchop/compare-data.ts`, `src/v2/app/compare/main.ts`)

| file:line | computes | inputs | shows | tests |
|---|---|---|---|---|
| `compare-data.ts:380-392` | delivered mass and payload at the body's `bestPractical.c3` | vehicle, ΔV budget, mode | `deliveredMass`, `payloadAtC3` on the body result | `tests/v2-compare-data.test.mjs` (19), `compare-support.test.mjs`, `tests/v2-compare-honesty.test.mjs` (7) |
| `compare-data.ts:288-317, 366-376` | refusals as values: `out-of-bounds`, `not-propagatable`, `no-convergence` | window, elements, grid | refusal rows | same |
| `compare-data.ts:336-355` | mask unsupported cells, then segment | boundary, `hideUnsupported` | windows | `tests/v2-compare-filter-truth.test.mjs` (14), `tests/v2-compare-filter-ui.test.mjs` (20) |
| `src/v2/app/compare/main.ts:428-461` `describeMass`, `:1025-1036`, `:1195-1211` | the delivered-mass column text | `deliveredMass` or sentinel | "beyond curve", "unavailable", kg | `tests/v2-compare-honesty.test.mjs` |
| `compare/main.ts:665-704` `computeDominance` | Pareto ranking badge on three metrics, one of them delivered mass | rows | "dominated / nondominated / insufficient data" | `tests/v2-compare-honesty.test.mjs`, `tests/v2-compare-data.test.mjs` |
| `compare/main.ts:1555-1566` | row order: by `bestPractical.c3`; no-window rows last | rows | table order | same |
| `compare/main.ts:1429` `vehicle: LAUNCH_VEHICLES[0]`; `:193-199` `REFERENCE_DV_BUDGET` | **fixed** vehicle (Falcon Heavy Expendable) and a fixed 1,000 m/s rendezvous reference budget; Compare has no vehicle picker and no launch-site input | n/a | "Delivered mass — Falcon Heavy — Expendable" (`:854`) | `tests/v2-compare-honesty.test.mjs` |
| `compare/main.ts:1018-1024, 1159-1176` | "ARRIVES AT OR AFTER SUPPORTED DATE" badge on a best window that is itself unsupported (reachable only with the filter off) | boundary | badge plus note | `tests/v2-compare-filter-ui.test.mjs` |

The filter default is ON in both pages (`src/v2/porkchop/compare-url.ts:99-102`: `hideUnsupported` is true unless the URL says `unsupported=show`) [read].

### 1d. MCP package (`mcp/src/tools/`)

Every tool and resource, including the ones that return no mass, because three of them return a `feasible` field.

| file:line | tool | what it returns | the gate it applies | tests |
|---|---|---|---|---|
| `estimate-mission-cost.ts:54-261` | `estimate_mission_cost` | payload, ΔV budget, **deliveredMass**, `feasible`, optional `site.verdict` / `siteFeasible` | non-`ok` cell: value `feasible:false` (`:132-153`); C3 beyond curve: refusal `out_of_envelope` (`:156-159`, `compute-shared.ts:224-241`); RED site: mass still returned with `siteFeasible:false` (`:253-255`) | `mcp/test/compute-tools.test.ts` T20, T21, T21b, T22, plus `envelope.test.ts` |
| `explain-cell.ts:57-345` | `explain_cell` | ordered stages; with a vehicle, a `screening-dv-and-delivered-mass` stage with **deliveredMass**; top-level `feasible` | same gates (`:143-170`, `:180-184`) | T12, T13, T14, T17 |
| `dla-feasibility.ts:46-173` | `dla_feasibility` | DLA, per-site `verdict` and `feasible` rows; top-level `feasible` | non-`ok` cell: `feasible:false` (`:110-127`) | T18, T19, T19b |
| `porkchop-scan.ts:80-196` | `porkchop_scan` | the lowest-C3 cells, each with `feasible: true`; a ranking | keeps only `status ok` (`:129-155`) | T15, T16, T4 |
| `get-body.ts`, `search-bodies.ts`, `catalog-shared.ts:105,187` | `get_body`, `search_bodies` | catalog record and the Lambert **screen-cache** `screeningStatus` (a status verdict, a different signal) | none | `mcp/test/compute-tools.test.ts`, `provenance-bake.test.ts` |
| `get-validation-report.ts` | `get_validation_report` | committed validation artifacts | none | T23, T24 |
| `mcp/src/resources/reference.ts:23-40, 134-138` | resources `launch-vehicles`, `dla-site-bands`, `dv-stack-model` | the raw `LAUNCH_VEHICLES` (including each `site` string) and constants | none | `envelope.test.ts` |
| `compute-shared.ts:208-215` `vehicleCurveDomain` | min and max anchored C3 for a vehicle | vehicle | `{minC3, maxC3}`; used by `curveDomainRefusal` and the two tools above | T14, T21 |

Legacy `src/economics/mission-costs/` also has a `LAUNCH_VEHICLES` and a planner; it is V1, excluded from tsc (`tsconfig.json` exclude list, line 27), and not part of this check [read].

## 2. The four dimensions: where the signal exists, and who reads it

### 2a. Where each signal already exists

1. **Solver status.** `PorkchopCell.status` in `grid-compute.ts:51` (`ok | no_solution | stall | through-sun`; the return grid adds `earth-span`, `:67`). Refusal copy for through-sun at `supported-filter-copy.ts` (`THROUGH_SUN_REFUSAL_COPY`). Compare also has value-refusals `no-convergence` and `not-propagatable` (`compare-data.ts:225-232`).
2. **Orbit support.** Three layers, all in `src/v2/`: (i) the fidelity tier per body in `docs/tier-sizing-per-body.json` (served; identical to `tools/slice18-research/tier-sizing-per-body.json`): `L0` 11 bodies, `L1` 10,150, `L2` 31,745 [measured]; (ii) `supportBoundaryFor(tier)` gives a boundary **only for L1** (`support-boundary.ts:30-42`), and `isArrivalAfterEncounter` is the test (`:49-51`); (iii) `assessPropagation` refuses the one hyperbolic L0 body. L2 has disclosure text only (`tier-disclosure.ts`), no boundary. For 99942 the artifact gives tier L1, boundary `2028-Sep-12 04:11`, JD `2462026.674559462`, with the larger-drift encounter `2029-Apr-13 21:46` kept separately as `maxDriftEncounter` [measured: read from the artifact]. The review's "April 2029 arrival against a 2028-09-12 boundary" matches the record.
3. **Vehicle-site pairing.** Nothing exists (section 5).
4. **Payload-curve coverage.** The sentinels `BEYOND_CURVE`, `NON_FINITE_C3`, `INVALID_INPUT` (`launch-vehicles.ts:43-54`) are the signal in `src/v2/`. `vehicleCurveDomain` exists **only in the MCP package** (`mcp/src/tools/compute-shared.ts:208`); callers: `curveDomainRefusal` (`:229`), `estimate-mission-cost.ts:171`, `explain-cell.ts:269`. Nothing in `src/v2/` has a curve-domain function; the porkchop card and Compare learn it from the sentinel.

### 2b. The 4 x N matrix

`R` = reads it today. `-` = does not read it. `n/a` = the surface has no such concept (no vehicle, no mass, no site). Evidence in the notes under the table.

| dimension | planner mass card | planner pinned readout, extremes, heatmap | return export | Compare (mass, order, dominance) | MCP `estimate_mission_cost` | MCP `explain_cell` | MCP `dla_feasibility` | MCP `porkchop_scan` |
|---|---|---|---|---|---|---|---|---|
| solver status | R (1) | R | R | R | R | R | R | R |
| orbit support | **-** (2) | R | R | R, filter default on (3) | **-** (4) | **-** | **-** | **-** |
| vehicle-site pairing | **-** (5) | n/a | n/a | **-** (6) | **-** (7) | **-** (7) | n/a | n/a |
| payload-curve coverage | R, via sentinel (8) | n/a | n/a | R, via sentinel (8) | R, via `vehicleCurveDomain` (9) | R (9) | n/a | n/a |

Notes, each tagged:

1. Card needs `status === 'ok'` and finite `c3`/`vInfArr` (`main.ts:495-502`); otherwise "Pinned cell has no converged branch, so the mission cost card is unavailable." (`:864`) [read; the through-sun message shows in the pinned panel `porkchop-view.ts:1551-1553`].
2. `main.ts` passes `supportBoundaryFor(pageState.tier)` to `PorkchopView` (`:1132`), `ReturnLegPanel` (`:1166`) and the paired-return controller (`:451`), but **not** to `costCardState`; the card has no boundary input [read]. Reproduced in section 3 [measured].
3. Compare masks before segmenting when the filter is on (`compare-data.ts:336-355`), so mass follows the filter; with the filter off the mass comes from an unsupported window and a badge is added (`compare/main.ts:1159-1176`). The ordering `:1555-1566` and dominance `:665-704` read whatever mass and C3 result, so they follow the filter too [read]. I ran `computeCompareData` for 99942 both ways (section 3).
4. The MCP source has no import of `tier-assignments`, `support-boundary` or `tier-disclosure` [read, grep over `mcp/src`]. `mcp/scripts/bake-provenance.mjs` lists the runtime assets baked into the package and the tier artifact is not among them (`:12-20`) [read]. The published tarball has `dist/src/v2/porkchop/` = `delta-v.js`, `grid-compute.js`, `launch-vehicles.js` only, and no tier artifact [measured, `pkg-repro-output.json` `files`].
5. Two independent pickers, `Launch site` (`main.ts:774`, drives the DLA band) and `Launch vehicle` (`:815`); the vehicle's `site` appears only in the option label (`:832`). Changing one never changes the other [read].
6. Compare takes no site; it uses a fixed vehicle (`compare/main.ts:1429`) [read].
7. `siteId` and `vehicleId` are separate optional and required inputs and are never cross-checked; all 16 vehicle x site combinations return a mass without comment [measured, section 3d]. `explain_cell` echoes `vehicle.site` as a string (`explain-cell.ts:282`) and does nothing with it.
8. Card: `main.ts:949-951`, `:957`; Compare: `describeMass` `:440-446`, and a sentinel mass drops the row out of dominance (`:670-676`) [read].
9. `estimate-mission-cost.ts:156-159` and `explain-cell.ts:180-184` refuse with `out_of_envelope` and name the anchored domain; `vehicleCurveDomain` also supplies `publishedC3Domain` in the output (`:196-205`) [read; T14 and T21 exercise it].

Other signals that exist and already differ across surfaces, not among the four: the DLA site band (the planner card says "Not feasible at screening fidelity" for RED, the MCP returns the mass with `siteFeasible:false`, T22); and `nearZeroC3` (shown by the planner card, Compare, and all MCP cell tools) [read].

## 3. Reproduction of the review's Apophis case, in code

Case: 99942, M=0 pinned cell arriving after the support boundary. The review used an April 2029 arrival, against the repository boundary 2028-09-12 04:11 (JD 2462026.674559462) [read from the artifact].
Scripts and raw outputs: `find-cell.mjs`, `repro.mjs` -> `repro-output.json`, `page-harness.mjs` -> `page-harness-output.json`, `pkg-repro.mjs` -> `pkg-repro-output.json`.

### 3a. Planner path, exact: the real page in a fake DOM [measured]

`page-harness.mjs` compiles the real `src/v2/app/porkchop/main.ts` and the real worker logic (`installPorkchopWorker`) with `tsc`, loads `?body=asteroid-99942` in a fake DOM (copied verbatim from `tests/v2-dla-render.test.mjs`, only the worker is swapped for the real one), clicks heatmap cells and reads the rendered text. Defaults: Falcon Heavy Expendable, Cape Canaveral, one-way, filter on. Grid = the page's own 200 x 100 grid.

| pinned cell (dep to arrival) | C3 | what the **Mission cost card** shows | what the **Pinned cell panel** shows about support |
|---|---|---|---|
| 2027-07-20 to 2028-05-30 (before the boundary; control) | 5.075 | `2,374 kg delivered to 99942 Apophis (2004 MN4) (99942)`, GREEN | nothing (supported) |
| **2028-08-08 to 2029-04-14** (the review's month; C3 near zero) | 0.001175 | **`2,010 kg delivered to 99942 Apophis (2004 MN4) (99942)`, AMBER**; line "Delivered mass excludes the launch-site payload penalty for this DLA band; Aster does not model that penalty." | "Arrival is at or after this object's 2028-09-12 encounter. This cell is computed from an orbit that encounter invalidates." |
| 2030-05-12 to 2031-02-02 | 20.04 | **`235 kg delivered to ...`, GREEN** | same sentence |
| 2036-04-09 to 2036-10-25 | 5.058 | "Not feasible at screening fidelity" (DLA 61.5 deg, RED; the reason is the launch band, not the orbit) | same sentence |

In every post-boundary row the card text contains no mention of the encounter or of support (`costCardMentionsEncounter: false` in the output) [measured]. The only place the planner shows the unsupported sentence is the pinned-cell panel above it.

### 3b. Compare path [measured]

`computeCompareData` run for 99942 on Compare's locked grid (731 x 100, 2026-01-01 to 2040-01-01), Falcon Heavy Expendable, the page's fixed reference budget, tier record from the artifact:

| filter | best practical window | delivered mass | note |
|---|---|---|---|
| on (default) | dep 2027-06-03, arrival 2028-05-16 (before the boundary), C3 1.061 | 10,047 kg | `hiddenWindowCount` 11 |
| off | dep 2028-08-24, **arrival 2029-04-13** (at the encounter), C3 0.0000550 | **10,240 kg** | the page adds "ARRIVES AT OR AFTER SUPPORTED DATE" and the sentence ending "Not certified; ranking unchanged." (`supported-filter-copy.ts:134`) [read] |

(Compare's mass uses a fixed 1,000 m/s rendezvous reference, not the cell's 5.86 km/s, `compare/main.ts:193-199`; so 10,240 kg is not comparable with the planner's 2,010 kg for the same arrival.)

### 3c. MCP path at `main` [measured]

Cell: 99942, departure 2028-08-12, TOF 245.46149144254278 d, M=0 (arrival 2029-04-14, after the boundary), `vehicleId falcon-heavy-expendable`, `siteId cape-canaveral`. Called through the compiled `runEstimateMissionCost`, `runExplainCell`, `runDlaFeasibility` from `mcp/dist`.

| tool | result |
|---|---|
| `estimate_mission_cost` | **`feasible: true`**, payload 15,009.87 kg, **deliveredMass 2,013.98 kg**, site verdict AMBER, `siteFeasible: true`, C3 0.0005008 |
| `explain_cell` | `feasible: true`; geometry stage `arrivalDate "2029-04-14"`; delivered-mass stage 2,013.98 kg; no support remark anywhere |
| `dla_feasibility` | `feasible: true`; Cape Canaveral AMBER, feasible |

Same cell with a vehicle from a different site string: Vulcan VC6 and `vandenberg-sfb` returns `feasible: true`, 1,455.81 kg, site GREEN.
Other Apophis cells, same MCP, all `feasible: true` with a mass and no support remark: arrival 2029-04-27, C3 5.14, 795.67 kg; and the before-boundary control, arrival 2028-04-03, C3 5.005, 5,359.94 kg (identical behaviour before and after the boundary) [measured].

The page's 2,010 kg (3a) and the MCP's 2,013.98 kg (3c) are for neighbouring cells of the same 2029-04 encounter; the near-zero-C3 cell sits at Apophis's own Earth close approach (vInfArr 5.86 km/s) [measured].

### 3d. Other probes behind the matrix [measured, `repro-output.json` `probes`]

- **Vehicle-site.** 8 vehicles x 2 sites = 16 calls to `estimate_mission_cost` on the cell above: all 16 return a mass, none refuses, none comments. Example rows: Falcon Heavy Expendable (`KSC`) with `vandenberg-sfb` returns 2,014 kg; Vulcan VC2 (`CCSFS`) with `vandenberg-sfb` returns 794 kg.
- **Curve coverage.** On a C3 75.05 cell, `falcon-9-ft-asds`, `falcon-9-ft-rtls`, `new-glenn-standard` and `falcon-heavy-expendable` each refuse `out_of_envelope` and name their domain (0 to 10, 0 to 10, 0 to 30, 0 to 55 km^2/s^2). `dla_feasibility` on the same cell returns `feasible: true` (it has no vehicle).
- **Solver status.** On Apophis M=1 over 2028 departures (36,600 cells): 32,165 `ok`, 4,414 `no_solution`, 21 `through-sun`. For both a `no_solution` cell (2028-01-01, TOF 182.5) and a `through-sun` cell (2028-09-26, TOF 315.33) `estimate_mission_cost` returns `feasible: false` with the same reason, "Lambert solver returned no converged branch for the requested cell." The planner distinguishes them (through-sun has its own status token and refusal sentence).
- **Orbit support, L0 bodies.** At each L0 body's own lowest-C3 cell (2028 departures), `estimate_mission_cost` returned `feasible: true` with a mass for 8 of the 10 propagatable L0 bodies, for example 2018 LA (ephemeris terminated 2018-06-02, "verified destroyed") 112.79 kg, 2022 WJ1 2,316.15 kg, 2023 CX1 1,154.70 kg; the other two (2022 EB5, 3D) refused only because their lowest C3 is beyond the curve. The hyperbolic 2015 D1 **throws** `RangeError: aM must be > 0 for elliptical Kepler propagation` from `estimate_mission_cost`, `explain_cell` and `dla_feasibility` (an exception, not an envelope) [measured]. `porkchop.worker.ts`, Compare and the porkchop page all guard this case; the MCP tools do not.

## 4. The published package, `aster-mission-mcp@0.1.0`

Fetched in a throwaway folder `%TEMP%\aster-pack-w1` with `npm pack aster-mission-mcp@0.1.0` (the registry was reachable) [measured]. Tarball sha256 `7cb75ca59be9870fe7c62ff310c85d0a6071b3480ed6d8e9acc9c0b9a0c12d2c`, 18,130,578 bytes, sha1 equal to the registry's `dist.shasum`. Registry shows exactly one version, `0.1.0`, created 2026-07-10. The package's baked provenance names commit `84fefe88082d102e59867dad359d30f95cf409de`, `dirty: true`, baked 2026-07-10T19:59:49Z [measured, `baked-provenance.json` inside the tarball]. I installed only its two runtime dependencies into that folder (`npm install --omit=dev --ignore-scripts`).

Same cell as 3c, through the package's own `runEstimateMissionCost`, `runExplainCell`, `runDlaFeasibility`:

| call | published `0.1.0` | repo `main` (3c) |
|---|---|---|
| `estimate_mission_cost`, FH Expendable, Cape | `feasible: true`, payload 15,009.87 kg, **deliveredMass 2,013.98 kg**, AMBER, `siteFeasible: true` | identical to all printed digits |
| `estimate_mission_cost`, no `siteId` | `feasible: true`, 2,013.98 kg, "No launch site selected; site-band feasibility omitted." | same |
| `estimate_mission_cost`, Vulcan VC6, Vandenberg | `feasible: true`, 1,455.81 kg, GREEN | same |
| `explain_cell` | `feasible: true`; arrival date `2029-04-14`; delivered-mass stage 2,013.98 kg | same |
| `dla_feasibility` | `feasible: true`, Cape AMBER | same |
| `estimate_mission_cost` on 2015 D1 | throws `RangeError: aM must be > 0 for elliptical Kepler propagation` | same |

The review reported "about 2,028 kg and `feasible: true`". I did not have the review's exact cell. The package returns 2,013.98 kg for the cell I chose; 2,028 kg corresponds to a nearby cell in the same April 2029 arrival band, so the behaviour is the same [inferred]. The package's validity envelope reads "Departure dates limited to 2025-12-31 through 2040-12-30" in both builds [measured].

## 5. Vehicle-site pairing

Vehicles, from `launch-vehicles.ts:68-187` [read]. The `site` string comes from the NASA LSP elvperf query the curve was read from (`SLICE_13_FOUNDING.md:50-59`: "FH quoted from KSC, others CCSFS").

| vehicle | config | `site` | fairing m | anchored C3 range km^2/s^2 |
|---|---|---|---|---|
| Falcon Heavy | Expendable | `KSC` | 5.2 | 0 to 55 |
| Falcon Heavy | Recovery | `KSC` | 5.2 | 0 to 55 |
| Vulcan | VC2 | `CCSFS` | 5.4 | 0 to 55 |
| Vulcan | VC4 | `CCSFS` | 5.4 | 0 to 55 |
| Vulcan | VC6 | `CCSFS` | 5.4 | 0 to 55 |
| New Glenn | Standard | `CCSFS` | 7 | 0 to 30 |
| Falcon 9 FT | ASDS | `CCSFS` | 5.2 | 0 to 10 |
| Falcon 9 FT | RTLS | `CCSFS` | 5.2 | 0 to 10 |

Sites, from `src/v2/core/lambert/feasibility.ts:28-52` [read]:

| site `name` | latitude | iMin | iMax | dlaCeiling | source cited in the file |
|---|---|---|---|---|---|
| `Cape Canaveral` | 28.5 | 28.5 | 57 | 57 | NASA Shuttle overview 1988 azimuths 35-120 |
| `Vandenberg SFB` | 34.7 | 70 | 104 | 90 | NASA Shuttle overview 1988; USPTO 4,368,578 |

What any repository source verifies:

- Nothing maps `KSC` or `CCSFS` to `Cape Canaveral`, and nothing says any vehicle can or cannot fly from `Vandenberg SFB`. `LaunchVehicle.site` is a free string; code that touches it only prints it (`main.ts:832`, `explain-cell.ts:282`, the reference resource) [read, grep over `src/` and `mcp/src`].
- The two vehicle site strings are both the Florida east coast, and the Cape Canaveral band is the east-coast one; so the default pairing is consistent, but that is my reading and no source or test states it [inferred].
- Every vehicle curve is east-coast performance from one source. No curve is sourced for Vandenberg. `SLICE_13_FOUNDING.md:80` lists "additional launch sites" as out of scope [read]. So a `Vandenberg SFB` band applied to any of the eight vehicles is an unverified pairing [inferred].
- No test covers pairing: grep for `KSC|CCSFS` in tests hits only `mcp/test/compute-tools.test.ts:215` (a fixture string) and `tests/v2-compare-honesty.test.mjs` (the vehicle name in text) [measured].
- Compare has no site and a fixed vehicle (`compare/main.ts:1429`); the MCP's `siteId` is optional and independent; the planner has two independent pickers [read].

## 6. User-visible strings the check would add or change

No wording is proposed. This is the current text of every string on a surface that shows a delivered mass, a feasibility verdict, a ranking or an export, where an eligibility result would sit beside it, replace it, or contradict it. Template parts are shown as written.

Planner mass card, `src/v2/app/porkchop/main.ts`
- `:811` `Mission cost`
- `:815` `Launch vehicle` (picker label); `:832` option text `${vehicle.name} — ${vehicle.config} (${vehicle.site})`; `:774` `Launch site`
- `:863` `Pin a cell to price the mission.`
- `:864` `Pinned cell has no converged branch, so the mission cost card is unavailable.`
- `:873` `Not feasible at screening fidelity`
- `:877` `` `DLA ${...}° exceeds ${costCardState.readout.siteName}'s direct-injection capability; a plane change of this class consumes most of the vehicle's payload (IXPE-class), so no delivered-mass number is honest at screening fidelity.` ``
- `:895` `— (see payload row)`
- `:901` `invalid cell data` / `` `delivered to ${pageState.bodyLabel}` ``
- `:911` `` `${costCardState.band} · launch geometry` ``
- `:920` `Delivered mass excludes the launch-site payload penalty for this DLA band; Aster does not model that penalty.`
- `:949` `No delivered-mass estimate: C3 was not computed for this cell.`
- `:951` `No published payload data past this C3 — not extrapolating.`
- `:957` `Vehicle payload at this C3, before any dogleg or launch-site penalty. Not a delivered-mass estimate.`
- `:993` `Delivered mass`
- `:1017` `` `Vehicle curve: ${selectedVehicle.source}, as-of ${selectedVehicle.asOf} (queried 2026-07-02); official anchors only.` ``
- `:1018` `Interpolation: piecewise-linear between published anchors; no extrapolation — past the last published anchor the card reads "No published payload data past this C3 — not extrapolating."`
- `:799` `` `Launch-feasibility bands are a screening estimate against ${selectedLaunchSite.name}'s azimuth corridor (sourced NASA limits). Day-specific launch geometry can bind tighter — e.g. MGS launched ... Dogleg cost is priced by a two-regime screening model: ...` `` (full text at the line)
- `:747`, `:763` `Screening estimate only; day-specific geometry may differ.`
- `:1055` `Pinned cell has no converged branch, so the ΔV stack is unavailable.`
- badge labels `src/v2/porkchop/porkchop-view.ts:151-155`: `Direct`, `Raised inclination`, `Dogleg req.`

Planner pinned readout and ranking, `src/v2/porkchop/porkchop-view.ts`
- `:1549` `Solver status` (and `:1419` `` `Solver status: ${hoverReadout.status}` ``)
- `:1545` `Click a cell to pin departure/arrival values.`
- `:1605` `Screening estimate. Actual launch geometry may differ (see azimuth constraints).`
- `:1623` `Advisory: Raised-inclination injection — plane-matching is absorbed by launch geometry: zero added ΔV in this model (below screening error bars); a payload penalty for this launch site and vehicle still applies.`
- `:1633` `Dogleg required — beyond direct-injection capability; not feasible at screening fidelity (no priced number: a plane change of this class consumes most vehicle payload).`
- `:1531` `` ` · arrives at or after the ${date} encounter (unsupported region)` ``
- `src/v2/porkchop/support-boundary.ts:61-62` `` `Arrival is at or after this object's ${boundary.encounterDateLabel} encounter. ` `` + `This cell is computed from an orbit that encounter invalidates.`
- `:1500` "Grid extremes" panel: `Lowest departure C3 is not the best mission — a higher-C3 cell with shorter TOF or lower arrival v∞ may suit a given objective better.`
- `supported-filter-copy.ts` C-1 to C-17 notices (`hiddenWindowsNotice`, `noSupportedWindowNotice`, `shownUnsupportedWindowsNotice`, `lowestSupportedC3Line`, `hiddenCellsNotice`, `noSupportedCellNotice`, ...), `THROUGH_SUN_REFUSAL_COPY` = `Refused: every solution for this cell flies through the Sun (perihelion below one solar radius).`; `:214` `NO_WINDOW_WITH_FILTER_MASS_NOTE` = `no window qualifies with the filter on`

Return export, `src/v2/porkchop/return-grid-export.ts`
- `:24` `RETURN_GRID_EXPORT_FORMAT` = `aster-return-grid-columnar-v1`; `:27` `RETURN_GRID_EXPORT_COUNTS_NOTE`; `:31-38` `RETURN_GRID_NOT_EVALUATED`; the `columnNotes` string at `:280` (it states the per-cell selection rule). These are in the file Hudson would download.

Compare, `src/v2/app/compare/main.ts`
- `:854` `` `Delivered mass \u2014 ${vehicleName}` ``
- `:442-444` `beyond curve` / `` `departure energy is past the published performance curve for ${vehicleName}; the window itself is unaffected` ``
- `:451` `delivered mass could not be computed from the configured ΔV budget`; `:458` `No delivered-mass estimate: C3 was not computed for this cell.`; `:437` `no practical window`
- `:1034` `` `${mass.text} delivered after ${...} km/s ΔV budget` ``
- `:1167` `ARRIVES AT OR AFTER SUPPORTED DATE`; the note `supported-filter-copy.ts:134` `` `This window arrives ${arrival}, at or after the ${date} ${encounterBody} encounter. Aster's orbit for ${label} is not supported from then on. Not certified; ranking unchanged.` ``
- `:738`, `:740` `This row does not carry all three ranked measurements (no practical window, no delivered mass, or no computed grid), so it is not compared. Not a losing badge.` / `insufficient data`; `:723`, `:730` `nondominated`, `dominated`; `:1300` the dominance legend text
- `:1292` `Delivered mass — interpolated from the published performance curve for ${props.vehicleName}, against a fixed reference rendezvous budget of ... Rendezvous ΔV varies by target; a single reference budget is used here so the mass column is comparable across bodies, which means it is not a per-target mission estimate.`

MCP, `mcp/src/tools/`
- Tool titles and descriptions: `estimate-mission-cost.ts:44-45` `Estimate mission screening cost` / `Return the Slice 13 delivered-mass screening chain for one Lambert cell and vehicle. Unknown bodies return not_found; choosing a vehicle outside its published C3 curve returns out_of_envelope instead of extrapolating.`; `explain-cell.ts:47-48`; `dla-feasibility.ts:36-37` `Assess DLA launch-site feasibility` / `Return DLA and launch-site screening verdicts for one Lambert cell. ...`; `porkchop-scan.ts:70-71` `... return the lowest-C3 feasible cells. ...`
- `:137`, `explain-cell.ts:148`, `dla-feasibility.ts:115` `Lambert solver returned no converged branch for the requested cell.` (the one reason for every non-`ok` status)
- Assumption strings: `estimate-mission-cost.ts:150` and `dla-feasibility.ts:124` `Known-negative transfer outcomes are returned as values, not refusals.`; `explain-cell.ts:165` `Known-negative cells are returned as feasible:false values, not refusals.`; `estimate-mission-cost.ts:247` `Mission mode is one-way: no departure burn is included.`; `:254` `Selected site is outside the direct-injection screening band for this cell; delivered mass is still shown, but the launch is flagged siteFeasible:false.`; `:257` `No launch site selected; site-band feasibility omitted.`; `dla-feasibility.ts:169` `feasible:false site rows are known-negative values, not refusals.`
- Validity envelopes: `estimate-mission-cost.ts:259` and `explain-cell.ts:343` `Departure dates limited to ${...}; vehicle stage refuses beyond each published C3 curve domain.`; `dla-feasibility.ts:171` `... site verdicts are screening-level only, not day-specific launch geometry.`; `porkchop-scan.ts:193`
- Refusal text `mcp/src/tools/compute-shared.ts:233-238` `` `${makeVehicleId(vehicle)} publishes payload anchors only for C3 ${domain.minC3} through ${domain.maxC3} km^2/s^2; requested cell is C3=${c3.toFixed(3)} km^2/s^2.` `` / `` `choose a vehicle whose curve covers C3=${...}, or a cell with lower C3` `` / `Published launch-vehicle C3 domain only; no extrapolation beyond committed anchors.`
- `porkchop-scan.ts:160` `selection_rule: 'lowest departure C3 among feasible cells'`; `:191` `Cells with no converged Lambert branch are counted as feasible:false outcomes in summary, never dropped silently.`
- `mcp/README.md:19-23` the tool table rows for `porkchop_scan`, `explain_cell`, `dla_feasibility`, `estimate_mission_cost` and their "Structured refusals" column (`not_found`, `out_of_envelope`); `:36` `... infeasibility is a value, not an error.`

About page, `src/v2/app/about/main.ts`
- `:262-270` `... Delivered-mass pricing is within ...` and `:369` `... screens each window against launch-site geometry (the declination of the launch asymptote), and prices delivered mass against published launch-vehicle performance curves — across a catalog of ...` (and the founding-document link labels at `:326`, `:331`). `tests/v2-about-copy.test.mjs` asserts some of this copy.

## 7. Tests that pin behaviour the check would change [read]

These are not changes proposed; they are the existing tests whose expected values depend on the surfaces above behaving as they do today. All use Apophis cells that arrive after the 2028-09-12 boundary.

- `mcp/test/compute-tools.test.ts` T22 (departure 2027-04-07, TOF 903.49 d, arrival 2029-09-26): asserts `deliveredMass.value > 0` and `siteFeasible: false` together. T14 and T21 (pinned cell `apophis-M0`, arrival 2030-05-14): assert `out_of_envelope` for the **curve** reason with the text `0 through 55 km^2/s^2`. T4 (departure 2028-08-24, arrival about 2029-04-13) uses porkchop_scan for the near-zero-C3 assertion. T13 asserts `feasible:false` for an M=2 cell.
- `mcp/test/compute-tools.test.ts` T20 uses body 433 (tier L2, "measured-but-unbounded") as the happy path.
- `tests/v2-dla-render.test.mjs` pins the card's GREEN, AMBER, RED, beyond-curve and near-zero text on the default body (2020 FK3).
- There is no test of the mass card for an unsupported arrival, none of the MCP tools against L0 or L1 support, and none of vehicle-site pairing.

## 8. Questions for Nova (at most 8)

1. **Where does the shared check live so the MCP can use it?** The orbit-support signal needs the tier artifact (10.9 MB, `docs/tier-sizing-per-body.json`) and `support-boundary.ts`/`tier-disclosure.ts`; the published package ships none of them (`files` allowlist `mcp/package.json:10-15`, runtime-asset list `mcp/scripts/bake-provenance.mjs:12-20`) and is already 18.1 MB packed. Whole artifact, or a slim per-body boundary table baked in?
2. **What does "orbit support" mean for the 31,745 L2 bodies and the 11 L0 bodies?** L2 has a disclosure but no boundary (eligible, eligible-with-disclosure, or ineligible?); 8 L0 "verified destroyed" bodies are priced by the MCP today (section 3d); the hyperbolic 2015 D1 throws. Also: before-boundary L1 cells are fine, and the check is "arrival at or after the boundary"; is that the same test for every surface?
3. **What is the vehicle-site rule?** No source pairs them. All eight curves are east-coast (`KSC`/`CCSFS`) performance, and the second site is `Vandenberg SFB`. Is every vehicle with Vandenberg ineligible, or "unverified" with disclosure? Is `KSC` to `Cape Canaveral` a mapping Nova will state, and where does it live?
4. **What shape is the verdict on the MCP?** Today `feasible: true` means only "the solver converged" (`estimate_mission_cost` returns it with 2,014 kg for an unsupported cell and for a destroyed body). A new refusal code, a new field, or a changed meaning of `feasible`? Tests T4, T13, T14, T21, T22 pin today's behaviour (section 7), so the choice decides which tests change.
5. **Compare has no site and one fixed vehicle.** Is the vehicle-site dimension "not applicable" for Compare, does Compare need a site, or is Compare's mass column only eligible when a site is chosen?
6. **Does eligibility override the filter toggle?** With "show unsupported windows" on, Compare still shows 10,240 kg, ranks and compares on it (3b), and the note says "ranking unchanged". Do ineligible rows keep a number, lose it, or lose only the ranking and dominance?
7. **Is the DLA site band (GREEN/AMBER/RED) one of the four?** The planner card refuses a number for RED, the MCP returns the mass with `siteFeasible:false` (T22). It is a feasibility verdict that already differs between surfaces but is not among the four named dimensions.
8. **Does the `nearZeroC3` flag join the check?** The lowest-C3 cell in the review's April 2029 month is the Apophis Earth encounter itself (C3 about 0.0005, vInfArr 5.86 km/s) [measured]; the flag already exists on every surface and is separate from the four.

## 9. Files in this folder

| file | what |
|---|---|
| `RECON.md` | this report |
| `MANIFEST.md` | network responses, local inputs |
| `LOG.md` | checkpoints |
| `find-cell.mjs` | finds the lowest-C3 April 2029 Apophis cell with the repo's compiled code |
| `repro.mjs`, `repro-output.json` | planner-formula mirror, MCP tools, Compare, and probes (section 3a-3d) |
| `page-harness.mjs`, `page-harness-output.json` | the real page driven in a fake DOM (3a) |
| `pkg-repro.mjs`, `pkg-repro-output.json` | the published package, same cell (section 4) |
| `fetch-registry.mjs`, `registry-fetch.json` | registry requests with status, bytes, sha256 |

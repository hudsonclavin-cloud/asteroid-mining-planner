# Front E pre-research recon (Worker 2, read-only)

COPY-VERSION: S20-NIGHT-W2-2026-12-09-A · Reviewed by Nova (dispatch): 2026-12-09 · Everything below is LEADS until Nova reviews it.

Branch `research/s20-night-1209` from `5010164` (HEAD at start). Node v26.7.0, Windows. No product code, test, founding-doc,
`.githooks` or AGENTS file was touched. Production TypeScript was compiled into `%TEMP%\w2-front-e\build` (not committed) and called.

## 0. Verdict in five lines

1. **Verdict:** the code change at the symmetric-assumption sites is small (two callers, one signature), but Front E is **a decision, not a switch**: the measured change is km/s-scale and changes sign by reading, the default filter turns about 40% of L1 windows into a refusal, six rulings are open (§5), and §8's "3–4 h" covers none of the audit cycles that Front D needed (§4).
2. **Where the assumption lives:** exactly two production sites, `porkchop/delta-v.ts:33-35,46` and `app/porkchop/main.ts:514-515`. **Compare has no sample-return path** and the MCP has none; the symmetric charge is reached only after the user switches the porkchop mission mode from its default `one-way` to `Sample return` (§1).
3. **Size:** at the page's best cell the computed return burn is lower than the symmetric charge by a median 5–10 km/s at min-C3 cells (Δ range −28.7 to +20.3 km/s over 226 bodies), and mixed in sign (median −0.7 to +1.1 km/s, 27–83% positive) at the cells that minimize today's symmetric stack. Default-vehicle delivered mass moves by hundreds of kg, up or down.
4. **Controls:** 5 of 5 passed (P1, P2, P3 positive; N1, N2 negative), and the page's own paired return matched my independent call bit for bit in 242 of 242 body-rows with a compare window (21 + 26 + 195).
5. **Commits/HEAD:** one commit, this directory only (SHA in the coordinator message); HEAD at start `5010164`.

## 1. Every place the symmetric assumption (or a sample-return total) is used

"Symmetric" = the return departure burn is charged equal to the outbound arrival v∞ at the same cell (`departureDvFromVInf(vInfArr) = vInfArr`).

| # | Site | file:line | Formula |
|---|---|---|---|
| 1 | The assumption itself | `src/v2/porkchop/delta-v.ts:33-35` | `departureDvFromVInf(v) { return v; }` |
| 2 | ΔV stack, departure line | `src/v2/porkchop/delta-v.ts:44-46` | `departureKmps = mode==='sample-return' ? departureDvFromVInf(vInfArrKmps) : 0` |
| 3 | ΔV stack, totals | `delta-v.ts:48-57` | `subtotal = injection + rendezvous + departure + stationkeeping(0.150)`; `margin = 10% × subtotal`; `total = 1.1 × subtotal`. Injection from C3 at 6,578.137 km (`:19-27`), rendezvous = vInfArr (`:29-31`). |
| 4 | Stack state on the porkchop page | `src/v2/app/porkchop/main.ts:478-493` (call at `:490`) | `buildDeltaVStack(readout.c3, readout.vInfArr, selectedMode)`. Signature takes only the arrival v∞, so a computed return cannot reach it today. |
| 5 | Cost card departure burn | `app/porkchop/main.ts:514-515` | `departureMps = selectedMode==='sample-return' ? departureDvFromVInf(vInfArr)*1000 : 0` |
| 6 | Cost card margin and mass | `main.ts:519-527` | `marginMps = deterministicMarginPolicy(rendezvousMps, departureMps, mode).marginMps` (5% of rendezvous + departure; `launch-vehicles.ts:216-233`); `deliveredMassKg(vehicle, c3, {rendezvousMps, stationkeepingMps(150), marginMps, departureMps}, mode)` = `payloadAtC3 · exp(−Σ/(g0·320 s))` (`launch-vehicles.ts:275-321`). |
| 7 | Cost card rows | `main.ts:971-976` ("Departure burn (sample return)"), `:993-998` (Delivered mass) | display only |
| 8 | Stack rows and the assumptions sentence | `main.ts:1082-1087` ("Departure"), `:1112` | the string "departure = arrival v∞ under the symmetric-return assumption" plus `SAMPLE_RETURN_SENTENCE` |
| 9 | D-33 sentence | `src/v2/porkchop/return-leg-copy.ts:220-222` | "Sample-return totals here still assume the return burn equals the arrival v∞; the Return leg panel shows the computed return for the pinned cell." |
| 10 | Generic budget math (no assumption inside) | `launch-vehicles.ts:236-242` (`spacecraftDvTotalMps`), `:302-304` (INVALID_INPUT when sample-return has no `departureMps`) | `departureMps` is a caller input; **this file needs no change**. |
| 11 | Mode state | `main.ts:363` (default `'one-way'`), `:167` (label), `:849-853` (the select) | Default users never see a symmetric number. |
| 12 | Founding text | `src/v2/SLICE_11_FOUNDING.md:117` | "Departure ΔV (sample return) = v∞_arr (matches outbound)". Additive-only; Front E would add an amendment, not edit it. |

**Compare: no sample-return path.** `src/v2/app/compare/main.ts` never passes `missionMode` (`grep sample` finds nothing). `CompareDataParams.missionMode?` exists (`compare-data.ts:117`) and defaults to `'one-way'` (`:383,391`). The page prices every body against a fixed one-way reference budget (`compare/main.ts:193-199`: rendezvous 1,000 m/s, stationkeeping 150, margin 5% of rendezvous; passed at `:1472`; vehicle `LAUNCH_VEHICLES[0]` at `:1429`). Compare already shows the computed return as its own "Return burn" column (`compare/main.ts:799-844`, `compare-data.ts:440-493`). So "compare's delivered mass with a sample-return path" is empty today; giving compare a sample-return mass would be **a new feature**, and it would also require abandoning the fixed 1,000 m/s reference rendezvous (its own comment at `:185-192` says per-body budgets are a contract change).

**MCP: no sample-return path.** `mcp/src/tools/compute-shared.ts:238-272` (`buildOneWayMissionCost`) is one-way only; `estimate-mission-cost.ts:220` and `explain-cell.ts:317` use it. `mcp/src/resources/reference.ts:140-152` records the stack's constants only.

**Tests that pin the symmetric behaviour (all would change, each by a ruling under §9.11 item 14's class rule):**
- `src/v2/porkchop/delta-v.test.mjs:45-53` (departure = vInfArr in sample-return) and `:92` (source-string pin "departure = arrival v∞ under the symmetric-return assumption");
- `tests/v2-dla-render.test.mjs:557-569` (the rendered sentence and the D-33 string);
- `tests/v2-symmetric-return.test.mjs` pins the six-row artifact and the 0.08–5.1 derivation, not the assumption; it can stay while `symmetric-return-error.json` stays (§9.11 item 11 says the file stays, and it is no longer fetched);
- not affected: `launch-vehicles.test.mjs:249-319` and the golden (generic budget; `departureMps` is caller-supplied).

## 2. What the switch would change

**Value replaced.** The departure line becomes the asteroid-departure v∞ of the paired return the Return leg panel already computes for the pinned cell (D-6: "the spacecraft's departure burn in this model"; DEC-20-2 selects the minimum of it). Everything downstream moves with it: stack subtotal and total (`ΔTotal = 1.1 × Δ`), the cost card's departure row, its 5% margin base, and the delivered mass. Rendezvous (= outbound arrival v∞) and injection are unchanged. One-way mode is unchanged. The stack keeps no Earth-arrival burn (neither does the symmetric version); the entry-control Δv (D-11) is not in any total today. Whether it should be is a ruling (§5, Q3).

**New dependencies the totals do not have today.** The total becomes (a) asynchronous (1.0–1.2 s per pin, §9.15, the D-34/D-35 states), (b) dependent on the support filter, because DEC-20-2's selection under the filter excludes returns departing at or after the encounter, and (c) dependent on the M=0+M=1 return search.

**Refusal states that would reach a total** (the selection kinds of `supported-filter.ts:426-439`, plus the panel's states). Measured frequency, filter ON (the page default), over the cell of each reading (§3 defines A/B/C):

| State | Primary 26 (A / B / C) | Extended 200 (A / B / C) | Existing approved copy |
|---|---|---|---|
| `no-supported` | 8/21 · 10/25 · 3/25 | 13/195 · 12/199 · 2/199 | D-22, D-29 |
| `all-earth-span` | 0 · 0 · 0 | 5/195 · 16/199 · 23/199 | D-23, D-30 |
| `none-converged` | 0 | 0 | D-24, D-31 |
| `not-propagatable` | 0 | 0 | D-25, D-32 |
| computing / error / empty / no-outbound | n/a (UI states) | n/a | D-34, D-35, D-2, D-3 |

`no-supported` is an L1 phenomenon: among L1 cells, 13 of 28 (A) and 12 of 29 (B) in the extended sample (46%, 41%), and 8 of 19 (A) and 10 of 23 (B) in the primary set (42%, 43%); the all-body shares in the table include non-L1 bodies, which never hit it. With the filter OFF, 22 of the 26 selected primary A returns depart at or after the encounter (`departureAfterSupport`; 24 of the 26 bodies are L1), so the filter is what removes them. The `all-earth-span` share is the Earth fixture end (2040-12-31) and grows with late outbound arrivals (best-stack cells: 23/199 = 11.6%). These reuse the Return leg panel's causes; the stack and cost card currently have only two states ("Pin a cell…", "Pinned cell has no converged branch…", `main.ts:1049-1056`).

**Approved strings that would need new copy** (none is invented here; this is the list):
1. `Departure burn (sample return)` (`main.ts:973`) and `Departure` (`:1084`): the label must say the value is the computed return's asteroid-departure v∞, not an arrival-v∞ echo.
2. The stack's assumptions clause `departure = arrival v∞ under the symmetric-return assumption` (`main.ts:1112`): replaced by a clause naming the paired return (family, departure date) and that the selection minimizes the departure burn, not the total or the duration.
3. D-33 (`return-leg-copy.ts:220-222`): retires. It is the by-mechanism rewrite of the interim sentence (§9.11 item 11), and §9.4 item 8 says that sentence "retires with the assumption" if Front E ships.
4. A total-level refusal sentence for each of the six states above, in the stack and in the cost card (the panel's D-22..D-25, D-34, D-35 are panel-scoped; "Total ΔV" and "Delivered mass" need their own refusal text and a rule for what shows in the big number).
5. A statement that the sample-return total now depends on the filter (and, if ruled, a toggle-aware note), and that the total excludes the entry-control Δv.
6. `symmetric-return-error.json` / its disclosure: nothing is fetched; the file and `derive-symmetric-error.mjs` stay unless Hudson retires them.

## 3. Size of the change (item 3)

**Method.** Script `measure.mjs`, output `measure-output.json` (+ `measure-extended-rows.ndjson`, `measure-tables.txt`). Production modules compiled by the repo's own tsc; compare path = production `computeCompareData` with the page's constants (731×100, M=0, relative Δ5, B_min 2, 2026-01-01..2040-01-01, 200×100 paired return, default vehicle `LAUNCH_VEHICLES[0]` = Falcon Heavy, Expendable); porkchop path = production `computePorkchopGrid` (200×100, M=0 and M=1), `compositeGrids`, `filterCellsForReadouts`, `computeReturnPorkchopGrid`, `selectPairedReturn`, `derivePairedReturn`. Earth read through the DEC-20-4 indexed lookup, gated at 2,002 epochs against the production lookup (max abs diff 0).

"The page's best cell" is not a single thing, so I measured three readings (a measurement choice, flagged):
- **A, compare best window:** `bestPractical.argmin`; the return is compare's own (M=0), plus an M=0+M=1 what-if.
- **B, porkchop global minimum:** the default "both" composite, filtered as the page does, lowest selected C3; return M=0+M=1, and M=0 alone.
- **C, porkchop best sample-return stack (counterfactual):** the filtered composite cell minimizing today's symmetric `totalKmps`. The page has no readout that picks this cell; it is what a user optimizing the symmetric total would pin. Its C3 is beyond the Falcon Heavy curve (> 55) for 10 of the 25 primary cells (filter ON), so its delivered mass is "beyond curve" before and after for those, and its mass rows below are over the cells inside the curve only.

"Both families" is read two ways: the return grid at M=0 only (what compare ships) and M=0 + M=1 (what the porkchop page ships). Bodies: the dispatch five + `2000 SG344` (the third S20_01 R3 body) + 20 seeded L1 = **26**, each at filter ON and OFF; plus, **beyond the dispatch and labelled so**, 200 seeded bodies of any tier (30 are L1, 15% against 24% of the catalog). **The founding doc does not name the "S20_01 R3 bodies"**; they are in `tools/slice20-research/recon/S20_01-REPORT.md:113-120` (433, 99942, 2000 SG344), and `src/v2/data/symmetric-return-error.json` carries the same six rows. Seed 20261209 (mulberry32 over a Fisher–Yates shuffle of the sorted designations). L1 draw: 2019 LN1, 2023 HQ7, 2021 GN9, 2017 BO6, 422699, 2019 NF1, 2025 SL29, 2009 HK73, 2021 BO, 2024 RR3, 2026 FH13, 2012 YO3, 2020 DW3, 2023 ST4, 515082, 2019 EO1, 2022 AM, 161989, 2025 WH9, 449107.

**Controls (all passed; criteria fixed in the script before the run):**
- P1: S20_01 R3's six windows (433, 99942, 2000 SG344; min-C3 and best-stack) reproduced from the production grid: assumed v∞ to 3 decimals, TOF to 0.1 d, calendar date. 6/6.
- P2: XR3/LR2's committed values for 1999 AO10, 2022 SL6, 99942, 2000 SG344, 2020 FK3, 433 (assumed, return M=0 minimum, M=1 minimum on LR2's own 723×100 grid) reproduced by the production return kernel within 5e-7 km/s. 6/6.
- N1: Earth read 10 d late must break ≥5 of 6. 6/6 broke. N2: stay window shifted +100 d, same. 6/6 broke.
- P3: `departureKmps === vInfArr` in sample-return, 0 in one-way, and my `stackTotal` replicates the 10% margin.
- C4 (consistency): the page's own `pairedReturn` equals my independent M=0 call in selection kind and value: 21/21 (primary ON), 26/26 (OFF), 195/195 (extended). 0 differ.

**Distribution of Δ = computed − symmetric, km/s** (negative = the switch lowers the departure charge). Selected cells only; quantiles of n.

| Set, reading | n sel / n cell | min | p10 | median | p90 | max | share Δ>0 |
|---|---|---|---|---|---|---|---|
| Primary ON, A, M=0 | 13/21 | −16.46 | −9.70 | −8.04 | −3.12 | −0.78 | 0 |
| Primary ON, A, M=0+1 | 13/21 | −16.46 | −11.18 | −8.15 | −3.67 | −2.91 | 0 |
| Primary ON, B, M=0 | 15/25 | −15.36 | −12.43 | −5.80 | −3.23 | +1.53 | 7% |
| Primary ON, B, M=0+1 | 15/25 | −15.36 | −12.44 | −7.19 | −3.93 | +1.12 | 7% |
| Primary ON, C, M=0 | 22/25 | −5.64 | −2.12 | −0.11 | +1.68 | +4.13 | 45% |
| Primary ON, C, M=0+1 | 22/25 | −8.48 | −3.53 | −0.67 | +0.50 | +1.97 | 27% |
| Primary OFF, A, M=0+1 | 26/26 | −27.59 | −15.08 | −7.10 | −4.22 | −1.24 | 0 |
| Primary OFF, B, M=0+1 | 24/26 | −28.69 | −13.81 | −7.01 | −3.82 | −0.85 | 0 |
| Primary OFF, C, M=0 | 24/26 | −6.17 | −0.37 | +1.08 | +2.28 | +2.65 | 83% |
| Primary OFF, C, M=0+1 | 24/26 | −6.17 | −0.63 | +0.18 | +1.43 | +2.29 | 63% |
| Extended ON, A, M=0 | 177/195 | −27.87 | −18.87 | −9.65 | −4.07 | +10.45 | 3% |
| Extended ON, B, M=0+1 | 171/199 | −27.99 | −19.43 | −9.92 | −4.53 | +20.28 | 2% |
| Extended ON, C, M=0 | 174/199 | −4.00 | −1.39 | +0.14 | +2.64 | +13.87 | 56% |
| Extended ON, C, M=0+1 | 174/199 | −4.10 | −1.69 | −0.07 | +1.86 | +13.87 | 44% |

The symmetric charge at A/B cells is large (primary ON A: median 8.9 km/s, max 17.0) because min-C3 windows have a large arrival v∞; the computed return burn there is median 1.2 km/s. At C cells the symmetric charge is small by construction (median 1.5) and the computed one is not.

**Delivered-mass change, default vehicle, sample-return mode, kg** (`massAfter − massBefore`; cost-card arithmetic reproduced). Percent is not meaningful where the symmetric mass is tens of kg (it reaches 10⁶ %); kg is reported.

| Set, reading | n | min | p10 | median | p90 | max |
|---|---|---|---|---|---|---|
| Primary ON, A, M=0 | 13 | +37.9 | +58.2 | +380.8 | +517.4 | +2,431 |
| Primary ON, A, M=0+1 | 13 | +37.9 | +94.6 | +486.0 | +730.5 | +2,431 |
| Primary ON, B, M=0+1 | 15 | −1,894 | +42.9 | +463.2 | +1,334 | +1,854 |
| Primary ON, C, M=0+1 (inside curve) | 12 | −3,679 | −1,811 | +180.5 | +681.5 | +3,100 |
| Primary OFF, A, M=0+1 | 26 | +1.0 | +45.0 | +423.7 | +1,378 | +2,904 |
| Primary OFF, B, M=0+1 | 24 | +0.7 | +76.8 | +517.2 | +1,723 | +2,916 |
| Primary OFF, C, M=0+1 (inside curve) | 13 | −5,047 | −2,881 | −658.7 | +305.9 | +460.8 |
| Extended ON, A, M=0+1 | 176 | −76.9 | +6.4 | +135.3 | +859.8 | +1,793 |
| Extended ON, B, M=0+1 | 171 | −57.1 | +4.2 | +140.0 | +816.1 | +2,314 |
| Extended ON, C, M=0+1 (inside curve) | 40 | −2,491 | −877.3 | +58.5 | +837.0 | +1,536 |

Reading: at the cells the page shows as best (A, B) the switch raises the delivered mass in almost every case (the symmetric charge was the larger number). At cells chosen by minimizing today's symmetric stack (C) it lowers the mass in about half. The total ΔV stack moves by `1.1 × Δ` (e.g. primary ON A, M=0+1: median −8.97 km/s, range −18.1 to −3.2).

**Before/after for the S20_01 R3 bodies** (§6 Front E asks for this table in §9; filter OFF, compare window A, M=0+1; the symmetric value is the one live today; Δ in km/s; mass in kg, default vehicle):

| Body | Window (dep, TOF d) | Symmetric | Computed (M, stay d) | Δ | Mass before → after |
|---|---|---|---|---|---|
| 433 | 2032-06-11, 265.5 | 6.905 | 1.799 (M=1, 128) | −5.11 | 137 → 755 |
| 99942 | 2028-08-24, 232.3 | 5.841 | 1.095 (M=0, 59) | −4.75 | 287 → 1,405 |
| 2000 SG344 | 2027-08-05, 282.1 | 1.389 | 0.149 (M=0, 211) | −1.24 | 5,648 → 8,552 |
| 2020 FK3 | 2027-07-15, 265.5 | 9.194 | 0.703 (M=1, 110) | −8.49 | 30 → 516 |
| 1999 AO10 | 2038-04-10, 315.3 | 2.868 | 1.387 (M=0, 131) | −1.48 | 2,087 → 3,425 |
| 2022 SL6 | 2031-01-10, 331.9 | 9.615 | 1.090 (M=0, 317) | −8.52 | 22 → 382 |

With the filter ON the 99942 window moves (2027-06-03, 348.5 d; symmetric 4.459; computed 0.016, M=0; mass 711 → 3,142) and **2000 SG344 has no supported return at all** (every return cell departs at or after its encounter: `no-supported`).

**Duration the totals do not carry.** Selected returns (646 across the three readings) have stay 8 to 730.5 d and total mission duration (outbound TOF + stay + return TOF) of 373 to 4,065 d; the totals stay duration-blind, as the symmetric ones were (the selection minimizes departure v∞, not time).

## 4. Work estimate (item 4)

Front D, from the founding doc §9.14–§9.19: D1 (data and components), D2 (surfaces and copy; stopped once at Step 1 on D-13b, §9.16), audit 1 FAIL (2 BLOCKER, 1 FIX), fix 1, re-audit PASS (0/0/5 NOTE), then one NOTE-fix reviewed by Nova alone (§9.19 item 4), plus a Clome read and this night's live record. That is **2 build dispatches, 2 fixes, 2 audits** and roughly four copy/ruling exchanges with Hudson (§9.15 additions, §9.16 D-13b, §9.17 items 3–5, §9.19 item 1).

Front E by analogy (estimate [Speculative]; I have no hour data for Front D, only dispatch counts):
- **Build:** one dispatch, D2-sized, no new data layer (everything it needs is already computed: `pairedReturnState`, `resolvePairedReturn`). Touches `delta-v.ts` (signature), `app/porkchop/main.ts` (stack, cost card, three states), `return-leg-copy.ts`, and 3 existing tests (the ruled-change class). It is smaller than D1 and about D2 in the surfaces it touches. If compare gets a sample-return mass (not a switch, §1), add a second dispatch and a contract change.
- **Copy:** at least one Nova/Hudson approval round for the six items in §2 before the build dispatch (Front D needed four rounds, all about words the code could not know).
- **Audit:** [M] gate; the totals are the numbers users act on. One audit with a **truth sweep** (every rendered total against the kernel for a seeded body sample, both families, filter on and off, with mutants) as in Front D, because Front E is the second time Front B's numbers reach a user. Front D's first audit found 2 BLOCKERs, both in counts the panel displayed (§9.17); budget for a fix and a re-audit.
- **Total:** 1 build (2 with compare), 1–2 fixes, 2 audits, 1 live check, 1 Clome read. That is about the same dispatch count as Front D minus D1, not "3–4 h" worth; the founding doc's 3–4 h (§8) does not cover audit cycles.
- **Prerequisites already met:** DEC-20-7's gate ("only after Front B's oracle and audit pass") holds (§9.10 re-audit PASS-WITH-NOTES, §9.19 Front D PASS). Not met: rulings on §5.

## 5. Questions the rulings need (for Nova and Hudson; no answers asserted)

Q1. When the paired return is refused (`no-supported`, `all-earth-span`, computing, error), what does the sample-return **Total ΔV** and **Delivered mass** show: nothing ("—" plus a reason), the symmetric value labelled as a fallback, or a range? Measured: 38–46% of L1 windows are `no-supported` at the default filter.
Q2. Is the sample-return total allowed to **depend on the support filter** (it would flip between a number and a refusal on the toggle for L1 bodies), or is the total always computed with the filter off and flagged?
Q3. Is the **entry-control Δv** (D-11) in or out of the total? Measured: it is positive in 91–100% of selected returns (primary ON, A and B, M=0+1: median 3.95 and 2.99 km/s). Out of the total means the "total" omits the Earth end of the return; in changes the answer by that amount.
Q4. Which cell does "the sample-return total" describe? Today the stack describes the pinned outbound cell whatever the return does. With a computed return, the cell that minimizes the stack is not the cell that minimizes C3 (reading C vs A/B). Does Front E add any "best sample-return window" readout, or only change the pinned total?
Q5. Compare: out of scope (it has no sample-return path), or a new column/mass mode?
Q6. M=1: the porkchop page searches M=0 and M=1; compare M=0 only (D-28). The total on porkchop would then differ from a compare-based number for the same body; M=1 wins the selection in 54% of primary ON A cells (7 of 13) and in 46–52% of the extended A/B/C cells when both families are searched. Accept and disclose, or restrict the total to M=0?

## 6. Findings with what would falsify each

All leads, unreviewed.

1. **Two production sites hold the assumption; compare and MCP hold none.** Falsified by any other caller of `departureDvFromVInf`, `buildDeltaVStack` or `departureMps` outside `delta-v.ts`, `app/porkchop/main.ts`, `launch-vehicles.ts` and their test files (a grep of `src/`, `mcp/src` and `tools/` outside the research directories finds only those five files), or by a compare code path that passes `missionMode`.
2. **At the cells the porkchop and compare pages show, the computed return is far below the symmetric charge** (median −5.8 to −10 km/s at A/B). Falsified if P1/P2 are wrong (they reproduced S20_01 R3 and XR3 to 3 decimals and 5e-7, and N1/N2 broke as required), or by a different "best cell" choice that is also a page readout. Reading B uses `minSelectedC3` (strict `<` over ok cells, first index wins), the same rule as the page's `findGlobalMinimumCell` (`porkchop-view.ts:535-546`; `composite-grid.ts:236-240` says both pick the same cell); I did not execute `findGlobalMinimumCell`.
3. **At cells that minimize today's symmetric stack the sign is mixed** (27–83% positive depending on set and family set). This is a counterfactual reading (C), not a page readout; falsified if the page already restricts pinning to A/B-like cells (it does not; any cell can be pinned).
4. **Delivered-mass changes are hundreds of kg, up at A/B, mixed at C.** Falsified by a different default vehicle or mission-mode default (`main.ts:362-363`); the cost-card arithmetic was copied from `main.ts:512-527`, and P3 plus the page-equals-mine control cover only the return side, not a render of the card (I did not mount the page).
5. **The default filter makes ~40% of L1 compare/porkchop cells `no-supported`.** Falsified by a larger L1 sample showing a different share: the primary L1 sample is 24 bodies, the extended 30 (not stratified; L1 is 24% of the catalog), so the share has a wide interval I did not compute.
6. **`all-earth-span` is rare for A and primary cells and 8–12% of porkchop B/C cells in the extended sample.** Falsified by Slice 21's Earth extension (the share would drop to ~0); it is a fixture fact, not a code fact.
7. **Front E is not a "switch" for compare.** Falsified by a decision to scope Front E to porkchop only.
8. **Effort:** analogy-only. Falsified by any hour record for Front D or by a ruling that removes the truth sweep.

## 7. Anything surprising (list only)

- The founding doc never names the S20_01 R3 bodies.
- Compare and the MCP have no sample-return mode; the founding doc and DEC-20-7 speak as if compare might.
- The default mission mode is one-way: the symmetric assumption is invisible until a user switches the select.
- `departureMps` is a caller input in `launch-vehicles.ts`; the assumption is not in the math file.
- Best-stack cells (the minimum of today's symmetric total) are outside the default vehicle's C3 curve for 10 of 25 primary cells.
- After the switch the stack total moves by `1.10 × Δ` and the cost card's spacecraft ΔV by `1.05 × Δ` (the two margin policies, 10% of the full stack against 5% of the maneuver lines, already disclosed on the page).
- 2000 SG344 (an S20_01 R3 body) has no supported return at the default filter at all.
- Primary, filter ON: 5 of 26 bodies have no compare window (21 A cells, not 26); the A rows exclude them. Filter OFF has all 26.
- The XR3/LR2 unrounded values reproduce at 5e-7 on a 723×100 return grid, but the 200×100 production grid gives slightly different minima (e.g. 433 M=1: 1.799 here vs 1.795 in S20_01); both are screening-grade.

## 8. Files

`measure.mjs` (script), `measure-output.json` (controls, 52 primary rows, summaries), `measure-extended-rows.ndjson` (200 rows), `measure-tables.txt` (printed summary tables), `STATE.json`, this report. Re-run: `node tools/slice20-research/night-1209/w2/measure.mjs --stage all` (123 s on the laptop; compiles into `%TEMP%\w2-front-e`).

# Slice 26 (Dossier) — pre-research pack

**LEADS-grade research.** Nothing here is a DEC, an OQ closure or a locked fact. Written read-only by the S20_BURN run
(dispatch COPY-VERSION `S20-BURN-2026-11-28-A`, task G26) on the laptop, base `d0f1fc8`. Every `path:line` below was read
from the tree at that commit.

## 1. Scope (quoted from `strategy/ASTER_ROADMAP_2026-11.md` §2-§3)

**MISSING.** `strategy/ASTER_ROADMAP_2026-11.md` was not attached to the S20_BURN session and exists nowhere on the
laptop or in any git ref (see `tools/slice20-research/burn/LOG.md`, T1). No scope text is quoted from it.

Nearest committed statements (not the roadmap): `strategy/ASTER_FAMILY_MASTER_PLAN.md:74` — "**Wave 1 (post-envelope, ≥80% reuse each, pick by audience signal):** Prospect productization (naming + provenance skin on the existing site), Dossier v0 (envelope→packet export), Ledger v0 (Slice-13 extension). Each is a normal slice with the full lifecycle. Realistic: 1–2 of the three by end of 2026." The phrase "envelope→packet export" is the only committed definition of Dossier found; the dispatch's G26 asks for the envelope's fields and the porkchop pinned-cell readouts a packet must carry, which sections 2-3 answer.

## 2. Code map (read from the code)

**The EvidenceEnvelope** (`mcp/src/envelope/index.ts`; the MCP package only: no `EvidenceEnvelope`, `envelope_version` or `makeEnvelope` appears anywhere under `src/v2`, checked by `grep -rln`)

| Field of `EvidenceEnvelope<T>` (`index.ts:52-62`) | Type | What it carries | Notes |
|---|---|---|---|
| `envelope_version` | `'1'` | schema version | `index.ts:53`; zod `z.literal('1')`, `mcp/src/tools/envelope-schema.ts:37` |
| `tool` | `string` | which tool produced it | non-empty, asserted in `makeEnvelope` `:136` |
| `as_of?` | `string` | freshness | optional; the README says freshness is explicit |
| `value` | `T \| null` | the payload | null only on a refusal; `makeEnvelope` rejects null/undefined `:138-140`; every number must be finite (`assertFiniteDeep`, `:145`) |
| `confidence` | `'measured' \| 'derived' \| 'assumed'` (`index.ts:1`) | one overall grade | computed as the weakest of the provenance (`confidenceMin` `:123-132`, ranks assumed 0 < derived 1 < measured 2) |
| `provenance` | `SourceRef[]` | where each number came from | non-empty for value envelopes `:141-143`; `SourceRef` (`:3-28`) is a union of `repo` {path, commit, confidence, note?}, `external` {name, url?, retrieved, confidence, note?}, `computation` {method, code {path, commit}, confidence `'derived'`, note?}; each may carry an `id` |
| `assumptions` | `string[]` | stated assumptions | |
| `validity_envelope` | `string` | where the value holds | non-empty, asserted `:137` |
| `coverage?` | `{ returned, total, selection_rule }` (`:38-42`) | how much of a population was returned | for list-type tools |
| `refusal?` | `{ code, reason, what_would_help }` (`:46-50`), `code` in `insufficient_data \| out_of_envelope \| not_found` (`:44`) | a refusal in place of a value | built by `refuse(...)` `:169`; "what would help" is mandatory |
| leaf `Quantity` (`:30-36`) | `{ value, units, frame?, confidence?, sourceIds? }` | each number | `quantity()` `:102-121` rejects non-finite values and empty units; `validateLeafRefs` `:204` reports `sourceIds` that do not resolve to a provenance `id` |

Output schema as served to clients: `evidenceEnvelopeOutputSchema`, `mcp/src/tools/envelope-schema.ts:36` (same fields; `sourceRefSchema` `:5`, `confidenceSchema` `:3`).

**How the envelope gets its commits.** `gitCommitForPath(path)` (`mcp/src/resources/repo.js`, imported at `mcp/src/tools/compute-shared.ts:30`; used `:316`, `:325` for `src/v2/boundary/slice9-nea-catalog.ts` and `lambert-screen-cache.ts`). `mcp/scripts/bake-provenance.mjs:1-14` bakes the runtime assets and provenance into `dist/mcp/src/generated/` at publish time.

**What a packet must carry from the porkchop page** (the pinned cell and its cards)

| Item | Type / fields | File:line |
|---|---|---|
| **Pinned-cell readout** `PorkchopPinnedReadout` | `status`, `depJD`, `arrivalJD`, `tofDays`, `M`, `selectedBranchLabel`, `selectedBranchIndex`, `c3`, `vInfDep`, `vInfArr`, `dlaDeg`, `feasibility` (`'GREEN' \| 'AMBER' \| 'RED' \| null`, `src/v2/core/lambert/feasibility.ts:22`), `siteName` ("Site the feasibility class was computed against — rendered beside the badge (audit H-2)") | `src/v2/porkchop/porkchop-view.ts:195-208`; held in page state `src/v2/app/porkchop/main.ts:353` (and `globalMinimumReadout` `:354`) |
| **ΔV stack** `DeltaVStackBreakdown` | `injectionKmps`, `rendezvousKmps`, `departureKmps`, `stationkeepingKmps`, `subtotalKmps`, `marginKmps`, `totalKmps` | `src/v2/porkchop/delta-v.ts:9-17`; used by `StackState` `main.ts:135-139` |
| **Mission cost card** `CostCardState` | `readout`, `c3`, `band`, `payload` (`PayloadAtC3Result`), `rendezvousMps`, `stationkeepingMps`, `departureMps` (0 one-way), `marginMps` ("DEC-13-6: 5% of deterministic maneuver lines only"), `marginBaseText`, `deliveredKg` (null = beyond published curve or invalid input), `invalidInput` | `main.ts:143-157`; modes `MISSION_MODE_LABELS` `:159-162` (one-way, sample-return) |
| **Return cell** (Front B) | `PorkchopReturnCell` / `PorkchopReturnBranch`: `vInfEKmps`, `vInfE`, `arrivalC3`, `arrivalDeclinationDeg`, `earthArrivalTdbSeconds`, `elementProvenance`, `tier`, `support`, `refusalReason?`, and the six `notEvaluated` fields (all `null`) | `src/v2/porkchop/grid-compute.ts:70-109`, `notEvaluated` `:89-96` |
| **Entry-speed screen** | `EntrySpeedScreen`, labels `ENTRY_SPEED_METHOD_LABEL = 'entry-speed screen (two-body, inertial)'`, `NHATS_ENTRY_SPEED_LABEL`, `EARTH_MOON_CAPTURE_LABEL = 'Earth–Moon capture not evaluated'` | `src/v2/porkchop/entry-speed.ts:12-14`, `:16`, `:26` |
| **Fidelity tier and its disclosure text** | `fullTierDisclosure(tier)`, `shortTierLabel`, `L1_CRITERION`, `L2_DISCLOSURE_TEXT`, `THRESHOLD_PROVENANCE`, `TIER_LEGEND` | `src/v2/porkchop/tier-disclosure.ts:17-40`, `:90`, `:162`, `:195` |
| **Catalog-row honesty text** | `FOOTER_CLICK_HINT` and the other strings | `src/v2/app/catalog-list/honesty-disclosure.ts:37` |
| **Single-source provenance for trust-surface numbers** (INV-026) | JSON with a path and commit per row | `src/v2/data/validation-provenance.json` (`schemaVersion 1`; "Single source of truth for every number on the Front 2 validation card"); read by `src/v2/app/about/main.ts:15` |
| MCP tools that already produce per-cell envelopes | `porkchop_scan`, `explain_cell` ("ordered derivation trail for one departure/TOF cell"), `dla_feasibility`, `estimate_mission_cost` | `mcp/src/tools/porkchop-scan.ts:67`, `explain-cell.ts:43`, `dla-feasibility.ts:33`, `estimate-mission-cost.ts:40`; list in `mcp/README.md:19-22` |

## 3. Existing evidence that binds this slice

- INV-033 (`INVARIANTS.md:207`): no SourceRef path, commit, count or URL enters an envelope, fixture or provenance artifact unless confirmed to exist and match. A packet that quotes a commit or a count is subject to it.
- INV-026 (named in `strategy/SLICE21_QOL_BACKLOG_TRIAGED.md`, C1): numbers on a trust surface come from a verified source; `validation-provenance.json` is the web's mechanism.
- INV-029 (`INVARIANTS.md:203`): "Tool budget hard cap 8; a ninth tool is a founding-doc amendment, never a dispatch". Seven tools are registered today (see G29); `SLICE_20_FOUNDING.md` OQ-20-4 asks whether the last slot goes to a return tool.
- `mcp/README.md:36`: "Outputs are evidence envelopes (envelope_version 1): every Quantity leaf carries confidence and resolving source IDs; freshness is explicit via as_of".
- Front B's `notEvaluated` fields are `null` by design (`grid-compute.ts:89-96`): a packet must print them as "not evaluated", never as a number.
- DEC-20-3 (`SLICE_20_FOUNDING.md:115-120`) and DEC-18-4/5/6/10 (`SLICE_18_FOUNDING.md:73-155`): refusals, the 10⁶ km threshold and the date-not-distance disclosure unit must survive into a packet.
- Honesty rule from the dispatch constraints: screening-grade outputs are not clearances; wording on the page is the baseline (`runtime.ts:997` style disclaimers, `ENTRY_SPEED_METHOD_LABEL`).

## 4. Data needs

All packet inputs are already produced by the repository's own code; **no external dataset is required to build a packet**. What a packet must also cite (and where the repo holds it):

| Needed | Where |
|---|---|
| Catalog identity and hash | `tests/fixtures/v2/nea-catalog-slice9.json`, sha256 `f88028d2…` (G25) |
| Screening cache identity and solver commit | `tests/fixtures/v2/lambert-screen-cache.json` provenance (`solverCommit`, `catalogFixtureSha256`, `horizonsFixtureSha256`, `precomputeScriptSha256`; `src/v2/boundary/lambert-screen-cache.ts:73`) |
| Ephemeris identity | `horizons-inner-solar-system-2026-2040.json` sha256 `b278dd55…` (G21) |
| Launch-site and vehicle assumptions behind the feasibility badge and delivered mass | `siteName` in the readout; vehicle choice in `CostCardState.payload` (`main.ts:143-157`) |
| Source terms for upstream data (JPL SBDB, Horizons) | MISSING (see G21, G25) |

**Network probes: 0** (none attempted, none failed).

## 5. Candidate open questions

- **OQ-26-1** — Where is a packet made: in the browser from the pinned cell, by an MCP tool, or by a script: closes with the slice charter (MISSING) and INV-029's budget (the browser path needs no tool slot).
- **OQ-26-2** — Is the packet an `EvidenceEnvelope` verbatim, or a document that embeds one: closes with whether non-MCP surfaces may emit `envelope_version '1'` and who maintains the schema.
- **OQ-26-3** — How does the browser obtain the commit and hash strings the envelope's `provenance` requires (the web build has no git): closes with a build-time baked artifact modelled on `mcp/scripts/bake-provenance.mjs` and `validation-provenance.json`.
- **OQ-26-4** — Which pinned-cell fields are `measured`, `derived` or `assumed` (the envelope needs a grade per leaf): closes with a field-by-field table over `PorkchopPinnedReadout`, `DeltaVStackBreakdown`, `CostCardState` and the return branch.
- **OQ-26-5** — What does the packet print for each `notEvaluated` field and for refused cells (`earth-span`, `no_solution`, `stall`): closes with the DEC-20-3 text and a required "what would help" per refusal (the envelope demands one).
- **OQ-26-6** — Is a packet reproducible: can a reader recompute the cell from the packet alone (departure JD, TOF, branch, hashes): closes with the `explain_cell` derivation trail as the model.
- **OQ-26-7** — File format and integrity (JSON, Markdown, PDF; a content hash in the packet): closes with Hudson's call.

## 6. Oracle and validation candidates

1. **Envelope validity:** `makeEnvelope` and `validateLeafRefs` (`index.ts:135`, `:204`) already refuse non-finite numbers, empty provenance and dangling `sourceIds`; a packet produced through them inherits those checks; `mcp` tests (29/29) and eval (10/10) at `d0f1fc8`.
2. **Round trip:** a packet's cell values re-derived by calling `explain_cell` (or the grid) with the packet's own inputs equal the printed values.
3. **Provenance check (INV-033):** every path and commit in a packet resolves in git and every hash matches the bytes (same style of check as `tests/v2-screen-cache-provenance.test.mjs`).
4. **Honesty diff:** a packet for a refused or screening-tier cell contains the same disclosure strings as the page (`tier-disclosure.ts`, `entry-speed.ts` labels).
5. **Front B pinned cells** (`tests/fixtures/v2/return-pinned-cells.json`) as known inputs/outputs for return packets.

## 7. Risks

- **Biggest:** a packet leaves the page's context: a number that was screening-grade on screen reads as authoritative on paper. Every readout needs its tier, its site, its refusal state and its "not evaluated" lines printed with it.
- **Likeliest failure:** commit and hash strings that look right but were not verified (INV-033), because the web build has no git access at runtime.
- **Also:** the web app has no envelope code at all; moving the type out of `mcp/` without a shared package creates two schemas; a ninth MCP tool is a founding-doc amendment.
- **Out of scope here:** any new maths; the packet only reports what the existing readouts already compute.

## 8. Size

- **Roadmap's estimate: MISSING** (roadmap not supplied).
- **Measured here:** the envelope type is 1 file (`mcp/src/envelope/index.ts`, 15 exports) plus a zod output schema starting at `envelope-schema.ts:36`; the pinned-cell data is 4 interfaces (`PorkchopPinnedReadout` 13 fields, `DeltaVStackBreakdown` 7, `CostCardState` 11, `PorkchopReturnBranch` 19); the web side has 0 envelope code.
- **What changes an estimate:** where the packet is built (browser or MCP), the build-time provenance bake, per-field confidence grading, and whether the return leg is included (its readout is not wired to a pinned-panel type yet: no `PorkchopReturnPinnedReadout` type was found).

## Addendum 2026-12-01 — roadmap text for sections 1 and 8

The roadmap is now committed at `strategy/ASTER_ROADMAP_2026-11.md` (`734faa6`, sha256 `4f59059ba166a487e8673b3defa5a5748e2ef1c91d9e9f3ae45dd836752a0b59`). Sections 1 and 8 above are kept as written; this addendum supplies what they marked MISSING. The roadmap, adopted 2026-11-27, governs slice names and numbers.

**Section 1, from the roadmap's §2:**

| Slice | Name | Headline | Carried front (first) | Depends on | Est. h* | Window* |
|---|---|---|---|---|---|---|
| 26 | Aster Dossier | One-click evidence packet; absorbs "Explain This Cell" | C12 (citation-check CI, STATUS generator) | 25 | 24–32 | ≈ Jul |

**Section 1, from the roadmap's §3:**

- **26 Aster Dossier.** Export any analysis as an evidence packet: every number with provenance, every refusal shown. "Explain This Cell" ships here as the packet's per-cell view. Exit: a skeptic can re-run every number from the packet.

**Section 8, the roadmap's estimate:** 24–32 hours, window ≈ Jul; both [Speculative, ±30%] (roadmap §2 footnote).

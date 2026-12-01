# Slice 29 (Ledger + Family Link) — pre-research pack

**LEADS-grade research.** Nothing here is a DEC, an OQ closure or a locked fact. Written read-only by the S20_BURN run
(dispatch COPY-VERSION `S20-BURN-2026-11-28-A`, task G29) on the laptop, base `d0f1fc8`. Every `path:line` below was read
from the tree at that commit unless it says it was read from a remote branch.

## 1. Scope (quoted from `strategy/ASTER_ROADMAP_2026-11.md` §2-§3)

**MISSING.** `strategy/ASTER_ROADMAP_2026-11.md` was not attached to the S20_BURN session and exists nowhere on the
laptop or in any git ref (see `tools/slice20-research/burn/LOG.md`, T1). No scope text is quoted from it.

Nearest committed statements (not the roadmap):

- Ledger, `strategy/ASTER_FAMILY_MASTER_PLAN.md:36`: "| L4 | **Aster Ledger** | Does the business case close? | CHARTERED (gap in source doc — added) | Slice-13 cost model, ΔV-as-price framing | campaign economics, price-regime sensitivity; must inherit honest-numbers rules or it becomes a fake pro-forma machine |"
- Ledger charter state, `strategy/ASTER_FAMILY_CHARTERS.md:22-26`: "## §1. Aster Ledger — CHARTERED (Wave 1) … **Seat:** UNASSIGNED — founding doc gated on mothership seat assignment. **CHARTER PENDING** — awaiting session-1 charter entry from the Aster Ledger project." and `:6`: "Family-level decisions retained by the mothership, never delegated: … Ledger seat assignment."
- Wave 1, `ASTER_FAMILY_MASTER_PLAN.md:74`: "Prospect productization …, Dossier v0 (envelope→packet export), Ledger v0 (Slice-13 extension)."
- The shared contract that a second lens must use, `ASTER_FAMILY_MASTER_PLAN.md:19`: "**S1 — Evidence Core.** The machine contract (EvidenceEnvelope v1, Slice 15 DEC-15-4: Quantity leaves, weakest-link confidence, structured refusal) + the human contract … **Every lens is a renderer of envelopes.** No lens re-derives evidence semantics." and `:21`: "**S3 — Agent Interface.** aster-mcp (Slice 15). One MCP surface; future lens tools join under the same envelope contract (per-lens server vs one-server-with-namespaces is an open design question, decided when lens #2 needs tools — not before)."
- **"Family Link" has no definition in any committed text I could find.** `grep -ri "family link\|family-link\|cross-lens"` over `strategy/`, `tools/slice20-research/`, `src/v2/SLICE_20_FOUNDING.md` and `STATUS.md` returns nothing. The nearest thing is the unmerged remote branch `origin/aster-family` (tip `cbbdc46`, 14 files changed against main, read with `git show`): a "hub" for the five repositories (`strategy/family/README.md`: "This directory is the hub for … five space-engineering repositories under one house name", status "PROPOSAL, leads-grade, written 2026-10-26"), with `tools/family/family-index.mjs` (generates `MANIFEST.json`, `PROOF_SHEET.md` and `site/index.html` from `gh api` and local git). That is a repository index, not a call protocol between lenses. For this pack "Family Link" is read as the dispatch's own phrase for a cross-lens call; the definition is **MISSING**.

## 2. Code map (read from the code)

**The MCP tool registry** (`mcp/`, package `aster-mission-mcp@0.1.0`, `mcp/package.json`: `license MIT`, one `bin` entry `aster-mission-mcp` -> `dist/mcp/src/index.js`)

| What | File:line |
|---|---|
| Server object: `new McpServer({ name: 'aster-mission-mcp', version: '0.1.0' })` | `mcp/src/index.ts:13-16` |
| Registration calls, in order: `registerCatalogTools` `:18`, `registerPorkchopScanTool` `:19`, `registerExplainCellTool` `:20`, `registerDlaFeasibilityTool` `:21`, `registerEstimateMissionCostTool` `:22`, `registerGetValidationReportTool` `:23`, `registerReferenceResources` `:24` | `mcp/src/index.ts:18-24` (imports `:5-11`) |
| `registerCatalogTools` registers two tools | `mcp/src/tools/catalog.ts:6-9` (`registerSearchBodiesTool`, `registerGetBodyTool`) |
| **Seven `server.registerTool(` calls, tool names:** `search_bodies` `search-bodies.ts:22`; `get_body` `get-body.ts:14`; `porkchop_scan` `porkchop-scan.ts:67`; `explain_cell` `explain-cell.ts:43`; `dla_feasibility` `dla-feasibility.ts:33`; `estimate_mission_cost` `estimate-mission-cost.ts:40`; `get_validation_report` `get-validation-report.ts:53` | `mcp/src/tools/` |
| Resources (not tools) | `mcp/src/resources/reference.ts:164` (`server.registerResource`) |
| Tool descriptor shape: `{ title, description, inputSchema, outputSchema: evidenceEnvelopeOutputSchema, annotations: CLOSED_WORLD_TOOL_ANNOTATIONS }`, handler `async (args) => toolResult(await runX(args))` | example `estimate-mission-cost.ts:40-52`; helpers `mcp/src/tools/common.ts:1` (`CLOSED_WORLD_TOOL_ANNOTATIONS`), `:8` (`toolResult`) |
| **Envelope contract** | `mcp/src/envelope/index.ts` (fields and line numbers in the G26 pack); output schema `mcp/src/tools/envelope-schema.ts:36` |
| An input contract, as a model for a cross-lens request | `estimateMissionCostInputSchema` `estimate-mission-cost.ts:30-37`: `designation`, `departureDate` (UTC date string), `tofDays` (> 0), `M` (0, 1 or 2; default 0), `vehicleId`, `siteId?` |
| Budget | INV-029, `INVARIANTS.md:203`: "Tool budget hard cap 8; a ninth tool is a founding-doc amendment, never a dispatch". Seven tools exist, so **one slot is left**; `SLICE_20_FOUNDING.md:219-220` (OQ-20-4: "MCP: use the last tool slot (INV-029) for a return tool, or extend `porkchop_scan` / `explain_cell`.") already asks whether it goes to a return tool |
| Provenance baked at publish time (repo-bound) | `mcp/scripts/bake-provenance.mjs:1-14`; `gitCommitForPath` `mcp/src/tools/compute-shared.ts:30` (use `:316`, `:325`) |

**Ledger's substrate, the Slice 13 cost model** (`src/v2/porkchop/launch-vehicles.ts`): `LAUNCH_VEHICLES` `:68`, `payloadAtC3` `:244`, `deliveredMassKg` `:275`, `deterministicMarginMps` `:203`, `spacecraftDvTotalMps` `:236`, result guards `isBeyondCurve` `:189`, `isInvalidInput` `:193`, `isNonFiniteC3` `:197`; the card state is `CostCardState`, `src/v2/app/porkchop/main.ts:143-157` (delivered mass, ΔV lines, margin, "DEC-13-6: 5% of deterministic maneuver lines only"). **It computes delivered mass, not money.** No price, cost-per-kg or revenue dataset exists in `src/v2`, `mcp/src` or `tools` (a `grep` for `usdPerKg`, `pricePerKg`, `$/kg`, "price per kg" matches only `tools/audit/sanity-69472a3/ASTER_AUDIT_REPORT.md`).

**How a second lens's tools would register (leads from the code above).**

1. In the same server: add a `registerXTool(server)` module and one call after `index.ts:24`, using the same `registerTool` descriptor with `outputSchema: evidenceEnvelopeOutputSchema`. That takes the tool count to 8 (the cap) with one lens tool, and any more is an INV-029 amendment.
2. As a separate server: a second package with its own `McpServer`, `bin` and provenance bake (`bake-provenance.mjs` is tied to this repository's asset paths). The master plan leaves "per-lens server vs one-server-with-namespaces" open until lens #2 needs tools (`ASTER_FAMILY_MASTER_PLAN.md:21`); Ledger is the first lens that would.
3. The sub-project routing rule applies: `ASTER_FAMILY_CHARTERS.md:5` says sub-projects (Ledger, Survey, Traffic, Bench) "have no repo access" and their entries "land in this file only via mothership dispatches".

**What one cross-lens call would carry (design leads).** Take Ledger asking Transit for the cost of one cell. Everything the request needs exists today (the six fields of `estimateMissionCostInputSchema`), and the response is an `EvidenceEnvelope<T>` with `provenance`, `assumptions`, `validity_envelope`, `confidence`, optional `as_of`, and a mandatory `what_would_help` if it refuses. What the envelope cannot express today:

| Needed for a cross-lens call | Present? | Where it would have to go |
|---|---|---|
| Identity of the calling lens | no field | request side; none in `EnvelopeInput` (`index.ts:71-80`) |
| A provenance entry that points at another envelope | no: `SourceRef` has exactly three kinds, `repo`, `external`, `computation` (`index.ts:3-28`) | a fourth kind, or a `computation` ref carrying the upstream `tool` and `as_of` |
| A rule for combining `validity_envelope` strings | no | a convention (intersection of the upstream ranges) or a structured field |
| Confidence combination | yes: weakest-link, `confidenceMin` `index.ts:123-132` | reuse as is |
| Refusal propagation | partly: a downstream refusal needs its own `code` and a composed `what_would_help` (`refuse` `index.ts:169`) | convention |
| Money, price regime | none | new domain data, not in the envelope or the repo (Ledger's own import, per the master plan row) |

## 3. Existing evidence that binds this slice

- `ASTER_FAMILY_MASTER_PLAN.md:36`: Ledger "must inherit honest-numbers rules or it becomes a fake pro-forma machine"; §4 "Market honesty" (`:48-`) requires every lens to declare its market class and whether a buyer exists today; the table read through `:56` lists Transit/Prospect, aster-mcp and Dossier; the Ledger row and the rows after it were not read.
- INV-029 (tool cap 8), INV-033 (no unverified commit/path/count in an envelope; `INVARIANTS.md:207`), INV-014 (screening tiers).
- `mcp/README.md:36`: "Outputs are evidence envelopes (envelope_version 1): every Quantity leaf carries confidence and resolving source IDs; freshness is explicit via as_of".
- The proposed amendments on the aster-family branch (`strategy/ASTER_FAMILY_MASTER_PLAN.md` §9, "Lenses and Works; Rev A constants by hash-pinned snapshot only; …") are **proposals on an unmerged branch**, not binding.
- Slice 13 DECs named in the cost-card code: "Slice 13 DEC-13-4. No injection field by construction" (`src/v2/app/porkchop/main.ts:140-141`) and "DEC-13-6: 5% of deterministic maneuver lines only" (`:152`); the founding doc is `src/v2/SLICE_13_FOUNDING.md` (not re-read for this pack).

## 4. Data needs

| Dataset | Source | Licence / terms | Reachable? |
|---|---|---|---|
| Launch prices, cost per kg, campaign economics, price regimes | **none in the repository** | MISSING | not probed (no source named in the committed text) |
| Vehicle performance curves (already used) | `LAUNCH_VEHICLES`, `src/v2/porkchop/launch-vehicles.ts:68` | repo; upstream publication terms MISSING | local |
| Evidence envelopes from Transit | `estimate_mission_cost`, `porkchop_scan`, `explain_cell` | repo MIT | local, over MCP |
| Family hub facts (member repos, HEAD, licence, CI) | `tools/family/family-index.mjs` on `origin/aster-family`, which needs `gh` authenticated | MISSING | not run (unmerged branch; read only) |

**Network probes: 0** (none attempted, none failed). The branch was read from the local clone's remote-tracking ref.

## 5. Candidate open questions

- **OQ-29-1** — One server with namespaces or one server per lens (`MASTER_PLAN.md:21`): closes with the INV-029 arithmetic (7 of 8 used) and whether lens tools count against the same cap.
- **OQ-29-2** — Is a cross-lens call an MCP tool call, a library call, or a document hand-off (Dossier): closes with Hudson's ruling on the shape of "Family Link", which is undefined in committed text.
- **OQ-29-3** — Does `SourceRef` get a kind for an upstream envelope (and does that need an envelope version bump to `'2'`): closes with a spec of the minimum fields and a test that `validateLeafRefs` (`index.ts:204`) still resolves ids across the hop.
- **OQ-29-4** — Where do price and cost-per-kg numbers come from, with what grade (`measured` is not available for a forecast): closes with a data-source list and per-source terms (MISSING here).
- **OQ-29-5** — How are Ledger's assumptions (price regime, campaign cadence) separated from Transit's physics in `assumptions` and `validity_envelope`: closes with the same field-by-field grading table as OQ-26-4.
- **OQ-29-6** — What does Ledger refuse: any case where Transit refuses (`earth-span`, `out_of_envelope`, L0 tier), or where it has no price: closes with a refusal table.
- **OQ-29-7** — Who assigns the Ledger seat (retained by the mothership, `CHARTERS.md:6`): closes with that assignment; the charter entry itself is pending (`:26`).

## 6. Oracle and validation candidates

1. **Envelope round trip:** a Ledger envelope built from a Transit envelope passes `makeEnvelope` and `validateLeafRefs` and keeps the weakest upstream confidence (`confidenceMin`).
2. **Reproduction:** the same call twice yields identical `value` and the same `provenance` commits (determinism), and `mcp` tests (29/29) and the eval (10/10) at `d0f1fc8` still pass with the new tool or package.
3. **Unit and sign checks in the economics:** every currency leaf has a unit and a source id (the envelope already rejects empty units and unresolved ids).
4. **Closed-form business cases** with published launch prices, as an oracle for the arithmetic only (not for forecasts).
5. **Honest-numbers review** against the master plan's market-honesty table before any number is shown.

## 7. Risks

- **Biggest:** a Ledger that turns screening-grade physics into confident dollar figures: exactly the "fake pro-forma machine" the master plan names (`:36`).
- **Likeliest failure:** the tool budget: lens #2 arrives with several tools and one slot (INV-029), forcing the per-lens-server decision at the worst time; and "Family Link" being built before it is defined.
- **Also:** unmerged proposals on `origin/aster-family` being mistaken for rulings; the Ledger seat and charter are both pending.
- **Out of scope here:** pricing data, any forecast, anything in `src/v2/core`.

## 8. Size

- **Roadmap's estimate: MISSING** (roadmap not supplied).
- **Measured here:** the registry is one file (`mcp/src/index.ts`) with seven `registerTool` calls spread over seven tool modules; the envelope contract is reusable as is except for the cross-lens gaps in the table above; the cost model supplies delivered mass only, so every money number is new domain import.
- **What changes an estimate:** one server versus two packages; whether `envelope_version` changes; the price-data source and its terms; whether the Ledger seat and charter arrive first.

## Addendum 2026-12-01 — roadmap text for sections 1 and 8

The roadmap is now committed at `strategy/ASTER_ROADMAP_2026-11.md` (`734faa6`, sha256 `4f59059ba166a487e8673b3defa5a5748e2ef1c91d9e9f3ae45dd836752a0b59`). Sections 1 and 8 above are kept as written; this addendum supplies what they marked MISSING. The roadmap, adopted 2026-11-27, governs slice names and numbers.

**Section 1, from the roadmap's §2:**

| Slice | Name | Headline | Carried front (first) | Depends on | Est. h* | Window* |
|---|---|---|---|---|---|---|
| 29 | Ledger + Family Link | Aster Ledger v0 ("does the business case close?") and lens-to-lens messaging through the agent interface | backlog hygiene | 25, 26 | 28–36 | ≈ Nov 2027 → Jan 2028 |

**Section 1, from the roadmap's §3:**

- **29 Ledger + Family Link.** Ledger v0 on the Slice-13 cost model with the honest-numbers rules (sensitivity, i.e. "what flips GREEN→RED", ships here). Lenses call each other through the agent interface with evidence envelopes: the planner asks Ledger whether a window closes. Exit: one cross-lens question answered end to end with provenance.

**Section 8, the roadmap's estimate:** 28–36 hours, window ≈ Nov 2027 → Jan 2028; both [Speculative, ±30%] (roadmap §2 footnote).

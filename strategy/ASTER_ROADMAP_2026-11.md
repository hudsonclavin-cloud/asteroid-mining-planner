# ASTER ROADMAP — Slices 20 to 30 (2026-11)

**Status:** ADOPTED by Hudson, 2026-11-27, from a two-round multiple-choice ruling (answers recorded in §9). The order is fixed. Dates are estimates. Supersedes `strategy/ASTER_ROADMAP_2026-08.md` (rev B) and `ASTER_TIMELINE.md` (2026-10-12) for slice order; §8 shows what happened to every item in both.
**Author:** Nova. **Reread:** at every slice charter, every cut, every time a new idea asks for a seat.

---

## §1. The rules this roadmap runs on

1. **The order is fixed.** Accuracy first: better positions, then the views drawn on them, then the products. A slice may only change place by an explicit swap recorded in §11 (the log).
2. **Problems become a .5, never a new number.** A `.5` slice opens only when
   - a problem blocks the next slice, or
   - a hard date requires it (a pitch or an application).
   Its scope is the fix only, with a one-page founding doc. Slice 19.5 is the model.
3. **New ideas never become a .5.** They go to the parking list (§7). They enter the roadmap only by replacing a planned slice, with the swap recorded.
4. **Every slice opens with its carried audit front,** which is not cuttable (timeline rule 1). If it cannot fit, it moves to the next slice with a §9 entry in that slice's founding doc.
5. **The lifecycle is unchanged:** pre-research → DECs → founding doc → dispatches → audit → deploy. Math-layer slices keep audit-before-deploy.
6. **Pace (Hudson, 2026-11-27):** 8 h/week in term, 10 h/week over winter break (Dec 8 – Jan 15), 20+ h/week in summer 2027. Windows below assume this and assume no `.5` slices. Expect slips of about 30%; history so far: Slice 20 ran about 6 weeks past its window.

## §2. The slice table

| Slice | Name | Headline | Carried front (first) | Depends on | Est. h* | Window* |
|---|---|---|---|---|---|---|
| 20 | Return Leg | K1: return-leg v∞ vectors, entry-control ΔV, paired returns (IN PROGRESS) | A (done) | — | ~25 left | close ≈ late Dec 2026 |
| 21 | Horizon | Earth and planet ephemeris to 2060; a disclosure state past the truth fixture's end (2045-12-28) | D (re-runnable evidence), E6–E9, rolling-sky CI regeneration | 20 | 32–44 | ≈ Jan → early Feb 2027 |
| 22 | Gravity | n-body asteroid propagation with planetary perturbations: position fidelity beyond the orbit epoch | A-mut remainder (mutation survivors) | 21 | 40–56 | ≈ Feb → early Apr |
| 23 | Mission View | Outbound and return arcs in the 3D view inside an honest uncertainty tube | C5–C9 (doc hygiene) | 22 | 28–36 | ≈ Apr → mid-May |
| 24 | Living Sky | Planet axes corrected, Uranus and Neptune, launch sites, labels and QOL backlog | G (planetary axes, math-gated) | 21 | 24–32 | ≈ late May → early Jun |
| 25 | Aster Prospect | The catalog as a product: name and identity, lean per-body payload, About and MCP surfacing | F4 (token migration) | 23, 24 | 36–48 | ≈ Jun → early Jul |
| 26 | Aster Dossier | One-click evidence packet; absorbs "Explain This Cell" | C12 (citation-check CI, STATUS generator) | 25 | 24–32 | ≈ Jul |
| 27 | Momentum Bank | K2: Aster → Skyhook catch envelope from K1's v∞ vector | remainder of open fronts | 20, 22 | 32–40 | ≈ Aug 2027 |
| 28 | Low-Thrust | Ion-engine trajectories: thrust and coast arcs, toggleable thrust vectors | backlog hygiene | 22, 23 | 40–56 | ≈ Sep → Nov |
| 29 | Ledger + Family Link | Aster Ledger v0 ("does the business case close?") and lens-to-lens messaging through the agent interface | backlog hygiene | 25, 26 | 28–36 | ≈ Nov 2027 → Jan 2028 |
| 30 | Launch Day | Hourly launch-window refinement: site geometry, satellite conjunction screen, weather climatology (Traffic base) | backlog hygiene | 29 | 36–48 | ≈ Jan → Mar 2028 |

\* [Speculative, ±30%]. The order holds; the dates move.

## §3. What each slice must deliver (exit in one line each)

- **20 Return Leg.** Front B (math, oracle, four-lens audit) → Front C (supported-windows filter) → Front D (return panel, `VInfValue`) → Fronts E–F. Exit: return legs live with oracle evidence; Clome cold read clean; live bundles verified.
- **21 Horizon.** Earth past 2040 (26.5% of paired-return cells are refused today, SLICE_20 §9.4; 31.4% on overnight N4's coarse grid, §9.8) and the grid to 2060, with a fourth disclosure state past the truth fixture's last sample (2045-12-28, measured by the burn run; earlier documents say "2046"). The rolling sky data expires **2027-03-31**: this slice regenerates it or ships the CI cron that does. Exit: no Earth-span refusal before 2060; regenerated caches with provenance tests.
- **22 Gravity.** A frame-agnostic numerical propagator (forces as callbacks; cislunar-ready), validated against Horizons truth and poliastro matched-force runs. It attacks the drift Slice 18 measured (up to 3.3e8 km over 2026–2040). Exit: a measured, published error per tier that is smaller than today's, with a disclosure where it is not.
- **23 Mission View.** DEC-18-4's deferral ends. The arc is drawn inside a tube sized from Slice 22's measured error, not from element sigmas. Long-span data loads asynchronously (Slice 11's eager-swap cost stays respected). Exit: the tube is honest; a Clome read finds it legible, not broken.
- **24 Living Sky.** Planetary poles from the vendored PCK (G), Uranus and Neptune, launch and landing sites on WGS84, the label system and the triaged QOL backlog. Exit: axes within stated tolerance of reference images.
- **25 Aster Prospect.** Name and identity (trademark knockout first, §6), the per-body record path (the porkchop stops downloading ~9 MB to draw one body), the MCP package on the About page, catalog restyle. Exit: a stranger understands "which asteroid should we care about" in one screen.
- **26 Aster Dossier.** Export any analysis as an evidence packet: every number with provenance, every refusal shown. "Explain This Cell" ships here as the packet's per-cell view. Exit: a skeptic can re-run every number from the packet.
- **27 Momentum Bank.** K2 made real: catch envelope from K1's vector against Skyhook Rev A (hash-pinned `rev_a.json`, never quoted from memory), recoil and reboost, missed-catch safety, destination comparison. Exit: a sourced answer to "can a Rev A tip catch this return?" per body.
- **28 Low-Thrust.** Ion-engine trajectories on Slice 22's integrator, with thrust and coast arcs in Mission View. Solar sails stay out (untested, per Hudson). Exit: oracle-validated low-thrust transfers for a sample of bodies.
- **29 Ledger + Family Link.** Ledger v0 on the Slice-13 cost model with the honest-numbers rules (sensitivity, i.e. "what flips GREEN→RED", ships here). Lenses call each other through the agent interface with evidence envelopes: the planner asks Ledger whether a window closes. Exit: one cross-lens question answered end to end with provenance.
- **30 Launch Day.** The first Traffic capability, as a lens the planner can ping: on a chosen day, which hour to launch given site geometry, a satellite conjunction screen and weather climatology. Labelled screening-grade, never a real collision-avoidance or airspace clearance. Exit: an hourly window with every input's provenance and its refusal state.

## §4. Dependencies

```
20 K1 ──► 21 Horizon ──► 22 Gravity ──► 23 Mission View ──► 28 Low-Thrust
                 │              └──────────────► 27 Momentum Bank (also needs 20)
                 └──► 24 Living Sky ──► 25 Prospect ──► 26 Dossier ──► 29 Ledger + Family Link ──► 30 Launch Day
```

## §5. Pitch and application dates (the only planned use of a .5)

- Known targets: an investor or competition pitch, and the Anthropic Fellows application. Dates: **not yet given.**
- When a date is known and lands before Slice 26 closes, insert a **`.5` pitch-ready slice** right before it. Its scope:
  - polish the live site and the README;
  - write a claim sheet backed by a written prior-art check (the "I haven't found another tool that…" claim, not "first");
  - prepare a one-page evidence summary.

  Then resume the roadmap exactly where it stopped.

## §6. Company track (runs beside the slices; not slices) — STARTED NOW (Hudson, 2026-11-27)

- Hudson's stated goal (2026-11-27): Aster becomes his company. The IP and patent items **start now**, not at a trigger.
- **Trademark (started 2026-11-27).** A first knockout look, leads only, from third-party trademark mirrors and not yet confirmed on USPTO's own system:
  - "ASTER" is pending for AI and agent software in classes 9 and 42 by at least two other applicants: serial 98832683 (Global AI Platform Corporation, filed 2024-11-01, suspended), and serial 99732816 (an individual, filed 2026-03-30, classes 9/35/38/42).
  - Other live "ASTER" marks exist in unrelated classes; for example reg. 6215274 covers toner cartridges.
  - [Likely] "Aster" alone will be contested in software. A compound or distinctive name may be needed.
  - Next: a clinic clearance; the name decision stays at Slice 25.
- **Clinic (start now).** USPTO-certified law school clinics in NC: NCCU, UNC and Wake Forest. Each clinic's patent and trademark scope is to be confirmed on the USPTO clinic page. Bring three questions: is the name clearable; is anything patentable; what license and entity steps protect a student founder.
- **Patent (start now).** The only plausible candidate is the evidence-envelope and structured-refusal contract for agent tool outputs (DEC-15-4). The US one-year grace period runs from each feature's first public disclosure:
  - about **2027-07-07** for the envelope (Slice 15 locked 2026-07-07; npm publish 2026-07-10);
  - about **2027-03-27** for anything public at the first commit.

  Most other countries: rights likely already lost. The clinic confirms the dates; an invention-disclosure draft goes with the first contact. [Speculative] The odds of an eligible, novel claim are low; the cost of asking is one meeting.
- **License:** stay MIT until Slice 25, then decide for future versions. Add `TRADEMARKS.md` (the MIT license covers the code, not the name) at the next text-only dispatch, after Front B merges.
- **Dated authorship record:** connect the repo to Zenodo and cut a GitHub release (DOI plus a Software Heritage archive). This is a browser-only step and can be done now.
- **Entity:** incorporate on the first trigger: a paying customer, a contract, or a collaborator-equity question (master plan §7). At formation, a written IP assignment from Hudson to the company. Keep Aster off university resources and jobs (NC State REG 01.25.03).

## §7. Parking list (named, not scheduled; enters only by a recorded swap)

- **Live satellites as a full view** → partly in Slice 30 (conjunction screen); a full Traffic lens after Slice 30.
- **Aster Survey, Traffic (full), Risk, Depot, Flow, Ops, Atlas** → after Slice 30, by the master plan's gates.
- **God's-eye operations view** → after Slice 30, as **Aster Atlas** (master plan L12, "what does the ecosystem look like?"), built on Family Link.
  - Reference design (Hudson, 2026-11-27): `github.com/bilawalsidhu/gods-eye-view`. It puts about 22 live public layers on one photorealistic 3D globe: aircraft (OpenSky, adsb.lol), about 1,300 satellites (CelesTrak), ships (AIS), weather (GFS, ECMWF, radar, lightning), fires, earthquakes, cameras. It is driven by an AI agent through chat, voice and an MCP server.
  - Aster's version differs on one axis: every layer carries its provenance, freshness and refusal state ("a God's-eye view with receipts").
  - It is a reference, not a code source: check its license before reusing anything, and INV-024 still governs physics.
  - Launch Day (Slice 30) is its first operational use.
- Joint return objective (OQ-20-1), catalog-wide return cache (OQ-20-5), thermal perihelion limit → candidates inside Slices 21–27 by DEC, not new slices.
- Slice 16 suite in CI; retire the dead `inner-solar-system` and `earth-moon` routes; consolidate the six UTC↔TDB inlines → backlog hygiene fronts (Slices 27–30).
  - Measured 2026-12-01 (Aster Idea Bank, idea 51; re-run by Nova on Node 22): `tools/slice16-harness/test/` holds 6 files and 191 tests, all passing, and no CI job runs them (`tools/run-tests.mjs` searches only `tests/` and `src/v2/`). The fix is one step after the MCP build: `node --test tools/slice16-harness/test/*.test.mjs`. The study is archived, so the step waits; revisit at the Slice 29 charter, where Family Link may reuse the harness. Three harness docs give the directory form, which runs nothing (`tools/slice16-harness/PRE_RUN_GATE.md:56`, `tools/slice16-harness/RUNBOOK.md:41`, `RUNBOOK.md:217`).
- **Scaffold branch** `infra/next-slice-scaffold-20261106`: read-only reference until the Slice 28 charter, never merged as-is (its session broke AGENTS §2.1; ruling 2026-11-29). Anything useful from it is rebuilt under a normal dispatch.
- **LR3 mutation survivors:** 15 killed by the burn run, survivor 17 next; the remaining ~935 go to a risk-ranked backlog, not a Slice 20 obligation.
- **Facts found by the burn run that bind later slices:**
  - Slice 30: CelesTrak stopped serving 6-digit catalog numbers in TLE format on 2026-07-11, so use the GP/OMM formats.
  - Slice 27: Skyhook's on-disk `rev_a.json` is CRLF and hashes differently from K2's pin. Pin the git blob, or hash after LF normalisation.
  - Slice 30: data terms still MISSING (OpenSky returned 403; Space-Track needs an account and its user agreement read by Hudson).

## §8. What happened to the earlier plans

| Earlier item | Outcome |
|---|---|
| Aug Phase 0: rolling sky and clock, README, retire stale agents, CI for MCP, label toggle | Done |
| Aug Phase 0: MCP on the About page | → Slice 25 |
| Aug Phase 0: Slice 16 suite in CI, study index, envelope exhibits | → parking list / Slice 26 (exhibits fit Dossier) |
| Aug 17 Target Compare | Done (Slice 17) |
| Aug 18 Explain This Cell | → Slice 26 (Dossier); the agent tool `explain_cell` already ships |
| Aug 19 Sensitivity | → Slice 29 (Ledger) |
| Aug 20 Mission View | Deferred by DEC-18-4 (condition met 2026-09-02) → Slice 23 |
| Aug 21 Planets & Sites | → Slice 24 (Living Sky) |
| Aug 22 Gravity | → Slice 22 |
| Aug 23 Live Satellites | → Slice 30 (conjunction screen) and parking list |
| Oct 21 Horizon | Slice 21, unchanged |
| Oct 22 Living Sky | → Slice 24 |
| Oct 23 Prospect | → Slice 25 |
| Oct 24 Lean Payload | → a front of Slice 25 |
| Oct 25 Dossier | → Slice 26 |
| Oct 26 Momentum Bank | → Slice 27 |
| Actual 18, 19, 19.5 | Screening Fidelity, First Contact, Honest Front Door: shipped, and each displaced a planned slice for a recorded reason |

## §9. Ruling record (Hudson, 2026-11-27, multiple choice)

- **Capabilities that get a slice:** Gravity, Mission View, Low-Thrust. Live satellites not as a mothership slice.
- **Lenses by Slice 30:** Prospect, Dossier. Plus (Other): once Traffic or Ledger has a base, the family communicates. Example: the planner pings Traffic for the best hour to launch around aircraft, satellites and weather, toward a "God's-eye view".
- **Order:** accuracy first.
- **Dates that matter:** an investor or competition pitch, the Anthropic Fellows application. Plus (Other): "I want to make this my company and my future, a startup."
- **Hours:** 8 in term, 20+ in summer.
- **Family communication:** the messaging plumbing first; the Launch Day lens later.
- **Pitch dates before the products are ready:** insert a `.5` pitch-ready slice.
- **The .5 rule:** problems and hard deadlines only; new ideas go to the parking list.
- **Placements Nova proposed, approved:** Momentum Bank (27) before Low-Thrust (28); Lean Payload folded into Prospect (25); Ledger paired with Family Link (29).
- **IP and patent:** start now, not at a trigger (§6). God's-eye view defined by reference to `bilawalsidhu/gods-eye-view` (§7).

## §10. Risks (advisor block)

- **Biggest risk:** Slice 22 (Gravity) is the largest math slice yet, and every later accuracy slice depends on it. Mitigation: a scope cap in its founding doc §7, and the Slice 18 drift measurements as its acceptance baseline.
- **Most likely failure mode:** a pitch date arrives while Slices 21–24 are still accuracy work, so there is no product to show. Mitigation: the `.5` pitch-ready slice in §5. If two dates land in 2027, consider the one recorded swap this plan allows: Prospect before Living Sky.
- **Opportunity cost:** products (25–26) land around summer 2027, later than an audience-first order would put them. Accepted by ruling, for credibility.
- **What would change the plan:**
  - a named customer or partner (moves Ledger or Launch Day forward by swap);
  - summer 2027 hours well above 20/week (pulls 27–28 into summer);
  - Slice 22 showing that n-body propagation needs data Aster cannot get (a `.5` to source it).

## §11. Log (append only)

- 2026-11-27 — Adopted. Slice 20 in progress (Front B implementation run on branch `s20-front-b`).
- 2026-11-27 — Hudson approved everything, with one change: the IP and patent track starts now. First trademark knockout recorded in §6.
- 2026-11-29 — Burn run merged groundwork: pre-research packs for Slices 21–30 under `tools/slice<N>-research/prepack/` (§1 and §8 to be filled once this file is committed). Truth-fixture end corrected to 2045-12-28. Rulings: scaffold branch kept as reference only; survivor 15 loosened or dropped; survivor 11 kept.
- 2026-11-29 — Two corrections before this file entered the repository (Nova): rule 1 named §10 (the risk block) as the swap record; it is §11. Slice 21's refusal share gave only overnight N4's coarse 31.4%; the founding doc's 26.5% (§9.4) is now beside it.
- 2026-12-01 — Parking list: the Slice 16 suite's CI gap measured and kept parked, the study being archived (§7; from the Aster Idea Bank's idea 51, Hudson 2026-12-01).

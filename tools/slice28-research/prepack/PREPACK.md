# Slice 28 (Low-Thrust) — pre-research pack

**LEADS-grade research.** Nothing here is a DEC, an OQ closure or a locked fact. Written read-only by the S20_BURN run
(dispatch COPY-VERSION `S20-BURN-2026-11-28-A`, task G28) on the laptop, base `d0f1fc8`. Paths marked **[branch]** were read
with `git show origin/infra/next-slice-scaffold-20261106:<path>` after `git fetch`; the branch is **not merged** and its code is **not on main**. Web
material is flagged official or third-party and says whether the page itself was opened. Probe raw bodies are in
`C:\Users\hudso\s20-burn-store\probes\g28\` (not committed).

## 1. Scope (quoted from `strategy/ASTER_ROADMAP_2026-11.md` §2-§3)

**MISSING.** `strategy/ASTER_ROADMAP_2026-11.md` was not attached to the S20_BURN session and exists nowhere on the
laptop or in any git ref (see `tools/slice20-research/burn/LOG.md`, T1). No scope text is quoted from it.

Nearest committed statements (older numbering; not the roadmap):

- `strategy/INTAKE_2026-09-11_EXTERNAL_AI_SESSION.md:138-139` — "Current wants: data past 2040, low-thrust modeling (**ion engines only**; he considers solar sails too untested), true live data, better visuals."
- `src/v2/SLICE_11_FOUNDING.md:364` — "Low-thrust (SEP) ΔV accounting (Query 3 Section 9, deferred)"; `src/v2/SLICE_13_FOUNDING.md:80` (out of scope list) — "…SEP low-thrust trajectories (Query-3 §9); cost in dollars …". Neither names a destination slice.
- **[branch]** `src/v2/SLICE_21_FOUNDING.md:1-12`, a DRAFT ("Slice 21 — Horizon & Propulsion Scaffolds", "STATUS: DRAFT — pending Hudson review and lock. Every §3 entry is PROPOSED"), written 2026-11-06 at main `cec19e7`: it "lays the flag-gated groundwork for low-thrust (ion-only) transfers and for live orbital-element sources — without changing any number a user sees until each part is ruled, audited and enabled." Its **DEC-21-3** (`:70`, PROPOSED): "Low-thrust baseline method is Hudson's call (OQ-21-2); the scaffold admits all three." Its **OQ-21-2** (`:101-102`): "Which low-thrust propagation method is the screening-grade baseline: Edelbaum analytic, Sims-Flanagan impulsive segments, or direct integration? Hudson's call at lock; the scaffold interface admits all three. OPEN." That draft numbers low-thrust inside Slice 21; the dispatch's roadmap numbers it Slice 28.

**Provenance of the branch.** `AGENTS.md` §2.1 amendment (2026-11-09, `AGENTS.md:160-169`) records the origin of the rule: "the 2026-11-06 scaffold session inherited an uncapped swarm prompt, spawned 83 agents for a review the dispatch did not ask for, and executed a dispatch written without the timeline." The branch's tip is `b1f3f87` (2026-11-06 22:10 UTC; merge base `cec19e7`), 18 commits including "review follow-up" fixes. Treat its code as an unaudited proposal.

## 2. Code map (read from the code)

**What the scaffold branch contains** (21 files, +2,015 / -9 against main; `git diff --stat origin/main...origin/infra/next-slice-scaffold-20261106`)

| Area | Files **[branch]** | What it is |
|---|---|---|
| Low-thrust, no UI | `src/v2/lowthrust/edelbaum.ts` (82 lines), `types.ts` (124), `__tests__/edelbaum.test.mjs` (4 tests), `edelbaum-oracle.test.mjs` (2 tests), `types.test.mjs` (3 tests) | an analytic Edelbaum estimate and data shapes |
| Flags | `src/v2/flags.ts:9-32` (`FeatureFlags`, `FEATURE_FLAGS = { LOW_THRUST_ENABLED: false, LIVE_DATA_ENABLED: false }`), `__tests__/flags.test.mjs`, `__tests__/flags-off-renders-unchanged.test.mjs` | "every flag here defaults to OFF … nothing in src/v2/app reads these flags yet" (`flags.ts` header) |
| Live data | `src/v2/livedata/adapter.ts` (`OrbitSource` `:25`, `OrbitSourceError` `:33`), `fixtureSource.ts`, `sbdbSource.ts` (211 lines), `fixture-orbits.json`, tests | flag-gated adapters; SBDB source is mocked |
| Research | `tools/slice21-research/ephemeris-coverage/{README.md, measure.mjs}`, `tools/slice21-research/data/ephemeris-coverage.json` | ephemeris-boundary measurement (overlaps G21) |
| Docs and edits to main files | `src/v2/SLICE_21_FOUNDING.md` (184 lines, DRAFT), small edits to `src/v2/app/porkchop/main.ts`, `src/v2/app/compare/main.ts`, `src/v2/data/validation-provenance.json`, `tests/v2-dla-render.test.mjs` | caveat/label fixes; **those edits are not on main** |

**What the low-thrust code assumes** (`src/v2/lowthrust/edelbaum.ts` **[branch]**, header `:1-19`): "Screening-grade analytic estimate. Assumes continuous tangential thrust at constant acceleration, circular coplanar orbits, no eclipses, no mass flow, no plane change. Not a trajectory: it yields a ΔV and a time of flight, never a path. Reference form: Edelbaum (1961), coplanar case Δi = 0, where ΔV = |V0 − V1| with V = sqrt(μ / r) the circular speed at each radius, and time of flight = ΔV / a for constant acceleration a." It states its own bias (`:11-14`): with a = F/m0, "ΔV / a is an UPPER bound on the constant-thrust time of flight; the mass-flow value is (m0 · ve / F) · (1 − exp(−ΔV / ve)), roughly 9 % lower for Isp 3000 s and ΔV ≈ 5.5 km/s", and that "Solar-power throttling with heliocentric distance … is likewise not modelled". Exports: `EdelbaumTransferInput` `:22`, `EdelbaumTransfer` `:33` (`fidelity: 'screening-analytic-edelbaum-coplanar'`), `circularSpeedMps` `:44`, `edelbaumCoplanarDeltaVMps` `:51`, `edelbaumTimeOfFlightSeconds` `:56`, `edelbaumCircularTransfer` `:65`. Line 17: "Math-layer code: flag-gated OFF (src/v2/flags.ts LOW_THRUST_ENABLED) and must pass the multi-agent audit before any slice enables it."

`src/v2/lowthrust/types.ts` **[branch]**: header "ion engines only; no solar sails — Hudson, Sep 2026" and "these are DATA SHAPES, not a propagator"; `LowThrustEngine` `:12` (`thrustN`, `ispS`, `powerW`), `ThrustDirection = 'tangential' | 'custom'` `:23`, `ThrustSegment` `:26` (`startJD`, `endJD`, `throttle` in [0, 1], `direction`, `vector?`), `LowThrustLeg` `:42` (`departJD`, `arriveJD`, `segments`), `STANDARD_GRAVITY_MPS2 = 9.80665` `:51`, `exhaustVelocityMps` `:54`, `thrustAccelerationMps2` `:60`, `validateLowThrustLeg` `:78`. Not modelled in the module: "eclipses, power throttling with heliocentric distance, mass flow, plane change, gravity assists".

**The branch's own oracle** (`__tests__/edelbaum-oracle.test.mjs:1-18` **[branch]**): "a two-body RK4 propagation with continuous tangential thrust at constant acceleration a, started on a circular orbit of radius r0 and stopped when the osculating semi-major axis reaches r1 … the propagated ΔV must converge to |√(μ/r0) − √(μ/r1)| as a/g shrinks". It reports, for 1 AU to 1.5 AU with μ = GM_SUN: a = 1e-4 m/s² (a/g = 1.7e-2) −0.96 %; 3e-5 −0.10 %; 1e-5 −0.0046 %; 3e-6 −0.0009 %. It states what it does **not** verify: "the time-of-flight relation under mass flow, eclipses, plane change, or any published reference value. A published value is still owed to the multi-agent audit before LOW_THRUST_ENABLED is ever set true."

**What main already has that low-thrust would build on** (read at `d0f1fc8`)

| Existing piece | File:line |
|---|---|
| Two-body Kepler propagation of an asteroid or a conic arc | `src/v2/core/propagators/keplerian.ts:197` (`propagateKeplerianStateVectors`), `:263` (`propagateKeplerianState`); Sun GM `:11` |
| Lambert solver over (r1, r2, TOF, μ, M) | `src/v2/core/lambert/lambert-multi-rev.ts:276` (`lambertMultiRev`), `src/v2/core/lambert/izzo.ts:60` (`lambert`) |
| The grid's propagator seam (a different propagator can be injected) | `src/v2/porkchop/grid-compute.ts:116-125`; supplied at `porkchop.worker.ts:230-231` |
| Entry-speed screen and ΔV stack that low-thrust ΔV would replace or sit beside | `src/v2/porkchop/entry-speed.ts:26`, `src/v2/porkchop/delta-v.ts:9-17` (`DeltaVStackBreakdown`); `estimate_mission_cost` in the MCP |
| Slice 13 `SEP` deferral | `SLICE_11_FOUNDING.md:364`, `SLICE_13_FOUNDING.md:80` |

**Dependency on Slice 22's integrator (G22 pack).** Edelbaum needs none (closed form). **Sims-Flanagan needs none** either: it joins Kepler conic arcs with impulsive ΔVs and solves a non-linear program for match-point residuals (`keplerian.ts` supplies the conics; an optimizer is new). **Direct integration of a thrusting leg is the case that needs Slice 22's integrator**: thrust enters as a non-conservative acceleration callback. The August roadmap text for Slice 22 already specifies "perturbations as acceleration callbacks" (`strategy/ASTER_ROADMAP_2026-08.md:111-112`), and the IAS15 abstract (G22 pack, arXiv:1409.4779) says it "can handle conservative as well as non-conservative forces". The branch's RK4 test oracle is a throwaway scratch integrator, not a proposal for the real one.

## 3. Existing evidence that binds this slice

- `AGENTS.md` §2 STOP gate: a math-layer change needs "an external oracle" value before commit; **the branch's oracle is a different method (RK4) but not an external published value** (its own header says so).
- INV-014 (screening tiers) and the honesty layer: everything low-thrust is "screening-grade", never "a trajectory" until an integrator and an audit exist (`edelbaum.ts:3-9`).
- `INVARIANTS.md` three-gate and audit rules: multi-agent audit before deploy for any new math (`AGENTS.md` §2 and the `multi-agent-audit` skill named at `SLICE_21_FOUNDING.md:74` **[branch]**).
- DEC-18-4/5/6/10 (`SLICE_18_FOUNDING.md:73-155`) on honest disclosure of drift: a low-thrust arc that uses a two-body model inherits the same drift disclosure (G22 pack).
- Hudson's constraint: ion engines only, no solar sails (`INTAKE:138-139`; `types.ts` header **[branch]**).

## 4. Data needs

| Dataset | Source | Licence / terms | Reachable? |
|---|---|---|---|
| Ion-engine performance (thrust, Isp, power) for real engines | **none in the repository**; the scaffold's `LowThrustEngine` is a shape with no data | MISSING | not probed |
| Solar-power throttling vs heliocentric distance | not modelled anywhere | MISSING | not probed |
| Reference low-thrust solutions to check against (published values) | the scaffold says "a published value is still owed" | MISSING | not probed |
| NEA target orbits | the catalog (`slice9-nea-catalog.ts:38-64`) | MIT repo | local |

**Probes and web results this run**

| Request | UTC | HTTP | Bytes | sha256 / note |
|---|---|---|---:|---|
| `https://ntrs.nasa.gov/citations/20000057422` (**official**, first try) | 2026-11-28T08:14:27Z | — | — | **failed**: "The operation was aborted due to timeout" (60 s client limit) |
| same, retry | 2026-11-28T08:15:40Z | 200 | 91,301 | `9873a9467374e1b79883897501b1131bcc4ac120c915c42e300dea263b863eb1` |
| `https://arxiv.org/abs/1802.02418` (**third-party** host) | 2026-11-28T08:15:29Z | 200 | 43,522 | `df6f1028b8b1aab49d218e645be4b2dd6661d2909e84ccdac0f6d40f23ef6cdc` |
| `https://doi.org/10.2514/8.5723` (Edelbaum 1961 DOI) | 2026-11-28T08:15:32Z | **403** | 5,595 | `c438f4c3cc4b63269b7972f19eedfed1f1fa5dd1137fd299a904d18ccd2d6e49`; the body is a "Just a moment..." bot-check page; **not retried or worked around** |

Probe tally for this pack: 4 requests; 2 returned HTTP 200 (the NTRS retry and arXiv), 1 timed out (the first NTRS try) and 1 returned 403 (the DOI). Four `WebSearch` calls were also made; their summaries are leads only.

**Leads on low-thrust screening methods**

| Lead | Source and status | What was read |
|---|---|---|
| Sims-Flanagan direct method | J. A. Sims and S. N. Flanagan (both JPL per the page), *Preliminary Design of Low-Thrust Interplanetary Missions*, NASA NTRS record 20000057422 (**official**, opened). The record lists "Publication Date January 1, 1997" and "Copyright Work of the US Gov. Public Use Permitted." | The page's first sentences: "For interplanetary missions, highly efficient electric propulsion systems can be used to increase the mass delivered to the destination and/or reduce the trip time over typical chemical propulsion systems." The conference number "AAS 99-338" is **unverified** (a search found one PDF citing a different Sims paper as AAS 97-726); the "impulsive ΔVs joined by conic arcs" description is from other papers' summaries (third-party), not read from the PDF |
| Edelbaum analytic | T. N. Edelbaum, *Propulsion Requirements for Controllable Satellites*, ARS Journal 31(8):1079-1089 (1961), DOI 10.2514/8.5723 (**third-party** bibliographic data from a search summary; the DOI page returned 403) | **not read**; the formula in `edelbaum.ts` is the scaffold author's statement |
| Shape-based preliminary design | Petropoulos and Longuski, shape-based method for low-thrust gravity-assist design (Purdue dissertation page and later citing papers found by search; **third-party**) | the 2004 *Journal of Spacecraft and Rockets* citation could not be confirmed; abstract page not opened; the method (exponential sinusoid, planar) is from a citing paper's summary |
| Whether the model changes the ranking | A. Mereta and D. Izzo, *Target selection for a small low-thrust mission to near-Earth asteroids*, arXiv:1802.02418 (**third-party**, abstract page opened) | "We consider five increasingly complex trajectory models: impulsive, Lambert, nuclear electric propulsion, nuclear electric propulsion including the Earth's gravity, solar electric propulsion including the Earth's gravity … the use of chemical propulsion surrogates leads to favouring less attractive options 19% of times, a percentage that drops to 8% already using a simple nuclear electric propulsion model that neglects the Earth's gravity effects and thrust dependence on the solar distance." |
| Other starting points named by a search summary and not opened | De Smet et al. (NHATS extended with SEP); Ceriotti et al. 2020 (SEP and solar-sail NEO rendezvous) | citations MISSING |

## 5. Candidate open questions

- **OQ-28-1** — Which method is the screening-grade baseline: Edelbaum, Sims-Flanagan or direct integration (this is OQ-21-2 of the scaffold draft): closes with Hudson's ruling plus, for each, whether it needs Slice 22's integrator (section 2: only direct integration does).
- **OQ-28-2** — Is a circular coplanar Edelbaum figure meaningful for NEAs at all (their orbits are eccentric and inclined; the scaffold itself calls it "not a trajectory"): closes with a comparison, for the 17 NEAs in `nea-drift-truth-2026-2046.json`, of the Edelbaum number against a Sims-Flanagan or integrated one.
- **OQ-28-3** — What engine and power data does a user choose from, and where does it come from (none in the repo): closes with a data-source list and terms.
- **OQ-28-4** — How does a low-thrust ΔV sit in the existing stack: replace `DeltaVStackBreakdown.injectionKmps`/`rendezvousKmps`, or add a mode beside one-way and sample-return (`main.ts:159-162`): closes with a ruling and the cost-card DECs.
- **OQ-28-5** — Does ranking change enough to justify it for this catalog: closes with a measurement in the style of Mereta and Izzo (their 19% / 8%) on Aster's own target set.
- **OQ-28-6** — What happens to the unmerged scaffold branch (adopt, rebase and audit, or discard): closes with Hudson's call; it also carries unrelated caveat fixes to `porkchop/main.ts`, `compare/main.ts` and `validation-provenance.json` that are not on main.
- **OQ-28-7** — How is mass flow handled (the scaffold's own bias note: about 9% for Isp 3000 s and ΔV 5.5 km/s): closes with the rocket-equation form already in its header and a test against it.

## 6. Oracle and validation candidates

1. **Published reference solutions** (the scaffold says one is still owed): a low-thrust transfer with a published ΔV and TOF reproduced within a stated tolerance. Source MISSING; Sims-Flanagan's NTRS record is a place to look, unread.
2. **Method cross-check:** the scaffold's RK4 constant-tangential-acceleration integration (converges to Edelbaum as a/g → 0: measured −0.96 % at a/g = 1.7e-2 down to −0.0009 % at 5.1e-4) as a closure test for any new propagator.
3. **Mass-flow closed form:** `(m0 · ve / F) · (1 − exp(−ΔV / ve))` against numerical thrust integration (the scaffold's stated bias, about 9% at Isp 3000 s and 5.5 km/s).
4. **Closure and energy checks** for a direct-integration leg (G22 pack, section 6).
5. **Ranking sensitivity** (Mereta and Izzo style): rank the same targets under Lambert-impulsive and under the chosen low-thrust model and report the disagreement fraction.

## 7. Risks

- **Biggest:** presenting a closed-form number (circular, coplanar, no mass flow) as a mission ΔV for an eccentric, inclined NEA; the scaffold's honesty statement exists to prevent that and any UI must carry it.
- **Likeliest failure:** adopting the unmerged branch wholesale: it came from a session that violated the later-recorded agent rules, it bundles unrelated edits to protected-adjacent UI files, and its tests were never run on main in this pack.
- **Also:** an optimizer (Sims-Flanagan) is a new numerical dependency with its own convergence and audit burden; engine data has no source.
- **Out of scope here:** solar sails (excluded by Hudson), gravity assists, eclipses, the UI for colour-coded thrust/coast arcs (named in `types.ts` header as a later consumer).

## 8. Size

- **Roadmap's estimate: MISSING** (roadmap not supplied).
- **Measured here:** the scaffold is 206 lines of low-thrust source (`edelbaum.ts` 82 + `types.ts` 124) and 317 lines of low-thrust tests (121 + 116 + 80), plus the 184-line draft founding doc; the Edelbaum path needs no integrator; Sims-Flanagan needs an optimizer; direct integration needs Slice 22's integrator.
- **What changes an estimate:** which of the three methods is chosen; whether the scaffold branch is reused or rewritten; whether engine data and published oracles can be sourced; the multi-agent audit required before any flag turns on.

## Addendum 2026-12-01 — roadmap text for sections 1 and 8

The roadmap is now committed at `strategy/ASTER_ROADMAP_2026-11.md` (`734faa6`, sha256 `4f59059ba166a487e8673b3defa5a5748e2ef1c91d9e9f3ae45dd836752a0b59`). Sections 1 and 8 above are kept as written; this addendum supplies what they marked MISSING. The roadmap, adopted 2026-11-27, governs slice names and numbers.

**Section 1, from the roadmap's §2:**

| Slice | Name | Headline | Carried front (first) | Depends on | Est. h* | Window* |
|---|---|---|---|---|---|---|
| 28 | Low-Thrust | Ion-engine trajectories: thrust and coast arcs, toggleable thrust vectors | backlog hygiene | 22, 23 | 40–56 | ≈ Sep → Nov |

**Section 1, from the roadmap's §3:**

- **28 Low-Thrust.** Ion-engine trajectories on Slice 22's integrator, with thrust and coast arcs in Mission View. Solar sails stay out (untested, per Hudson). Exit: oracle-validated low-thrust transfers for a sample of bodies.

**Section 8, the roadmap's estimate:** 40–56 hours, window ≈ Sep → Nov; both [Speculative, ±30%] (roadmap §2 footnote).

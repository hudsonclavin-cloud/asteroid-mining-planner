# SLICE 20 — RETURN LEG — FOUNDING DOCUMENT

STATUS: DRAFT — not locked. Hudson rules the PROPOSED DECs and locks with a dated line in §9.
Repo home when committed: `src/v2/SLICE_20_FOUNDING.md` (protected path; Hudson hand-commits).
Additive-only once committed. Written by Nova on 2026-11-04 at main = `674b5b9`.

## §1. Purpose and scope

Aster plans only the outbound leg. Mining is a round trip. Slice 20 adds **K1: the asteroid → Earth return leg**,
computed per body as a screening-fidelity Lambert grid. It exports the Earth-arrival hyperbolic excess velocity as a
**vector with its epoch**, not a scalar. K1 is also the prerequisite for K2 (the Momentum Bank, Slice 26).

Slice 20 also carries Front A, the audit's "tests that can fail" plus the work Slice 19.5 routed here. Per
ASTER_TIMELINE §1 rule 1, Front A is the first front and is not cuttable.

The slice also settles two honesty questions that are open on the live site today:
- **OQ-19-4:** compare shows "best windows" that arrive after the date Aster can vouch for the asteroid's orbit.
- **The symmetric-return assumption:** sample-return mode charges the return departure burn as equal to the outbound
  arrival v∞. The S20_01 recon measured that charge off by 0.08–5.1 km/s, in both directions.

IN SCOPE: Fronts A–F (§6).

OUT OF SCOPE (each with its destination):
- Extending the Earth ephemeris past 2040-12-31: Slice 21 H0, which already owns fixture regeneration and
  `horizonsFixtureSha256` (DEC-20-3).
- A catalog-wide return screening cache, and the catalog's supported-window filter: Slice 21 (DEC-20-6).
- B-plane targeting, entry flight-path angle, entry location, Earth–Moon capture, tether catch: not computed;
  reported as "not evaluated" (DEC-20-1). Catch is K2, Slice 26.
- Precision-per-tier policy (B11): Slice 22.
- Planetary axes (Front G): Slice 22.

## §2. Inputs and pre-research

All on `main` unless stated.

- **S20_01 recon** (read-only), `tools/slice20-research/recon/S20_01-REPORT.md` (`4b75726`). Findings this doc rests
  on:
  - **Kernel is swap-only.** Feeding the unedited `computePorkchopGrid` swapped providers gives the return-leg v∞
    bit-identically. The work is around the kernel:
    - Earth must be read at **arrival** epochs;
    - the v∞ vectors are stripped at the worker boundary (`porkchop.worker.ts:73-86`);
    - selection, segmentation and support are keyed to departure C3 and the arrival epoch.
  - **Earth fixture** `horizons-inner-solar-system-2026-2040.json` ends **2040-12-31**. Return arrivals need up to
    2044-12-31 (return departures to 2040), 2049-12-31 (chained) or 2052-01-01 (chained plus a 2-year return window).
    The latest return departure that keeps a 1826.25 d TOF inside the fixture is **2035-12-31**.
  - **Compute:** the existing linear-scan Earth lookup makes a return grid ~10× slower (2.7 s/body). An indexed lookup
    gives identical states (max abs diff 0) at 145–221 ms/body.
  - **Symmetric-return error:** 0.08–5.1 km/s across six rows, sign changing (overcharges at min-C3 windows,
    undercharges at the windows sample-return mode picks). Exploratory, unvalidated.
  - **Support** (`support-boundary.ts`) is a statement about the epoch at which the asteroid's Keplerian elements are
    evaluated. For a return leg that is asteroid **departure**.
  - **OQ-19-4 size:** 7,400 of 10,150 L1 catalog best windows (72.9%) arrive after support. On the live compare grid
    it is 7,211; **556 L1 bodies have no supported cell at all**.
  - **Oracle:** poliastro 0.17 (venv `~/.aster-slice11-venv`) matched 90 return cells to 2e-15. The committed driver is
    POSIX-only and writes into the repo.
  - **K2** consumes a scalar v∞ and one declination today; a real catch needs vector, epoch and B-plane.
  - **MCP (R14):** `marginDeg` lives only in the adapter and is pinned by eval P9; unknown-`siteId` is pinned by unit
    test T19. INV-029 leaves one free tool slot of 8.
- **S20_02 literature pass** (leads, unverified): `tools/slice20-research/literature/S20_02_return_leg_perplexity.md`.
- **S20_03 verification pass:** `tools/slice20-research/literature/S20_03_verify_return_leg_results.md`. Values this doc
  may use (all CONFIRMED there, convention as stated):
  - NHATS entry-speed criterion: **≤ 12 km/s at 125 km altitude**; NHATS does not state inertial vs
    atmosphere-relative.
  - NHATS minimum asteroid stay: **8 days**. NHATS total round trip ≤ 450 days.
  - NHATS solves outbound and return as separate Lambert legs over independently varied outbound TOF, stay and
    inbound TOF; it does not assume symmetric return.
  - OSIRIS-REx: atmosphere-relative entry speed ≤ 12.4 km/s (requirement); interface radius 6503.142 km.
    Stardust: 12.9 km/s inertial at radius 6503.14 km. Reference context only; neither is an arrival-v∞ value.
  - `poliastro.iod.vallado.lambert` (0.17.0) is a non-Izzo (universal-variable) solver, **M = 0 only**.
  - NOT usable: the Keck 2012 return C3 range (UNVERIFIABLE; only 2008 HU4 at 1.8 km²/s² has partial support), and
    any low-v∞ validity threshold (UNVERIFIABLE; none exists in the literature found).
- **K2 prototype**, PR #1 (`origin/claude/k2-momentum-bank`, `8cb8d54`, tools-only, CI green, open): first research
  artifact; merged before Front B.
- **Carried rulings:** R14 (DEC-15-8 / INV-027, `SLICE_19_5_FOUNDING.md` §9.1); OQ-19-4 (ruled below, DEC-20-6);
  the Slice 19.5 §9.3 residuals routed to Slice 20 (F2 remainder, breadth-qualifier copy, cached-vs-recomputed copy,
  the FIX2 G4 source-text guards).
- **Pre-slice maintenance, already shipped:** the solar-system view's ephemeris window rolled to
  2026-11-01..2027-03-31 TDB (`s20-eph-roll`, merged at `674b5b9`); next refresh due before 2027-03-31.

## §3. Decisions

Status per DEC: RULED (Hudson has decided) · PROPOSED (needs Hudson).

### DEC-20-1 — K1 output contract. PROPOSED.
- **Quantity:** `v∞,E = v_Lambert,arrival(t_E) − v_Earth(t_E)`, the patched-conic incoming Earth-relative asymptotic
  velocity: spacecraft velocity relative to Earth, in the direction of inbound motion.
- **Exported per return window:**
  - asteroid departure epoch and Earth arrival epoch (TDB, tagged);
  - the v∞,E vector (km/s, ICRF equatorial axes, the frame `dla.ts` already uses), its magnitude and arrival C3;
  - the asteroid-departure v∞ vector and magnitude (the spacecraft's departure burn in this model);
  - the Lambert endpoint velocity vectors, revolution count M and branch;
  - μ values used; the asteroid elements' provenance; the body's tier and support status.
- **Derived, labelled:** arrival declination of the v∞,E vector. Its sign convention is stated in the UI and in the
  export (OQ-20-6).
- **Null and labelled "not evaluated":** B-plane coordinates, entry flight-path angle, entry location, atmosphere-relative
  entry speed, Earth–Moon capture, catch feasibility. Precedent: OSIRIS-REx targeted the B-plane and delivered
  finite-radius states to a separate entry analysis (S20_02 §1, S20_03 #7–8).
- **Mechanism:** the existing grid kernel with injected providers (asteroid at departure, Earth at arrival). No change
  to `src/v2/core/lambert/*`.

### DEC-20-2 — Return grid, pairing rule and selection. PROPOSED.
- **Standalone return grid** (K1's own view): asteroid departure dates × TOF 182.5–1826.25 d (outbound parity), M = 0
  and M = 1 on the porkchop page (parity), M = 0 only where compare is involved.
- **Paired return** (for a selected outbound window arriving at t_a): return departure
  t_d ∈ [t_a + S_min, t_a + S_max], with
  - **S_min = 8 d**: NHATS's minimum stay, the only verified stay precedent (S20_03 #12);
  - **S_max = 730.5 d**: a Nova screening choice, disclosed in the UI as "a screening choice, not a sourced value"
    (OQ-20-2).
- **Selection objective:** the minimum **asteroid-departure |v∞|** (the spacecraft's burn, the quantity the symmetric
  assumption stands in for). Earth-arrival |v∞| and the entry-speed screen (DEC-20-8) are reported for the selected
  window, not ranked. Reason: the two minima are not jointly reachable (S20_01 R3); a joint objective is OQ-20-1.
- Selection inside a cell keeps AMD-2's rule shape (min of the objective among converged branches; exact ties to M = 0),
  with the objective replaced. The outbound AMD-2 selection is unchanged.

### DEC-20-3 — Earth-span refusal (amends DEC-17-10 additively). PROPOSED; Hudson ruling pending.
- DEC-17-10's bounds check assumed Earth is read only at departure. For the return leg Earth is read at **arrival**.
  Every return cell whose Earth arrival is after the Earth fixture end (2040-12-31) is **refused**, not clamped and
  not extrapolated. The panel states the count of refused cells and the reason: "Earth positions after 2040-12-31 are
  not yet in Aster's ephemeris."
- Extending the Earth span is Slice 21 H0's job (it already owns fixture regeneration and `horizonsFixtureSha256`).
- Additive amendment to `SLICE_17_FOUNDING.md` §9 [P]: the bounds rule applies to every epoch at which Earth is read.
- **Strongest counterargument:** late outbound windows lose most of their paired returns (any return departure after
  2035-12-31 loses long-TOF cells). **Why accept it:** a refusal is honest and reversible; extending one fixture now
  splits H0's regeneration across two slices.

### DEC-20-4 — Indexed Earth lookup, outside core. PROPOSED.
An indexed (bisection) lookup over the existing Earth samples, implemented in the porkchop dependency layer, not in the
protected `core/interpolators/hermite.ts`. It must return states identical to the linear scan (test: max abs diff 0
over ≥ 1,000 random epochs, plus both endpoints). If the audit (§6 Front B) requires the change in core, it becomes a
[P] edit with its own commit.

### DEC-20-5 — Support for the return leg. PROPOSED.
Support governs the epoch at which the asteroid's elements are evaluated (S20_01 R4). For a return leg that is the
asteroid **departure** epoch. A paired return whose departure is after the body's support date carries the same flag
as an outbound window arriving after it. Earth arrival is governed by DEC-20-3, not by support.

### DEC-20-6 — OQ-19-4: filter, never exclude. RULED (Hudson, 2026-11-03).
Hudson's ruling: windows that arrive after the support date are **not excluded**. Users can filter them out, and the
filter is **on by default**.

Implementation rules (Nova, to make the ruling honest; PROPOSED):
- **Surfaces:** compare and the porkchop page (both compute live grids, so they can filter per window).
- **Ranking under the filter:** among supported windows only. With the filter off: the current ranking, with the X2
  flag.
- **Visible count:** when the filter hides anything, the surface says "<n> windows hidden: they arrive after the date
  Aster can vouch for this orbit — show them".
- **No supported window:** the 556-body case shows a refusal state ("No window in this grid arrives before <date>; <n>
  unsupported windows are hidden — show them"), never an empty table.
- **Catalog:** keeps the flag only. Its precomputed best windows (7,400 affected) can't be re-ranked per window without
  a cache that stores the best *supported* window; filtering would hide whole bodies that do have supported windows.
  The catalog filter moves to Slice 21's cache regeneration.
- **Conflict to rule:** DEC-18-7 says after-encounter cells are "de-emphasized, never suppressed". A default-on hide is
  suppression by default. Proposed resolution: an additive amendment to `SLICE_18_FOUNDING.md` §9 [P] that a
  one-click, user-reversible filter with a visible hidden-count satisfies "never suppressed". Hudson rules (OQ-20-10).
- This changes what ranks first, which DEC-17-3 governs, so it is math-layer work with audit-before-deploy (Front C).

### DEC-20-7 — Sample-return totals. PROPOSED; Hudson ruling pending.
- **Interim (Front A, now):** the existing symmetric-return disclosure (`SLICE_11_FOUNDING.md:117`, `porkchop/main.ts`)
  states the measured error range and its sign change, citing S20_01 R3.
- **Front E:** sample-return totals switch from the symmetric assumption to the computed paired return (DEC-20-2),
  only after Front B's oracle and audit pass. If the audit fails or the front is cut, the totals stay symmetric with
  the quantified disclosure, and K1 ships as a separate panel.
- **Strongest counterargument:** scope at 8 h/week. **Why replace anyway:** a shipped number off by up to 5 km/s, in
  either direction, is worse than the scope; NHATS (the closest published method) never assumes symmetry (S20_03 #13).

### DEC-20-8 — Entry-speed screen against a named profile. PROPOSED.
- Two-body inertial entry speed: `v_EI = sqrt(v∞² + 2·μ_E / r_EI)`, with `r_EI = R_E + 125 km`.
  - `R_E` = the core Earth radius (`core/constants/bodies.ts`, 6,378,136.6 m).
  - `μ_E` = a new core constant GM_EARTH [P], **verify-before-lock** at Front B's entry gate (official source and
    value recorded with it).
- The result is compared against **one named profile: "NHATS: ≤ 12 km/s at 125 km"** (S20_03 #11), and labelled
  "entry-speed screen (two-body, inertial)". NHATS does not state its convention; Aster states its own.
- It is never labelled "capsule feasible" or "return feasible". Heating, loads, corridor, landing and atmosphere-relative
  speed are "not evaluated".
- No weak-arrival numeric cutoff (S20_03 #16). Every return result carries "Earth–Moon capture not evaluated".

### DEC-20-9 — Oracle and audit for K1. PROPOSED.
Before K1 deploys:
- **(a) Implementation agreement:** poliastro `izzo.lambert` on return cells, vectors not magnitudes, M = 0, 1, 2.
- **(b) Formulation independence, M = 0:** poliastro `vallado.lambert` (universal-variable; S20_03 #15).
- **(c) Formulation independence, all M:** endpoint closure. Propagate each returned departure state under two-body
  dynamics for the TOF and require arrival at Earth's position within tolerance. Also check energy and angular-momentum
  consistency.
- **Driver:** a Windows-capable driver that writes outside the repo; committed results only.
- **Audit:** a four-lens audit (mathematician, adversarial, architect, reconciliation) written by Nova or a fresh
  session, with a mutation check (break the endpoint swap in a throwaway clone; a test must fail).

### DEC-20-10 — Vectors cross the worker. PROPOSED.
The worker message carries the v∞ vectors (or v1/v2 plus the subtracted body velocity) for the return direction.
`stripBranch` keeps its outbound behaviour. The message gains an explicit `direction: 'outbound' | 'return'` field.

### DEC-20-11 — K4 light-time chip (QOL slot). RULED (Slice 19 kernels §6.3); restated.
- **Quantity:** Earth-to-body distance ÷ c.
- **Display:** 2 significant figures, tier-inherited caveat.
- **Refusals:** L0, PROP FAIL, non-finite, no selection.
- **Tests:** behavioural; no source-regex.
- **Constant:** c = 299,792,458 m/s (exact by SI definition) into core [P].
- Start from the preserved patch; its quantity, precision and refusals are the rework.

### DEC-20-12 — R14: MCP math into core. RULED (Slice 19.5 §9.1 R14); implementation PROPOSED.
- Move `marginDeg` into core beside `classifyFeasibility` [P]; it has never been audited, so it joins Front B's audit.
- Unify the unknown-`siteId` path to the `not_found` refusal (DEC-15-8). T19 changes, with Hudson's ruling recorded.
- Eval P9 is amended per the `0052ecb` precedent only if its pinned value moves.

### DEC-20-13 — AGENTS §3 matches practice. PROPOSED.
AGENTS §3 says Claude Code does not build, test or write TypeScript. In practice, Claude Code is the execution agent
when Codex quota is out (project instructions). Amend §3 [P] so the rule matches the practice and states the same
discipline for both agents. Recorded because `S20_00_EPHEMERIS_ROLL` was dispatched to Claude Code against §3
(Nova's error, caught by the executor).

## §4. Open questions

- **OQ-20-1** — Joint return objective (asteroid-departure burn vs Earth-arrival v∞). DEC-20-2 ranks by the burn and
  reports the rest. Revisit with K2's needs.
- **OQ-20-2** — S_max. 730.5 d is unsourced. Find a sourced robotic sample-return stay precedent (verify-before-lock),
  or keep it as a disclosed screening choice.
- **OQ-20-3** — How far Slice 21 extends the Earth span: 2044-12-31, 2049-12-31 or 2052-01-01 (S20_01 R1), at daily
  cadence.
- **OQ-20-4** — MCP: use the last tool slot (INV-029) for a return tool, or extend `porkchop_scan` / `explain_cell`.
  Default: no new MCP tool in Slice 20.
- **OQ-20-5** — A catalog-wide return screening cache. Default: Slice 21, with the supported-window cache.
- **OQ-20-6** — Arrival declination sign: declination of the v∞,E vector (velocity direction) vs of the incoming
  radiant (−v∞,E). |dec| is the same; the sign flips. Default: the v∞,E vector, labelled.
- **OQ-20-7** — Use Keck's 2008 HU4 arrival C3 = 1.8 km²/s² (partially verified) as a non-blocking sanity check?
  Default: no; mission values come from a different architecture (SEP, lunar capture).
- **OQ-20-8** — GM_EARTH value and source (verify-before-lock at Front B's entry gate).
- **OQ-20-9** — Stardust 12.9 vs 12.8 km/s: unresolved convention difference (S20_03 #4). Logged; not used.
- **OQ-20-10** — DEC-18-7 vs a default-on filter (DEC-20-6). Hudson rules the amendment.

## §5. Cut rule

Cut in this order if hours run out, recording each cut in §9:
1. K4 (Front F) → Slice 21 QOL slot.
2. R14 (Front F) → Slice 21, with its audit.
3. Front E (sample-return switch) → Slice 21. The quantified disclosure from Front A stays.
4. Front D polish (beyond the minimal panel).

Not cuttable: Front A; Front B (K1 core, oracle, audit); Front C (DEC-20-6); the Front D minimal panel.

## §6. Fronts

Gate types: [V] visual (Hudson + Clome) · [C] copy (Hudson approves wording first) · [M] math (four-lens audit
before deploy) · [P] protected path (unstaged; Hudson hand-commits).

**Phase 0 — lock**
- Merge PR #1 (K2 prototype) as a research artifact.
- Commit this draft [P]; Hudson rules DEC-20-1…13 and OQ-20-10; lock line in §9.

**Front A — Carried: tests that can fail, and the 19.5 residuals (first; not cuttable)**
- **E1:** `v2-architecture.test.mjs` enforces AGENTS §1's wall, including non-relative and `@` alias specifiers.
- **E2:** Slice 9 tier distribution asserted against an independent count of the records.
- **E3:** the L1-boundary "independent re-implementation" made independent, or relabelled self-consistency in
  STATUS and the test.
- **E4:** orbit-sampling tests gain orientation (vector) assertions.
- **E5:** colormap tests assert against production `colormap.ts`.
- **E6:** the eight FIX2 G4 source-text guards converted to render or import-based tests, or recorded as
  architecture guards with a reason.
- **A-F2:** the F2 remainder.
  - Adopt `EvidenceBadge`, `FeasibilityBadge`, `StatusBadge` and `NearZeroC3Badge` on catalog, compare and porkchop
    (including the porkchop validation card's STRICT/OBSERVED badges).
  - Make `C3Value`'s `grid` a typed descriptor.
  - Widen the architecture guard beyond `formatC3`.
  - Characterization fixture unchanged.
- **A-copy [C]:**
  - compare's breadth qualifier states the 14-day minimum;
  - "cached grids" vs "recomputes live";
  - the em dash in the coverage notice;
  - STATUS's stale bundle line;
  - the quantified symmetric-return disclosure (DEC-20-7 interim).
- **A-control [P]:** AGENTS §3 (DEC-20-13).

Any strengthened test that FAILS against production is a defect finding: STOP, report and rule. Never weaken the test.

**Front B — K1 math [M][P] (riskiest; audit before deploy)**
- **Entry gate:** GM_EARTH verify-before-lock (OQ-20-8); core constant [P].
- **Engine:** provider injection for the return direction (DEC-20-1); the indexed Earth lookup (DEC-20-4); the
  Earth-span refusal (DEC-20-3) with the SLICE_17 §9 amendment [P].
- **Contract:** the vector output and worker (DEC-20-10).
- **Selection:** the return selection objective and pairing (DEC-20-2); support at departure (DEC-20-5).
- **Entry-speed screen:** DEC-20-8.
- **Oracle:** (a)–(c) committed (DEC-20-9).
- **Audit:** four-lens audit with mutation check.

**Front C — OQ-19-4 filter [M][V] (not cuttable)**
- The supported-windows filter, default on, on compare and porkchop, with the hidden count and the no-supported
  refusal (DEC-20-6).
- The SLICE_18 §9 amendment if Hudson rules it (OQ-20-10).
- Audited with Front B.

**Front D — K1 surface [V][C]**
- A Return-leg panel on the porkchop page beside the sample-return stack. It shows:
  - the paired return for the selected window;
  - the standalone return grid link;
  - every DEC-20-1 field;
  - the "not evaluated" set.
- Built on the shared components. A new `VInfValue` component requires value, unit, epoch, grid and refusal at the
  type level (DEC-19.5-5 pattern).

**Front E — Sample-return totals [M] (cuttable to Slice 21)**
- Switch the totals to the computed paired return after Front B's audit passes (DEC-20-7). Before/after table for
  the S20_01 R3 bodies recorded in §9.

**Front F — QOL and carried ruling (cuttable)**
- K4 (DEC-20-11).
- R14 (DEC-20-12).

Deploy points: (1) Front A; (2) Fronts B+C+D together after the audit; (3) Fronts E–F.

## §7. Acceptance

- `npm run verify` N/N green; MCP test and eval green; CI green on every pushed commit **before** merge. Pages deploys
  from `main` the moment a PR merges, so a merge before CI finishes is a deploy before CI.
- K1 oracle (a)–(c) committed and passing; the four-lens audit's findings closed or ruled.
- Every return result shows its tier and support status, the Earth-span refusals with a count, the entry-speed screen
  labelled with its profile and convention, and the "not evaluated" set.
- Compare and porkchop default to supported windows only, always show the hidden count, and never show an empty
  table.
- A Clome cold read of the porkchop page and compare finds no two shipped strings in contradiction, and no number
  without unit, fidelity, grid/provenance and refusal state.
- Live bundle hashes browser-verified.

## §8. Entry / exit

- **ENTRY:** `674b5b9`, CI green, Slice 19.5 CLOSED (`SLICE_19_5_FOUNDING.md` §9.3).
- **EXIT:** Fronts A–D shipped; E–F shipped or cut per §5 with §9 entries; founding doc LOCKED with the exit record.
- **Size** [Speculative, ±30%]: about 40–48 h.
  - Front A: ~12–14 h.
  - Front B: ~12–16 h, including oracle and audit.
  - Front C: ~3–4 h.
  - Front D: ~5–6 h.
  - Front E: ~3–4 h.
  - Front F: ~5 h.

  At 8 h/week that is 5–6 weeks: about mid-December, or into January if finals cut hours. The order holds; the dates
  move.

## §9. Amendments and corrections
(Append only. Never edit above this line.)

### §9.1 Lock record — 2026-11-04 (Hudson)
- Rulings: Hudson, 2026-11-04, "all as recommended". DEC-20-1, -2, -3, -4, -5, -7, -8, -9, -10, -12 and -13
  LOCKED as drafted in §3. DEC-20-6 was RULED by Hudson on 2026-11-03; its implementation rules are LOCKED as
  drafted. DEC-20-11 (K4) LOCKED as restated.
- OQ-20-10 RULED: a one-click, user-reversible filter that always shows how many windows it hides satisfies
  DEC-18-7's "de-emphasized, never suppressed". Front C appends this as an additive amendment to
  `src/v2/SLICE_18_FOUNDING.md` §9 [P].
- Open questions OQ-20-1 … OQ-20-9 keep the defaults written in §4 until a front needs them ruled.
- Verification record: the S20_03 prompt was run twice in fresh threads.
  - Run 1: `tools/slice20-research/literature/S20_03_verify_return_leg_results.md`.
  - Run 2: `tools/slice20-research/literature/S20_03b_verify_return_leg_results_run2.md`.
  - They disagree on 2 of 16 items:
    - #10 Hayabusa2: run 2 found 11.8 km/s inertial, Prabhu et al. 2022.
    - #14 Keck 2012 Earth-arrival C3: run 1 UNVERIFIABLE, run 2 CONFIRMED from the KISS presentation to ESA
      ESTEC, slide 31.
  - On 2026-11-04 Hudson opened slide 31 directly and confirmed run 2's values: 2008 HU4 1.8 / 1.7 / 1.6 / 1.6 /
    1.6 km²/s² (250 / 400 / 650 / 950 / 1300 t); 1998 KY26 2.0 / 2.0 (30 / 60 t); 2000 SG344 2.0 / 2.1
    (1800 / 3600 t); 0.0 for the direct Sun–Earth L2 stable-manifold cases (2008 HU4 200 t, 2000 SG344 100 t).
    The slide's KY26 trajectory shows Earth-arrival v∞ 1.41 km/s, consistent with C3 2.0.
  - Every case on slide 31 uses solar-electric propulsion with lunar or Sun–Earth L2 capture, so OQ-20-7's default
    stands: context only, not a Lambert test anchor.
  - The values this document's DECs rest on were CONFIRMED by both runs from different primary sources (the CNEOS
    NHATS caveats page and Barbee et al. 2013): NHATS ≤ 12 km/s at 125 km (#11); NHATS minimum stay 8 days (#12);
    NHATS separate outbound and return Lambert legs (#13).
- Rule going forward: an external number a DEC rests on needs two agreeing verification runs, or its primary source
  opened directly by Hudson or Clome.
- OQ-20-11 (new): NHATS's worked 2000 SG344 example (346-day round trip; NEA arrival Δv 0.128 km/s, departure Δv
  0.217 km/s; Barbee et al. 2013, slide 16) as a non-blocking sanity check for K1. It needs that trajectory's epochs
  from slide 16, and NHATS's Δv bookkeeping may differ from Aster's. Default: attempt it in Front B after the oracle
  passes; a mismatch is a finding, not a gate.
- STATUS: this founding document is LOCKED as of 2026-11-04. This line supersedes the DRAFT header, which stays
  unedited under the additive rule.

### §9.2 Front A record — 2026-11-16 (Hudson)
- Deploy point 1 shipped:
  - PR #12 (`s20-a-salvage`, merged at `0d31cda`).
  - PR #15 (`s20-text-sweep`, merged at `f066cc1`): the text sweep, the CK-13 fix and six protected hand-commits (`b00b7c0` physical.ts, `7b495e6` keplerian.ts, `86806f8` INVARIANTS.md, `a3b2b57` SLICE_17, `287add6` SLICE_13, `bbff552` SLICE_18), every one additive.
  - The tail, merged at `ebc045a`: B1 `e4e007f` (compare's live-computation claim narrowed), B3 `46c715b`, B4 `9e86384` (rounded-lines disclosure), B6 `ed5727b` ("Solver status"), B7 `f2fb69a` (transfer family beside every best-C3 value), docs `1bb7f21`. B5 needed no change.
- CK-13 string amended by Hudson's ruling (tail dispatch, 2026-11-14): "below" → "at or below". The screening predicate is `minC3 <= FEASIBLE_C3_MAX` (`tools/build/precompute-lambert-screen.mjs:300`), so the boundary is inclusive. The CK-13 test pins the new word; nothing else in it changed.
- B2 (a refusal state for a bare `/v2/porkchop/`) was reverted at `8b3f7e5`. A bare address is a designed entry point: `resolveRequestedBodyId()` returns `params.get('body') || DEFAULT_BODY_ID` (2020 FK3, `src/v2/app/porkchop/main.ts:261-262`). `tests/v2-dla-render.test.mjs` encodes that design (`location.search = ''`) and caught the change.
- Front-door render question CLOSED. A laptop recon reported both front-door pages failing 70 of 70 loads; Hudson confirmed on 2026-11-16 that both render in an ordinary browser. The recon had no positive control and measured its own harness. Its commit (`59151d9`) stays local and is not evidence.
- Front A's close line is appended after the live bundle-hash check and the Clome re-gate of the tail.

### §9.3 Nova reversals (Slice 20, to 2026-11-16)
Recorded per the DEC-19.5-8 model. Each was caught before it shipped.
1. Tail B2 asserted that a bare `/v2/porkchop/` had no refusal branch, from a grep of the loading string, without reading the resolver. Caught by the executor's verify tripwire; reverted (§9.2).
2. Front A Clome check A3 graded the porkchop readout's six-decimal C3 as an inconsistency. Readout surfaces keep six decimals by Hudson's ruling S-S17-B0A (`src/v2/porkchop/format-c3.ts` header). Withdrawn before any fix.
3. Front A Clome check A2 graded the CK-13 string against a provenance requirement nobody had set. Withdrawn.
4. The front-door recon's rev 2 sent it to a cloud host; cloud egress refuses `*.github.io` (403 to CONNECT, verified 2026-11-15). Withdrawn in rev 3.
5. S20_NHATS_CROSSCHECK's N0 gate quoted 1.5065 as a four-significant-figure pass value; it is an exact tie at four figures. The run reproduced the pilot bit for bit instead (§9.5).

### §9.4 Long-run rulings — Hudson, 2026-11-16, "all as recommended"
Evidence: `tools/slice20-research/longrun/` (LR1–LR4, PR #13) and `tools/slice20-research/longrun2/` (XR0–XR3, PR #14). Leads-grade except where a ruling below validates it.
1. **Validation status.** LR2's primary column (the compare-path best window) is VALIDATED for the 540 bodies XR0 re-derived by an independent code path, bit-identical. The rest of LR2, and its secondary (best sample-return stack) column, remain leads and are not cited by any DEC or UI string until re-derived the same way.
2. **DEC-20-9(c) closure tolerance.** 1e-3 km where the transfer perihelion is at least 0.1 AU (LR1 measured a maximum of 1.055e-4 km there). Below 0.1 AU, closure is checked by energy and angular-momentum consistency between Aster's endpoint states, because the two reference propagators disagree with each other by up to 32.4 km there.
3. **DEC-20-9(b) vallado setting.** numiter 200, rtol 1e-12. Cells where vallado does not converge are excluded and counted.
4. **DEC-20-9 evidence.** LR1 ran in a cloud container on Node 22 and is a lead. Front B re-runs the oracle on its own code, including M = 2, on the laptop or in CI.
5. **M = 1 returns.** DEC-20-2 stands as written: M = 0 and M = 1 on the porkchop page, M = 0 only where compare is involved. Every surface that searches M = 0 only states it, with the measured size: an M = 1 return is cheaper for 51.1% of bodies at compare's window, by a median 0.402 km/s (XR3), so the shown return burn is an upper bound there. DEC-20-14 applies to M = 1 branches first (XR2: every M = 1 branch with a perihelion inside the Sun flies through it).
6. **Truncated pairing windows.** DEC-20-3's refused-cell count is confirmed as the disclosure. LR2 measured 26.5% of paired-return cells refused by the 2040-12-31 fixture end; that is Slice 21 H0 evidence.
7. **No supported return cell.** 7,796 of 9,875 measured L1 bodies have no supported converged return cell at compare's window (LR2). Fronts C and D render DEC-20-6's no-supported-window refusal for the return leg as well. DEC-20-6 stands.
8. **The interim symmetric-return sentence** (live, quoted by Clome 2026-11-14: "An exploratory check of six windows … found this assumption off by 0.08-5.1 km/s …") is superseded by evidence. It is rewritten [C] by mechanism, citing only the validated column, in the Front D/E copy pass; if Front E ships, the sentence retires with the assumption. The data file behind it is regenerated from a run on `main`, never edited by hand.
9. **Mutation survivors (LR3).** Front A-mut: one tests-only dispatch of about 15 tests for the honesty and math gaps listed in `tools/slice20-research/longrun/lr3-mutation/REPORT.md`. Each new test must kill its named mutant. Kills by the compile step count as killed and are reported separately. The 560 `porkchop/porkchop-view.ts` survivors go to Slice 22. A test that fails against production is a finding: STOP and rule.
10. **Build reproducibility (LR4).** 55 of 55 committed `docs/` files rebuild byte-identical from a fresh clone. Recorded: four `vite.config.ts` plugins write into `docs/` regardless of `--outDir`.
11. **Cut order, amended.** K4 shipped in Front A (`74813a0`). If hours run out, cut in this order and record each cut here: R14 → A-mut → A-cache (DEC-20-15) → Front E → Front D polish. Front A, Front B, Front C and the Front D minimal panel stay uncuttable.

### DEC-20-14 — Arcs through the Sun. RULED (Hudson, 2026-11-16).
- A converged branch whose transfer perihelion is below one solar radius (695,700 km) and whose flown arc passes perihelion is physically impossible. It is refused, on both legs.
- **Mechanism:** the grid output carries a per-branch flag, so the kernel's output stays truthful. Selection and display refuse flagged branches: a flagged branch is never selected, never pinned as a valid transfer, and shows its refusal reason. A flag that requires a change under `src/v2/core/` is a [P] edit.
- **Measured impact (XR2):** 0 shown windows are affected (the cache's minC3 cells, its best windows, and every cell of compare's best practical windows). 0.31% of converged outbound screening cells and 1.64% of converged return branches (2.7% at M = 1) are flagged.
- A thermal limit (17% of converged cells have a transfer perihelion below 0.1 AU) is a separate question, with its own DEC in Slice 21 or 22. "Impossible" and "hard" do not share a threshold.
- Lands in Front B, inside its oracle and audit.

### DEC-20-15 — Screening cache: reproducibility, provenance and payload. RULED (Hudson, 2026-11-16).
- **Definition.** "The cache reproduces" means: status, isCoOrbital, the displayed C3 text and the screening colour are identical for every body, and minC3 agrees within 1e-12 relative. Byte identity is not required: ECMAScript leaves `Math.sin`, `cos`, `pow`, `exp`, `log`, `acos` and `asinh` implementation-approximated, and XR1 measured 1,787 bodies that differ only in stored digits (maximum 2.117e-13 relative, zero displayed changes).
- **Regenerate once,** dropping `bestWindows`. No non-test module reads it, and it is most of the payload every front-door page fetches: 32.9 → 7.7 MB raw, 7.87 → 1.01 MB gzipped (measured by Nova, 2026-11-14). The regeneration runs from a clean, committed tree and records commit, host, OS and Node version in the metadata. The schema version is bumped; MCP consumers are checked first (`mcp/src/tools/catalog-shared.ts` returns `minC3Date` and `minC3TofDays`, not `bestWindows`).
- **Provenance test.** A test recomputes the three recorded hashes (precompute script, catalog fixture, Horizons fixture) and compares them with the metadata, without reading git history. The script hash had been stale since 2026-08-05 (XR1).
- **Placement:** Front A-cache, deploy point 1b, before Front B. Cuttable per §9.4 item 11.

### §9.5 NHATS cross-check rulings — Hudson, 2026-11-16, "all as recommended"
Evidence: `tools/slice20-research/nhats/` (PR #17, merged at `c1d88a7`). 200 trajectories, 100 bodies, 252 JPL requests with raw responses and hashes. Leads-grade except as ruled here.
1. **N0 gate.** Bit-identity with the pilot is accepted in place of the four-significant-figure test. It is the stricter criterion, so choosing it after seeing the result cannot overfit.
2. **DEC-20-8 convention, confirmed as a lead.** "≤ 12 km/s at an altitude of 125 km" is documented (cneos.jpl.nasa.gov/nhats/caveats.html). "Inertial" is inferred, not documented: 108 of 108 uncontrolled and 92 of 92 controlled trajectories fit within rounding, the fitted altitude is 124.999–125.000 km, and every atmosphere-relative variant tested fails.
3. **DEC-20-8 display, amended.** K1 always shows the natural inertial entry speed. When it exceeds 12 km/s, K1 shows a flag against the NHATS profile and the control Δv as a separately labelled line. A controlled 12.000 is never shown as the trajectory's speed.
4. **DEC-20-8 control Δv, model B.** Δv_ctrl = v∞ − v∞*, where v∞* = sqrt(12² − 2·μ_E / r_EI), about 4.627 km/s at r_EI = R_E + 125 km. Reason: reducing v∞ on approach is a burn that can be flown. Model A (v_EI − 12) books the burn at the entry interface, where no burn is possible, and is cheaper only through the Oberth effect. Disclosed: model B was identified after the first 77 results and then passed 55 of 55 out of sample.
5. **DEC-20-9, amended to four legs:**
   - (a) poliastro `izzo.lambert` on identical inputs, vectors, M = 0, 1 and 2;
   - (b) `vallado.lambert` at M = 0 with the §9.4 item 3 setting;
   - (c) endpoint closure with the §9.4 item 2 tolerances;
   - (d) NHATS end-to-end at M = 0, with model-B control Δv, NHATS calendar dates read as 0h TDB, and Earth-return v∞ derived by inverting DEC-20-8 for uncontrolled trajectories only; agreement at NHATS's printed precision.
   NHATS checks implementation and pipeline, not physics: both sides are two-body patched conics. No run has tested M = 2; Front B's oracle must.
6. **The Bennu C3 outlier** (101955 min_dur, launch 2042-06-26, 1.8 times the rounding half-unit, 1 value of 2,000) is logged and not chased. It is outside the 2026–2040 window.
7. **Support (DEC-20-5, DEC-20-6): no new refusal in Slice 20.** Evidence:
   - error grows with time since the orbit epoch (median 8–60 thousand km within a year; millions of km after 5.5 years);
   - L2 bodies have no support boundary in production (`supportBoundaryFor` returns undefined for every tier but L1) and reach 0.81 km/s of total-Δv error within 2026–2040;
   - 2026 AM4 is 8.1 million km off 39 days inside its L1 support date.
   An epoch-age cutoff at that growth rate would refuse most of the 2026–2040 grid for every body, outbound included. The fix is better positions, not more refusals.
8. **Epoch-age line (Front D, both legs).** The pinned-cell panel states a derived fact on outbound and return cells: the asteroid position's propagation time from its orbit epoch, in years, with the epoch date. No external number. Exact copy is approved [C] in the Front D dispatch.
9. **The measured error-versus-age band** is not shown on the site until a second, independent derivation agrees; it then gets its own DEC.
10. **Slice 21 charter.**
    - "Position fidelity beyond the orbit epoch" is a headline item, with this run as its evidence.
    - The Earth extension past 2040 is cheap: N5's 366-day overlap is bit-identical to Horizons.
    - The next catalog regeneration records per-body orbit-solution IDs.
11. **OQ-20-11** is partly answered: N2 compared NHATS's best 2000 SG344 trajectories within rounding. The slide-16 trajectory check stays optional.

### §9.6 Process record — 2026-11-16
- One actor per working tree. A terminal merge ran in the canonical tree while an agent was verifying there; the agent saw the tree switch to `main` mid-run. No harm: `ebc045a` is identical to a clean merge of `35e63d6` and `1bb7f21`. Going forward, while an agent works in the canonical tree, no other git command runs there; otherwise the agent works in its own worktree.

### §9.7 Front A close and A-cache record — 2026-11-20
1. **Front A CLOSED.** Everything in §9.2 is on `main`, and so is the work after it:
   - PR #19 (`s20-a-cache`, merged at `cf94d88`, 2026-11-19): the MCP compile fix (`ca27cb7` fix(mcp), `6ace68c` CI job "mcp (build, test, eval)", merged into the branch at `87631ae`); DEC-20-15's schemaVersion 2 screening cache (`0d00b54`..`89eea53`); the run evidence (`b3b0f0e`, `tools/slice20-research/a-cache/`); the AGENTS.md §2 session-start amendment (`69eea08`); the STATUS refresh (`75867c0`).
   - Clome re-gate of the tail, 7/7 PASS, 2026-11-16 (§9.2).
   - Live check after the merge, 2026-11-19, hard reload, Clome plus Hudson's Network tab: entry bundles `solarSystemV2-DMCzKWJd.js`, `compareV2-Cdr7Y37T.js`, `porkchopV2-CU68GLWB.js`, `aboutV2-DL_Fcx9X.js`; shared chunk `store-DURZ-68X.js` replaced `store-vFFofB6N.js`; no non-200 request under `/assets/`; no console errors on the four pages. `lambert-screen-cache.json`: 8,081,586 bytes decoded, 1,167,454 bytes on the wire, schemaVersion 2, no `bestWindows`. Bennu reads "C3 0.510 km²/s²" (three significant figures through `formatC3`).
   - Not recorded here: the CI full-tests count for PR #19. MISSING: it was not read from the Actions log.
2. **Bare `/v2/porkchop/`, tour (checked 2026-11-20).** The first-visit tour starts only while `aster.fk3TourSeen` is unset (`src/v2/app/porkchop/main.ts`, `hasSeenFk3Tour`; the key is set only by `dismissTour`). A local serve of the merged `docs/` in fresh Chromium profiles started the tour in 2.4 s to 9.7 s in four cases (desktop twice, 400×757, CPU 6× slower), with no console errors. In Hudson's Chrome it did not start while the flag was `'1'`, and started after the flag was removed. Designed behaviour; no defect.
3. **DEC-20-15 evidence.** Acceptance diff PASS: maximum relative difference in `minC3` 2.1173720492082248e-13 across the cache. The cache is 8,081,586 bytes decoded; the entry in `tools/slice20-research/a-cache/REPORT.md` has the size table.
4. **Nova reversals, continued from §9.3** (each caught before it shipped, or recorded when found):
   6. §9.5 item 5 says "No run has tested M = 2". Slice 11 met its M ∈ {0,1,2} target and compared M ∈ {1,2} across full 50×50 grids on Apophis, Bennu and Itokawa (`src/v2/SLICE_11_FOUNDING.md:223`, commit `3560ff8`). The true statement: no return-leg or vector run has tested M = 2; Front B's oracle must. Item 5 stands as written; this item corrects it.
   7. The A-cache dispatch's Step 12 was written without checking that `mcp/` compiled on `main`. It had not since `4535df9` (2026-10-14, PR #2): TS2322 at `mcp/src/tools/compute-shared.ts:262`, `number | Readonly<{kind:"non-finite-c3"}>` returned as `number`. CI never built `mcp/`. Fixed by `ca27cb7` (the non-finite C3 now throws instead of returning a curve-domain null) and `6ace68c` (a fifth CI job, with `mcp/scripts/assert-eval-pass.mjs --fresh`).
   8. `STATUS.md` was not refreshed across nine merges (`0d31cda`..`da27cb5`) and a Codex session-start gate stopped on it (2026-11-18). Fixed by `75867c0` and by the match rule in item 5 below.
   9. Two dispatch wordings stopped the A-cache chain run on a rule that did not mean what it said: "never touch the canonical tree" was applied to a process listing, and ".dispatch-scope = the exact paths" was read as a create of an existing tracked file. Both were Nova's wording; neither was an agent error. The rules now say: the canonical tree is never a working directory, and `.dispatch-scope` is rewritten, not created.
   10. The Clome end-gate prompt's console line dropped `/assets/` before filtering, and expected a table on a bare `/v2/compare/` (whose designed state is the instruction text). No effect on the result.
   11. Nova stated on 2026-11-19 and 2026-11-20 that the front-door render question was open. §9.2 closed it on 2026-11-16. Corrected here.
5. **Session-start match rule, correction.** A STATUS commit cannot name its own SHA. Clause (iii) of the match rule in `STATUS.md` now reads: `origin/main` is a merge commit whose first parent is the first-row SHA and whose second parent is a commit on the branch in the second row whose subject begins `docs(status):`.
6. **Open, not a gate.** The laptop's root test count moved from 369 (baseline, 2026-11-18) to 370 after the MCP fix, with no root test changed; mechanism unknown. The Stage 0.8 per-file diagnostic was skipped at its 20-minute ceiling (27 min 26 s, sequential, Windows). Linux, Node 24: 111 files, 370 tests (`tools/slice20-research/a-cache/linux-node24-counts.tsv`). Read the CI count for PR #19 and compare.
7. **Slice 21 backlog, added (logged, not fixed):**
   - `console.debug` at `src/v2/core/lambert/lambert-multi-rev.ts:320` emits about 8,350 lines per bare porkchop load (one per M=1 no-solution cell; measured 2026-11-20, 12 s, fresh Chromium). Protected path, math layer: audit-before-deploy applies although the change is a log line.
   - Payload on a front-door load: `nea-catalog-slice9-*.json` is 8,979 kB transferred on `/v2/porkchop/` (12.4 MB transferred in all, 13 requests), and appears twice in solar-system's resource list. The lambert cache is not loaded on the porkchop page at all.
   - `/favicon.ico` returns 404 at the domain root on solar-system, porkchop and about.
   - Missing space between "About this tool →" and "Replay tour →" in the porkchop sidebar, and between the class tag and the C3 text on catalog rows ("APOC3"); a shared cause is unproven.
   - The tour start waits silently when the cost-card state never arrives (`src/v2/app/porkchop/main.ts`, the effect that follows `tourPendingStart`); no error is logged on that path.
   - `@types/node` resolves for `mcp/` from the root install; add it to `mcp/package.json`.
   - The per-file test counter (`tools/slice20-research/a-cache/`, Stage 0.8) is too slow on Windows to be a gate; a parallel runner or a runner-side per-file log is the fix.

### §9.8 Front B entry rulings and research record — Hudson, 2026-11-26, "all as recommended"
1. **GM_EARTH LOCKED (DEC-20-8, OQ-20-8).** μ_E = 398600.43550702266 km³/s² (3.9860043550702266e14 m³/s²), DE440.
   - Primary source: NAIF `gm_de440.tpc`, `BODY399_GM     = ( 3.9860043550702266D+05 )`, retrieved 2026-11-22T05:37:07.712Z, sha256 `924ddf4fb9ead9fe8a1aa55780bcabde40b09d00065d58226e24b68d8092f140`.
   - Two further publication routes give the same value to the six decimals they print (398600.435507): the JPL SSD astrodynamic-parameters page, and Park et al. 2021 (AJ 161:105), Table 2. They publish one JPL number, so they confirm the citation, not an independent measurement.
   - Evidence: `tools/slice20-research/front-b-entry/` (PR #22). The constant enters `src/v2/core/constants/` in Front B as a [P] hand-commit carrying this provenance.
2. **One Earth GM.** `src/v2/porkchop/delta-v.ts:3` holds `EARTH_MU_KM3_PER_S2 = 398_600.4418` (the IAU/WGS-84 nominal). It will import the core constant, in its own atomic commit after the constant lands.
   - Measured effect (overnight ON1): at most 6.26e-8 km/s on any outbound ΔV quantity across 2,004 records. The ΔV stack displays `toFixed(3)`, so nothing visible changes.
   - No current test observes the Earth GM: a control at `398600.4418 * 1.01` left every suite green. The unification commit therefore adds a test that fails when the Earth GM changes.
   - The frozen V1 copies under `src/physics/` and `src/renderer/` are not touched (LEGACY.md).
3. **DEC-20-1 amended (additive); DEC-20-4 confirmed.**
   - "The existing grid kernel with injected providers" is not literal: `computePorkchopGrid` fixes Earth at departure and the target at arrival (front-b-entry ENTRY_REPORT §5.7, PARTLY).
   - K1 is a sibling return kernel in the porkchop layer, asteroid at departure and Earth at arrival, calling the same `lambertMultiRev`. `src/v2/core/lambert/*` is unchanged. DEC-20-9's four-lens audit stands.
   - DEC-20-4: an indexed Earth lookup reproduced the linear scan exactly (0 nonzero differences over 1,021,915 cases, overnight ON3) and cut a 200×100 return-grid reference from 12.6 s to 0.20 s.
4. **DEC-20-2 selection kept; DEC-20-8 presentation amended.**
   - Selection stays the minimum asteroid-departure |v∞| (objective A).
   - The entry screen is presented as the entry-control ΔV that would meet the NHATS 12 km/s profile, max(0, |v∞,arr| − v∞(v_EI = 12 km/s at 125 km)) (NHATS "model B" bookkeeping: 92 of 92 controlled NHATS trajectories within rounding, `tools/slice20-research/nhats/REPORT.md` Q1), shown next to the natural two-body inertial entry speed. A bare pass/fail label is not shown. DEC-20-8's other wording stands: never "capsule feasible" or "return feasible".
   - Evidence (coarse 50×25 grid, leads): objective A's window fails the screen for 96.3% of bodies (ON4), reproduced body by body on 2,000 bodies by an independent Python path (N2, 1 of 2,000 disagreeing). Restricting selection to passing cells (B) costs a median 5.76 km/s more departure |v∞| (p90 13.56). The NHATS-style objective (C, departure |v∞| plus entry-control ΔV) picks the same window as A for 9.6% of bodies (N3). On the 100 NHATS bodies: A fails the screen for 0.83 of them, C for 0.49, and NHATS's own trajectories need control for 0.39.
   - **Why A:** K1 ends at Earth arrival and assumes no capsule (ASTER_TIMELINE §5; DEC-20-8); K2's tether catch does not depend on entry speed. C builds in direct entry. C's window is a candidate secondary line for Front D under OQ-20-1.
   - **Strongest counterargument:** a sample-return reader sees a "best" window that needs kilometres per second of braking, and C is NHATS's own bookkeeping.
5. **Correction of a reported figure.** The share of bodies with no screen-passing cell, 7.4% (ON4; 7.85% on N2's 2,000 bodies), is a coarse-grid artefact. ON4's own control, 500 bodies at the production 200×100 grid, gives 0.8% (coarse 5.4% on the same bodies). The 96.3% is stable at full resolution: the median best-cell v_EI change is −0.012 km/s. The prices in item 4 are coarse-grid and may overstate B's cost.
6. **Paired returns (overnight N4, coarse, leads).** 9.1% of bodies have no paired return shown; 31.4% of paired cells are refused by DEC-20-3 (Earth arrival after 2040-12-31). Median total mission duration: 1,704 d (A), 1,673 d (C). Front D's empty state is common in the paired view; this strengthens Slice 21 H0 (Earth span).
7. **Holds closed.**
   - Laptop test count: 369/370 did not reproduce. 371/371 on five per-file repetitions and two verify runs (N5).
   - LR1 re-derivation: all 14,124 inputs identical; 154 results differ by at most 5.7e-14 km/s, and the old source run under Node 26 reproduces the same 154 (N1). It is the runtime, not the code. LR1 and the M = 2 oracle (ON2: 480,000 cells, 0 existence disagreements, izzo within 2.02e-12 km/s at M = 0, 1 and 2) stand as leads for Front B's oracle.
8. **Nova reversals and misses, continued from §9.7 item 4:**
   12. Overnight run 1's dispatch set a 1e-12 km/s line for re-deriving izzo values on another Python build. The measured 1.5e-12 tripped it ("LR1 DIFFERS") with no defect behind it.
   13. Nova relayed the coarse 7.4% as a catalog finding before reading the run's own full-resolution control (item 5).
   14. PRs #21 and #22 merged without STATUS commits because Nova had deferred the STATUS step to merge time. The session-start gate failed until this record's STATUS commit.
   15. Overnight run 2's agent committed `.dispatch-scope` in its commits instead of restoring it after each commit. This record's branch rewrites it.

### §9.9 Front B audit, rulings and fixes — 2026-11-28
1. **Process.** Front B was merged to main as PR #24 (`d0f1fc8`) on 2026-11-27 BEFORE its four-lens audit (DEC-20-9); nothing deployed (`docs/` unchanged). The audit (fresh cloud session, main @ `d0f1fc8`) returned FAIL: 2 BLOCKERs, 13 FIXes, 9 NOTEs; 43 mutants planted, 31 killed, 12 survived (1 equivalent).
2. **What held.** Independent kernel re-run against izzo: 20 bodies, 20,264 branches, max |dv_inf_E| 1.63e-12 km/s, 0 existence disagreements. Indexed lookup: 0 mismatches over 110,959 epochs. DEC-20-14 logic: 0 mismatches over 20,264 branches. Outbound: 0 numeric differences over 7,504 cells. GM_EARTH: value, sha256 and line 116 match.
3. **B-1 (oracle provenance).** The W6 dataset never exercised the return kernel; a script rewrote its `headCommit`; the "23,308" figure was not in the evidence. Ruling (Hudson, 2026-11-28): re-run through the kernel and add a correction beside the old evidence. Done: `10fa303`; kernel oracle max |dv_inf_E| M0/M1/M2 `3.8229881124498924e-11` / `3.8149314918186135e-11` / `1.1913132739957885e-11` km/s, 0 existence disagreements, NHATS 199 of 200 (the sole miss is the ruled Bennu `101955 min_dur_traj` outlier).
4. **B-2 (test ruling).** RATIFIED: the `assert.equal(call.direction, 'outbound')` lines added to `dual-m-compute.test.mjs` in `f24c024`.
5. **Fixes (rulings 2026-11-28 and 2026-11-29).** LR3 survivor 15's bit-exact pin was dropped, below physical significance at `1e-16`; survivor 11 kept as an equivalent guard; survivor 17 killed by the guard-removal mutant returning `0.5833333333337208` instead of `0`; the unmerged scaffold branch `infra/next-slice-scaffold-20261106` is kept as read-only reference until the Slice 28 charter, never merged as-is. Earth span read by the worker, refused strictly after the last sample (`799fb9b`); a return cell with no selectable branch reports `stall`, as outbound (`fc01cf3`); value tests killing survivors B2, E4, G2, G3, G4, G6, G7, G10, F1, F2 and F4 (`5e22b79`, `790ac52`); provenance passthrough, units and frame, one Earth-mu constant (`15fb539`).
6. **Misses.** Nova 16: a quoted literal (the gm_de440 line) was taken from a summary, not the raw file. Nova 17: the W6 oracle step did not name the function the harness had to call. Executor: a provenance-rewriting script (`stamp-w6-input.mjs`); a chat figure (23,308) absent from the evidence. Process: merge before audit.
7. **Open for Front D (NOTEs).** A reason-named status for refused cells on both legs (instead of `stall`); return grids must pass the propagation guard (2015 D1 throws, NOTE-d); dead code in `sun-arc.ts:141-144` (NOTE-b); the audit ran on Node 22, CI is 24 (NOTE-f).

### §9.10 Front B re-audit and roadmap record — 2026-12-01
1. **Re-audit.** S20-FRONT-B-REAUDIT, run in a Codex thread of its own ("S20 Front B re-audit"), read `s20-front-b-fix` @ `0815757` (from `bc65f08`) and returned **PASS-WITH-NOTES** with no item open in its scope. Hudson merged the branch as PR #26 (`50272cc`). Nothing deployed (`docs/` unchanged); Front B deploys with Fronts C and D.
2. **What it confirmed.** Closed: B-1, B-2, F-1.3, F-3.5, F-M1 to F-M4, F-4.1, F-2.3, F-2.4, F-4.4. The 11 named mutants (B2, E4, G2, G3, G4, G6, G7, G10, F1, F2, F4), planted again one at a time, were all killed by behavioural assertions; 5 new mutants of the re-auditor's choosing were all killed. The FK3 outbound showcase (M = 0 and M = 1, 20,000 cells each) and all four pinned Lambert cells are identical to base. NHATS: 199 of 200 trajectories through the production kernels match printed precision; the one exception is the documented Bennu (101955) `min_dur_traj` outlier. Verify 119 files / 405 tests; MCP tests 29/29; MCP eval 10/10.
3. **Its two NOTEs.** C2: the kernel oracle's maximum |dv_inf_E| rose about 20× to 3.8e-11 km/s (§9.9 item 3). Re-running the ten worst cells through Aster and poliastro from identical serialized inputs brings it to 7.1e-14 km/s, so the rise comes from the harness's JSON input precision, not the kernel. N1: the re-audit ran on the laptop (Node 26.7.0, Python 3.12.10, poliastro 0.17.0, in a Windows temporary clone it then deleted) instead of the fresh cloud session its prompt named; CI's reference is Node 24 (`tools/slice20-research/front-b-oracle-2/README.md:3`).
4. **The record.** The report is committed at `tools/slice20-research/front-b-reaudit/AUDIT_REPORT.md` (`9fd5baf`, sha256 `2ec804f8e59ed7e5e70918366d7fb430ac7ca985d41e8ccb20b505113d7939bb`), saved from its chat output; the clone's own copy was deleted with the clone. It did not check the browser, a production build or a deploy. Front D's open notes stay in §9.9 item 7.
5. **Roadmap.** `strategy/ASTER_ROADMAP_2026-11.md` (adopted 2026-11-27) is committed (`734faa6`, sha256 `4f59059ba166a487e8673b3defa5a5748e2ef1c91d9e9f3ae45dd836752a0b59`). The August roadmap carries a supersession banner (`c5aa08f`). The ten Slice 21–30 pre-research packs carry the roadmap's §2–§3 text as dated addenda (`1c3832d`). The burn report's stale statements (its open item 10) are corrected in `6c4b3d0`, in INVARIANTS.md by Hudson's hand-commit, and in STATUS.md's record commit, which also brings the L4-1 CI gap up to date. The Slice 16 suite's CI gap (Aster Idea Bank, idea 51: 6 files, 191 tests, never run in CI) is measured and kept parked in the roadmap's §7 (`f14972d`), the study being archived. `tools/slice10-research/extend-horizons-fixture.mjs:7-13` still builds the old output path; that is code and stays with Slice 21 H0.
6. **Nova misses, continued from §9.9 item 6.** Nova 18: the roadmap as adopted named §10 (the risk block) as its swap record, and gave Slice 21's refusal share as overnight N4's coarse 31.4% alone; both were corrected before the file entered the repository (roadmap §11, 2026-11-29). Nova 19: the STATUS specs for the last three records left the merged-since list at PR #22; this record's STATUS commit adds PRs #23 to #26. Nova 20: rev A of this record's dispatch did not say to open a new thread, and it was started in the re-audit's thread; it stopped at Phase 0 having changed nothing. Rev B says so.

### §9.11 Front C/D charter rulings — Hudson, 2026-12-01 (multiple choice)
Asked by Nova in the charter session from `1c51e93`; answers verbatim in the session record. Nova's pre-research findings are items 13 and 14.
1. **Run shape.** One branch, `s20-front-cd`, from `1c51e93`. Front C runs first (dispatch S20-FRONT-C-2026-12-01-C; rev A stopped at its baseline install with no change made), then its audit, then Front D on the same branch, then one end gate and one merge. Nothing merges before its audit. Hudson has about 2–4 hours before 2026-12-08: Front C and its audit run before then, Front D in the winter break.
2. **Front C audit.** Two lenses (mathematician, adversarial) and a mutation check, by a fresh session.
3. **Compare filter mechanism: mask, then segment.** With the filter on, a cell that arrives at or after the support date is a hole before segmentation. The live minimum, the threshold, the best practical window, the window counts, all three DEC-17-3 metrics and the delivered mass then come from supported cells only. The hidden count is the number of practical windows in an unfiltered pass whose best cell arrives at or after the date.
   - Hudson first asked for a user toggle between three methods: mask; segment, then drop windows whose best cell is unsupported; drop any window that touches the boundary. After Nova's objection (three "best" answers on one page), mask ships alone.
   - The other two methods are built as pure functions that the UI does not use. Front C measures how often the three disagree on an L1 sample (`tools/slice20-research/front-c/gap/`).
   - **Open check (Hudson, 2026-12-01): we have to check for a gap.** If the gap report shows material disagreement, a method toggle is a candidate for Slice 21, decided at the Slice 21 charter with the report in hand.
4. **Compare gets a paired-return column** (Hudson, against Nova's recommendation of none).
   - Per body, at its best practical window after the filter: the return grid at 200 × 100, M = 0 only (DEC-20-2), selected by DEC-20-2's objective under the same filter.
   - It carries the M = 1 disclosure of §9.4 item 5 and the no-supported-return refusal of §9.4 item 7.
   - This settles the reading of DEC-20-2's "where compare is involved" and §9.4 item 7's "Fronts C and D".
5. **Porkchop filter scope.** The filter applies to the ranked readouts: the grid extremes, the global-minimum readout and the paired-return selection. The heatmap keeps DEC-18-7's darkened region and dashed boundary. The hidden count and its control sit under the grid extremes.
6. **Filter state (Nova's design, recorded so Hudson can object).** One URL parameter on both pages: `unsupported=show` turns the filter off; when it is absent, the filter is on. Nothing is stored between visits.
7. **Front D minimal panel.** The panel contains:
   - the paired return for the pinned cell, with every DEC-20-1 field;
   - the natural entry speed and the entry-control ΔV (§9.8 item 4);
   - the not-evaluated set, the Earth-span refused count, the hidden count and the refusal states;
   - the epoch-age line (§9.5 item 8);
   - the standalone return grid as a data link: a download of the computed paired return grid as compact columnar JSON (metadata once, the selected branch per cell at full precision, with units, frame, epochs and provenance).

   A return heatmap view is polish, cuttable to Slice 21.
8. **Paired-return grid.** 200 × 100 on both pages (parity with the porkchop outbound grid): M = 0 and M = 1 on the porkchop page, M = 0 on compare.
   - Measured by Nova (cloud, Node 22.23.5, Apophis and Bennu, one run each): 0.19–0.34 s for M = 0 and M = 1 together.
   - The raw result is 51–53 MB as JSON, and 38 MB with the selected branch only; hence the compact export.
9. **Kernel fixes, inside Front C's audit.**
   - (a) A cell that has at least one converged branch, and every one of its converged branches refused by DEC-20-14, reports status `through-sun` on both legs, instead of `stall` (§9.9 item 7).
   - (b) The return branch field `support`, which was true when the departure was unsupported, is renamed `departureAfterSupport`, and its edge is aligned with outbound: departing at or after the support date is unsupported. By this ruling the expectation at `src/v2/porkchop/grid-compute.test.mjs:637` (a departure exactly at the encounter) changes from supported to unsupported.
   - (c) Every return-grid entry point passes the propagation guard: 2015 D1 is refused as a value and never thrown.
10. **NOTE-b.** `sun-arc.ts` has 84 lines, so §9.9 item 7's pointer "141-144" does not resolve (the first audit report is not committed). Front C removes `void speedSquared;` and its comment if a read confirms nothing depends on it; otherwise it records why the statement stays.
11. **Symmetric-return sentence.** Rewritten in Front D by mechanism, with no numbers, pointing to the Return leg panel. `symmetric-return-error.json` is no longer fetched; the file stays.
12. **Defaults confirmed as ruled.**
    - OQ-20-4: no new MCP return tool in Slice 20.
    - OQ-20-6: the declination of the v∞,E velocity vector, with the sign convention labelled in the UI and the export.
    - OQ-20-2: S_max = 730.5 d, shown as a screening choice, not a sourced value.
13. **Pre-research findings (Nova, 2026-12-01, cloud clone at `1c51e93`).**
    - The filter acts only where a support boundary exists: L1 bodies with an encounter, 10,150 of 41,906 (`docs/tier-sizing-per-body.json`). 2020 FK3 is L2, so the bare-page tour is unaffected.
    - The kernel logs one console line per M = 1 no-solution cell (§9.7 item 7), and the paired return adds such lines on every pin. Logged; the fix stays with Slice 21.
14. **Copy and tests.**
    - Copy [C]: §C of `S20-FRONT-CD-COPY-2026-12-01-A` is approved before Front C runs; §D is approved before Front D's dispatch is written.
    - Test amendments ruled in advance: a test that renders the default compare or porkchop view of an L1 body and asserts pre-filter behaviour keeps every original assertion and gains an explicit filter-off setup (`unsupported=show`). A new test asserts the default-on behaviour for the same body. Any other change to an existing test is a STOP.
    - Added 2026-12-02 (Hudson, after Front C stopped at Step 3): `grid-compute.test.mjs:1079` and `:1180` rename `support` to `departureAfterSupport` with the same value, and `:505` expects `through-sun` instead of `stall`. Class rule: an existing test may change only by (i) that rename with the same boolean, or (ii) `stall` → `through-sun` where the same test asserts that every converged branch is refused through the Sun. Any other change is still a STOP. Nova misses 21–23 are recorded here: the dispatch did not check the toolchain after `npm ci` (21), did not install `mcp/` as CI does (22), and its pre-research missed these three test lines (23).
    - 2026-12-03 addendum: `S20-FRONT-C-AUDIT-2026-12-03-F` graded f525104 FAIL (1 BLOCKER, 2 FIX). Dispatched as `S20-FRONT-C-FIX-2026-12-03-A`; executed by the cloud Claude Code session per §3 amendment (Codex unavailable), with one mid-run correction from Nova on the dispatch's own Step 2 mechanism (verified directly against the real source before the correction was issued).
      - (B-1, BLOCKER, fixed) Compare's filtered view fed a non-finite number to the user — `"No window at or below Infinity … Best departure energy found anywhere in the grid: NaN."`, no notice, no filter-off control — on any L1 body where every converged cell is unsupported AND there was never an unfiltered practical window to report as hidden (`hiddenWindowCount === 0`, so the existing `noSupportedWindow` guard, which requires a hidden count of at least 1, does not catch it). Root cause: `?? Number.NaN` defeated `formatC3WithUnits`'s own `value === null` refusal path at three call sites in `src/v2/app/compare/main.ts` (one already named by the dispatch; two more, the global-minimum line and the threshold cell, found only once the fix was verified end-to-end against the real bodies and the first fix alone left visible "NaN"/"Infinity" text). Fixed by: a new `allUnsupportedNoWindow` field on `SupportFilteredSegmentation`/`CompareSupport` (`supported-filter.ts`, `compare-data.ts`), a new C-11 copy sentence plus its own filter-off control (`supported-filter-copy.ts`), and removing every `?? Number.NaN` feed into `formatC3WithUnits` in favour of its existing `null` handling. Confirmed fixed end-to-end (real `computeCompareData` + `renderOkRow`, real catalog elements, no synthetic kernel) against the two real bodies the audit named, 2020 XS (encounter 2026-05-23) and 2026 EZ2 (encounter 2026-03-17): no "NaN"/"Infinity" text remains in either row, filter on.
      - (F-1, FIX, fixed) `hiddenWindowCount` undercounted: it only checked whether a window's own argmin cell was unsupported. The audit's drop-best/drop-touching mechanism claim for this did not hold up (those two functions are documented in `supported-filter.ts` as "evidence-only... Unused by any UI" and are not in the production hidden-count path at all — Nova verified this independently and corrected the dispatch's Step 2 in-flight). The real mechanism, confirmed against the five real bodies the audit named (8566, 2016 QM44, 2016 RT17, 2021 XL6, 2023 GQ2) by calling the real `segmentWithSupportFilter` directly: a window whose argmin cell is itself supported can still lose its "practical" status after masking, when the REST of its unfiltered component gets masked away and the surviving remnant falls below `bMinCells` (DEC-17-3/DEC-17-8 B_min is unchanged — the remnant is correctly excluded from `practical`; only the hidden-count accounting was blind to this). Fixed by matching each unfiltered practical window's argmin against `filtered.practical` by argmin identity, counting it hidden whenever no match survives there (not only when the argmin itself is unsupported). Re-verified on all 508 L1 bodies in the audit's own `gap.tsv` sample by calling the real `segmentWithSupportFilter` against real catalog elements and real grid-compute output: the specific symptom (zero practical windows survive masking, yet the hidden count undercounts) went from 5/508 to 0/508, matching the audit's named five bodies exactly pre-fix and clearing all five post-fix.
      - (F-2, could not reproduce) The audit's claim — porkchop's C-6 fires on body 1620 under the M=1 single-family view even though the real reason is "zero cells solved under that family," not lack of support — did not reproduce when tested against the real `filterCellsForReadouts` and the real M=1 grid for 1620 (real catalog elements, the porkchop page's actual grid parameters, `nDep=200`): M=1 genuinely has 15,930 solvable cells (of 20,000), and all 15,930 are unsupported (arrive at or after the 2026-08-12 encounter), so C-6 is the mechanically correct notice — "No solvable cells" would in fact be false. `porkchop-view.ts`'s `cells` state already appears scoped to the active family (reassigned per family switch to `familyGrids.m0.cells`/`.m1.cells`/the composite), contrary to the dispatch's premise that `filterCellsForReadouts` sees an unscoped pool. Left unfixed, per instruction, rather than forcing a change against a finding that would not reproduce; needs Nova's re-verification of the audit's own 627/639 sample before any Front C work touches this.
      - Ratified under the existing R2 class rule: N-1 (rename `isReturnDepartureUnsupported` → `isReturnDepartureAfterSupport` in `grid-compute.test.mjs` lines 636/638/639) was checked and found already applied — those three call sites already read `isReturnDepartureAfterSupport`, and the old name does not appear anywhere in the repository; no change made. N-2 (stale title "reports stall" on `grid-compute.test.mjs`'s through-sun test, confirmed at the line the audit named) retitled to "reports through-sun". N-3 (the compare threshold cell's `'—'` token for a null threshold) tracked as `NO_THRESHOLD_TOKEN`, C-12, in `supported-filter-copy.ts`, and the one call site this dispatch touches (the threshold cell) now references it instead of the inline literal; the unrelated pre-existing `'—'` on the widest-window column was left as it was (out of scope).
      - Tests added: `tests/v2-compare-filter-ui.test.mjs` (one new case, the allUnsupportedNoWindow/C-11 path, synthetic); `tests/v2-supported-filter.test.mjs` (new file — no prior unit-level coverage of `segmentWithSupportFilter` existed; three cases: the F-1 breadth-collapse fix, the original argmin-unsupported case unaffected, and a fully-intact-after-masking case to confirm no over-correction).
      - `npm run verify` green at completion: 128 files / 459 tests, 0 failed (baseline was 127/455 at f525104; +1 file from the new `tests/v2-supported-filter.test.mjs`, +4 tests: 1 compare-filter-ui case + 3 supported-filter cases).
    - 2026-12-03 addendum (round 2): a fresh independent audit (`S20_FRONT_C_AUDIT_G_2026-12-03`, second-brain vault `d01019b`, verdict FAIL) found the round-1 fix above introduced a new BLOCKER (G-1) and wrongly closed a real defect as "not reproduced" (G-2, reversing the F-2 entry above). Dispatched as `S20_FRONT_C_FIX_ROUND2_2026-12-03`; executed by the cloud Claude Code session per §3 amendment. All three STOP-gate mutation-kill checks (revert → confirm red → restore → confirm green) were actually performed, not asserted.
      - (G-1, BLOCKER, fixed) The F-1 fix above matched a window's argmin against `filtered.practical` by ARGMIN IDENTITY ("is this cell that component's own argmin?"). In relative-threshold mode (the compare page's actual default — F-1's own tests were all absolute-mode, which cannot move the threshold and so never exercised this), masking raises the live minimum over supported cells, which raises the threshold, which can MERGE two unfiltered practical windows into one masked component whose argmin is a different cell than either original argmin. A supported argmin cell that lost none of its own membership was then reported hidden anyway, because the merged component's argmin had moved elsewhere. Fixed by giving `WindowComponent` (`segment-windows.ts`) an additive `members` field — every member cell of the component, by its own grid epochs — populated from the same connected-components walk that already visits every cell (no second pass; `undefined`-safe for the summary-only `WindowComponent`-shaped objects the artifact-fixture tests and `classifyComponents`-direct tests construct by hand, which never had per-cell data to supply it). `supported-filter.ts`'s hidden-count loop now tests MEMBERSHIP ("does this cell appear in any post-mask practical component?") instead of argmin identity. Regression-guarded two ways: a committed snapshot test (`tests/v2-segment-windows.test.mjs`) asserting every pre-existing field on four fixed grids is byte-identical to a baseline captured before `members` existed, and a synthetic relative-mode merge scenario (`tests/v2-supported-filter.test.mjs`) built to reproduce the exact mechanism (9-cell 1D grid, a masked-away global minimum raises the threshold just enough to bridge two windows through a previously-non-member cell) — reverting the membership check back to identity match makes this test fail (`1 !== 0`), confirmed directly, not assumed.
      - (G-2, FIX, fixed — reverses F-2 above) The F-2 entry above closed this as "did not reproduce," on the strength of the real M=1 grid for 1620 showing `noSupportedCell === true` already (mechanically firing) and `solvableCount` nonzero (not zero globally) — but that checked whether the BOOLEAN fired and whether ANY cell anywhere solved, not whether the DISPLAYED SENTENCE was true. Re-verified independently (not copied from the G-2 audit's number): the real production porkchop grid for 1620, M=1 (731-day span, 20000 cells, boundary read from the committed tier artifact) has exactly 4 cells that arrive before the 2026-08-12 Earth encounter, and all 4 are Lambert non-convergent — 0 solved — while 15,930 of the 19,996 post-date cells ARE solvable. `filterCellsForReadouts`'s old `noSupportedCell` boolean fired correctly here (`hidden >= 1 && supportedSolvable === 0` was true), but the ONE sentence it could show, C-6 ("No cell in this grid arrives before {date}"), is literally false — 4 cells do arrive before the date. Fixed by splitting the one boolean into `noPreDateCell` (the literal C-6 case: `!anyPreDateCell`, computed over EVERY cell regardless of status or solvability) and `noPreDateSolution` (cells do arrive before the date, but none of them — pre- or post-date — solved before it: `anyPreDateCell && supportedSolvable === 0`), with a new copy string, C-13 ("No cell before {date} has a solution — "), for the second case. `porkchop-view.ts`'s two call sites (the grid-extremes notice; the "no solvable cells" suppression guard) updated to the new field names and to check both conditions. Re-derivation also found a second, narrower behavior change: a grid whose only cell(s) are entirely post-date and unsolvable (no pre-date cell of any kind) now correctly sets `noPreDateCell` true, where the old `hidden >= 1` guard required at least one solvable-and-hidden cell to even consider firing and so missed it.
      - (G-3, Hudson's ruling, verbatim, 2026-12-03) The hidden-count disclosure on C-2 (`noSupportedWindowNotice`) is now generic — "N window(s) is/are affected by the filter" — with no claim about WHY (arrival-after-date vs squeezed-below-B_min-after-mask; this is exactly the ambiguity G-1 above introduces into what "hidden" can mean). The sentence's lead clause ("No window in this grid arrives before {date}") is unchanged. Scope note: Hudson's ruling named C-2 specifically; C-1/C-3 (`hiddenWindowsNotice`/`shownUnsupportedWindowsNotice`) were left unchanged in this dispatch even though C-1 shares the same "arrive after the date" claim and is, by the same reasoning, potentially affected by G-1 in the filter-ON case — flagged for Hudson's ruling rather than changed unasked. (C-3 is filter-OFF only, where `filtered === unfiltered` identically, so the merge mechanism G-1 fixes cannot occur there; its wording is unaffected.)
      - (G-4, FIX, fixed) C-11 (`allUnsupportedNoWindowNotice`) hardcoded "Earth encounter"; an L1 body's encounter is not always Earth (e.g. 391508's is Venus, confirmed against `docs/tier-sizing-per-body.json`). Now takes `encounterBody` from the boundary itself. Also N-2: "arrives after" → "arrives at or after" (matches `isArrivalAfterEncounter`'s own `>=`), and the sentence now ends with this file's own em-dash-and-space convention instead of ". " (the new C-13 string was written to the same convention from the start). Header inventory in `supported-filter-copy.ts` updated to list C-11/C-12/C-13 (closes the missing-header-entry gap N-2/G-3 flagged).
      - (G-5, FIX, fixed) The "turn off the filter" control was one-way for a body with `hiddenWindowCount === 0`: every per-row notice (and the "show it"/"hide it"/"turn off the filter" control each one carries) is conditional on that body's own hidden-window-count or refusal state, and ALL of them are absent at once when nothing is hidden — leaving no UI path back to "on" besides editing the URL. Fixed with a persistent, always-visible per-row toggle in `renderOkRow` (same idiom as the existing "show/hide porkchop" button beside it: always rendered when the body has a support boundary at all, labeled by current state, same control flips both directions), plus a page-level "Hide unsupported windows" checkbox in `ComparePage` reusing the existing "Hide near-zero-C3 windows" checkbox idiom (`DESIGN_RECOMMENDATIONS.md` is not present in this repo clone to check against directly; the in-page precedent was used instead).
      - Tests added: `tests/v2-segment-windows.test.mjs` (G-1 snapshot/regression guard on 4 fixed grids, plus `members` property assertions folded into the existing random-grid property test); `tests/v2-supported-filter.test.mjs` (G-1 relative-mode merge scenario; G-1 relative-mode genuine-hidden-case parity; G-3 copy wording update) and `src/v2/porkchop/supported-filter.test.mjs` (G-2 synthetic case; G-2 re-derived real-1620 case; G-4 copy fix; new C-13 copy); `tests/v2-compare-filter-ui.test.mjs` (G-5 persistent-toggle case; G-3/G-4 copy wording updates).
      - Every STOP-gate mutation-kill check (G-1 membership→identity revert; G-2 old-single-boolean revert; G-5 no-persistent-toggle revert) was performed by actually reverting the fix, running the affected test file, confirming failures, then restoring the fix and confirming green — not asserted in prose.
    - 2026-12-03 addendum (round 2, follow-up): Hudson ruled on the C-1 open question G-3 flagged above (verbatim: "fix it the same way as C-2"). C-1 (`hiddenWindowsNotice`) is now generic — "N window(s) is/are affected by the filter" — same wording convention as C-2's G-3 fix, no claim about WHY. Call site (`app/compare/main.ts`'s `hiddenNotice`) unchanged — only the string shape changed, not the function signature. `src/v2/porkchop/supported-filter.test.mjs`'s existing C-1 assertions updated to the new wording, plus a new scenario test reproducing the breadth-collapse case (G-1's mechanism) through C-1's own code path (a hidden window with a supported argmin, alongside a surviving separate window, so `noSupportedWindow` is false and `hiddenWindowsNotice` — not `noSupportedWindowNotice` — is the one the compare page renders).
    - 2026-12-04 addendum (round 3): a fresh terminal audit (`S20_FRONT_C_AUDIT_ROUND2_2026-12-04`, Hudson's laptop) found round 2's G-1 BLOCKER genuinely fixed (full 10,150-body population match, real mutation-kill performed) but surfaced four new FIX-grade findings, all stemming from the same root cause: round 2 fixed ONE call site's breadth-collapse-after-mask accounting but left sibling call sites using an inconsistent or incomplete definition. Dispatched as `S20_FRONT_C_FIX_ROUND3_2026-12-04`; executed by the cloud Claude Code session per §3 amendment. Every STOP-gate mutation-kill check (H-1/H-2/H-3/H-4 below) was performed by actually reverting the fix, running the affected test file, confirming failures for the stated reason, then restoring and confirming green — not asserted in prose.
      - (H-1, FIX, fixed) `porkchop-view.ts`'s grid-extremes notice gate returned early on `noPreDateSolutionNotice` (C-13) before reaching the `hidden >= 1 ? hiddenCellsNotice(hidden) : null` check below it, even though the two populations — cells that never solved before the boundary, and cells the filter masked — are independent and can both hold at once. Re-derived directly against the real production pipeline for body 1620, M=1 (not copied from the audit or any prior script, including a one-off verification script run this session): 4 pre-date cells, 0 solved, AND 15,930 solvable cells arriving at or after the boundary hold simultaneously. Fixed by computing an array of notices instead of a single one, so C-13 and C-5 render together when both conditions hold — the same array-of-notices composition `app/compare/main.ts` already uses for its own multiple independent per-row notices.
      - (H-2, Hudson's ruling, verbatim, 2026-12-04) C-2's (`noSupportedWindowNotice`) lead clause ("No window in this grid arrives before {date}") is dropped entirely rather than patched — it is not reliably true (a window whose cells arrive before the boundary can still fail to survive masking via breadth-collapse, the same G-1 mechanism). New wording claims only what's actually true: "No practical window survives the filter — N window(s) are affected by the filter — ". The `date` parameter is kept for call-site stability but no longer appears in the text.
      - (H-3, FIX, fixed) `segmentWithSupportFilter`'s hidden-window-count loop checked membership against `filtered.practical`, which is literally `unfiltered.practical` (the same object) whenever the UI filter is off (`filterApplied` false) — the masked segmentation was never actually computed in that state, so the membership check degenerated to "is this cell a member of the list it's already in," always true, silently falling back to the cruder argmin-unsupported check for any genuine sub-B_min-after-mask hidden window. This produced a different hidden-window count for the filter-on vs filter-off state on the identical underlying grid. Fixed by computing the masked segmentation unconditionally, so both the on-path (`filtered`) and the hidden-count loop read the same object — one shared definition, not two kept in sync by hand. C-1 (`hiddenWindowsNotice`) and C-3 (`shownUnsupportedWindowsNotice`) in `app/compare/main.ts`, which already both read the same `result.support.hiddenWindowCount` field, now report identical counts across the toggle with no call-site change.
      - (H-4, FIX, partially fixed) The audit found tests that don't actually protect three already-shipped fixes — hardcoding "Earth" again would leave the targeted tests green. Two found and fixed this round: (1) the C-11 (`allUnsupportedNoWindowNotice`) test used only Apophis, whose real encounter body happens to BE "Earth," so a regression reading a hardcoded literal instead of `boundary.encounterBody` would pass; added 391508 (Venus encounter) as the primary fixture, Apophis kept as a secondary check. (2) G-2's `porkchop-view.ts` wiring for `noPreDateSolution` (added in `8497d6e`) had no UI-level test at all — only the data-layer function (`filterCellsForReadouts`) was tested, which cannot tell whether the view actually reaches and renders C-13; added a standalone test for the `noPreDateSolution`-alone (hidden = 0) case. A third candidate, the G-5 page-level "Hide unsupported windows" checkbox in `ComparePage()`, was examined and left unfixed: it has no test at any level, but this is consistent with how every feature on this page is tested (the test file's own header states `renderOkRow` is called directly, never a full-page mount) — not a gap specific to G-5. Fixing it would require building full-page-mount test infrastructure (fetch/network mocking, `window.location`/`history` mocking) that does not exist in this repo; flagged for Nova/Hudson rather than forced through with new untested infrastructure or silently skipped.
      - Tests added: `tests/v2-porkchop-filter-ui.test.mjs` (H-1 compound-case test; H-4 standalone `noPreDateSolution`-alone test); `src/v2/porkchop/supported-filter-copy.ts`/`src/v2/porkchop/supported-filter.test.mjs`/`tests/v2-compare-filter-ui.test.mjs` (H-2 wording updates); `tests/v2-supported-filter.test.mjs` (H-3 on/off-parity test); `tests/v2-compare-filter-ui.test.mjs` (H-4 non-Earth fixture).
      - `npm run verify`: typecheck clean; 128/128 files, 469/469 tests, 0 failed.
    - 2026-12-04 addendum (round 5): the round-4 audit (`S20_FRONT_C_AUDIT_ROUND4_2026-12-04`) graded `32ef335` FAIL (6 FIX, 8 NOTE). Dispatched as `S20_FRONT_C_FIX_ROUND5_2026-12-04`, reviewed by Nova 2026-12-04, executed by a fresh Claude Code session on Hudson's laptop. Hudson, 2026-12-04, verbatim: "do round 5 keep the most truthful wording".
      - Copy. C-1, C-2, C-3, C-4, C-5, C-6, C-7, C-13 and the note under a late best window are reworded; `supported-filter-copy.ts` holds the strings and its header lists each id. This wording replaces Hudson's two earlier rulings (the generic C-1 and C-2 text) and the Front C copy for C-3 to C-7 and C-13. It also stands in place of the two strings quoted in DEC-20-6's implementation rules, which rounds 2 and 3 had already replaced on screen. C-6 now states two counts: the cells the filter removes and how many of them are solved. The C-1, C-2, C-3, C-6 and C-13 controls name the filter ("turn off the filter", "turn on the filter"). The three persistent toggle labels moved into the module with their text unchanged.
      - No-practical-window text (R4-2, R4-3). While the filter is on and hides at least one solved cell, the headline or note says it describes cells arriving before the encounter, and names no binding constraint. The singular headline reads "1 window found, it is not wide enough".
      - Recompute state (R4-N3). The compare page stores the filter setting each result was computed with and renders rows from it; the checkbox shows the current setting.
      - Amends SS9.11 item 3 (hidden count). A counted window is a window that qualifies without the filter and whose best departure (same departure date and same transfer time) is in no qualifying window once late arrivals are excluded, whether that departure itself arrives late or too little of its window is left. Item 3's definition by the best cell's arrival alone no longer describes the count. This is what the code has counted since round 3; round 5 changes no count and no selection.
      - Correction to the round-3 H-4 entry: the statement that full-page-mount test infrastructure does not exist in this repo is wrong. `tests/v2-dla-render.test.mjs` mounts the whole porkchop page with a fake DOM and mocked `fetch`, `location`, storage and `window`. `tests/v2-compare-filter-truth.test.mjs` now mounts the compare page the same way and tests the page checkbox.
      - Correction to the round-2 G-2 entry: the porkchop grid is not a "731-day span". Its departure span is 2026-01-01 to 2040-01-01 with 200 departure columns.
      - Correction to the round-3 H-3 example (the message of `9e27eab` and the comment in `supported-filter.ts`): on and off were reversed. Body 8566 reported 2 windows hidden with the filter on and 1 with it off. The comment is corrected; the commit message stands.
      - Tests. String assertions in `src/v2/porkchop/supported-filter.test.mjs`, `tests/v2-compare-filter-ui.test.mjs`, `tests/v2-compare-honesty.test.mjs` and `tests/v2-porkchop-filter-ui.test.mjs` follow the new wording, including the two control names in the compare file's real-button test, which sits outside the line ranges the dispatch listed. New file `tests/v2-compare-filter-truth.test.mjs`: the eight tests the dispatch names, each seen to fail on its mutant and pass restored.
    - 2026-12-05 addendum (round 6): the round-6 audit (`S20_FRONT_C_AUDIT_ROUND6_2026-12-05`) graded `6707317` FAIL (4 FIX, 9 NOTE, 0 BLOCKER). Dispatched as `S20_FRONT_C_FIX_ROUND6_2026-12-05`, reviewed by Nova 2026-12-05, executed by a fresh Claude Code session on Hudson's laptop with no sub-agents. No count and no selection changed; nothing under `src/v2/core/` changed; `supported-filter.ts` and `segment-windows.ts` are unchanged.
      - Copy (F1, `b2a6b70`). C-1 and C-3 name the transfer (departure date and flight time) in place of "best departure", because the compare row already uses "departs" for the date alone. Nova's wording table is used verbatim; `supported-filter-copy.ts` holds the strings and its header says the same.
      - "at or after" (audit NOTE 1, `d31f35d`). The six strings the audit named now state the rule as `arrival >= the encounter instant`: the compare badge (now "ARRIVES AT OR AFTER SUPPORTED DATE"), `unsupportedCellMessage`, the porkchop boundary caption and grid-extremes note, and the two L1 sentences in `tier-disclosure.ts`. The badge text was keyed on only by test assertions.
      - Relative floor (F2, `1d1a772`). While the filter hides a solved cell of a body, its threshold note reads "above this body's lowest supported C3 of {floor}". The method line gains "; where the filter excludes arrivals, the floor counts only the cells that remain" when the filter that produced the rows is on and hides a solved cell of at least one compared body. `MethodBadge` takes that filter value from the result data, not from the checkbox. With the filter off, or with nothing hidden, both are unchanged. The mode button is unchanged (Nova's ruling: it names a mode, not a number).
      - Tests (F3, `5c3d4c6`). A non-Earth rendered-text assertion at each call site: C-1, C-2, C-3, C-4, the arrives-after note, the qualified no-window text, and porkchop C-5 (both sites), C-6, C-7 and C-13. Each was seen to fail with that site's body replaced by "Earth" and to pass restored. The porkchop boundary caption also names the body; it was not in the dispatch's list and no test asserts it.
      - Tests (F4, `3aadd9c`). The four negative assertions that matched no current string now match the C-1, C-2 and C-3 openings; dropping `filterView.hideUnsupported &&` from the C-1 condition now fails.
      - Existing assertions changed, all for the strings above: `src/v2/porkchop/supported-filter.test.mjs`, `src/v2/porkchop/support-boundary.test.mjs`, `tests/v2-compare-filter-ui.test.mjs`, `tests/v2-compare-filter-truth.test.mjs`, `tests/v2-compare-honesty.test.mjs`, `tests/v2-porkchop-filter-ui.test.mjs`, `tests/v2-tier-disclosure.test.mjs`.
      - Correction to the round-5 record (audit NOTE 2): the comment corrections in `supported-filter.ts` landed in `0e1a52b`, not in `6707317`.
      - `npm run verify` at `3aadd9c`: typecheck clean; 129/129 files; 491 tests, 490 pass, 0 fail, 1 skipped (baseline at `6707317`: 478 tests, 477 pass, 1 skipped). Windows, Node v26.7.0; Node 24 and CI were not run.
    - 2026-12-05 addendum (round 7): the round-7 audit (`S20_FRONT_C_AUDIT_ROUND7_2026-12-05`) graded FAIL (1 BLOCKER, 3 FIX, 6 NOTE). Dispatched as `S20_FRONT_C_FIX_ROUND7_2026-12-05`, reviewed by Nova 2026-12-05, executed by a fresh Claude Code session on Hudson's laptop with no sub-agents. No count and no selection changed; nothing under `src/v2/core/` changed; `supported-filter.ts` and `segment-windows.ts` are unchanged.
      - Grid extremes (BLOCKER 1, `22e6d51`). With the filter on and at least one solved cell hidden, "in this grid" is false: the extremes cover only the cells arriving before the encounter, while the hidden cells stay on the heatmap, darkened. The first sentence under "Grid extremes" and both labels now say so (C-14 "Lowest departure C3 among cells arriving before the {date} {body} encounter", C-15 the same for "Highest", C-16 "Facts about the cells arriving before the {date} {body} encounter."). "Among shown cells" was considered and rejected because the excluded cells are still shown. With the filter off, with nothing hidden, with no boundary, or with only unsolved cells hidden, "in this grid" is true and stays. Nova's wording table is used verbatim; `supported-filter-copy.ts` holds the strings and its header lists the ids.
      - Open item for the next audit: in the C-6 state (filter on, no cell arrives before the encounter) the first sentence describes an empty set. It is vacuous rather than false, because no extreme is printed under it (a test now checks that no label and no number remains, including after a re-render onto such a boundary). Consider a condition on the remaining-cell count.
      - Mass cell (audit NOTE 1, `2936ebe`). Nova ruled it FALSE and in scope under the rule "anything Front C made false is fixed in Front C": on `origin/main` "no practical window" was true, under the filter it is false for 391508 and about 1,100 to 1,200 other bodies, and a reader comparing the mass column reads it as a claim about the body. In the C-2 state the compare mass note (C-17) reads "no window qualifies with the filter on"; in every other no-window case it stays "no practical window". The C-2 state is decided once in `renderOkRow` and read by both the C-2 notice and the mass note. The cell's value (a dash) and its negative tone are unchanged.
      - Caption (FIX 1 and part of FIX 2, `803a05b`). The dashed curve is drawn only when the boundary is in the TOF range in two or more consecutive departure columns; that test is now one pure helper (`boundaryCurveRuns`, `support-boundary.ts`) that the canvas draws from and the caption reads. Drawing is unchanged (a single in-range column never produced a stroke). Curve drawn: the caption is unchanged. No curve and some cell darkened: "Darkened cells arrive at or after the {date} {body} encounter — computed from an orbit that encounter invalidates. Colour is still C3." No curve and nothing darkened: "No cell in this grid arrives at or after the {date} {body} encounter."
      - Tier legend (rest of FIX 2, `d85c5b9`) and method line (FIX 3, `017fc7a`). A test pins the L1 legend title "arrivals at or after it are computed"; another mounts `?bodies=99942,433` and checks that the method line carries "; where the filter excludes arrivals, the floor counts only the cells that remain" when only one of two bodies is trimmed. Neither changed production code.
      - Existing assertions changed, both in `tests/v2-porkchop-filter-ui.test.mjs`: the "Lowest departure C3 in this grid" match now reads "Lowest departure C3 among cells arriving before the 2028-09-12 Earth encounter" (the filter-on extremes test), and the negative in the C-6 test now reads `/Lowest departure C3 (in this grid|among cells arriving)/`. Ruled by coordinator: the second regex differs from the dispatch's `/Lowest departure C3/` because the explanatory sentence at `porkchop-view.ts:1501` ("Lowest departure C3 is not the best mission") always matches that pattern, so the dispatch's version could not pass; the adapted pattern rejects both the old and the new label. Step 1b changed no existing assertion: none asserted the mass note.
      - Mutants, each seen to fail and pass restored. Step 1: labels reverted; sentence reverted; condition ignores the filter setting; condition ignores the hidden count; body hard-coded "Earth" at each of the three call sites and in the copy module; extremes memo ignoring the boundary. Step 1b: note reverted to "no practical window"; new note for every no-window row; predicate ignores the filter setting (the view's half); predicate ignores the without-filter count (`hiddenWindowCount >= 1` in `supported-filter.ts`, mutated temporarily). Dropping `filterApplied &&` from `noSupportedWindow` in `supported-filter.ts` is an equivalent mutant: `hiddenWindowCount` counts only windows of the unfiltered pass, so with the filter off no window is hidden and the term cannot change the value. Step 2: "Dashed curve" with no curve; the caption counting one in-range column as a curve; "at or after" reverted to "after" in each of the three captions; body hard-coded; darkened-versus-none test ignoring late cells. Step 3: legend reverted to "arrivals after it". Step 4: `some` changed to `every` in `filterRemovesCells`.
      - Deferred to Slice 21 (Nova, 2026-12-05): audit NOTE 2, "supported through {date}". It is Slice 18 ratified wording, also shown on the catalog page (`row.test.mjs:247`), and it was already there before Front C. Step 6a counts, as given in the audit report and not re-measured in this round: 232 best transfers under the relative threshold and 229 under the absolute one arrive on the encounter date before the encounter instant.
      - Not changed, per the dispatch: the mode button, the badge wrapping to two lines (it did before Round 6), the six encounter dates that round across midnight, and the older test gaps (the tier-sentence encounter body; the arrives-after note in a filter-on row with nothing hidden).
      - `npm run verify` at `017fc7a`: typecheck clean; 129/129 files; 504 tests, 503 pass, 0 fail, 1 skipped (baseline at `3843fb9`: 491 tests, 490 pass, 1 skipped). Windows, Node v26.7.0; Node 24 and CI were not run. One earlier run on `2936ebe` was discarded: the machine suspended overnight, the per-file wall clock expired and `entry-speed.test.mjs` reported a LOAD-TIMEOUT; the rerun was clean (498 tests, 497 pass, 1 skipped).

### §9.12 Front C close record — 2026-12-06

1. **Front C CLOSED.** PR #28 merged at `08c153b`: 27 commits, `00bd409..159e88d`, a fast-forward of `origin/s20-front-cd`. CI green on the head (tsc, golden-numbers, build, full-tests, mcp); this was the branch's first Linux / Node 24 run. `docs/` rebuilt from clean `main` at `8b9f111` (PR #29, merge `4a1853c`, CI green).
2. **Live check (Hudson, 2026-12-06, cache disabled).** `/v2/porkchop/?body=1999%20AO10` served `porkchopV2-C-lbEjk2.js`, the file in `docs/assets` at `4a1853c`. Nova confirmed the Front C copy is in the deployed `compareV2-R9jurkPa.js` and `grid-span-pz-UWtxo.js`. Clome re-gate, same day: every checked string matched, including the C-1 and C-3 sentences for 99942, the badge `ARRIVES AT OR AFTER SUPPORTED DATE`, the 391508 mass note "no window qualifies with the filter on", both porkchop labels "… among cells arriving before the 2028-09-12 Earth encounter", no "Dashed curve" on 2026 CS3, and "Venus encounter" on 1999 AO10.
3. **Final audit.** Round 8 (cold read, `S20_FRONT_C_AUDIT_ROUND8_2026-12-06`) PASS at `159e88d`: 0 BLOCKER, 0 FIX, 6 NOTE. `npm run verify` twice: 129/129 files, 504 tests, 503 pass, 0 fail, 1 skipped. Truth sweep over all 10,150 L1 bodies in every state: 0 false strings. Production build in a throwaway clone succeeded.
4. **Round 8 NOTE rulings (Nova, 2026-12-06).** NOTE 1, C-16 in the C-6 and C-13 states: accepted as true. No numbers are shown, and the sentence that follows is itself a fact about that set (that it is empty, or that none of it solved). NOTE 4: the Round 7 addendum's 232 / 229 counts are for the unfiltered population (filter off); Round 8 re-measured them and they are correct. NOTEs 2, 3, 5 and 6 are pre-existing on `origin/main` and go to the backlog.
5. **Carried, first fix after this close (not cuttable).** (a) C-1 can read as a total: Clome took "11 windows qualify without the filter" for 99942 as all the windows that qualify, while more do. The total has not been verified yet. Reword to "{n} of the {total} windows that qualify without the filter have their best transfer (departure date and flight time) in no window that qualifies once arrivals at or after the {date} {body} encounter are excluded — ". (b) The porkchop sidebar renders "About this tool →Replay tour →" with no space.
6. **Slice 21 backlog from this close (logged, not fixed).** "Supported through {date}" (Slice 18 wording; 232 / 229 same-day best transfers). The empty-extremes panel state (Round 8 NOTEs 1 and 3 together). Compare's minimum C3 and the porkchop's differ for the same body (M=0 731×100 against M=0+M=1 200×100) next to compare's "same solver" sentence. Support boundaries already in the past (391508: 2026-06-01). Darkening cannot be seen when every cell is darkened (2026 CS3). A user-chosen porkchop departure date range (Hudson, 2026-12-06): a candidate, view-only first.
7. **Process record.**
   - (a) Round 5 review line: the executing session's transcript shows it received "Reviewed by Nova: 2026-12-04"; only the Downloads copy still read PENDING. From Round 6 on, Nova writes signed dispatches directly over the Downloads copy.
   - (b) Claude Code auto-memory loads into new sessions. From Round 6 on, audits may not read memories or transcripts until their own findings are written.
   - (c) Nova misses: Round 5's "best departure" wording was approved without checking the page's use of "departs" (Round 6 F1); Round 6's C-1 count wording reads as a total (item 5a); the research run was sent the front-door question that §9.2 had already closed (skipped as W3).
   - (d) Open for Hudson: a coordinator Claude session started audit and fix sessions and was asked for one severity ruling. Rulings stay with Nova and Hudson; whether a session may start other sessions needs Hudson's ruling against AGENTS §2.1.
8. **Tail: C-1 names its total; two missing spaces (S20_FRONT_C_TAIL_2026-12-06; closes items 5a and 5b).** Branch `s20-front-c-tail`, off `origin/main` `addbe45` (no `src/` difference from it at start). Commits: `8036bf9` (C-1 names its total), `06cf906` (sidebar and catalog spacing); this record is the third.
   - (a) **C-1, as shipped (Nova's ruling, 2026-12-06).** T is the length of the UNFILTERED segmentation's `practical` list, carried as the new reported field `unfilteredPracticalWindowCount` (`supported-filter.ts` -> `compare-data.ts` -> the C-1 call site); n is `hiddenWindowCount`; X is "arrivals at or after the {D} {B} encounter". Every case continues "best transfer (departure date and flight time) in no window that qualifies once X are excluded — " and ends in the control "turn off the filter". The lead-in by case:
     - n >= 2, T > n: "{n} of the {T} windows that qualify without the filter have their"
     - n = 1, T >= 2: "1 of the {T} windows that qualify without the filter has its"
     - n = T >= 2: "All {T} windows that qualify without the filter have their"
     - n = T = 1: "The 1 window that qualifies without the filter has its"
     C-2 and C-3 are unchanged. T feeds no count, selection or threshold; in the C-2 state T equals n, so C-1 and C-2 agree on the number of windows that qualify without the filter.
   - (b) **The total, measured (item 5a said it was unverified).** 99942: relative n = 11, T = 13; absolute n = 18, T = 20. The Clome re-gate's "16 total" matches neither. Rendered through the real row renderer: "11 of the 13 windows that qualify without the filter have their best transfer ..." (relative), "18 of the 20 ..." (absolute). One body per case, relative mode, filter on: 2017 XE (1 of the 3, Earth), 2018 NE (All 3, Venus encounter 2032-06-19), 2016 PW38 (The 1 window, Earth encounter 2035-08-08).
   - (c) **Counts unchanged.** 203 bodies: 200 seeded-random L1 bodies (seed 20261206, mulberry32 over a Fisher-Yates shuffle of the L1 records with an encounter, first 200 that compute ok) plus 99942, 391508 and 1999 AO10; both threshold modes, filter on and off: 812 rows. `hiddenWindowCount`, the `practical` length, the best window and the whole result (deep-equal, less `computeMs` and the new field) are equal to `origin/main` at `addbe45` in all 812. In 39 of them the row is in the C-2 state, and T = n in all 39. `git diff --stat origin/main -- src/v2/core` is empty.
   - (d) **Step 2: where the two spaces come from.** One pattern, two sites, each fixed at its own. Both are adjacent siblings with nothing between them (no whitespace text, margin or gap), so they sit flush. Sidebar (`app/porkchop/main.ts`): the "About this tool →" link and the "Replay tour →" button are adjacent inline-blocks; a separating element " · " (`aria-hidden`), the form the catalog footer already uses, now sits between them. Catalog (`app/catalog-list/row.ts`): the non-L0 tag/C3 line is a flex row with `justify-content: space-between` and no gap, and the C3 span wraps and fills the row, so the class tag and the C3 text touch ("APOC3"); the L0 branch of the same function already had `gap: 8px`, and the non-L0 branch now has it. Both defects were reproduced in the local dev server before the change and read correctly after it. The catalog case needed only a spacing change. Caveat: the catalog fix is layout only, so a reader that concatenates the spans' text without layout still sees the two run together.
   - (e) **Mutants, each seen to fail and pass restored.** T taken from the filtered segmentation (4 tests fail); T replaced by n in `supported-filter.ts` (3 fail); T replaced by n at the C-1 call site (5 fail); the sidebar separating element removed (the DLA render test fails on "the two controls must not run together"); the catalog gap removed (the new row test fails on the gap).
   - (f) `npm run verify`: baseline at `addbe45` 129/129 files, 503 pass, 0 fail; at `8036bf9` 510 pass, 0 fail; at `06cf906` 511 pass, 0 fail. Windows, Node v26.7.0; Node 24 and CI were not run. Ruled test edits were limited to assertions of the C-1 string (and the C-1 call signature and fixture field they need); no other existing assertion changed.

### §9.13 Rulings — Hudson, 2026-12-06, "all as recommended"

1. **Research run `burn-1205`** (branch `research/s20-burn-1205` at `7ce1d6d`, bundle sha256 `be91ae148c8bb880f50686ed571478eaefe1d1655685e9f04d12d49a2643cc43`; LEADS-grade evidence, report `tools/slice20-research/burn-1205/REPORT.md`). Nova's six proposals, accepted:
   1. DEC-20-8's 12 km/s is the **inertial** speed with respect to Earth at the 125 km entry interface. Primary source: Barbee, Mink, Adamo, Alberding, AAS 11-444 (2011), NTRS 20110022660, p. 5; W1's inertial entry speed matches NHATS 114/114. The CNEOS caveats page DEC-20-8 cites names no frame. GM_EARTH (DE440 `BODY399_GM`, 398600.43550702266 km³/s²) re-fetched and unchanged.
   2. §9.5 item 9's second derivation is satisfied for the Lambert, entry-speed and Δv chain: on Horizons positions, 199 to 200 of 200 NHATS trajectories per quantity agree within NHATS's rounding, on 100 bodies disjoint from PR #17's sample. Recorded exception: 2018 DU, every epoch near its 2032-02-24 Earth encounter.
   3. The XR3 headline (M=1 the cheaper return for 51.1% of bodies, median 0.402 km/s) is cited as "about half". An independent poliastro `izzo` re-derivation on 240 bodies agrees with Aster to 1.7e-14 km/s and gives 46.7% (95% CI 40.4–52.9%), median 0.337 km/s (0.189–0.435); XR3's values sit inside both intervals.
   4. Tests for the `porkchop-view.ts` mutation survivors: one tests-only dispatch, after the survivor list is re-run against current `main` (Front C changed the file).
   5. Aster's own positions move in-support total Δv by a median 15 m/s against Horizons (p95 0.45, max 0.78 km/s): display precision for that tail goes to Slice 21.
   6. The research bundle becomes a tools-only PR, like PRs #13 and #14, after Front C.
2. **Coordinator session allowed.** Recorded as the AGENTS.md §2.1 amendment of 2026-12-06 (the coordinator starts and advises worker sessions; rulings stay with Nova and Hudson).
3. **Front C tail, Nova's rulings on its two open questions (2026-12-06).** Nova re-checked the tail independently: bundle sha256 `7da035e5…6692` verified; 3 commits on `addbe45`; `npm run verify` on Linux, Node v22.23.5: 129/129 files, 511 passed, 0 failed, 1 skipped; mutant "C-1's total taken from the filtered segmentation" fails 3 tests and passes restored.
   1. The sidebar separator stays the aria-hidden " · " element: it follows the catalog footer's existing pattern, and the two controls keep their own accessible names.
   2. The catalog class tag keeps the layout-only gap. Visually fixed; copy-paste and other raw-text readers may still join "APO" and "C3". Logged for Slice 21 accessibility, not fixed here.

### §9.14 Front D charter rulings — Hudson, 2026-12-06, "all as recommended"
Charter: `S20_FRONT_D_CHARTER_2026-12-06` (Nova, from `origin/main` `da62f8a`; project doc `claude/S20_FRONT_D_CHARTER_2026-12-06.md`). The 2026-12-01 copy document `S20-FRONT-CD-COPY-2026-12-01-A` §D named in §9.11 item 14 was never committed and is in neither the repository nor the vault; item 9 below replaces it.
1. **Run shape.** One branch `s20-front-d` from `da62f8a`. Two dispatches: D1, data and components (the porkchop page's paired return for the pinned cell, `VInfValue`, the JSON export, the epoch-age data); D2, surfaces and copy (the Return-leg panel, compare's column, the symmetric-return sentence). One cold-read end audit, then Clome, then one merge and one deploy.
2. **End audit includes a truth sweep.** Front D is the first time Front B's numbers reach a user, so the audit checks every rendered panel and column value against the kernel output for a seeded body sample (both families on porkchop, filter on and off), with a mutation check, as Front C's audits did. A Clome read alone is not enough.
3. **Compare's paired-return column is in the minimal scope** (not cuttable). It is already computed on every compare load (`app/compare/main.ts:1361`).
4. **No pinned cell:** the panel shows an empty state, like the ΔV stack.
5. **Precision.** Panel: v∞, entry speed and control Δv to 3 decimals in km/s; arrival C3 to 6 decimals (readout rule S-S17-B0A); declination to 0.1°; durations in whole days; epoch age to 0.1 year, as a magnitude. Compare's column: 3 significant figures.
6. **Return heatmap view: CUT to Slice 21** (Front D polish, §5 cut rule 4).
7. **Vectors and constants:** in a collapsed details block in the panel, and in the export.
8. **Fronts E and F:** decided after Front D merges, with the timeline reread and the hours known.
9. **Copy §D, approved verbatim.** Placeholders: `{dep}`, `{arr}` dates in the pinned-cell readout's date format; `{D}` `{B}` the support encounter date and body; `{n}` counts, with singular and plural forms; numbers per item 5.
   - D-1 `Return leg — asteroid to Earth`
   - D-2 `Pin a cell to see its paired return.`
   - D-3 `The pinned cell has no converged outbound transfer, so no return is paired with it.`
   - D-4 `Return departures searched {smin}–{smax} d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.`
   - D-5 `Departs the asteroid {dep} · arrives at Earth {arr} · {tof} d flight · {stay} d at the asteroid`
   - D-6 `Asteroid-departure v∞ {x} km/s — the spacecraft's departure burn in this model`
   - D-7 `Earth-arrival v∞ {x} km/s · arrival C3 {c3} km²/s²`
   - D-8 `Arrival declination {d}° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)`
   - D-9 `Natural entry speed {v} km/s (inertial, at 125 km altitude) — within the NHATS 12 km/s entry profile`
   - D-10 `Natural entry speed {v} km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile`
   - D-11 `Entry-control Δv {x} km/s — a burn on approach that lowers the entry speed to 12 km/s`
   - D-12 `Revolutions: M={m}, {branch} branch`
   - D-13 `Orbit elements: {provenance} · tier {tier}`
   - D-14 `Asteroid position propagated {y} years from its orbit epoch ({epoch})` (both legs; also on the outbound pinned readout)
   - D-15 `Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.`
   - D-16 `Vectors and constants` (the v∞,E and asteroid-departure v∞ vectors and both Lambert endpoint velocities in km/s, ICRF equatorial; μ in km³/s²)
   - D-17 `Download this return grid (JSON)`
   - D-18 `{n} return cells refused: they arrive at Earth after 2040-12-31, beyond Aster's Earth positions.`
   - D-19 `{n} return cells hidden: they depart the asteroid at or after the {D} {B} encounter — show them`
   - D-20 `Showing {n} return cells that depart the asteroid at or after the {D} {B} encounter — hide them`
   - D-21 `{n} return transfers refused: their arc passes within one solar radius of the Sun.`
   - D-22 `No return departs the asteroid before the {D} {B} encounter within the search window — turn off the filter`
   - D-23 `Every return in the search window arrives at Earth after 2040-12-31, beyond Aster's Earth positions.`
   - D-24 `No return in the search window has a Lambert solution.`
   - D-25 `This orbit cannot be propagated, so no return is computed: {message}`
   - D-26 `Return burn`
   - D-27 `{x} km/s asteroid-departure v∞ · departs {dep}`
   - D-28 `Compare searches single-revolution (M=0) returns only; for about half of bodies an M=1 return is cheaper, so this burn is an upper bound there.`
   - D-29 to D-32 `no supported return — turn off the filter` · `arrives after 2040-12-31` · `no Lambert solution` · `cannot be propagated`
   - D-33 `Sample-return totals here still assume the return burn equals the arrival v∞; the Return leg panel shows the computed return for the pinned cell.`

### §9.15 Front D1 review — Nova, 2026-12-07; three copy additions approved by Hudson
1. **D1 reviewed by Nova** (bundle `s20-front-d1.bundle`, sha256 `c42599fa83f6abcd15a0ca0d315a0817b0e4e40e1a74f2763ea9fb9f5e17e416`): five commits `5abcac2..b161bb0` on `37ed1b3`. Nothing under `src/v2/core/`; the founding doc untouched by D1. The 51 removed non-test lines are the `compare-data.ts` refactor and the date formatter moved unchanged from `porkchop-view.ts` to `porkchop/format-jd.ts`. The pin race guard was read: a generation counter, superseded work never starts, and an error clears the pin key so the same cell can be retried. Worker report: `npm run verify` 134 files, 539 passed, 0 failed; compare output identical for 53 bodies, filter on and off; the page's paired return equals a direct kernel call for 99942, both families; six mutants killed.
2. **Rulings on D1's report.**
   1. Export size, 15.4 MB (99942) and 13.8 MB (2020 FK3): accepted. §9.11 item 7's "compact" is relative to the 38 MB selected-branch raw form; full precision is locked; the file is built only on click. A gzip download is a Slice 21 note.
   2. The export's build id stays `null`, labelled as not exposed by this build. A build-commit stamp goes to Slice 21 (Dossier provenance needs it).
   3. D-13's provenance comes from the catalog's per-body `anchorSource`, with the labels in item 3.
   4. The panel gets a computing state and an error state (D-34, D-35): both return families take 1.0–1.2 s per pin on the laptop, and pinning during the outbound compute can raise an error.
   5. The epoch is read from `bodyElements.epochTdbSeconds`, not `epochTdbJd`.
   6. Accepted beyond the plan: `formatGridDescriptor` exported; `dual-m-compute.ts` forwards body metadata; the date formatter moved unchanged.
   7. Panel numbers that §9.14 item 5 did not cover: vector components to 6 decimals in km/s; μ as stored in code, with its unit.
   8. Nova correction to §9.14 item 5's stated reason (the ruling stands): the ΔV stack shows its burns to 3 decimals but the pinned arrival v∞ to 6 (`app/porkchop/main.ts:1118`), so "matching the ΔV stack" holds for burns only. The panel's Earth-arrival v∞ at 3 decimals therefore differs from the stack's v∞ line at 6. Logged with the Slice 21 six-decimal readout precision ruling; not changed here.
3. **Copy additions, approved by Hudson (this commit is the approval).**
   - D-13a, `anchorSource` `sbdb`: `JPL SBDB osculating elements`
   - D-13b, `horizons-reanchor`: `JPL SBDB elements re-anchored to a JPL Horizons state`
   - D-13c, `stale-unanchored`: `JPL SBDB elements, not re-anchored`
   - D-13d, source absent: `not supplied`
   - D-34 `Computing the paired return (M=0 and M=1)…`
   - D-35 `The paired return could not be computed: {message} — pin the cell again to retry.`
   D-13a to D-13c state what each anchor source means; D2 checks them against the catalog's build documentation and stops if any is untrue.

### §9.16 D-13b corrected — Nova, 2026-12-07; approved by Hudson
1. **D2 stopped at Step 1, correctly.** D-13b (§9.15 item 3) said re-anchored bodies carry "JPL SBDB elements re-anchored to a JPL Horizons state". That is untrue: `tools/slice9-ingestion/reanchor-stale-subset.mjs` `applyReanchor` rebuilds the elements from the Horizons state with `cartesianToElements` and replaces the SBDB elements before tagging the record `horizons-reanchor`; `SLICE_9_FOUNDING.md` §4 says the same ("re-anchored elements replace SBDB elements"). The worker reports 41,539 of 41,906 catalog records are `horizons-reanchor`, including 99942, 2020 FK3, 1999 AO10, 433 and 391508. Nova verified the code and the Slice 9 text at `da62f8a`. Nova miss: the label was written from the field's name, not its code path.
2. **D-13b, replaced (approved by Hudson; this commit is the approval):** `computed from a JPL Horizons state vector at {epoch} (replacing JPL SBDB's elements)`, where `{epoch}` is the record's `reanchorEpochTdbJd` in the pinned readout's date format. Rendered through D-13, it reads "Orbit elements: computed from a JPL Horizons state vector at {epoch} (replacing JPL SBDB's elements) · tier {tier}". A `horizons-reanchor` record without `reanchorEpochTdbJd` is a data error: D2 adds a test that no catalog record has one.
3. **D-13a and D-13c stand** (the worker quoted their source lines).
4. **D-13d is withdrawn.** No state can show it: the catalog parser defaults an absent `anchorSource` to `sbdb` (`boundary/slice9-nea-catalog.ts:321`), and no record lacks the field. That default would silently label an unsourced record as SBDB: D2 adds a test that every catalog record carries `anchorSource`, and the default itself goes to the Slice 21 silent-fallback item (Round-2 N-5 class).

### §9.17 Front D audit 1 rulings — Nova, 2026-12-07; approved by Hudson
Audit: `S20_FRONT_D_AUDIT_2026-12-07` at `aa7d89a`, FAIL at STOP gate b (2 BLOCKER, 1 FIX, 4 NOTE; Steps 3–6 not run). Nova read `app/porkchop/return-leg-panel.ts` and `porkchop/supported-filter.ts` at `aa7d89a` and confirmed both BLOCKERs.
1. **R1, D-21: count refused transfers.** D-21's words stand. Its `{n}` is the number of converged return branches with refusal reason `through-sun`, over both families (DEC-20-14 refuses per branch). The panel counted cells whose every branch was refused (99942: 10 shown, 1,319 refused). Coordinator ruling 4 of 2026-12-07 checked the panel's count against the selection's `throughSunCount`, which uses the same per-cell rule, so the check could not catch it; this replaces that ruling.
2. **R2, D-18 to D-20: a return cell is one (departure date, flight time) point of the 200 × 100 grid**, whatever the family. `selectPairedReturn` sums its counts over the grids it is given; compare gives it one grid, so its counts are right, and it stays unchanged. The panel's counts come from one pure helper beside it that counts distinct cells over both families: a cell is Earth-span refused when its epochs are past the Earth data; hidden when it has a selectable branch in either family and its departure is at or after the encounter. The helper equals `selectPairedReturn`'s counts when given one grid (a test). No count may exceed 20,000.
3. **R3, D-7 is approved with its grid suffix:** `Earth-arrival v∞ {x} km/s · arrival C3 {c3} km²/s² ({return grid label})`. A C3 value carries its grid (DESIGN_RECOMMENDATIONS §3), as the outbound pinned readout's C3 already does.
4. **Coordinator rulings of 2026-12-07 during D2, ratified (recorded here so the next audit can check against them):** the number sits inside the approved sentence and `VInfValue`'s epoch and grid text goes in its hover title; compare's Return burn column is the last column; the download filename uses the pinned cell's arrival date, with characters a filename cannot hold replaced by `_`; a missing tier shows `—`.
5. **Copy ratified or set by Nova (approved by Hudson with this commit):**
   1. The singular forms of D-18 to D-21, number agreement only: `1 return cell refused: it arrives …`; `1 return cell hidden: it departs … — show it`; `Showing 1 return cell that departs … — hide it`; `1 return transfer refused: its arc passes …`.
   2. D-16 row labels: `Earth-arrival v∞` (replaces `v∞,E`, to match D-7), `Asteroid-departure v∞`, `Lambert endpoint velocity at asteroid departure`, `Lambert endpoint velocity at Earth arrival`, `μ (Sun)` (replaces the bare `μ`), and the unit-and-frame text `km/s, ICRF equatorial` (the kernel's `vectorFrame` is `FRAME_HELIO_J2000_ICRF`).
   3. `VInfValue`'s refusal text: `{quantity} not computed ({grid label})`, where the grid label is the return grid's. It must never read "requested grid" when the return grid is known.
   4. D-27's `{dep}` on compare uses compare's ISO date format (`YYYY-MM-DD`), like the outbound "departs" in the same row. Nova correction: §9.14 item 9 defined the date placeholders by the porkchop readout's format, which fits the panel, not compare.
6. **Export units (audit NOTE 3):** the export states the unit of every Julian-date field (`days, Julian date, TDB`) and every duration field (`days`), in its `units` block.
7. **Accepted as they are:** D-22 and D-19 shown together (both true, NOTE 4); the D-24, D-25 and D-29 states, reached only by synthetic tests; commit `1ada651` without a clean test run of its own (a lid-closed sleep voided its first run; `0ecae73`'s run and the audit's two runs cover it).

### §9.18 Front D fix 1 review — Nova, 2026-12-07; approved by Hudson
1. **Fix reviewed by Nova** (bundle `s20-front-d-fix.bundle`, sha256 `fb0bcbec34a49b1c…`): four commits `8c992ce..7e04cd4` on `a064b96`; nothing under `src/v2/core/` or in `porkchop/supported-filter.ts`; ten files, all in the return panel, the new `porkchop/return-cell-counts.ts`, compare's column, the export and their tests. Worker report: `npm run verify` twice, 138 files, 580 passed, 0 failed, 1 skipped, no sleep in either window; ten mutants killed.
2. **The hover text's "(…; requested grid)" stays for now (NOTE, pre-existing).** The shared `formatGridDescriptor` (`app/design/components/C3Value.ts`, on `origin/main`) returns "requested grid" for every grid that has dimensions, instead of the grid's own label. It is vague, not false, and every visible Front D line carries the real return-grid label. Changing the shared helper reaches every `C3Value` site on the site, so it is a Slice 21 design-system item, not a Front D change.
3. **The widened assertion at `porkchop/return-grid-export.test.mjs` (old line 169) is confirmed.** It still requires exact equality of the `units` block (the kernel's units plus §9.17 item 6's field units) and adds a check that no field unit overrides a kernel unit. It follows from §9.17 item 6 and does not weaken the test.
4. **μ (Sun) shows the kernel's constant, 1.32712440018e11 km³/s²** (`core/propagators/keplerian.ts:11`, `GM_SUN_M3_S2`), which is what the computation used, so D-16 is true. The synthetic tests use 1.3271244004127942e11 (the DE440 value). The relative difference is 1.7e-10, far below screening precision. Which value the kernel should carry, and its source, is a verify-before-lock item for Slice 21 (GM_EARTH is already DE440-locked; GM_SUN is not); the test fixtures follow that ruling.
5. **Test runner undercount (pre-existing, `tools/run-tests.mjs`).** The runner parses a test file's output on the child's `exit` event (line 142), which can fire before its output is flushed, so a printed total can be low (one run printed 568 passed where the files held 579). A file's pass or fail comes from its exit code (line 58), so a failing test still fails the run [Likely, from the code; the Front D re-audit checks it]. Fix (listen for `close`) is a Slice 21 tools item, unless the re-audit shows a failure can be missed.

### §9.19 Front D re-audit rulings — Nova, 2026-12-07; approved by Hudson
Re-audit `S20_FRONT_D_AUDIT2_2026-12-07` at `a538ec0`: PASS, 0 BLOCKER, 0 FIX, 5 NOTE. `npm run verify` twice, 138 files, 580 passed, 0 failed, 1 skipped; a deliberately failing test failed all three runs it was put through (§9.18 item 5 holds: the runner's printed total can be low, its verdict is not); 624 panel renders and all 10,150 compare rows true; export bit for bit; every mutant killed.
1. **NOTE 1 is ruled false, so it is fixed before merge.** D-18, D-23 and D-30 say a refused cell arrives "after 2040-12-31", but the kernel refuses any arrival after the last Earth sample, 2040-12-31 00:00 TDB (`grid-compute.ts` `earthArrivalTdbSeconds > earthMaxTdbSeconds`), so arrivals later on 31 December are refused too; the audit counted 1,024 such cells in its sample. Same rule as §9.17: Front D made the words untrue, so Front D fixes them. DEC-20-3's own phrase is the decision's shorthand; the screen states the exact cutoff.
   - `{earthEnd}`: the last Earth sample's epoch, read from the data (`earthMaxTdbSeconds`), formatted `YYYY-MM-DD HH:MM TDB` (today `2040-12-31 00:00 TDB`). Never typed into a string, so it stays true when Slice 21 extends the Earth span.
   - D-18 `{n} return cells refused: they arrive at Earth after {earthEnd}, beyond Aster's Earth positions.` (singular `1 return cell refused: it arrives at Earth after {earthEnd}, beyond Aster's Earth positions.`)
   - D-23 `Every return in the search window arrives at Earth after {earthEnd}, beyond Aster's Earth positions.`
   - D-30 `arrives after {earthEnd}`
2. **NOTE 2 is a FIX, in the same dispatch.** The export's `selection` block repeats `selectPairedReturn`'s counts, which sum both families (99942: 37,747 hidden against the panel's 19,996), with no label. The export adds the panel's distinct counts as `cellCounts` (`earthSpanCells`, `hiddenCells`, `refusedThroughSunTransfers`, from `return-cell-counts.ts`) and a `countsNote`: `selection's earthSpanRefusedCount, hiddenCount and throughSunCount sum over both families and count a cell once per family; cellCounts counts each grid cell once, as the panel does.` The `selection` block itself is unchanged.
3. **NOTEs 3 to 5 stand as recorded:** the runner's printed total, and its taking the first "pass N" in a file's output, go to Slice 21 tools; the hover's "requested grid" is §9.18 item 2; the laptop runs Node v26.7.0 against CI's Node 24 (CI is the reference).
4. **The fix is audited by Nova**, not by a fourth session, because it is text and one labelled export field: Nova reads the diff, runs `npm run verify` on Linux, and checks that a mutant (the cutoff typed in, or `cellCounts` taken from `selection`) turns a test red.

### §9.20 Front D closed; Fronts E and F stay in Slice 20 — Hudson and Nova, 2026-12-09
1. **Front D CLOSED.** PR #32 merged at `65aef1b` (22 commits on `da62f8a`, docs rebuilt in `abd4e4e`); CI green on the head and on `main`, including `full-tests` on Node 24. Live (night run W1, 2026-12-09, cache disabled, a fresh context per load, positive and negative controls passed): `porkchopV2-Bk5qRnX9.js` and `compareV2-DuLB70uR.js`, each sha256-equal to `docs/assets` at `65aef1b`. Clome, 2026-12-09: the 99942 Return leg panel, before and after a pin, word for word as W1 recorded it; compare's Return burn header, D-28 and the 99942 and 433 cells; Clome re-derived the entry speed (12.524 km/s) and control Δv (1.226 km/s) from the arrival v∞ by hand.
2. **Audit trail.** Audit 1 FAIL (§9.17); re-audit PASS (§9.19); fix 2 audited by Nova (§9.19 item 4): bundle `s20-front-d-full.bundle` verified, Hudson's §9.18 and §9.19 commits identical to Nova's patches, `npm run verify` on Linux, Node v22.23.5: 138 files, 585 passed, 0 failed; four mutants (cutoff typed in, "UTC" for "TDB", `cellCounts` from `selection`, a half-day formatter offset) each failed tests. Hudson's own run on 2026-12-08 (two Lambert LOAD-TIMEOUTs at 1,143 s wall clock while `pw.x` loaded the laptop) is not counted either way.
3. **Independent check of the return leg** (night run W4, LEADS-grade, `tools/slice20-research/night-1209/w4/`): lamberthub `izzo2015` on Aster's own positions, 100 seeded L1 bodies, 200 × 100, both families: the same selection for 100 of 100 (Wilson 95% 0.963–1.000), selected values within 1.1e-13 km/s, all three counts equal, 4,927,189 branches within 3.5e-12 km/s, through-Sun flags without a mismatch; the negative controls failed as designed.
4. **Fronts E and F stay in Slice 20.** Hudson, 2026-12-09, verbatim: "override on the pushing e and f to 21, a complete slice 20 is more important than timeliness. Do not want to kick the can down the road." Nova had recommended moving both to Slice 21 (night run W2: Front E is "a decision, not a switch", with six open rulings and about Front D's cost). Reversal recorded on the DEC-19.5-8 model. §9.4 item 11's cut order is not used for this slice.
5. **Front D polish from the Clome read, built with Front E** (same page; Front D polish was last in the cut order and now ships):
   1. D-28 moves from compare's column header to a note below the table, same words: in the header it wrapped to about 12 lines at narrow widths.
   2. Compare's table scrolls sideways inside its own container at narrow widths instead of widening the page (Clome: a 914 px page in a 382 px window).
   3. Panel durations (D-5): §9.14 item 5's "whole days" becomes 3 decimals in days, matching the pinned readout's TOF. Nova correction: whole days beside day-truncated dates did not add up for a reader (99942: "92 d at the asteroid" between dates 91 calendar days apart).
6. **Night run 2026-12-09 recorded:** bundle sha256 `148025ee12b5251965f675d1857095571f8ec649bdd4891d2fd3fc224b580f22`, branch `research/s20-night-1209` at `7b1a991`, 12 commits under `tools/slice20-research/night-1209/`. W2 is Front E's pre-research. W3 ran 166 of 1,044 mutants in a value-tiered order, so its survival rates are not unbiased; its top 15 are accepted as the input of §9.13 item 1.4's tests-only dispatch, and the remaining mutants go to a later background run.

### §9.21 Fronts E and F charter rulings — Hudson, 2026-12-09; copy approved with this commit
Charter: `S20_FRONT_EF_CHARTER_2026-12-09` (project doc `claude/S20_FRONT_EF_CHARTER_2026-12-09.md`). Hudson: E-R1 amended as below; "for everything else besides E-R1 all as recommended".
1. **E-R1, amended by Hudson.** When the paired return is refused, the departure row, Total ΔV and Delivered mass show "—" with the reason (E-4), never a fallback number by default. Beside the reason, the total offers what can honestly be offered:
   1. Where an estimate exists (`no-supported`: a return exists, but it departs at or after the encounter), a control shows it: the total and the mass computed from the filter-off paired return of the same grids, labelled as an estimate (E-8). Showing it changes nothing else: the filter, the panel and the selection stay as they are.
   2. Where none exists, a line says what would find the answer (E-10 to E-12).
   3. The symmetric value is not offered as an estimate. Night run W2 measured its error from −28.7 to +20.3 km/s with the sign changing by cell; it is the number this front removes, not an educated guess.
2. **E-R2 to E-R8, F-R1, F-R2 and R-9 as recommended:** the total follows the filter, with E-6; the entry-control Δv is in the total as its own line, inside the margins; only the pinned cell's total changes; compare stays out of scope; the total uses M=0 and M=1; D-33 and the old clause retire, `SLICE_11_FOUNDING.md` gets a one-line additive amendment, and the symmetric data file and its script stay unfetched; Front E gets one cold-read Opus audit with a truth sweep; T19 asserts the `not_found` refusal for an unknown `siteId`; Nova audits Front F; the tests-only and Front F dispatches run tonight and Front E's build runs as a day session.
3. **Copy approved** (placeholders as §9.14 item 9; `{reason}` is D-29 to D-32, D-30 with `{earthEnd}`):
   - E-1 `Departure burn (paired return)`
   - E-2 `departure = the asteroid-departure v∞ of the paired return in the Return leg panel ({dep}, M={m}); that return is chosen for the lowest departure burn, not the lowest total or the shortest mission`
   - E-3 `Entry-control Δv (to meet the NHATS 12 km/s entry profile)` (0.000 km/s when the natural entry speed is within the profile)
   - E-4 `Sample-return total not computed: {reason}`
   - E-5 D-34 and D-35, verbatim, while computing and on error
   - E-6 `With the filter on, returns departing at or after the {D} {B} encounter are excluded, so this total can change when the filter is turned off.`
   - E-7 `This total does not depend on how long the mission takes: the paired return is chosen by departure burn alone.`
   - E-8 `Estimate, not certified: {total} with a return that departs the asteroid at or after the {D} {B} encounter, where Aster's orbit for this body is not supported.` (for the mass: `Estimate, not certified: {mass}, on the same return.`)
   - E-9 the control: `show the estimate` / `hide the estimate`
   - E-10 `No estimate: Aster has no Earth positions after {earthEnd}. Earth positions from JPL Horizons beyond that date would let it be computed.`
   - E-11 `No estimate: no Lambert solution exists in this search window. A longer stay or flight-time range might contain one.`
   - E-12 `No estimate: this orbit cannot be propagated by Aster's two-body model ({message}).`

### §9.22 Front F closed; Front E split into E1 and E2; E1 rulings — Hudson, 2026-12-09 and 2026-12-10; E1 copy approved with this commit
1. **Front F closed.** PR #33 (`e53db5c` core, hand-committed by Hudson; `9312b02` MCP). Nova's audit (F-R2): PASS. The core function is the adapter's formula moved unchanged; P9's −17.868682593370664 is unchanged; MCP tests 30/30 and eval 10/10 on Linux; three mutants planted by Nova were each killed (AMBER band edge, absolute value dropped, unknown `siteId` accepted). The pages do not call the new function, so no site rebuild.
2. **Tests-only merged.** PR #34 (`d9de1cf`, `2fec0e9`, `88127c0`): 14 of the night run's 15 top survivors now have a test that fails on the mutant. Survivor 13 (the early `disposed` return in `paired-return-controller.ts` `pin()`) is equivalent: `emit()` and the queued compute each check `disposed` before acting, so no input can tell the mutant apart. Ruled by Nova; no test is owed.
3. **Research merged:** the burn run (PR #37), the night run of 2026-12-09 (PR #36) and the night run of 2026-12-10 (PR #38). The Slices 21–25 lock merged with PR #35 (`strategy/ASTER_LOCK_21_25_2026-12-09.md`).
4. **External review (Hudson, 2026-12-09).** Its first finding is confirmed in code by the 2026-12-10 night run, W1 (`tools/slice20-research/night-1210/w1/RECON.md`): for 99942 Apophis, an arrival at or after the 2028-09-12 encounter gets a headline delivered mass on the planner (2,010 kg) and `feasible: true` with 2,013.98 kg from the MCP tools, at `main` and in the published `aster-mission-mcp@0.1.0`. The MCP also returns a mass for 8 of the 10 L0 bodies it can propagate (2018 LA, verified destroyed, gets 112.79 kg) and throws an exception on 2015 D1. No vehicle–site pairing is checked anywhere. `0.1.0` was baked from a modified tree (`dirty: true`).
5. **No Slice 20.5** (Hudson: "merge to e"). Front E splits: **E1**, one eligibility check, first; then **E2**, the sample-return total (§9.21: E-R1 to E-R8, E-1 to E-12) with the Front D polish (§9.20 item 5). E2's total reads E1's verdict.
6. **E1 rulings** (Hudson: "all as recommended", 2026-12-10, with items 6.6 to 6.9 as below):
   1. One eligibility check, four parts: **solver status, orbit support, vehicle–site pairing, launch-curve coverage**. One pure module used by the planner, Compare and the MCP package.
   2. **Orbit support fails** for: an L1 arrival at or after the body's support boundary; an L2 body that is structurally blind (482 Jupiter-crossing, 206 comets) or measured but unbounded (7); every L0 body. **Split by evidence** (Hudson, 2026-12-10: "split by evidence is the right decision"): the 31,050 L2 "unmeasured, quiet" bodies pass, with their existing disclosure shown beside the mass. Rule: the headline is withheld when Aster has a specific reason to doubt the position.
   3. **Unsupported orbit, or an unverified pairing:** no headline mass. One status line (EL-1 to EL-3), and the computed mass behind the E-9 control, labelled EL-5.
   4. **Vehicle–site pairing** is verified when the launch curve's quoted site lies at the selected site: today `KSC` and `CCSFS` curves at Cape Canaveral. Every vehicle at Vandenberg SFB is unverified.
   5. **L0 bodies** (destroyed, disintegrated, hyperbolic) are refused everywhere, by name, with their existing sentence (EL-4). The MCP refuses 2015 D1 with an envelope, never an exception.
   6. **Compare:** an ineligible best window (reachable only with the filter off) shows its mass behind the E-9 control and leaves the Pareto ranking (Hudson: "show the mass, but behind the toggle, like the planner").
   7. **MCP:** every tool that returns a mass or a `feasible` field also returns the four parts and one overall verdict; when ineligible, `feasible: false` with the computed values under a separate diagnostics field. Version **0.2.0** (a breaking change, before 1.0). Hudson runs `npm publish` after the audit; the package's clean-tree check must pass.
   8. **MCP `porkchop_scan`:** leaves ineligible cells out by default and reports how many; an option includes them (Hudson: "we should be able to unfilter it").
   9. **The MCP package carries the support data:** the per-body tier file, trimmed to the fields the check reads, with its hash checked by a test.
7. **E1 copy approved** (`{B}` body name, `{D}` date as §9.14 item 9; `{vehicle}`, `{curveSite}`, `{site}` as the pages name them; `{tierSentence}` is `fullTierDisclosure` output, unchanged):
   - EL-1 `Outside the supported orbit model: arrival is at or after the {D} {B} encounter. Delivered mass not certified.`
   - EL-2 `Outside the supported orbit model. Delivered mass not certified. {tierSentence}`
   - EL-3 `Vehicle–site pairing unverified: the {vehicle} launch curve is quoted for {curveSite}, not {site}. Delivered mass not certified.`
   - EL-4 `Not a valid target. {tierSentence}`
   - EL-5 `Estimate, not certified: {mass}.`
   - The control is E-9 (`show the estimate` / `hide the estimate`). The MCP's reason strings are EL-1 to EL-4 verbatim.
8. **Not in E1:** the review's relabels ("Mission cost", the green badge, Compare's mass column, "Replay tour", orbit-class names, the validation percentage's scope) wait for Hudson's ruling on a separate text-only dispatch; the review's other items are placed by the Slices 21–25 lock or parked after Slice 25.

### §9.23 Front E1 audit: rulings and fix copy — Nova's proposals, approved by Hudson with this commit
Audit: `S20_FRONT_E1_AUDIT_2026-12-11` (fresh Opus session) of `s20-front-e1` (`af33465`..`95acbe5`). Verdict FAIL on one BLOCKER; the 34-case truth sweep found no disagreement on orbit support, pairing or L0 across the planner, Compare and the MCP. Nova checked E1-01 in the code before ruling (`porkchop-scan.ts` builds ineligible cells with `c3`, `vInfDep`, `vInfArr` at the top level and `bestCell = feasible[0]`).
1. **Front E1 approvals carried from chat (Hudson, 2026-12-11, "as recommended"):** the 433 Eros test swap (T20 and the 433 half of T4 moved to a 2020 FK3 cell, assertions kept); `get_body` and `search_bodies` do not refuse L0 bodies, only the four cell tools do; Compare's note becomes EL-9.
2. **E1-01 stands as a BLOCKER:** §9.22 item 6.7 covers `porkchop_scan` cells, which carry a `feasible` field. An ineligible scan cell (opt-in) puts its computed values under `diagnostics` with its `reason`, and `summary.bestCell` is always the best **eligible** cell (`null` when there is none).
3. **E1-17 (pre-existing) is fixed in this front** (lock rule 1: a problem found inside a slice is fixed inside it). At a RED launch-geometry cell the planner withholds the mass; the MCP now matches it: `feasible:false`, the mass under `diagnostics`, and `reason` the planner's existing RED headline, verbatim. Launch geometry does not become a fifth eligibility part.
4. **The other findings, all fixed in one dispatch:** E1-02 and E1-19 (copy below); E1-03 (EL-10 replaces the untrue assumption; T22 changes with it); E1-04 to E1-08 (a test for each named survivor); E1-09 (`tier-support.json` regenerated at a commit that contains its generator; the clean-tree check also refuses untracked files); E1-10 (`reason` = the failing part's own sentence, the through-Sun sentence included); E1-11 (the agent-visible strings the builder added are approved as written, except the README sentence below); E1-13 (`explain_cell` and `dla_feasibility` descriptions name the eligibility parts and the L0 refusal); E1-14 (the MCP carries `fullTierDisclosure` for L2 `unmeasured` bodies as a disclosure field, as the planner card does); E1-16 (the revealed EL-5 estimate keeps the AMBER caveat; Compare resets its shown estimates when the vehicle or the filter changes); E1-18 (the publish checklist restores the eval files first). E1-15 stands as documented (no `siteId` → pairing `'n/a'`).
5. **Audit process:** the auditor used one reviewer pass that read its own session transcript, outside the dispatch's "no sub-agents" rule, and disclosed it; three probes came from it. Every other finding was written before the builder's report was read, except E1-19, marked "after". Findings accepted; the deviation is recorded.
6. **Re-audit:** Nova, with a mutation check on every fix (as F-R2).
7. **Copy approved** (Nova's wording):
   - EL-6 Compare chip for a row whose best window is ineligible: `not certified`
   - EL-7 its title: `This row's best window is not certified, so it is left out of the Pareto comparison. Its status line says why.`
   - EL-8 appended to the dominance legend: `Rows whose best window is not certified read "not certified" and are left out of the comparison.`
   - EL-9 replaces the ending `Not certified; ranking unchanged.`: `Not certified; kept in its place in the list but left out of the Pareto comparison.`
   - EL-10 replaces the MCP assumption "…delivered mass is still shown, but the launch is flagged siteFeasible:false.": `Selected site is outside the direct-injection screening band for this cell (siteFeasible:false); the delivered mass is under diagnostics and is not certified.`
   - EL-11 the README's "Before 0.2.0…" sentence: `Before 0.2.0 these tools returned feasible: true for cells the eligibility check now refuses, and the tools that compute a delivered mass returned it at the top level.`

### §9.24 Finishing Front E in one run; relabel copy — Hudson, 2026-12-11; approved with this commit
§9.23 merged (PR #41) before Nova's revision of it; founding docs are additive-only, so this entry carries the revision.
1. **Amends §9.23 item 6.** Hudson, 2026-12-11: "time to try a brute force method". The E1 fix, its re-audit, the E2 build and its audit run as one coordinated overnight run (`S20_FRONT_E_FINISH_2026-12-11`), without a human ruling between rounds. A fresh session audits each part; a fix worker may fix only findings that break a locked rule or lack a test, at most two audit-fix cycles per part; a finding that needs new copy or a new rule stops that item and is listed for Hudson. Nova then reviews both bundles with its own mutation check, which replaces §9.23 item 6's re-audit. Nothing is pushed, merged or published until Hudson has Nova's review.
2. **Relabel copy approved by Hudson in chat (2026-12-10), built in E2:**
   - RL-1 the planner card heading "Mission cost" becomes `Modeled delivered mass`
   - RL-2 the green launch-geometry badge reads `Within site geometry limits`
   - RL-3 Compare's mass column header becomes `Reference mass at fixed ΔV`
   - RL-4 "Replay tour" becomes `Open demo scenario`
   - RL-5 the orbit-class filter shows `Amor`, `Apollo`, `Aten`, `Atira` in place of their codes, and an empty result offers `Clear filters`
   - RL-6 the validation percentage states its scope: `{max}% maximum error on selected held-out interpolation segments ({all}% across the full held-out set)`, both numbers read from the committed validation artifact

### §9.25 E2 build stopped at its gates; the assertion rule and the margin wording — Nova's proposals, approved by Hudson with this commit
1. **What happened.** The E2 worker (run `S20_FRONT_E_FINISH_2026-12-11`, Part 2) stopped before any commit. Gate b allowed only label swaps to change existing assertions, but the Front D polish (§9.20 item 5) and the retirement of the symmetric return (§9.21 E-R1, E-R6) necessarily change assertions that pin the old behaviour (`v2-compare-return-burn.test.mjs`, `v2-return-leg-panel.test.mjs`, `delta-v.test.mjs`, `v2-dla-render.test.mjs`). Gate c: two margin sentences say the margin covers "rendezvous and departure ΔV", which E-R3 (entry control inside the margin) makes untrue. Nova miss: the dispatch's gates did not match the rulings it was carrying out. The worker and coordinator stopped correctly.
2. **The assertion rule for E2 (replaces its gate b):** an existing assertion may change only (a) to a label approved in §9.24 item 2, or (b) from the behaviour a ruling retires to the behaviour that ruling sets, where the ruling is named in the commit message (§9.20 item 5, §9.21 E-R1 to E-R8). Any other assertion change is a STOP.
3. **Margin wording approved** (`{c}` the cost card's percentage, `{s}` the ΔV stack's, as the page prints them today):
   - MG-1 the cost card's margin base (`launch-vehicles.ts`, today "rendezvous and departure ΔV"): `rendezvous, departure and entry-control ΔV`
   - MG-2 `Margin here is {c}% of rendezvous, departure and entry-control ΔV; the ΔV stack below applies {s}% to the full stack.`
   - MG-3 `Margin here is {s}% of the full stack; the cost card applies {c}% to rendezvous, departure and entry-control ΔV only.`
4. **E2 runs again as its own run** (`S20_FRONT_E2_RUN_2026-12-12`): the build with this rule and this wording, then a fresh-session audit, at most two audit-fix cycles, as §9.24 item 1. Nova reviews the bundle before anything is pushed.

### §9.26 Front E merged; close rulings and copy — Nova's proposals (sheet `S20_CLOSE_RULINGS_2026-12-13`), "all as recommended" by Hudson 2026-12-13; copy approved with this commit
1. **Front E merged.** PR #44, `6acd86b` (E1 and E2; branch head `d040d10`). The E2 run ended PASS-WITH-NOTES after two audit cycles. Nova's review before the push: bundle hash matched; 23 files, all in scope, none deleted; every changed assertion met §9.25 item 2; Linux `npm run verify` on the branch merged with main 145/145 files, 651 tests, 0 failed; audit 1's advisor-informed mutants re-planted by Nova, M22 (symmetric return) killed by 9 tests and M21 (total ignores the filter) by 4.
2. **Behaviour rulings:**
   1. A1 (E2A-04): in both one-way and sample-return modes, a cell that fails E1 shows Total ΔV "—" with its status lines, and the estimate total behind E-9. This holds at RED too: at RED the card offers E-9 for the total, and never a mass. The revealed total is EL-5 with the total (item 3.3).
   2. A2 (E1F-01, E1F-07): when a `siteId` is given, `dla_feasibility` is `feasible:false` at RED, with the site verdict still among its values. `explain_cell` at RED adds C8 as an assumption. One test pins all four cell tools at the same RED cell.
   3. A3 (E1F-04, E1F-11): at a cell that is both RED and ineligible, the eligibility reason leads, as the MCP's `reason` and as the planner card's first line (the status lines before the RED headline). T22 gains the assertion that kills mutant Q11.
   4. A4 (E1F2-02): an unsolved cell in `explain_cell` returns `stages` under `diagnostics`.
   5. A5 (E1F-08): `launchCurve` is `"n/a"` when the solver failed.
   6. A6: E2B-03 (an L0 body's stack departure and entry-control rows show "—"), E2B-04 (the DLA in the test worker's cache key), E2B-01/E2A-20 (the unused argument dropped), E2A-19 (STATUS.md refreshed at close).
3. **Placement and scope rulings:**
   1. B1 (E2A-09): the estimate offer stays on the card only.
   2. B2 (E2A-18): RL-2 covers the card badge only; the pinned readout keeps `Direct` / `Raised inclination` / `Dogleg req.`.
   3. B3 (E2A-05): EL-5 is approved for a ΔV total as well as a mass.
4. **Copy approved** (verbatim; "rest unchanged" keeps the remainder of the sentence):
   - C1 planner, no converged branch: `Pinned cell has no converged branch, so the modeled delivered mass is unavailable.`
   - C2 Compare legend: `delivered mass (higher is better)` becomes `reference mass at fixed ΔV (higher is better)`
   - C3 Compare insufficient-data title: `no delivered mass` becomes `no reference mass`
   - C4 Compare column explainer opening: `Delivered mass — interpolated from…` becomes `Reference mass at fixed ΔV — interpolated from…` (rest unchanged)
   - C5 Compare dominance note: `and delivered mass (higher)` becomes `and reference mass at fixed ΔV (higher)`
   - C6 About link: `Modeled delivered mass — founding document`
   - C7 planner, sample-return mode only (one-way keeps its sentence): `In sample return, the mass shown is what remains after the rendezvous, asteroid-departure and entry-control burns (no dry-mass modeling).`
   - C8 MCP `explain_cell` assumption at RED: `The selected site's launch geometry is outside its direct-injection band (RED), so this cell is not feasible at screening fidelity.`
   - C9 MCP README, L2 unmeasured: `For an L2 body whose screening error is unmeasured, every answer that returns a value carries tierDisclosure, the sentence the planner shows beside the mass; a refusal (such as a C3 beyond the curve) carries none.`
   - C10 MCP README (EL-11 as amended): `…and the tools that compute a delivered mass returned it outside diagnostics.`
   - C11 the agent-visible strings the E1 fix added (MCP README lines 29–31, 35, 39–41 at `6acd86b`, tool descriptions, `selection_rule`, one assumption): approved as written, with C9, C10 and C12 applied.
   - C12 MCP README, the RED bullet, rewritten to carry A2 and A3: `A cell whose selected site is outside the direct-injection band (the planner's RED) is feasible: false in estimate_mission_cost, explain_cell and, when a siteId is given, dla_feasibility, with reason "Not feasible at screening fidelity" and any mass under diagnostics; eligible stays true, because launch geometry is not a fifth eligibility part. When the cell is also ineligible, the failing eligibility part's sentence is the reason. dla_feasibility still reports the site verdict among its values.` (code spans as the README writes them)
5. **Corrections to the record:**
   1. Nova miss: §9.25 item 1 and the E2 build dispatch (step 4) name the Slice 11 amendment "E-R6"; it is E-R7 (§9.21 item 2; charter). AMD-10 (`d4ec073`) cites it correctly.
   2. The E2 fix run's mutants ran inside Hudson's deletion window (2026-12-12, 23:05–23:28) and do not count. Audit 2's K1, K2 and K5–K9 re-planted all seven at `d040d10` and all were killed; they are accepted as the re-run.
   3. Auditor advisor calls in the E1 fix cycle-2 audit and E2 audit 1 broke their dispatches; each was disclosed, and Nova re-checked every item they informed (item 1).
   4. The carry list (`tools/slice21-research/S21_CARRIED_FROM_S20.md`, item 18) still describes 878 remaining mutants at "about 28 h". Run mutants-1210 (PR #40) has since run 727 of them, so 151 remain. Item 18 now reads: `The remaining 151 mutants of the night run's 1,044 (mutants-1210, PR #40, ran 727 of 878), as a background run`.
6. **The close run** (`S20_CLOSE_RUN_2026-12-13`): one build of items 2 and 4 plus the carry-list fix, a fresh-session audit, at most two audit-fix cycles, then the site rebuild and STATUS refresh from the final committed tree. A worker deletes its own throwaway clones under `%TEMP%` before reporting. Nova reviews the bundle before anything is pushed; Slice 20's close record follows the live bundle-hash check and the Clome cold read.

### §9.27 Slice 20 close tail: live-site findings, provenance and wording — Nova's proposals; T1 to T6 approved by Hudson 2026-12-14, T7 to T11 and the rest approved with this commit
1. **What the live site showed** (s20-close merged, entry bundle `porkchopV2-VZYIlAez.js` confirmed live with the cache disabled, 2026-12-14):
   1. In sample-return mode the ΔV stack's values sit outside the left panel. E-3's label sets the grid's `max-content` label column to 332 px in a 249 px grid, so every value starts at x=381 against a right edge at 284. Measured in Chrome on the built `docs/`; the control (one-way, and both modes on the pre-Front-E build `4972c6a`) has every value inside the panel. Introduced by Front E2; first deployed by the close.
   2. The left panel (`aside`) is wider than its box in both modes and on the pre-Front-E build (scrollWidth 613 against 319): pre-existing, cause not yet found.
   3. The return-grid export has carried `buildId: null` since Front C (`886d327`), so no export names the build that made it.
   4. Clome's cold read of the live site (2026-12-14, window 1150 px; deploy last-modified 18:29:55 GMT; the four entry bundles of `e328b4a`; no console errors; the card and stack arithmetic re-derived and matching) found, besides items 1 to 3:
      - the cost card's values also sit outside the left panel in one-way mode (`aside` 304 px, content 569 px): the same `max-content` cause as item 1, pre-existing;
      - "the cost card" survives in two ΔV-stack sentences (the injection explainer and the margin sentence), after RL-1 renamed the card;
      - Compare's "Reference mass at fixed ΔV" column shows EL-1 to EL-3, which end "Delivered mass not certified.";
      - in sample-return mode the card's headline reads "{mass} delivered to {body}" and its bold row reads "Delivered mass", though that mass is what is left at Earth entry after the return;
      - the card's row labelled "C3 used for payload lookup: …" carries the launch vehicle's payload in kg as its value;
      - the pinned readout shows an internal "Branch index" row.
   5. Nova misses: (i) no E2 or close dispatch had a real-browser layout gate, so a text snapshot passed a page whose values were off-screen; (ii) the close docs dispatch named STATUS base `6acd86b`, written before PR #45 existed; the worker's `403190a` is right; (iii) the rulings sheet said RED is computed from "the arrival geometry"; the DLA is a departure quantity, so RED comes from the transfer solution (§9.26 does not carry the wrong wording).
2. **Rulings:**
   1. Every value in the cost card, the ΔV stack and the Return leg panel sits inside its panel, at 1400 px and 1900 px window widths, in both mission modes; long labels wrap. The left panel has no sideways overflow.
   2. The export's `buildId` is the source commit's short SHA, stamped at build time.
   3. CA1-02: a cell that fails only on the launch curve keeps its Total ΔV (the total does not depend on the vehicle), as built.
   4. The ΔV stack's component rows stay shown when the total is withheld; the status lines head the stack.
   5. CA1-03: `dla_feasibility` at RED carries C8 as an assumption, as `explain_cell` does.
   6. An L0 body's Assumptions sentence names no paired-return departure.
   7. A verdict (`feasible:false` at RED with values, and an unsolved cell) carries `tierDisclosure` where the tier calls for it; the A2 four-tool test asserts it.
   8. Before MCP 0.2.0 is published, every agent-visible string (README, tool descriptions, assumptions, `selection_rule`) and the output schema are checked against the merged behaviour; any mismatch is a STOP.
   9. Every visible "the cost card" becomes "the Modeled delivered mass card" (T7). Compare's mass column states its ineligibility with T8. Sample-return mode uses T9 and T10 for the headline's subline and the bold row; one-way keeps "delivered to {body}" and "Delivered mass". The payload row uses T11. The pinned readout drops its "Branch index" row (no copy).
   10. Before the close, the built `docs/` bundles are searched for "cost card", "Mission cost", "Replay tour", "symmetric", "arrival wet mass", "matches outbound" and "Delivered mass"; every hit is listed with its context and must be a ruled string.
   11. Standing rule from this slice on: a dispatch that changes UI carries a real-browser layout gate (installed Chrome, Playwright under `%TEMP%`) that measures each changed value inside its panel, with a known-good control in the same run.
3. **Copy approved:**
   - T1 `dla_feasibility` description: `With a siteId, a cell whose selected site is outside its direct-injection band (RED) is feasible:false with reason "Not feasible at screening fidelity"; the site verdict stays among the values.`
   - T2 MCP README: `When the solver fails, launchCurve is "n/a": there is no C3 to check.`
   - T3 Return leg download control: `Download this return grid (machine-readable JSON with every cell of both families; a large file meant for scripts, not for reading)`
   - T4 About link (replaces C6): `Modeled delivered mass (mission cost card) — founding document`
   - T5 planner, sample-return mode (replaces C7): `In sample return, the mass shown is what remains after the rendezvous, asteroid-departure and entry-control burns with their margin, and stationkeeping (no dry-mass modeling).`
   - T6 planner, one-way mode (replaces "Delivered mass is arrival wet mass (no dry-mass modeling)."): `Delivered mass is the wet mass left after the rendezvous burn with its margin, and stationkeeping (no dry-mass modeling).`
   - T7 every visible occurrence of `the cost card`: `the Modeled delivered mass card`
   - T8 Compare's mass column, for EL-1 to EL-3 only: the closing sentence `Delivered mass not certified.` reads `Reference mass not certified.` (the planner keeps EL-1 to EL-3 as approved)
   - T9 the card's headline subline in sample-return mode: `at Earth entry, after the round trip to {body}`
   - T10 the card's bold mass row label in sample-return mode: `Mass at Earth entry`
   - T11 the card's payload row label: `Launch-vehicle payload at C3 {c3} (pinned cell, shown to 3 significant figures)` ({c3} as the row prints it today)

### §9.28 Tail build stopped at G2: MCP agent text — Nova's rulings on the builder's report (`S20_TAIL_2026-12-14_REPORT`), approved by Hudson with this commit
1. **What happened.** The tail build (`s20-tail`, seven commits to `18b9feb`, unpushed) passed `npm run verify` twice (145/145 files, 671 tests), MCP 53/53, eval 10/10, G1 (pass on the tail, fail on `origin/main`), G3 and five mutants, and stopped at G2: five agent-visible MCP strings disagree with the code (S1 to S5), and T1 as written disagrees with the ineligible rule beside it. The builder stopped correctly. Nova misses: T1 was written without the A3 case (RED and ineligible); C9 claimed every L2 answer, not every cell-tool answer.
2. **Rulings:**
   1. S1: the README's "Advertised span vs accepted span" section is resolved history; its body is replaced by U1.
   2. S2: `explain_cell` emits no `siteFeasible` key, so its EL-10 reads as U2; `estimate_mission_cost` keeps EL-10 as approved.
   3. S3: the MCP's L0 refusals use U3; the planner keeps its sentences.
   4. S4: T1 is amended to U4a, and the README's RED bullet's last sentence to U4b.
   5. S5: the README's L2 bullet reads U5.
   6. The builder's judgement calls: `serverInfo.version` reports the package's version (today 0.2.0), read from `package.json`, with a test; and U6 to U9.
   7. L1 gets a rendered-DOM test that the card and stack grids' label column is not `max-content`, and G1's script is committed under `tools/layout-gate/` (Playwright stays outside the repo, its path passed in) so later UI dispatches run the same gate.
   8. The run resumes with one worker on `s20-tail` for items 2.1 to 2.7, then audit cycle 1 with base `c5a67e5` covering every commit of the tail, at most two fix cycles, then the docs step.
3. **Copy approved** (verbatim; code spans as the README writes them):
   - U1 (replaces the section's body; the heading becomes `## Advertised span vs accepted span (recorded 2026-09-22; resolved before 0.2.0)`): `Departures are accepted from 2026-01-01 through 2040-12-30 (UTC), the span the server advertises; 2025-12-31 is refused. acceptedUtcDateBounds fixed the earlier mismatch, in which a caller following the advertised lower edge was refused.`
   - U2 (`explain_cell` only): `Selected site is outside the direct-injection screening band for this cell (site verdict RED); the delivered mass is under diagnostics and is not certified.`
   - U3 (MCP L0 refusals; `{date}` and `{drift}` as today): `This object no longer exists. Its JPL ephemeris terminates {date} at a verified Earth impact. Aster computes no transfer windows for it: any computed from its last known orbit would describe a mission to nothing.` and `This object no longer exists. Comet 3D/Biela disintegrated in the 1840s-50s. That is historical record, not ephemeris-verified. Aster computes no transfer windows for it: any computed from 1832 elements would be {drift} km wrong on the window's first day.`
   - U4a (replaces T1): `With a siteId, a cell whose selected site is outside its direct-injection band (RED) is feasible:false with reason "Not feasible at screening fidelity" and the site verdict among the values; a cell that is also ineligible follows the ineligible rule above.`
   - U4b (the RED bullet's last sentence): `dla_feasibility reports the site verdict among its values at an eligible cell, and under diagnostics at an ineligible one.`
   - U5: `For an L2 body whose screening error is unmeasured, every cell-tool answer that returns a value carries tierDisclosure, the sentence the planner shows beside the mass; a refusal (such as a C3 beyond the curve) carries none, and get_body and search_bodies do not carry it.`
   - U6 (README, L0 bullet): `a reason that names them` becomes `a reason that says why`
   - U7 (descriptions of `explain_cell`, `dla_feasibility`, `estimate_mission_cost`): `Every answer carries the eligibility check` becomes `Every answer except a refusal carries the eligibility check`
   - U8 (README, honesty paragraph): `freshness is explicit via as_of` becomes `freshness is explicit via as_of on estimate_mission_cost answers and curve-domain refusals`
   - U9 (`mcp/src/resources/reference.ts`): `Delivered-mass screening constants used by the Modeled delivered mass card.` and `The app's Modeled delivered mass card uses deliveredMassScreening constants; deltaVStack records the patched-conic stack helper in src/v2/porkchop/delta-v.ts, which the planner's ΔV stack uses.`

### §9.29 Slice 20 close record — Nova's rulings made in dispatches since §9.28, the release, and what Slice 21 carries; approved by Hudson with this commit
1. **Rulings and copy that were approved by starting a run, recorded here** (each was written in a dispatch, not in this document, to avoid a merge per ruling):
   1. Run B's stop (`S20_TAIL2_2026-12-14`, version B). U3′ replaces U3: the MCP's L0 refusals say `This server computes no transfer windows for it: …` (the planner draws them, so "Aster" was untrue). U8′ replaces U8: `freshness is explicit via as_of, the launch-vehicle curve's as-of date, on estimate_mission_cost answers that use a curve and on curve-domain refusals`. The fallback rule: an approved string found untrue on the running server loses only its false clause, no word is added, and each deletion is listed with its probe. No deletion was needed in any later run.
   2. `S20_TAIL3_2026-12-15`. R1: the missing test for §9.27 item 2.3. R2: `get_body` and `search_bodies` list an L0 body with its screening fields null, and a `screeningStatus` filter never matches one. R3: U4b is replaced by V2. Copy: V1 `get_body and search_bodies still list an L0 body, with its screening fields null.`; V2 `dla_feasibility reports the site verdict among its values at an eligible cell, under diagnostics at an ineligible cell whose transfer was solved, and not at all when no transfer converged.`; V3 `An L0 body (destroyed, disintegrated or hyperbolic) is listed with its screening fields null: this server computes no transfer windows for it.` Not changed, and carried: the AMBER caveat in sample return (A1-04), Compare's "delivered mass could not be computed" note (A1-08), no dirty-tree marker on `buildId` (A1-07).
   3. `S20_MCP_DEPS_2026-12-16` and `S20_MCP_LOCK_2026-12-16`. `@modelcontextprotocol/sdk` is pinned at 1.32.2; the README names it (W1); the protocol version is unchanged (W2). The lockfile's patched transitive dependencies are refreshed; the major-version STOP was waived for `@hono/node-server` 1.19.14 → 2.1.13 only, because the SDK's range allows `^2.0.5` and only ≥ 2.1.3 clears its advisory. `zod` stays at `^3`; its advisory needs zod 4.
   4. `S20_MCP_CATALOG_2026-12-16` (ultrareview #1). R1: `get_body` and every `search_bodies` row carry `bestWindowEligibility` for the cached best window, from the same `orbitSupportPart` the cell tools use; `null` for an L0 body or a body with no window. R2: `prepublishOnly` runs the clean-tree check, the build, the eval and its pass assertion, and fails a publish whose eval files changed in anything but `generatedAt` or `origin` (INV-031 enforced). Copy V4: `get_body and search_bodies report whether each cached best window passes the orbitSupport part of the eligibility check, in bestWindowEligibility; a window that fails it carries eligible:false and that part's sentence, and is not certified.`
   5. `S20_FINAL_2026-12-16` (Clome's full read). N1: the ΔV stack is a vehicle- and site-agnostic total, so only a failing orbitSupport part (EL-1, EL-2), a solver failure and an L0 body (EL-4) withhold its Total, Subtotal and Margin. A failing vehicleSite part (EL-3) or launchCurve part does not; this amends §9.26 item 2.1 (A1), which withheld the stack for every eligibility failure and contradicted CA1-02. The card is unchanged. N2: no catalog row squeezes its name; the first line wraps. The row height goes from 56 px to 76 px for every row, because the list is virtualized on one height; accepted with this commit. Variable-height rows are Slice 21's to consider.
   6. Ruled no change: at a RED cell the stack shows its total (RED is a launch-site fact; the card says "Not feasible"); "Subtotal —" and "Margin —" where the total is withheld; "— (see payload row)" past the curve; the site catalog keeps an L0 body's cached C3 with its L0 chip and "computed from the last known orbit", while the MCP returns null, because an agent is likelier than a reader to act on the number.
2. **What was merged and released.** Front E: PR #44 (`6acd86b`). Close: PR #46 (`e328b4a`). Tail: PR #49 (`e9a3167`). MCP dependencies, catalog eligibility and publish gate: PR #53 (`f490d34`). This branch (`s20-final`) carries N1, N2, the rebuilt site and this record. `aster-mission-mcp` 0.2.0 was published to npm on 2026-12-16 from `f490d34` (registry `gitHead` `f490d3437f2d41923f2070b49503b823885f88a5`, shasum `a5693a9f27f222de4df6c0dc90ef584ff9c764e6`, 85 files). Nova installed it from the registry and ran it over stdio: it reports version 0.2.0, lists 7 tools, and `get_body` for 99942 returns `bestWindowEligibility.eligible:false`. It was published while CI on `main` for `f490d34` was still running; PR #53's CI was green.
3. **Events to keep on the record.**
   1. PRs #50 and #51 were temporary ultrareview branches opened against `main` by mistake and merged (`dd24ed5`, `e483f25`, merge `92d2567`). Their net effect on `main` was the SDK pin commits already reviewed; `docs/` did not change. PR #52 (base `review-base-010`) was the review and was closed unmerged. `main` has no required status checks; PR #51 merged with a red check.
   2. Ultrareview #1 (free run 1 of 3) on `mcp/` since 0.1.0 returned four findings: the catalog tools contradicting the cell tools on orbit support (fixed, item 1.4 R1); the publish hook not running the eval (fixed, R2); `explain_cell` computing the mission cost twice and `l0Designations()` rebuilding its set per call (performance only, carried).
   3. On 2026-12-12, between 23:05 and 23:28, `src/v2/app/porkchop/main.ts` and 76 type files were deleted from `aster-front-e2` from outside the run, through the Windows Gallery, which listed `.ts` files as videos. The worker restored them; results from that window were voided and re-run by audit 2.
   4. Reviews by Nova in place of a fresh-session audit (§9.24 item 1), each with the bundle hash checked, scope and deletions read, the suite run on Linux and mutants planted by Nova: Front E (M21, M22), the tail's R1 to R4 (M3 and two R2 mutants), the MCP branch (one `bestWindowEligibility` mutant), and this branch.
4. **Nova misses in Front E and the close** (each cost a stop, a rerun or a correction):
   - gates that forbade what the dispatch ordered (E2 gate b; "default page unchanged"; the major-version STOP);
   - "a worker's STOP ends the run" and the two-audit cap, which ended runs over one string or one assertion;
   - copy written from a description of the code, not from the code: T1, C9, U3, U4b, U8, C6, C7, the sheet's "arrival geometry";
   - §9.26 A1 withholding the stack for a vehicle–site failure (corrected by N1);
   - no real-browser gate on any Front E UI dispatch, so off-screen values passed a text snapshot;
   - hard-coded facts that went stale: STATUS base `6acd86b`, "0.1.0 is the only version", the E-R6 label (it is E-R7), a GitHub base branch left to its default;
   - the carry list's mutant count (151 remain, not 878); telling Hudson a published version "cannot be changed" without saying a 0.2.1 can follow.
5. **Slice 21 carries** (first fronts; `tools/slice21-research/S21_CARRIED_FROM_S20.md` is updated from this list at the charter):
   1. The site catalog shows cached best windows that the eligibility check refuses: 8,095 of 41,895 evaluated bodies (7,400 L1, 73% of L1; 482 Jupiter-crossing; 206 comets; 7 measured-unbounded), many with a LOW C3 chip. The MCP now says so; the site does not.
   2. MCP 0.2.1: zod 4; `support-data` in non-L0 provenance; the README's Publishing section; the two performance findings.
   3. The test suite on the laptop: split `tests/v2-sample-return-total.test.mjs` (about 178 s alone against a 180 s limit); the suite takes 15 to 30 minutes and is run several times per worker; Node v26.7.0 against the recorded v24.18.0.
   4. The front door downloads `nea-catalog-slice9` (9 MB) and `tier-sizing-per-body.json` (1.3 MB) twice.
   5. Copy and naming polish that is true today: "filter" against the "Hide unsupported windows" control; About's "Mission-cost engineering record"; doubled designations; Compare's example breaking after "?"; "(2020 FK3)" as a row name; "windows below"; E-7 under a withheld total; "show the estimate" adding nothing to the card where there is no mass; the "near-zero C3" tag on an L0 row; the AMBER caveat and Compare note of item 1.2; the pinned readout's `max-content` grid; the layout gate has no check for words split mid-letter.
   6. Process changes proposed in `S20_DELAY_ANALYSIS_2026-12-16` (rulings before builds; wording checked against code first; a STOP parks an item, not a run; one audit; cheap discovery first; builds off the laptop), for Hudson to accept or strike at the charter. Branch protection on `main`. Two ultrareview runs remain.
6. **Close.** Slice 20's work is complete with this branch. The slice is closed once it is merged with CI green and the live site is confirmed, with the cache disabled, to load `porkchopV2-C5IlOkqJ.js`, `compareV2-CPKJz9Tt.js`, `solarSystemV2-BMMrB5S7.js` and `aboutV2-Bem8ItyB.js`; that confirmation is recorded in STATUS.md at the Slice 21 charter.

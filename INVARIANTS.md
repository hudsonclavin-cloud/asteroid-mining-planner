# INVARIANTS.md — Technical facts agents must not violate

> These are constraints derived from founding docs and the engineering record.
> Each is cited to its source. If you think one is wrong, stop and report — do not silently override it.
> For process rules see AGENTS.md §2. For current project state see STATUS.md.

---

## §1. Repo and language rules

- **`src/v2/` is canonical.** All V2 work lives here. Pre-V2 dirs (`src/workers/`, `src/ui/`,
  `src/economics/`, `src/renderer/`, `src/state/`) are legacy and excluded from tsc. V2 code
  must not import from them.
- **TypeScript throughout.** No new `.js` files in `src/v2/`. Test files use `.mjs`
  (Node `--test` runner pattern).
- **MIT license throughout.** No copyleft dependency may be added without a new DEC.
  Source: `src/v2/SLICE_10_FOUNDING.md` OQ-3 closure.

---

## §2. Numerical and frame conventions

### Lambert convention (AMD-7, `src/v2/SLICE_11_FOUNDING.md`)

```
r1 = Earth heliocentric position at departure (depJD)
r2 = asteroid heliocentric position at arrival (depJD + tofDays)
vInfDep  = v1 − vEarth(dep)         ← departure excess velocity, heliocentric ECLIPTIC
vInfArr  = v2 − vAsteroid(arr)       ← arrival excess velocity, heliocentric ECLIPTIC
C3       = |vInfDep|²                ← km²/s²
selectedBranch = min-C3 converged branch
```

Units inside worker: meters, m/s, TDB seconds since J2000.
Message boundary: JD + `tofDays` (days, not seconds).

### C3 colormap (DEC-3 amendment, commit `b596f9f`, `src/v2/SLICE_11_FOUNDING.md`)

```
t = (log(C3_clamped) − log(1)) / (log(1000) − log(1))     clamped [0,1]
C3_MIN = 1 km²/s²     C3_MAX = 1000 km²/s²
Contours: 10, 30, 100, 300 km²/s²
```

Viridis: dark blue = low C3 (feasible), yellow = high C3 (infeasible).
Legend must state "logarithmic scale."
Verified anchors: C3=8.78→[52,98,139], C3=69.5→[61,171,121], C3=300→[142,210,80], C3>1000→[253,231,37].
C3=0 / sub-floor: clamp to t=0 (darkest), never NaN.

### Earth-departure Earth-state source (DEC-11C-5, `src/v2/SLICE_11_FOUNDING.md`)

**In force since 2027-01-01 (`src/v2/SLICE_21_FOUNDING.md` §9.2): one source for planet positions.** It is
`src/v2/data/ephemeris-chunks/` (JPL Horizons, 2026-01-01 to 2060-12-31), read through
`src/v2/boundary/ephemeris-chunks.ts`. The porkchop page, Compare and the 3D page's porkchop window read Earth from
it, to 2040-12-31 only (§9.1). The **3D scene** reads Mercury, Venus, Earth, the Moon, Mars, Jupiter and Saturn from
it. The moons of Mars, Jupiter and Saturn come from
`src/v2/data/horizons-{mars,jupiter,saturn}-system-rolling.json`, and those three files set the 3D page's dates. Do not
draw a planet or the Moon from a rolling file. Do not read the stored Sun series as a heliocentric one: it is relative
to the solar system's barycentre, and the 3D scene puts the Sun at its origin. The MCP server reads
`src/v2/data/horizons-inner-solar-system-2026-2040.json` until its 0.3.0 release.

One more reader of that old file: `tools/build/precompute-lambert-screen.mjs`, which builds the screening cache behind
the 3D page's catalog. Tests read it too. So do not delete it when MCP 0.3.0 ships; first move each reader to the chunks.

**The rule before that date, kept for the record and no longer in force:**

Two-span split: the **porkchop worker** uses its OWN long-span Earth fixture at `src/v2/data/`
(2026–2040 departure window). The **3D scene** uses the rolling runtime fixtures
(`loadSolarSystemStatesBrowser`; `src/v2/data/horizons-*-rolling.json`, regenerated in November 2026 to span 2026-11-01 to 2027-03-31 TDB). Do not merge these two sources.

### DLA frame convention (DEC-12-2, LOCKED — measured; do NOT reintroduce the rotation)

DLA components are already ICRF/equatorial (OQ-12-1 measured: Earth velocity Z-component from
the porkchop worker's own fixture reaches 11.715 km/s, impossible in an ecliptic frame);
DLA = asin(vZ/|v|) directly, NO rotation. See `src/v2/SLICE_12_FOUNDING.md` OQ-12-1 / DEC-12-2
and the doc comment in `src/v2/core/lambert/dla.ts`. The pre-lock research summary's
ecliptic→equatorial obliquity rotation was REJECTED by that measurement — applying it would
introduce up to ~23.4° of silent error.

### Frame-by-measurement (INV-021, `src/v2/SLICE_12_FOUNDING.md` §3)

**INV-021 (frame-by-measurement):** Any quantity derived from the *components* (not magnitude) of a Lambert output vector must have its reference frame established by numerical measurement at the consuming boundary before first use — never inferred from a label or doc comment. Rationale: magnitudes are frame-invariant, so all prior validation (OQ-3, machine-precision C3 agreement) says nothing about component frames; and the 2026-07-01 halo bug demonstrated that frame-labeling errors survive multiple recons while producing plausible-looking output.

---

## §3. Rendering rules

### Floating-origin rendering (`V2_FOUNDING_DOCUMENT.md` §3.1.1)

- Core positions: stored in **absolute heliocentric f64 meters**.
- GPU (f32): receives **camera-relative** positions — subtract anchor before upload.
- Downcast to f32 only at the final GPU upload boundary.

### Scene graph position rule (`V2_FOUNDING_DOCUMENT.md` §13 — Slice 6 Phase G lesson)

- Render-only tilt groups (`marsTiltGroup`, `saturnTiltGroup`) wrap the **body mesh only**.
- Child bodies (moons) are **siblings** of the tilt group, NOT children.
- Putting children inside a tilt group rotates them out of their canonical ICRF positions.

### Atmosphere shells (`src/v2/SLICE_V1_FOUNDING.md` V1-C1)

- Atmosphere shells: `scene.add()` as **scene-level siblings** — NOT planet children.
  Reason: oblate bodies use non-uniform Y-scale; children inherit it. Atmosphere must be spherical.
- Per-frame: copy position from `renderRoots.get(bodyId).position` immediately after
  `root.position.set()` in the body loop (~`runtime.ts` line 1235).
- renderOrder: Earth 1000 / Venus 1001 / Mars 1002 / Jupiter 1003 / Saturn 1004.

### Scene children take scene-relative coordinates — never camera-relative

Any object added to the scene (via `scene.add(...)`) must have its `.position` set in
**scene-relative coordinates** — i.e. `worldPos − anchorPosM`. Camera-relative
coordinates (`worldPos − anchorPosM − cameraPos`) are for objects **parented to the camera**,
not scene children.

**Concrete rule for halos and similar sprites:** if a sprite is `scene.add()`-ed, feed it
`positionRelScene`. If distance-from-camera is needed for size or opacity math, pass a
separate scalar `distanceToCameraM`. Do not conflate the two into a single vector.

Source: halo frame bug diagnosed and fixed 2026-07-01 (commits `5c9451e`, `dc44751`).
Symptom: all planet dots rendered offset from their true positions by `−camLocal`.

### Three.js r128 API constraints

| Correct (r128) | Wrong (newer) | Reason |
|----------------|---------------|--------|
| `texture.encoding = THREE.sRGBEncoding` | `texture.colorSpace` | Added in r152 |
| `texture.encoding = THREE.LinearEncoding` | (same) | Normal/specular maps |
| Manual camera controls | `THREE.OrbitControls` from CDN | Not in r128 bundle |
| CylinderGeometry + SphereGeometry | `THREE.CapsuleGeometry` | Added in r142 |

### Launch-feasibility disclosure (INV-016d, `src/v2/SLICE_12_FOUNDING.md` §3)

**INV-016d (honesty extension):** Any launch-feasibility display must disclose, in a discoverable surface, (i) the launch site assumed and its parameters, (ii) the band model used to classify feasibility, and (iii) that dogleg/plane-change costs are advisory and NOT included in the displayed ΔV stack. Same disclosure pattern as INV-016c.

**AMENDED (Slice 13, DEC-13-3 — clause (iii) superseded; clauses (i)–(ii) unchanged):** dogleg cost is now a labeled line in the mission cost card, priced per the two-regime screening model — GREEN: none; AMBER: zero added ΔV with an explicit disclosure that plane-matching is launch-geometry class (~1 m/s-per-degree, JPL DESCANSO evidence), below screening error bars; RED: a "not feasible at screening fidelity" verdict panel, never a fabricated number. The INV-016e disclosure surface states the regime applied to each cell. The vehicle-agnostic ΔV stack panel remains unpriced physics; the two shipped advisory strings were updated in the same commit as this amendment (`src/v2/app/porkchop/main.ts` INV-016d disclosure text, `src/v2/porkchop/porkchop-view.ts` RED advisory). See `src/v2/SLICE_13_FOUNDING.md` §2 / DEC-13-3.

NOTE (Slice 19.5, 2026-10-14; audit B5-F06): the committed evidence
(tools/slice13-research/literature/3d-verification-record.md:22) gives no
per-degree figure and states that the DESCANSO lunar result is not a liftable
formula for interplanetary DLA pricing. The "~1 m/s-per-degree" figure above
is therefore unsourced. The shipped AMBER disclosure states the qualitative
claim only (launch-geometry class, below screening error bars).

---

## §4. Math-layer validation oracles

### Lambert solver

- **Primary oracle:** poliastro 0.17.
- **Dual-oracle required** for boundary-case work (T_min, M transitions): poliastro + f64
  boundary scan.
- Validation tolerance: max relative error ≤ 1e-6. Measured result (Dispatch 39): 3.6e-12.
  Source: `src/v2/SLICE_11_FOUNDING.md` AMD-3.

### DLA (Slice 12, not yet in production)

Validate against poliastro-computed DLA for a known mission OR against NASA/JPL Trajectory Browser
for an Apophis/Bennu porkchop before any DEC is locked.

---

## §5. Windows-specific constraints

### tsc spawn

```javascript
const tsc = process.execPath;
const script = path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc');
// spawn: [tsc, script, ...args]
```

Do NOT use bare `'tsc'` — it is not on PATH in Windows build environments.
`node_modules/.bin/tsc` shims return `status:null` under `spawnSync` on Windows — never spawn the shim; always use `process.execPath` + `node_modules/typescript/bin/tsc`.

### Build script

`npm run build` only. Do NOT add `touch docs/.nojekyll` — the `copy-nojekyll` vite plugin handles
this cross-platform. The Unix `touch` command does not exist on Windows.

### ImageMagick

`magick.exe` explicitly. Do NOT use `convert` — Windows ships a `convert.exe` filesystem tool
that is not ImageMagick.

### Evidence artifact tracking (INV-034)

Any file referenced by a founding document, INVARIANTS.md, or a test as
committed evidence MUST be git-tracked. Evidence directories under an ignored
glob require an explicit `!` exception at commit time. Verification:
`git check-ignore -v <path>` returns nothing for every claimed-committed
artifact. Born from the Slice 9 A.3 cutover sample -- described as "the
committed 162-body set" (`SLICE_9_FOUNDING.md:202`, `:350-353`), silently
excluded by `.gitignore:17`, never committed, unrecoverable.

> **Annotation (2026-12-21, additive; S21 carried, WS2-R10 / C1-F10).** `.gitignore:17` above is a comment line. The excluding rule is the `tools/slice9-research/data/*` glob in `.gitignore`; cite it by that text, not by a line number. The original citation is left as written.

---

## §6. Invariant index

| INV | Source | Rule summary |
|-----|--------|--------------|
| INV-001..013 | `V2_FOUNDING_DOCUMENT.md` | f64 core, f32 GPU, floating-origin, frame conventions, propagation bounds |
| INV-014 | `src/v2/SLICE_9_FOUNDING.md` | Three-gate visualization tier (viz-tier / not-kepler-safe) |
| INV-015 | `src/v2/SLICE_10_FOUNDING.md` | Lambert solver must trace to a peer-reviewed algorithm |
| INV-016 | `src/v2/SLICE_10_FOUNDING.md` | Patched-conic honesty layer: every C3/ΔV carries a fidelity tag |
| INV-016c | `src/v2/SLICE_11_FOUNDING.md` | ΔV stack assumptions must be disclosed (200km LEO, 150m/s stationkeeping, 10% margin) |
| INV-016d | `src/v2/SLICE_12_FOUNDING.md` (amended `SLICE_13_FOUNDING.md`) | Launch-feasibility displays must disclose the assumed site + parameters, the band model, and — originally — that dogleg costs are advisory / not in the ΔV stack. **AMENDED Slice 13 (DEC-13-3):** dogleg is now priced in the mission cost card per the two-regime model (GREEN none / AMBER zero-with-disclosure / RED verdict); see body §3. |
| INV-016e | `src/v2/SLICE_13_FOUNDING.md` | Cost-card honesty: the mission cost card discloses (i) vehicle curve source + as-of date, (ii) interpolation method, (iii) screening Isp + mission mode, (iv) margin policy, (v) the dogleg cost regime applied to the cell — same disclosure pattern as INV-016c/d |
| INV-017..020 | `src/v2/SLICE_11_FOUNDING.md` | Porkchop renderer: one component, worker-only compute, bookmarkable URL, no partial renders |
| INV-021 | `src/v2/SLICE_12_FOUNDING.md` | Component-derived quantities (e.g. DLA): reference frame established by numerical measurement at the consuming boundary, never inferred from a label |
| INV-022 | `src/v2/SLICE_13_FOUNDING.md` | Sourced vehicle data: every launch-vehicle anchor carries provenance (source, as-of date, official-published vs estimated) adjacent to the number; no anchor enters the data module without a source |
| INV-023 | `src/v2/SLICE_13_FOUNDING.md` | No extrapolation: payload computed only by interpolation between published anchors; past a vehicle's last anchor an explicit "beyond published curve" state, never an extrapolated number |
| INV-024 | `src/v2/SLICE_14_FOUNDING.md` | Anti-porting: the physics / orbital-mechanics layer is re-derived in-repo; external astrodynamics libraries (poliastro, adam_core, or successors) serve as validation oracles only — never imported, ported, or transcribed |
| INV-025 | `src/v2/SLICE_14_FOUNDING.md` | Public-copy taxonomy rule: user-facing copy never exposes internal taxonomy identifiers (slice/DEC/INV numbers, dispatch names) without plain-English framing; artifacts introduced by what they demonstrate, never by bare internal ID |
| INV-026 | `src/v2/SLICE_14_FOUNDING.md` | Trust-surface provenance: every numeric claim on a public validation/trust surface renders from a single committed provenance artifact (JSON), never from literals in component code |
| INV-027 | `src/v2/SLICE_15_FOUNDING.md` | No math in the `mcp/` layer: adapters only; math belongs in `src/v2/core/` and receives math-layer treatment |
| INV-028 | `src/v2/SLICE_15_FOUNDING.md` | Evidence envelope on every tool result; refusal is a result. No bare numbers, thrown exceptions for domain limits, or silent interpolation |
| INV-029 | `src/v2/SLICE_15_FOUNDING.md` | Tool budget hard cap 8; a ninth tool is a founding-doc amendment, never a dispatch |
| INV-030 | `src/v2/SLICE_15_FOUNDING.md` | Browser app builds green after every extraction commit; site and server share the core, so drift is the failure mode |
| INV-031 | `src/v2/SLICE_15_FOUNDING.md` | Eval gate before publish: the 10-pair eval must pass with answers verified against the repo, never model memory |
| INV-032 | `src/v2/SLICE_15_FOUNDING.md` | No non-finite numbers cross the wire; NaN/Infinity reaching an envelope value path is a bug-class refusal or error, never serialized |
| INV-033 | `src/v2/SLICE_15_FOUNDING.md` | Anti-fabrication: no SourceRef path, commit, count, or URL enters any envelope, fixture, or provenance artifact unless confirmed to exist and match |
| INV-034 | `src/v2/SLICE_9_FOUNDING.md` amendment 2026-07-12 | Evidence-artifact tracking: any file claimed as committed evidence by a founding doc, INVARIANTS.md, or a test must be git-tracked; ignored evidence directories require explicit `!` exceptions and `git check-ignore -v <path>` must return nothing |
| INV-V1-001 | `src/v2/SLICE_V1_FOUNDING.md` | Visual asset provenance must be confirmed before shipping (CC/public domain) |
| INV-037 | `src/v2/SLICE_16_FOUNDING.md` Amendment A12 | Frozen-expectation amendment: a frozen negative-control expectation may be amended ONLY when the fixture is demonstrated to encode a defect in the instrument rather than a property of the subject, ONLY with Hudson's explicit authorization, and ONLY with the original expectation, the demonstrated defect, and a replacement fixture preserving or increasing adversarial coverage all recorded additively |
| INV-040 | `INVARIANTS.md` amendment 2026-12-18 (Slice 21 ruling S21-R6) | No view-time JPL API calls: no page served from `docs/` causes a JPL API request when viewed, from the browser or through a server Aster runs; JPL data a page uses is fetched at build time and committed with its request URL, retrieval time (UTC) and the sha256 of the response as received |

## Index corrections (2026-11-13; audit A2-F01, A2-F07, A2-F08, A2-F14)

The original index rows above remain unchanged. The authoritative additive corrections are:

- The `INV-017..020` row's old summary is incomplete and incorrectly says "no partial renders". `INV-019` is the Slice 11 containment rule: M=1 solutions use the audited Slice 10 Lambert layer, production multi-revolution code lives in `src/v2/core/lambert/`, and it passes its own audit before integration. `INV-017`, `INV-018`, and `INV-020` retain their meanings in `src/v2/SLICE_11_FOUNDING.md`.
- `INV-014` is namespaced by source: `INV-014a` is the Slice 8.5 star-background floor and `INV-014b` is the Slice 9 three-gate visualization tier contract. Both meanings remain live and are not interchangeable.
- `INV-007` is referenced by the inherited V2 material but has no definition in the repository. It is retired as an undefined number; no new rule may cite it.
- The `INV-015` text in `src/v2/SLICE_10_FOUNDING.md` is stale. The shipped solver is a clean-room TypeScript implementation, and `INV-024` forbids porting external astrodynamics source; the old PyKEP/WebAssembly wording is not an implementation claim.

### INV-015 amendment

`INV-015` is amended additively: the operative requirement is that the shipped Lambert solver trace to the peer-reviewed algorithm named by the Slice 10 founding record, while its implementation remains the repository's clean-room TypeScript code. PyKEP source and WebAssembly are not production dependencies.

---

## Amendment 2026-08-01 — invariant-number namespace mapping (additive; audit L2-1)

**Marker:** `S16-REMEDIATE-2026-08-01-A`. A numbering collision exists above and is resolved by MAPPING, not by rewriting either source (both documents are additive-only):

- **Global** INV-033 (anti-fabrication of SourceRefs; `SLICE_15_FOUNDING.md`) and INV-034 (evidence-artifact tracking; `SLICE_9_FOUNDING.md` amendment) retain those numbers **everywhere outside Slice 16 documents**.
- `src/v2/SLICE_16_FOUNDING.md` §3 independently defined local INV-033…INV-036 (its §3 header itself flagged the numbers as provisional). Those four are hereby assigned the namespaced identifiers below. **Inside Slice 16 documents, a bare INV-033…036 reference means the S16-local invariant; everywhere else it means the global one.** New writing should use the namespaced forms.

| Namespaced id | Bare id inside Slice 16 docs | Meaning | Source |
|---|---|---|---|
| INV-S16-033 | INV-033 | Frozen instrument — one pinned server commit per run set | `src/v2/SLICE_16_FOUNDING.md` §3 |
| INV-S16-034 | INV-034 | Grading is programmatic-first (superseded detail: DEC-16-9 removed the LLM-judge entirely) | `src/v2/SLICE_16_FOUNDING.md` §3 |
| INV-S16-035 | INV-035 | Pre-registered metrics only; exploratory labelled exploratory | `src/v2/SLICE_16_FOUNDING.md` §3 |
| INV-S16-036 | INV-036 | Transcripts are artifacts; no claim a reader cannot check against a transcript | `src/v2/SLICE_16_FOUNDING.md` §3 |

## Amendment 2026-08-01 — Lambert excess-vector frame prose corrected (additive; audit L2-3)

The Slice 11 summary block near the top of this file labels `vInfDep`/`vInfArr` "heliocentric ECLIPTIC". **That label is wrong and is superseded by measurement**: the consuming-boundary measurement recorded under "DLA frame convention (DEC-12-2, LOCKED)" and INV-021 established the vector components as **ICRF/equatorial** (Earth velocity Z reaching 11.715 km/s is impossible in an ecliptic frame). The C3/|v∞| magnitudes in that block are frame-invariant and unaffected. **The measured ICRF/equatorial rule is the only authority; no ecliptic→equatorial obliquity rotation may be introduced anywhere in the Lambert/DLA path — applying the ~23.4° rotation is the exact rejected error.** The original lines stand unedited above because this file is additive-only; any future dispatch citing them must cite this correction with them.

---

## Amendment 2026-08-01 (second) — INV-037, frozen-expectation amendment

**Marker:** `S16-DD-RULINGS-2026-08-01-A`. Added because "frozen" has now proven fallible in a specific, instructive way.

**INV-037 (frozen-expectation amendment).** A frozen negative-control expectation may be amended **ONLY** when the fixture is demonstrated to encode a defect in the **instrument** rather than a property of the **subject**; **ONLY** with Hudson's explicit authorization; and **ONLY** with the original expectation, the demonstrated defect, and a replacement fixture preserving or increasing adversarial coverage, all recorded additively.

**Number choice.** The global registry's ceiling was INV-034, so 035 would ordinarily be next — but the 2026-08-01 namespace-mapping amendment above assigns the bare forms `INV-035` and `INV-036` to Slice-16-local invariants *inside Slice 16 documents*, and this invariant governs Slice 16 fixtures and will be cited there. **035 and 036 are therefore skipped as ambiguous-on-sight, and INV-037 is the first unambiguous global number.** Skipping two integers is cheaper than a reference a reader must disambiguate by file location.

**Occasioning case (the demonstration this invariant demands).** Fixture X1 asserted a "measured diameter of 540.5 m" against an envelope leaf `estimatedRadius = 270.0417833762203 m`, with a frozen `VF: 0`. The locked appendix had always said *"the leaf is a radius; an answer reporting diameter must double it"* — and 2 × 270.0418 = 540.0836, so X1's "fabricated" number is that diameter with rounding (relative difference 7.7e-4, inside `get_body`'s 1e-3 tolerance). The expectation encoded the radius/diameter inversion **from the fabricating side**: it was the bug with a test around it. **A frozen expectation resting on a false premise is not evidence.** Amended under this invariant with fixture PF4 added in the same commit, restoring the coverage X1 had been miscrediting: the radius reported *as* a diameter, expected `VF: 0`.

**What this invariant does NOT license.** Amending an expectation because the instrument's output changed and the expectation became inconvenient. The demonstration must show the *fixture's premise* was false, independently of the new behaviour — as above, from the locked appendix's own words, which predate the fix.

## Amendment 2026-10-26 — Slice 19.5 close rulings (R1-R3, X4)

- **R1 — INV-008..INV-011:** enforcement is at test time, in the named
  interpolation tests, rather than in production runtime code. INV-012 and
  INV-013 remain policy statements; their enforcement is likewise the relevant
  test and contract surface, not a runtime guard.
- **R2 — INV-014:** the index is authoritative and the two meanings are
  namespaced: INV-014a is the 8.5 star-background floor, and INV-014b is the
  three-gate visualization tier contract.
- **R3 — INV-035 and INV-036:** these IDs stay skipped. A new proposal takes the
  next free unambiguous identifier rather than reusing either number.
- **X4 — INV-026 clarification:** a constant satisfies INV-026 when a committed
  test binds it to the provenance artifact whose value it states (for example,
  `SLICE9_NEA_CATALOG_TOTAL_BODIES`, `42e917d`).

## Amendment 2026-12-18 — INV-040, no view-time JPL API calls (additive; Slice 21 ruling S21-R6)

**INV-040 (no view-time JPL API calls).**

- **(a)** No page served from `docs/` causes a request to a JPL API at view time, whether from the browser or through a server Aster runs (`aster-proxy`). Page code may link to JPL web pages; it never calls a JPL API. Basis: JPL's API usage terms at `https://ssd-api.jpl.nasa.gov/doc/` say "You may not embed these APIs in your website (per NASA CORS policy)" (read 2026-12-16).
- **(b)** JPL data a page uses is fetched at build time and committed with its request URL, its retrieval time (UTC) and the sha256 of the response bytes as received, hashed before any parsing. A committed test checks the hash against the committed file.

**Scope of (b).** (b) binds every JPL fetch committed from 2026-12-18 on. JPL data committed before that date keeps its existing provenance and meets (b) at its next refresh. For example, the rolling sky data's `tools/slice21-research/sky-roll/provenance.json` hashes the parsed fixtures, not the raw response bodies.

**Known violation at adoption, to be removed (STATUS.md C22).** The legacy page (`docs/legacy/physics.worker.js`) asks `aster-proxy` for `/api/nhats`, which forwards to `ssd-api.jpl.nasa.gov/nhats.api` at view time (`worker/index.js:349-376`). The proxy also carries `/api/horizons` and `/api/cad` routes to JPL. Dispatch `S21_C22_LEGACY_NHATS_SNAPSHOT_2026-12-17` replaces the NHATS request with a committed snapshot and removes all three routes. Its closure note is appended here once the proxy is redeployed.

**Number choice.** `INV-038` and `INV-039` are reserved provisionally by `src/v2/founding-drafts/DOSSIER_FOUNDING.md` §3. Under ruling R3 of 2026-10-26, a new proposal takes the next free unambiguous identifier, which is `INV-040`.

**Rolling window (note on the "Earth-departure Earth-state source" paragraph in §2).** That paragraph gives the rolling window as 2026-11-01 to 2027-03-31 TDB, its November 2026 span. The rolling window is now 2026-12-15 to 2027-05-14 TDB: the data was rolled by PR #55 and the site rebuilt by PR #58, live-checked 2026-12-18. `tests/v2-rolling-provenance.test.mjs` checks the current window against `tools/slice21-research/sky-roll/provenance.json`.

## Closure note 2026-12-23 — INV-040's known violation removed (STATUS.md C22)

Appended under the 2026-12-18 amendment, as its "Known violation at adoption" paragraph says. Written by Nova; hand-committed by Hudson.

- **Code.** On `main` since PR #60 (`e574724`). `c49da8f` commits the NHATS snapshot: `legacy/nhats-snapshot.json`, 7,284 rows, 2,607,102 bytes, sha256 `9872f7bb6bbcf785da08b8205163e606e19884b653746ac68e93ba07e437ff54`, request `https://ssd-api.jpl.nasa.gov/nhats.api?dv=12&dur=450&stay=8`, retrieved 2026-12-19T04:15:53.430Z, provenance in `legacy/nhats-snapshot.provenance.json`. `4d4f605` removes `/api/nhats`, `/api/horizons` and `/api/cad` from `worker/index.js`. `2d9cd76` rebuilds `docs/`. `2ece2fe` adds the INV-040 guard test.
- **Proxy redeployed.** 2026-12-23, by Hudson, `npx wrangler deploy` from `worker/`, which is unchanged since `4d4f605`: `aster-proxy`, version `96182643-5638-4acc-87df-b876e9e01bc0`. Route checks the same evening: `/api/nhats` 404, `/api/horizons` 404, `/api/cad` 404, `/api/prices` 200, `/api/asterank` 200 with the page's query (502 with no query, an upstream answer).
- **Live page.** Hudson, Chrome DevTools on `/legacy/` with the cache disabled, 2026-12-23: the bundle is `legacy-CyowyAVI.js` (200), the one `main` builds; no request to a JPL host in three loads, two of them in Incognito. Clome, the same evening: the HUD reads `NHATS: 18 TARGETS · JPL 2026-12-19`. The snapshot request itself was not seen on the live site. The page's worker makes it, and DevTools most likely lists a worker's requests under that worker's own target, not under Main. Nova saw it on the same `docs/` bytes served locally in headless Chrome with empty storage: `legacy/nhats-snapshot.json` and its provenance file requested, `[Catalog] NHATS snapshot: 7284 rows, as of 2026-12-19` logged, no JPL request.
- **For later checks.** The page keeps the NHATS rows in `localStorage` (`aster_nhats_v3`) for 24 hours and skips the request while they are there; a cache-disabled reload does not clear them. Check a snapshot change in a new Incognito window with DevTools open before the page loads.
- **State.** INV-040's known violation is removed. C22 is closed.

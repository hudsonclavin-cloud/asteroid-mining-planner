# Slice 22 (Gravity) — pre-research pack

**LEADS-grade research.** Nothing here is a DEC, an OQ closure or a locked fact. Written read-only by the S20_BURN run
(dispatch COPY-VERSION `S20-BURN-2026-11-28-A`, task G22) on the laptop, base `d0f1fc8`. Every `path:line` below was read
from the tree at that commit. Web material is flagged **official** (a NASA/JPL page) or **third-party**, and says whether the
page itself was opened. Probe raw bodies are in `C:\Users\hudso\s20-burn-store\probes\g22\` (not committed).

## 1. Scope (quoted from `strategy/ASTER_ROADMAP_2026-11.md` §2-§3)

**MISSING.** `strategy/ASTER_ROADMAP_2026-11.md` was not attached to the S20_BURN session and exists nowhere on the
laptop or in any git ref (see `tools/slice20-research/burn/LOG.md`, T1). No scope text is quoted from it.

Nearest committed statement, from the **superseded** August plan, which used the same title (`strategy/ASTER_ROADMAP_2026-08.md:109-117`; it is not the current roadmap and its slice
numbering differs):

> "### Slice 22 — Gravity / House-derived numerical propagation scoped **with cislunar in mind** — P3's architecture leads (§9): frame-agnostic Cowell core, Cartesian inertial state, perturbations as acceleration callbacks, no central-body assumption baked into the integrator; DP5(4) interactive + DOP853-class refinement dual mode; GMAT-style forward/backward closure tests + poliastro matched-force cross-checks as the oracle fixture family. Real lunar ephemeris enters here … Full math-layer discipline: multi-agent audit, oracle validation, anti-porting."

## 2. Code map (read from the code)

| What | File:line |
|---|---|
| **The asteroid propagator today: two-body Kepler.** Solar GM `GM_SUN_M3_S2 = 1.32712440018e20` | `src/v2/core/propagators/keplerian.ts:11` |
| `solveKeplerEquation` (guard on eccentricity `:113`, iteration loop `:122`), `sampleOrbitEllipse` `:163`, **`propagateKeplerianStateVectors`** `:197` (`gmM3S2 = options.gmM3S2 ?? GM_SUN_M3_S2` at `:205`), `propagateKeplerianState` `:263` | `keplerian.ts` |
| **Injection point.** The grid takes its propagator as a dependency, so a different one can be passed without editing the grid | `src/v2/porkchop/grid-compute.ts:116-125` (`PorkchopEphemerisDependencies`: `getEarthStateAtTdbSeconds` `:118`, `propagateTargetStateAtTdbSeconds` `:119`) |
| Where the grid calls it | `grid-compute.ts:327` (outbound, once per cell, at arrival time), `:411` (return, at the asteroid-departure time); Earth `:320`, `:438` |
| Who supplies Kepler as that dependency | `src/v2/porkchop/porkchop.worker.ts:230-231` (`propagateTargetStateAtTdbSeconds: (bodyElements, tdbSeconds) => propagateKeplerianStateVectors(bodyElements, tdbSeconds)`), `src/v2/app/compare/main.ts:1111` |
| Grid size (calls per grid) | `src/v2/app/porkchop/main.ts:214-215` `nDep: 200`, `nTof: 100` = 20,000 cells; one propagator call per cell in the outbound loop (`grid-compute.ts:318-327`) |
| Planet states (not propagated): Hermite interpolation of Horizons fixtures | `src/v2/core/interpolators/hermite.ts:82` (`interpolateBodyStateSeries`); Earth via `interpolateIndexedBodyStateSeries('earth', …)` in `porkchop.worker.ts:229` |
| Gravitational constants in the repo | Sun `keplerian.ts:11`; Earth `src/v2/core/constants/physical.ts:10` (`GM_EARTH_M3_S2 = 3.9860043550702266e14`). `grep GM_` over `physical.ts` finds no other planet; other files were not exhaustively searched |
| **Perturber ephemerides available** | `src/v2/data/`: `horizons-inner-solar-system-2026-2040.json` (Sun, Mercury, Venus, Earth, Moon, Mars; 5,479 daily records, 2026-01-01 to 2040-12-31); `horizons-jupiter-system-rolling.json` and `horizons-saturn-system-rolling.json` cover **only JD 2461345.5-2461495.5 (151 days)**; no file for Uranus or Neptune |
| Horizons truth for drift (below) | `tests/fixtures/v2/nea-drift-truth-2026-2046.json`; fetcher `tools/slice18-research/fetch-nea-drift-truth.mjs:49` (`WINDOW = { start: '2026-01-01', stop: '2046-01-01', step: '7d' }`), request `CENTER: '500@10'` `:192`, `STEP_SIZE: '7d'` `:201` |

## 3. Existing evidence that binds this slice

**What Slice 18 measured** (two-body propagation against JPL-integrated truth; nothing was measured with a perturbed model):

- `src/v2/SLICE_18_FOUNDING.md:25` — "the measured two-body model drift is **4.6e5–3.3e8 km** for real near-Earth asteroids (15 of 17 sampled bodies at or above 10⁶ km). A ribbon drawn from element sigmas would have been **between five and eight orders of magnitude** narrower than the error containing it". Correction `:27`: "The measured NEA-band range in `tools/slice18-research/nea-drift-results.json` runs from 2010 KD at 4.6e5 km to 99942 at 3.3e8 km — two of seventeen bodies sit below 10⁶".
- `SLICE_18_FOUNDING.md:97` — "A body's screening is treated as materially degraded when its predicted drift exceeds **10⁶ km** — the regime where the C3-sensitivity measurement found argmins actually move (3 of 15 at 10⁶; 0 of 15 at 10⁵)."
- `SLICE_18_FOUNDING.md:67` — drift "depends on the anchor epoch, not on elapsed time alone: up to ~12× difference for identical elapsed time on planets (Venus at 5 y: 47,680 km first-forward vs 4,057 km mid-backward, 11.8×)".
- `SLICE_18_FOUNDING.md:69-71` — "Apophis's drift growth rate goes ~44k km/yr to ~226M km/yr across its 2029 encounter, ~5,200×" (verified `44k → 225.6M km/yr, ratio 5,181×`).
- `SLICE_18_FOUNDING.md:144` — "Only 2 of 17 measured bodies stayed under 10⁶ km, and no variable separates them from the 5 that did not: 2010 KD (e=0.2176, a=1.354, Q=1.649) drifted 0.46M km while 2024 BB8 (e=0.2173, a=1.409, Q=1.715) drifted 5.71M km."
- `SLICE_18_FOUNDING.md:159` (OQ-18-2) — "5 of its 10 misses are Jupiter-crossing (covered by DEC-18-9); the other 5 drift secularly with no encounter at all, and are unexplained." Deferred, `:227`.
- `tools/slice18-research/NEA_DRIFT_MEASUREMENT.md` §2 (`:26-54`), two-body drift in km from truth-derived elements, selected rows: 433 Eros +10 y 238k, max 620k (2045-06); 99942 Apophis +10 y 130.0M, max **325.8M** (2042-08); 105140 +10 y 79.0k; 2010 KD +10 y 140k, max 462k; 2025 VP +10 y 10.2M, 2046 42.0M; 2012 UE34 2046 164.4M; 2026 BX8 +10 y 38.7M, max 269.4M (2044-12). Comets (separate band): 12P +10 y 4.57M; 323P +10 y 37.8M, max 396.5M. §4 (`:67-77`): Apophis rate 44k/yr to ~226M/yr across the 2029-04-13 Earth encounter (38,011 km, v_rel 7.42 km/s), 2012 UE34 2.7M/yr to 39.9M/yr (15×) across 2041-04-08 (109,649 km), and "Distant approaches (≥5M km …) produce **no measurable rate change**"; the cliff "sits somewhere between ~0.4M km and ~5M km in this sample".
- Growth shape (`NEA_DRIFT_MEASUREMENT.md` §2 note): "near-linear-with-oscillation for quiet bodies (433, 105140, 2010 KD — the planet-like signature)".

**Force terms an NEA propagator would need to beat that drift (leads, not measurements).** No term has been isolated: Slice 18's own limitation 3 (`NEA_DRIFT_MEASUREMENT.md:13-17`) is that it captures "model error (two-body vs full dynamics on the same solution)", the total, not its parts. The list is therefore ranked by what the Slice 18 evidence points to, and each row says how it would be closed:

| # | Term | What in the evidence points to it | Closed by |
|---|---|---|---|
| 1 | Point-mass gravity of the planets, **Jupiter first**, then Earth and Moon, Venus, Mars, Saturn, Mercury; Uranus and Neptune last | the quiet-body "planet-like signature" and secular growth; 5 of 10 δv misses Jupiter-crossing (`SLICE_18_FOUNDING.md:159`); 2026 BX8 "aphelion 5.22 AU, Jupiter-crossing" (`NEA_DRIFT_MEASUREMENT.md` §3) | term-by-term ablation against the 20-body truth |
| 2 | Resolved close encounters (Earth-Moon pair, small step or regularization) | Apophis 44k → 226M km/yr; the 7-day truth cannot resolve a 38,011 km pass | a dense-cadence truth around each encounter (section 6) |
| 3 | Relativistic terms (Sun and planets) | Farnocchia et al. 2013 abstract (arXiv page opened): a "high precision dynamical model, including the Newtonian attraction of 16 massive asteroids and the planetary relativistic terms" | ablation on the three smallest-perihelion bodies |
| 4 | Newtonian attraction of massive asteroids (16 in Farnocchia et al. 2013) | same abstract | ablation; magnitude for these 17 bodies unmeasured |
| 5 | Yarkovsky transverse acceleration (A2) for NEAs | Farnocchia et al. 2013: "21 NEAs whose orbital fits show a measurable orbital drift with a signal to noise ratio (SNR) greater than 3"; whether the Horizons truth includes it for the 17 bodies is **MISSING** (Horizons force-model page not read) | read the Horizons/SBDB model statement; compare a body with a published A2 |
| 6 | Comet non-gravitational terms (A1/A2/A3) for 12P, 3D, 323P | comets are a separate band, never averaged in (`NEA_DRIFT_MEASUREMENT.md:13-17`, INV-014 not-kepler-safe) | out of scope unless Nova rules otherwise |
| 7 | Earth's oblateness during a close pass | none in the evidence; lead only | a single dense Apophis comparison |

## 4. Data needs

| Dataset | Source | Licence / terms | Reachable? |
|---|---|---|---|
| Perturber states (Venus, Earth, Moon, Mars, Jupiter, Saturn, Uranus, Neptune), 2026-2046+ | NASA/JPL Horizons API vectors, or the DE440/DE441 SPK kernels | **MISSING** for both (the Horizons doc page, `https://ssd-api.jpl.nasa.gov/doc/horizons.html`, has no terms or rate statement: see the G21 pack; kernel licence not read). | Horizons: yes, Jupiter and Saturn at 2041-01 were fetched in G21; kernels not probed |
| Planetary and lunar GM values and the asteroid perturber masses | DE440/DE441 header constants; Park et al. 2021 | MISSING (not read) | not probed |
| Initial states for the NEAs | already in the catalog (anchor state, elements: `src/v2/boundary/slice9-nea-catalog.ts:38-64`) | MIT repo; upstream SBDB terms MISSING (see G25) | local |
| Truth for scoring | `tests/fixtures/v2/nea-drift-truth-2026-2046.json` (2,595,797 B, below) | repo fixture | local |

**Probes and searches this run** (primary-source pages opened; plain `GET`, generic User-Agent):

| Request | UTC | HTTP | Bytes | sha256 |
|---|---|---|---:|---|
| `https://ssd.jpl.nasa.gov/orbits_doc.html` (**official**) | 2026-11-28T07:40:23Z | 200 | 25,834 | `5daf2f8264d41ef86656910a88a9882077b13b4b6d8ef6f48e236ba0d2372370` |
| `https://ssd.jpl.nasa.gov/doc/de440_de441.html` (**official**) | 2026-11-28T07:40:25Z | 200 | 18,784 | `f10eaeefd62bbabfae26a641233389f5eb93113cf3e5225a840839eccfffa1be` |
| `https://arxiv.org/abs/1409.4779` (IAS15 abstract page; **third-party** host) | 2026-11-28T07:40:28Z | 200 | 45,366 | `98e9d8aa1f776fe79342a896444c2ecd0c135ed72ffc2057ddeae9ec54cc05dc` |
| `https://arxiv.org/abs/1212.4812` (Farnocchia et al. abstract page; **third-party** host) | 2026-11-28T07:40:30Z | 200 | 43,259 | `d9b17505e1cf4d795cd89acfc0710262de152aa9a4c4a2316cd9ecfcf0e5840d` |

Four `WebSearch` calls were also made (bibliographic leads; not network probes of a dataset): their summaries are **not** primary text and are used below only where a page above confirms them.

**Integrator and force-model leads**

| Lead | Source and status | What was read |
|---|---|---|
| JPL's own model | `https://ssd.jpl.nasa.gov/orbits_doc.html` (**official**, opened) | trajectories are "n-body" perturbed; time is TDB, "the independent variable in the numerically integrated second-order relativistic differential equations of motion"; frame ICRF. It does **not** name the integrator, the perturbing asteroids or any Yarkovsky term in the text opened (searched: "yarkovsky", "non-grav", "massive asteroid": 0 hits) |
| Planetary ephemeris | Park, Folkner, Williams, Boggs, *The JPL Planetary and Lunar Ephemerides DE440 and DE441*, Astron. J. 161:105 (2021), DOI 10.3847/1538-3881/abd414; JPL page `https://ssd.jpl.nasa.gov/doc/de440_de441.html` (**official**, opened: title, authors, reference, DOI) | PDF at `https://ssd.jpl.nasa.gov/doc/Park.2021.AJ.DE440.pdf` **not opened**. Coverage and the DE440-versus-DE441 difference come only from a search summary: unverified |
| IAS15 | Rein & Spiegel, *IAS15: A fast, adaptive, high-order integrator for gravitational dynamics, accurate to machine precision over a billion orbits*, MNRAS 446:1424 (2015), arXiv:1409.4779 (**third-party**, abstract page opened) | "a 15th-order integrator … based on a Gauß-Radau quadrature and can handle conservative as well as non-conservative forces … automatically choose an optimal timestep … can handle close encounters and high-eccentricity orbits"; implemented in the open-source REBOUND code (**third-party**; code not read; the clean-room / oracle-only rule cited at `src/v2/core/lambert/izzo.ts:10-13` (DEC-1 Rev 2, INV-015, INV-024) would apply to any reuse) |
| NEO force model and Yarkovsky | Farnocchia, Chesley, Vokrouhlický, Milani, Spoto, Bottke, *Near Earth Asteroids with measurable Yarkovsky effect*, Icarus 224:1-13 (2013), arXiv:1212.4812 (**third-party** host; abstract page opened; the authors' affiliations were not on the page and are not asserted) | the high-precision model named above; 21 detections at SNR > 3. The journal DOI came from a search summary only |
| DP5(4), DOP853, Gauss-Jackson, Everhart RADAU | named in the August roadmap (`ASTER_ROADMAP_2026-08.md:113-114`: "DP5(4) interactive + DOP853-class refinement dual mode") | **no primary source retrieved this run**: citations MISSING |

**What the committed truth fixture is.** `tests/fixtures/v2/nea-drift-truth-2026-2046.json`, 2,595,797 bytes, generated 2026-09-05T17:17:40Z by `tools/slice18-research/fetch-nea-drift-truth.mjs`: **20 bodies** (17 NEAs: 433, 99942, 105140, 163693, 1979 XB, 2017 UR52, 2025 VP, 2022 BG4, 2014 PP69, 2021 CG6, 2010 KD, 2019 SE9, 2024 BB8, 2025 KP4, 2012 UE34, 2025 HH, 2026 BX8; 3 comets: 12P, 3D, 323P), 1,044 records each at a 7-day step, JD 2461041.5 to 2468342.5 (2026-01-01 to 2045-12-28 by my arithmetic: 2026-01-01 plus 7,301 days), frame ICRF/J2000, TDB, km and km/s, **Sun-centred (`CENTER 500@10`)**, record shape `[jdTdb, xKm, yKm, zKm, vxKmS, vyKmS, vzKmS]`. Response headers verified per body (for example 433: "433 Eros (A898 PA) {source: JPL#659}", centre "Sun (10) {source: DE441}"). 21 were requested; 2018 LA was excluded (no Horizons ephemeris after 2018-06-02; it impacted Earth).

## 5. Candidate open questions

- **OQ-22-1** — Which terms from the table in section 3 account for the two-body drift body by body: closes with a term-by-term ablation (add one term at a time, score against the 20-body truth at the 10⁶ km and 10⁵ km lines of `SLICE_18_FOUNDING.md:97`).
- **OQ-22-2** — Does the Horizons truth for these NEAs include a Yarkovsky term, and how does it treat comets' non-gravitational terms: closes with the Horizons/SBDB model statement (not read here) and one body with a published A2.
- **OQ-22-3** — Are 7-day truth samples enough to validate close-encounter behaviour: closes with a dense Horizons pull (for example daily or hourly within ±30 days of the 2029-04-13 Apophis pass) compared with the 7-day fixture's interpolation (Slice 18 itself recorded a 14-day leave-one-out floor, limitation 4).
- **OQ-22-4** — Do the repo's perturber ephemerides cover the window a propagation needs: closes with a list per planet of start/end/cadence (today: inner six 2026-2040 daily; Jupiter and Saturn 151 days; Uranus and Neptune none).
- **OQ-22-5** — Integrate one trajectory with dense output and sample it at all arrival times, or call a propagator per cell (20,000 calls at `main.ts:214-215`): closes with a timing measurement of both on one body.
- **OQ-22-6** — What is the honesty-layer statement for a body whose perturbed propagation disagrees with Kepler by more than the 10⁶ km line: closes with a ruling (the unit is a date, not a distance, `SLICE_18_FOUNDING.md:69`).
- **OQ-22-7** — Is a third-party integrator (IAS15 or a Dormand-Prince family member) used as a cross-check only, or implemented clean-room in `src/v2/core`: closes with the oracle-only / no-porting rule (`izzo.ts:10-13`: DEC-1 Rev 2, INV-015, INV-024) and Hudson's call.

## 6. Oracle and validation candidates

1. **The 20-body Horizons truth** for secular and encounter-free drift (what it can validate, below).
2. **A dense-cadence Horizons pull** around each encounter listed in `NEA_DRIFT_MEASUREMENT.md` §4 (99942 2029-04-13; 2012 UE34 2041-04-08; 2025 HH 2045-04-18).
3. **Energy and closure tests**: forward/backward closure (the August roadmap names GMAT-style forward/backward closure); symplectic-quality energy behaviour is a diagnostic for IAS15-class integrators (their abstract's Brouwer's-law claim).
4. **Matched-force cross-check** against a third-party integrator fed the same initial state and the same perturber list (August roadmap: poliastro matched-force; REBOUND).
5. **Sanity gate as in Slice 18**: derive elements from the first truth record, propagate to the same epoch, difference (worst 8.9e-5 km, `NEA_DRIFT_MEASUREMENT.md` §1) before trusting any later number.
6. **Ephemeris-source cross-check:** DE440 and DE441 differ for the current century (search summary, unverified); the truth's centre is DE441 (fixture `responseVerification`).

**What the committed truth can validate:** two-body (or perturbed) position error at weekly samples for 17 NEAs over 2026-2046, including secular growth and the post-encounter growth-rate change of the three encounters in the sample (`NEA_DRIFT_MEASUREMENT.md` §4), under JPL's own orbit solution (it measures *model* error). **What it cannot** (`NEA_DRIFT_MEASUREMENT.md:13-17` and §12 `:135-141`): catalog-wide rates (0.048% sample, deliberately extreme); solution error (how far JPL's orbit is from the real one); anything inside a week, so encounter geometry and a perihelion passage of the three smallest-perihelion bodies are under-sampled (Hermite floor); post-encounter behaviour for non-nominal geometry (the 38,011 km Apophis distance is the nominal solution); comets as a population (3 bodies, separate band); anything before 2026-01-01 or after 2045-12-28; and the 9 stale-unanchored catalog bodies that no longer exist (finding `S_nonExistentCatalogBodies` in the fixture's `findings` object, cited at `SLICE_18_FOUNDING.md:89`).

## 7. Risks

- **Biggest:** attributing error to a force term the evidence cannot separate (Slice 18 measured the total), and then presenting a propagated position as better than the two-body one beyond a body's first encounter, where drift is dominated by encounter geometry (5,200× growth for Apophis).
- **Likeliest failure:** no long-span ephemerides for Jupiter and the outer planets in the repo (151 days for Jupiter and Saturn; none for Uranus, Neptune), so the largest perturber cannot be modelled without a new fixture (G21 shows the fetch is reachable); and a performance regression if an integrator replaces the analytic call inside a 20,000-cell loop.
- **Math-layer gate:** any change in `src/v2/core` is protected, needs the multi-agent audit before deploy and an external oracle value before commit (`AGENTS.md` §2 STOP gates).
- **Out of scope:** cislunar and lunar-ephemeris design (named in the August scope text), comets, covariance or impact probability.

## 8. Size

- **Roadmap's estimate: MISSING** (roadmap not supplied).
- **Measured here:** the propagator seam already exists (`PorkchopEphemerisDependencies`, two call sites to supply it); the work is the integrator, the perturber ephemerides (a new multi-year fixture for at least Jupiter and Saturn, same format as the existing Horizons fixtures, about 219 B per body-day by the G21 measurement), the term ablation, and an audit.
- **What changes an estimate:** (a) whether Uranus/Neptune are needed (none in the repo); (b) whether Yarkovsky or comet terms are in scope; (c) whether the grid keeps one call per cell or moves to dense output; (d) the audit gate for `src/v2/core`.

## Addendum 2026-12-01 — roadmap text for sections 1 and 8

The roadmap is now committed at `strategy/ASTER_ROADMAP_2026-11.md` (`734faa6`, sha256 `4f59059ba166a487e8673b3defa5a5748e2ef1c91d9e9f3ae45dd836752a0b59`). Sections 1 and 8 above are kept as written; this addendum supplies what they marked MISSING. The roadmap, adopted 2026-11-27, governs slice names and numbers.

**Section 1, from the roadmap's §2:**

| Slice | Name | Headline | Carried front (first) | Depends on | Est. h* | Window* |
|---|---|---|---|---|---|---|
| 22 | Gravity | n-body asteroid propagation with planetary perturbations: position fidelity beyond the orbit epoch | A-mut remainder (mutation survivors) | 21 | 40–56 | ≈ Feb → early Apr |

**Section 1, from the roadmap's §3:**

- **22 Gravity.** A frame-agnostic numerical propagator (forces as callbacks; cislunar-ready), validated against Horizons truth and poliastro matched-force runs. It attacks the drift Slice 18 measured (up to 3.3e8 km over 2026–2040). Exit: a measured, published error per tier that is smaller than today's, with a disclosure where it is not.

**Section 8, the roadmap's estimate:** 40–56 hours, window ≈ Feb → early Apr; both [Speculative, ±30%] (roadmap §2 footnote).

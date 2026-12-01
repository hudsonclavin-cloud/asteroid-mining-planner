# Slice 23 (Mission View) — pre-research pack

**LEADS-grade research.** Nothing here is a DEC, an OQ closure or a locked fact. Written read-only by the S20_BURN run
(dispatch COPY-VERSION `S20-BURN-2026-11-28-A`, task G23) on the laptop, base `d0f1fc8`. Every `path:line` below was read
from the tree at that commit.

## 1. Scope (quoted from `strategy/ASTER_ROADMAP_2026-11.md` §2-§3)

**MISSING.** `strategy/ASTER_ROADMAP_2026-11.md` was not attached to the S20_BURN session and exists nowhere on the
laptop or in any git ref (see `tools/slice20-research/burn/LOG.md`, T1). No scope text is quoted from it.

The one committed decision about Mission View, **DEC-18-4, quoted in full** (`src/v2/SLICE_18_FOUNDING.md:73-77`):

> ### DEC-18-4 — Mission View is DEFERRED, not cancelled. LOCKED.
>
> Re-enters as a later slice once Front C establishes what an arc would be drawn on top of. Recorded so the deferral is legible rather than reading as drift.
>
> Retrospective note: animating a post-2029 Apophis arrival would have rendered a trajectory to a position that does not exist. The deferral was correct for a reason not available at the time it was made.

It is referenced at `SLICE_18_FOUNDING.md:31` ("See DEC-18-2 and DEC-18-4.") and `:233` ("Front C closed 2026-09-21. Mission View remains DEFERRED per DEC-18-4."). "Front C" is the fidelity disclosure: `SLICE_18_FOUNDING.md:135-139` ships three tiers — **L0** "does not exist / cannot propagate" (10 bodies), **L1** "degraded from a known date" (10,152 bodies, 24.23%), **L2** "cannot bound" (31,744 bodies, 75.75%) — and DEC-18-6 (`SLICE_18_FOUNDING.md:95-97`) treats a body as materially degraded when predicted drift exceeds 10⁶ km. So the thing "an arc would be drawn on top of" is a per-body date after which the position is not trustworthy.

## 2. Code map (read from the code)

**The 3D runtime's scene graph** (`src/v2/app/solar-system/runtime.ts`, Three.js `^0.128.0` per `package.json`; r128 constraints at `INVARIANTS.md:107-113`; `THREE.TubeGeometry` exists in the installed package, `node_modules/three/src/geometries/TubeGeometry.js`)

| Node | File:line |
|---|---|
| `const scene = new THREE.Scene();` | `runtime.ts:1223` |
| Star field mesh | `runtime.ts:1235` (`starRenderer.getMesh()`) |
| Mars system group (`marsTiltGroup` `:701`, `marsCenteredGroup` `:705`, `marsSystemGroup` `:708`, added `:1262`) | `runtime.ts:701-718`, `:1262` |
| Saturn system group (`saturnTiltGroup` `:1243`, `saturnSystemGroup` `:1246`, rings in tilt group `:1272`, added `:1277`) | `runtime.ts:1243-1277` |
| Planet and moon meshes | `runtime.ts:1281` (`scene.add(mesh)`) |
| Focused-asteroid label | `runtime.ts:1297` |
| Lighting and shells | `runtime.ts:1310`, `:1316` |
| **All asteroids: `scene.add(asteroidRenderer.root)`** | `runtime.ts:1336` |
| Asteroid orbit lines (the only existing "arc" objects): batch `createAsteroidOrbitBatch`, focused line `createFocusedAsteroidOrbitLine`; constants `ASTEROID_ORBIT_BASE_OPACITY = 0.18`, `…FOCUSED_OPACITY = 0.75`, `…MAIN_BELT_SEGMENTS = 64`, `…HIGH_DETAIL_SEGMENTS = 128` | `src/v2/render/asteroid-orbits.ts:44`, `:109`, `:17-21`; created in `src/v2/render/asteroid-renderer.ts:161` (batch) and `:477` (focused) |
| Frame loop: `renderFrame` -> `updateVisibleState` (`:1747`, which calls `requestAsteroidPropagation(currentTdbSeconds)` `:1748`, defined `:1518`) -> `renderer.render(scene, camera)` `:2340` -> `axisTriad.render` `:2344` -> label renderer -> `requestAnimationFrame(renderFrame)` `:2347` | `runtime.ts:2331-2347`, `:2366` |
| Simulation time and its limits: `currentTdbSeconds` `:1434`; `timeMin`/`timeMax` = the **intersection** of every loaded series' span, `:858-862` | `runtime.ts:858-862`, `:1434` |
| Precision: positions are subtracted in float64 and projected to float32 relative to the camera | `src/v2/render/camera-relative.ts:32` (`subtractCameraRelativeF64`), `:50` (`projectCanonicalPositionToRenderF32`), `:66` (`writeCameraRelativePositionsToF32Buffer`) |
| Asteroid positions come from a Web Worker | `runtime.ts:1358` (`new Worker(new URL('./asteroid-propagation-worker.ts', …))`), `:1375` (`onmessage`), `:1383` (`postMessage`) |

**Where an arc and a tube would attach (leads).**

- An **arc** (the transfer path) is one more `THREE.Object3D` under `scene` beside `asteroidRenderer.root` (`runtime.ts:1336`), or a child of that root so it follows the asteroid renderer's lifecycle. Its points must go through the camera-relative f32 projection (`camera-relative.ts:50`) or it will jitter at AU scale. Its orbit-line sibling to copy is `asteroid-orbits.ts:109` (focused orbit line).
- A **tube** (a corridor around the arc) is a `TubeGeometry` along the same curve; the repository already has the Three.js source of it (`TubeGeometry.js` above). No `TubeGeometry`, `Line2` or `LineMaterial` use exists in `src/v2` today (searched).
- The **arc's source numbers** are on the porkchop page, not the 3D page: `PorkchopBranch` has `v1`, `v2` (km/s, `src/v2/porkchop/grid-compute.ts:34-45`, fields `v1` `:42`, `v2` `:43`) and `PorkchopReturnBranch` the same (`:79-80`); the cell has `depJD` and `tofDays` (`PorkchopCell`, `:47-54`). A two-body segment between the departure and arrival epochs can be sampled with `src/v2/core/propagators/keplerian.ts:263` (`propagateKeplerianState`). The pinned cell lives in page state (`src/v2/app/porkchop/main.ts:353`, `pinnedReadout`).
- **Cross-page hand-off:** the only URL-state code found in the two apps is `URLSearchParams(location.search)` at `src/v2/app/porkchop/main.ts:261`; `runtime.ts` has none. So a pinned cell reaching the 3D page needs either a URL contract or a new shared store; neither exists today.
- **Search-range facts for the arc:** porkchop grid `tofMinDays 182.5`, `tofMaxDays 1826.25`, departures `2026-01-01` to `2040-01-01` (`main.ts:209-216`, `grid-span.ts:6-7`). An arc is therefore 0.5 to 5 years long, and its dates can be years outside the 3D scene's time domain (next).

**How long-span data is loaded today.** Two separate paths, by design.

- 3D scene: `src/v2/app/solar-system/loader.ts:11-27` fetch the four **rolling** fixtures (`horizons-inner-system-rolling.json`, `-jupiter-system-`, `-saturn-system-`, `-mars-system-rolling.json`); `loadSolarSystemStatesBrowser` `:40`. Their window is JD 2461345.5-2461495.5 (151 days, 2026-11-01 to 2027-03-31; `tools/slice20-research/ephemeris-roll/MANIFEST.md:8`), so the scene's scrub domain is that 151-day window and "Next refresh is due before 2027-03-31" (`MANIFEST.md:11`).
- Porkchop: `loadLongWindowEarthSeries` `src/v2/app/porkchop/main.ts:324` (and `porkchop-smoke/main.ts:39`) load `horizons-inner-solar-system-2026-2040.json` (7,214,102 B, 2026-2040).
- `INVARIANTS.md:50-54`: "Two-span split: the **porkchop worker** uses its OWN long-span Earth fixture at `src/v2/data/` (2026–2040 departure window). The **3D scene** uses the 90-day runtime fixture (`loadSolarSystemStatesBrowser`). Do not merge these two sources." (The runtime fixture is now the 151-day rolling one; the sentence still says 90-day.)

## 3. Existing evidence that binds this slice

- **What Slice 11 measured about an eager swap** (`src/v2/SLICE_11_FOUNDING.md:169`, the DEC-11C-5 amendment of 2026-06-22), quoted: "Switching runtime to the long fixture (horizons-inner-solar-system-2026-2040.json, 5479 samples) to preserve one-source was MEASURED: loader path 4.7ms → 224ms (~48x), retained heap ~0.23MB → ~15.3MB (~67x), multiplied across ALL inner-system bodies (sun/mercury/venus/earth/moon/mars), not Earth alone. The 3D scene does use the loaded span as its scrub domain, but there is no demonstrated product need for a 15-year scene scrub — so the cost buys negligible scene value." Decision at `:171`: "the porkchop loads its OWN long-span Earth fixture, SEPARATE from the 3D scene's 90-day source … Recorded as: one Horizons provenance, two spans, by purpose." Obligation `:180`: "The 3D scene's 90-day source is UNCHANGED". (Those figures predate the rolling windows and were for the 90-day scene fixture; the present rolling files are 200,060 B inner, 1,295,812 B Jupiter, 2,463,346 B Mars, 3,074,744 B Saturn per `roll-LOG.md`.)
- **Eager loading is a known sore spot.** `STATUS.md:342`: "Tier artifact load is EAGER — open item. `src/v2/app/catalog-list/panel.ts` calls `loadTierAssignments()` at module load, so the solar-system page fetches all 10,880,093 bytes of `tier-sizing-per-body.json` on every load …"; `STATUS.md:452-455` separates wire cost from decode cost.
- **Honesty:** DEC-18-4's retrospective note (above); DEC-18-5 (`SLICE_18_FOUNDING.md:79`) renders non-existent objects and flags them rather than suppressing them; the disclosure unit is a **date, not a distance** (DEC-18-3, `SLICE_18_FOUNDING.md:69`, "Annotation (2026-09-02)"); Front C's L0/L1/L2 tiers (above).
- **Return-leg arrival is refused after 2040-12-31** (DEC-20-3, `SLICE_20_FOUNDING.md:115-120`), so an arc to Earth must carry that refusal.
- **Three.js r128 only** (`AGENTS.md:212`: "Use Three.js APIs newer than r128").

## 4. Data needs

No new dataset is required by the attachment points above: the arc's `v1`, `v2`, departure and arrival epochs are already in the porkchop cell, and planetary positions along it come from the existing fixtures. Two things are not in the 3D page's data today:

| Need | Source | Licence / terms | Reachable? |
|---|---|---|---|
| Planet and asteroid positions for epochs **outside** the 151-day window (the arc spans 0.5-5 years from dates up to 2040) | the long-span fixture (`src/v2/data/horizons-inner-solar-system-2026-2040.json`) or the Slice 21 extension; Jupiter/Saturn long span does not exist | Horizons terms MISSING (see the G21 pack) | local |
| The L0/L1/L2 tier and the per-body degraded-from date | `tier-sizing-per-body.json` (10,880,093 B, eager today) | repo | local |

**Network probes: 0** (none attempted, none failed): this pack is entirely from the repository.

## 5. Candidate open questions

- **OQ-23-1** — What is the arc drawn *on*: only the interval before the body's degraded-from date (L1), with a visible end, or the whole transfer with a disclosure: closes with a ruling that uses DEC-18-4's text and the per-body date field.
- **OQ-23-2** — Does the 3D page extend its time domain (cost measured at DEC-11C-5: ~48× load, ~67× heap, for the then-90-day file), or draw the arc as a static object with its own time axis: closes with a measurement on today's rolling files plus a lazy-load design.
- **OQ-23-3** — How does a pinned porkchop cell reach the 3D page (URL contract versus a shared store): closes with the existing `URLSearchParams` at `porkchop/main.ts:261` and a route-level design.
- **OQ-23-4** — Where do the arc's sample points come from: two-body from `v1` (`keplerian.ts:263`) with the Sun's GM, or from the Slice 22 integrator: closes with the Slice 22 decision (G22 pack).
- **OQ-23-5** — Should the arc and its tube be one object with level-of-detail, and how many segments (existing orbit lines use 64 and 128, `asteroid-orbits.ts:20-21`): closes with a draw-call and frame-time measurement in the existing scene.
- **OQ-23-6** — What does the arc show for return legs whose arrival is refused (DEC-20-3) or for L0 bodies: closes with a ruling that follows DEC-18-5's "rendered and FLAGGED, never suppressed".

## 6. Oracle and validation candidates

1. **Geometric closure:** the sampled arc's end points must equal the departure body position and the arrival body position at `depJD` and `depJD + tofDays` within the grid's own tolerance (the Lambert solution satisfies this by construction; a drawn arc that fails it is a drawing bug).
2. **Velocity check:** the arc's initial velocity equals the cell's `v1` (km/s) to float precision; a sampled two-body segment from `v1` reaches the target at `tofDays` within solver tolerance.
3. **Camera-relative precision test:** an arc drawn at 1-5 AU stays within sub-pixel jitter when the camera moves (the same property `camera-relative.ts` exists for).
4. **Visual gate:** AGENTS §2 STOP gate "UI changes shipping to production: Hudson verifies in browser before `npm run build`".
5. **Existing pinned cells** (`tests/fixtures/v2/return-pinned-cells.json`, `lambert-multi-rev-pinned-cells.json`) as known (departure, arrival, v1, v2) tuples.

## 7. Risks

- **Biggest:** drawing a confident path for a body whose position is wrong at that date (DEC-18-4's own example: a post-2029 Apophis arrival). The arc is only as honest as the tier/date disclosure under it.
- **Likeliest failure:** the 3D page's 151-day time domain (`runtime.ts:858-862`) cannot show a multi-year arc against moving planets without either extending the data (cost per DEC-11C-5) or freezing the scene; and an eager 7 MB / 11 MB load added to a page that already eagerly fetches `tier-sizing-per-body.json`.
- **Also:** the cross-page hand-off has no mechanism; r128 limits (no examples-bundle fat lines assumed); the rolling fixtures expire 2027-03-31.
- **Out of scope here:** the porkchop UI, return-leg physics, anything in `src/v2/core`.

## 8. Size

- **Roadmap's estimate: MISSING** (roadmap not supplied).
- **Measured here:** one scene root and one render loop to attach to (`runtime.ts:1223`, `:1336`, `:2331`), one existing orbit-line module to imitate (`asteroid-orbits.ts`, 2 exports plus constants), The arc's numbers already exist per cell. What does not exist: the hand-off between pages, a time domain beyond 151 days, and any tube code.
- **What changes an estimate:** (a) whether the arc must be animated against planets (forces the time-domain decision); (b) whether Slice 22's integrator supplies the path; (c) the browser-verification gate before any deploy.

## Addendum 2026-12-01 — roadmap text for sections 1 and 8

The roadmap is now committed at `strategy/ASTER_ROADMAP_2026-11.md` (`734faa6`, sha256 `4f59059ba166a487e8673b3defa5a5748e2ef1c91d9e9f3ae45dd836752a0b59`). Sections 1 and 8 above are kept as written; this addendum supplies what they marked MISSING. The roadmap, adopted 2026-11-27, governs slice names and numbers.

**Section 1, from the roadmap's §2:**

| Slice | Name | Headline | Carried front (first) | Depends on | Est. h* | Window* |
|---|---|---|---|---|---|---|
| 23 | Mission View | Outbound and return arcs in the 3D view inside an honest uncertainty tube | C5–C9 (doc hygiene) | 22 | 28–36 | ≈ Apr → mid-May |

**Section 1, from the roadmap's §3:**

- **23 Mission View.** DEC-18-4's deferral ends. The arc is drawn inside a tube sized from Slice 22's measured error, not from element sigmas. Long-span data loads asynchronously (Slice 11's eager-swap cost stays respected). Exit: the tube is honest; a Clome read finds it legible, not broken.

**Section 8, the roadmap's estimate:** 28–36 hours, window ≈ Apr → mid-May; both [Speculative, ±30%] (roadmap §2 footnote).

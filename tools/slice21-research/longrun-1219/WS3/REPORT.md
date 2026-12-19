# WS3: the two 3D fixes ruled into Slice 21, UI-R1 and UI-R2, specified with evidence

Run S21-LONGRUN-2026-12-19-B (cloud), base e574724. Tools only: nothing in the product changed. Every prototype ran in a throwaway copy outside the repository, and every TEMP DIAGNOSTIC edit stayed there.
Host: Linux cloud container, 4 cores, Node v24.24.0, headless Chromium 158.0.8127.88 (Playwright 1.63.0). WebGL is "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)". All rendering and timing here is **software-rendered and cloud-relative**; the laptop re-measures before anything ships.

## Verdict

1. **UI-R1 (LIVE freeze).**
   - The mechanism is confirmed at e574724 [Certain].
   - The ruled fix ("no new request while one is pending; on a reply, send the newest target") bounds the lag in every case measured.
   - Today's code freezes once a worker pass is longer than a frame. That is the laptop's regime; here it is reproduced with an equal +300 ms busy-wait in both copies:

     | Case | Today | Prototype |
     |---|---|---|
     | LIVE, 60 s | 0 replies accepted; lag grows 3.8 → 63.8 s | 169 replies; lag p50 0.63 s, max 0.84 s |
     | Return from a scrubbed date | stays ~146 days off | converges in 0.33 s |
     | Fast scrub, worst lag | 60.5 h | 3 h |
     | Catch-up after release | 29.1 s | 0.58 s |

   - The unmodified origin/main passes the no-internal-state screen check on this machine.
2. **UI-R2 (orbit line ≤ 1 px).**
   - Today's rule (64 or 128 chords even in true anomaly) misses the bound by 10² to 10⁵ px at close zoom.
   - The simplest rule that meets ≤ 1 px at all 240 measured states is **8,192 chords even in eccentric anomaly, plus one vertex at the body, with vertices stored relative to the body**. Its worst case is 0.76 px.
   - It is predicted to fail, and does fail on synthetic apsis states, for the 37 catalog bodies with e > 0.961. It also costs about 100 ms per frame with 50 such orbits (software).
   - The screen-space alternative (0.5 px at the current camera) meets the bound everywhere with 129 to 196 vertices.
3. **Selected-body mark.** The prototype works at a 6, 10 or 14 px minimum. Recommended: 10 px [Speculative, a design judgement]. `DESIGN_RECOMMENDATIONS.md` does not exist [Certain], so the label text below is written from the honesty components that do.
4. **Re-derivation.** A closed-form route reproduces the recon's worst sags for Bennu, Phaethon and Halley to within 0.002%. The simple leading-order formula is 27% high for Halley; the reason is below.

No tripwire fired in WS3. Route agreement is in "Two routes" below.

---

## 1. UI-R1, the LIVE freeze

### 1.1 Mechanism at e574724 [Certain]

- `src/v2/app/solar-system/runtime.ts:1748`: every frame, `updateVisibleState` calls `requestAsteroidPropagation(currentTdbSeconds)`.
- `runtime.ts:1518-1541`: `requestAsteroidPropagation` returns early only if the target is already drawn with nothing pending, or equals the last requested target. Otherwise it posts a new whole-catalog request, and `asteroidPendingWorkerRequestId = asteroidWorkerRequestId` marks the newest request as the only acceptable one. In LIVE the target changes every frame, so a request is posted every frame.
- `runtime.ts:1393-1395`: `if (message.requestId !== asteroidPendingWorkerRequestId) { return; }` drops every reply that does not answer the newest request.
- The worker answers in FIFO order, one whole-catalog pass per message. If a pass is longer than a frame, no reply ever matches the newest id. Requests also queue behind each other, so a later pause waits for the backlog to drain.

### 1.2 Test and prototype

- **Prototype:** `patches/ui-r1.patch`, 34 insertions and 6 deletions in `runtime.ts`; `tsc --noEmit` is clean on the throwaway copy.
  - It adds an exported pure decision function, `nextAsteroidPropagationTarget({ pendingRequestId, positionsEpochTdbSeconds, wantedTdbSeconds })`. It returns null while a request is pending or when the wanted time is already drawn.
  - It remembers the newest wanted time, `asteroidWantedTdbSeconds`.
  - On an accepted reply it calls `requestAsteroidPropagation(asteroidWantedTdbSeconds)`, which sends the newest target.
- **Test:** `data/ui-r1.test.mjs.txt`, run as `tests/ws3-ui-r1.test.mjs` in the throwaway clone. It compiles `runtime.ts` with `tests/helpers/run-tsc.mjs` and drives a discrete-event model with the production decision function: requests from frames or scrub keys, a FIFO worker with a fixed pass time, and the reply rule `requestId === pending`. Its three tests:
  1. LIVE: a request every 16 ms and 50 ms passes for 15 s. It requires one request in flight at most, ≥ 150 accepted replies, and lag ≤ 0.116 s. The bound is derived as pass in flight + one request interval + one pass.
  2. Fast scrub: a 30-minute step every 5 ms with 200 ms passes. After release the lag must be 0.
  3. Cases of the decision function.
- **Results** (`data/ui-r1-unit-run.txt`):

  | Run | Exit | Outcome |
  |---|---|---|
  | e574724 | 1 | all 3 fail |
  | Prototype | 0 | 3 pass |
  | Prototype + mutant (pending guard removed, which restores today's request-per-frame rule) | 1 | "more than one request in flight" |

  - Honest limit: on e574724 the test fails at import, because the decision function does not exist yet. The behavioural failure of today's rule is shown by the mutant here, and by today's actual code in the browser control (1.3).

### 1.3 HUD-date vs positions-epoch lag in headless Chromium (`live-lag.tsv`)

- **Setup:**
  - Copies: the recon's throwaway copy with its read-only hook (`make-throwaway.cjs` from `origin/s21-ui-recon` 61482d0). Today's code is served on :5174 and the prototype on :5175.
  - Lag = HUD date − positions epoch, in simulated seconds. Negative means the positions are ahead of the HUD.
  - Scenarios: LIVE for 60 s from a fresh load; End, settle, then N (LIVE) for 30 s; paused at Home with a 30-minute ArrowRight every 5 ms for 10 s, then release.
  - The page's only time rate is LIVE at 1 s/s (e574724 has no rate control).
- **Normal worker.** On this software renderer a frame takes 150–183 ms (p50), about as long as one pass (141–227 ms). **So today's code does not freeze in LIVE here**:

  | Run | LIVE lag p50 / max (s) | Replies | Fast-scrub lag p50 / max (s) | Replies |
  |---|---|---|---|---|
  | Today 1440×900 | 0.18 / 0.36 | 327 | 14,400 / 48,600 | 12 |
  | Prototype 1440×900 | 0.33 / 0.49 | 358 | 1,800 / 1,800 | 53 |
  | Today 480×300 | 0.15 / 0.31 | 390 | 1,800 / 21,600 | 41 |
  | Prototype 480×300 | 0.29 / 0.44 | 411 | 1,800 / 1,800 | 63 |

  - Fast scrubbing starves today's code even here.
  - In this regime the prototype adds about one pass of lag in LIVE. That is the expected cost of "one request in flight": the bound is ≈ pass in flight + one pass.
- **Slowed worker (the laptop regime, known-bad control):**
  - `patches/TEMP-DIAGNOSTIC-slow-worker-300ms.patch` adds an equal 300 ms busy-wait per pass in both copies. A pass then takes 379–447 ms against 67–83 ms frames, a ratio ≈ 5. The recon's laptop ratio was ≈ 16.
  - The patch was reverted after the runs.

  | Scenario | Today | Prototype |
  |---|---|---|
  | LIVE 60 s | 0 replies; lag 3.8 → 63.8 s (p50 34.5 s) | 169 replies; lag p50 0.63 s, p95 0.75 s, max 0.84 s |
  | Return from End | 0 replies; lag −12,587,075 to −12,587,045 s for all 30 s (stays at End, 145.7 d ahead) | converged in 330 ms; then p50 0.63 s, max 0.83 s |
  | Fast scrub | 0 replies; lag p50 108,000 s, max 217,800 s (60.5 h); catch-up after release 29.1 s | 26 replies; lag p50 7,200 s, max 10,800 s (6 steps); catch-up 0.58 s |

- **Single-pass times:** today 161–195 ms on the normal worker, 410–447 ms slowed; prototype 141–227 and 379–422 ms. Zeros in `singleJobMs` are a harness artifact: the key press and the timer start are separate page round trips, so a pass that finishes inside the round trip reads as 0. They are excluded.
- **Cost of the fix (measured, slowed regime):** frame p95 rises from 83 ms (today) to 200 ms (prototype). Each accepted reply is applied on the main thread, and today's frozen code skips that work because it accepts nothing. This is the cost the product always meant to pay; the laptop should confirm it at its own ratio [Likely].

### 1.4 The no-internal-state check, on an unmodified local build of origin/main (the live site is unreachable from the cloud)

- **What was run.** The Vite dev server of a clean e574724 checkout on :5173 (`git status` clean), using the real UI only (no hook): Display buttons and keys. This is a dev server, not the deployed bundle. The recon found the deployed bundle and the local build pixel-identical to 15 digits.
- **Deviation from the dispatch wording, stated plainly.** The check was not a single body's track against the kernel at 1 s/s:
  - At the page's only rate, a body moves about 3,600 km in 120 s. That is far under 1 px at any zoom where the camera does not follow that body.
  - A selected body is followed by the camera, so it stays centred whatever its epoch.
  - So the check was made where internal state would show: return to LIVE from the window end. The cloud's screen mask (green asteroid pixels, central sky, panels masked) is compared with two references drawn by the same page: "now" (fresh load in LIVE) and "End" (paused at End for 20 s). Frames were taken every 10 s for 120 s after N.
  - The kernel tie is indirect [Likely]. On the hook copies, built from the same rendering code, the positions epoch stayed within 0.36 s of the HUD in LIVE on this machine. The recon found the drawn body exactly on the kernel position (`dotToKernelKmMax` 0).
- **Results** (`data/nostate-*.json`, `shots/nostate-return-from-end.png`). J is the overlap (Jaccard) of the green-pixel masks:

  | Build | J(now, End) | First LIVE frame (~1 s after N): J vs now / J vs End | After 120 s: J vs now |
  |---|---|---|---|
  | Unmodified origin/main | 0.025 | 0.998 / 0.025 | 0.986 |
  | Today + slowed worker (control) | 0.637 | 1.000 / 0.637 | 1.000 |
  | Prototype + slowed worker | 0.024 | 0.025 / 0.649 | 0.984 (already 0.997 at 10 s) |

  - **Unmodified origin/main: PASS on this machine.** The cloud moves to End (J 0.025), then returns to "now" by the first LIVE frame and stays there for 120 s. The slow decay to 0.986 is real motion over about 2.5 minutes.
  - **The control fails the check, in a different place than expected.** The cloud never reached End: the 1 s/s LIVE backlog of about 345 queued passes had not drained in 20 s. Its End frame matches the unmodified build's "now" cloud (J 0.637) and not its End cloud (J 0.025). Its LIVE frames are pixel-identical to the load frame for 120 s. So the check separates a working build from a frozen one.
  - **Prototype + slowed worker:** reaches End, then returns to "now" by the 10 s frame. The measured lag converged in 330 ms (1.3).
  - J ≈ 0.64 against End in the first frames comes from date-dependent colours: the drawn positions are from End while the HUD date is "now" [Likely].
- **Verdict on the live freeze:** today's code freezes only when a pass is longer than a frame. This cloud machine is not in that regime, and the recon's laptop is [Certain for both machines as measured]. Whether the deployed site freezes for a given user depends on that ratio on their machine [Likely].

## 2. UI-R2, orbit line within 1 px of the true ellipse

### 2.1 Method

- **Source:** the recon's 12 bodies, 5 dates and 4 zooms (240 states, `recon/part-a-table.tsv` from `origin/s21-ui-recon`), Halley included.
- **True anomaly:** recomputed from the elements at the page's window start, 850,564,800 TDB s (read from the hook), plus day × 86,400 s. Each value is checked against the recon table to 0.1°. The first pass used the table's rounded 0.1° value; near a vertex the body-to-line distance is very sensitive to it (Phaethon day 0: 8,858 km against 2,798 km), so it was replaced.
- **Sag:** chord sag is measured in the orbital plane in Float64 (golden-section maximum per chord).
- **Pixels:** the camera sits at the recon's distance D straight above the body, with the orbit plane **face-on**. That orientation shows the whole sag, so these px are worst-case upper bounds.
  - Scale: 2·D·tan 22.5°/900 per CSS px, uniform in the plane.
  - The window is a circle of radius D·tan 22.5°·1440/900 around the body, densely sampled (4,001 points on the arc inside the window), plus 31 points and the maximum per chord.
  - The recon measured the product camera's real, oblique orientation, so its px are smaller. Phaethon day 137.5 at 0.01 AU: 878,731 km is 638 px face-on, against the recon's 281 px on screen.
- **Rules** (all but today's add one vertex exactly at the body):
  - even in true anomaly at N = 64/128/256/512, today's form;
  - even in E at N = 64/128/256/512, and at 1024/2048/4096/8192 plus the body vertex;
  - adaptive in E by a chord-sag bound of 1000, 100 or 30 km;
  - adaptive by a screen-space bound of 0.5 px at the current camera (sag ≤ 0.5 × km-per-px at the chord's distance from the camera).
- **Float32:** the body-to-line distance is also computed with vertices rounded to Float32 in metres, two ways. Heliocentric is today's storage (`asteroid-orbits.ts:56-73`, `asteroid-renderer.ts:485`). Anchor-relative is Float64 position minus body position, then Float32.
- **Outputs:** `sampling.tsv` (rule × body summary plus build time), `sampling-states.tsv` (all 3,840 rule × state rows), `frame-time.tsv`, `data/buildtime.tsv`, `data/apsis-check.tsv`, `data/hyperbolic.tsv`.

### 2.2 Results

**Today's rule** (N = 64, or 128 if curated or e ≥ 0.35; `asteroid-renderer.ts:525`, `asteroid-orbits.ts:20-21`):
- worst sag from 190,696 km (1998 MQ) to 1.19 × 10⁹ km (2017 UR52);
- at 0.001 AU, 600 to 2.6 × 10⁵ px in view;
- at 0.1 AU, 6 to 2,700 px (face-on).

| Rule | Passes ≤ 1 px at all 20 states (Float64, or Float32 anchor-relative) | Worst px, default focus / 0.001 AU | Vertices | Build time per orbit (this machine, median of 5) |
|---|---|---|---|---|
| even in ν, N = 64…512 | 0 of 12 | 10⁸–10¹⁰ / 10⁴–10⁵ | 65–513 | 5–45 µs (product `sampleOrbitEllipse` + packing) |
| even in E, N = 64…512 | 0 of 12 | 10⁷–10⁹ / 10³–10⁵ | 65–513 | 6–47 µs |
| E-1024 + body | 0 of 12 | 6.5 / 6.3 | 1,025 | 103–114 µs |
| E-2048 + body | 4 of 12 | 2.9 / 2.8 | 2,049 | 214–230 µs |
| E-4096 + body | 10 of 12 (fails Phaethon 1.07 px, Halley 1.21 px at default focus) | 1.21 / 1.06 | 4,097 | 421–459 µs |
| **E-8192 + body** | **12 of 12** | **0.76 / 0.60** | 8,193 | **851–965 µs** |
| adaptive 1000 km | 4 of 12 | 3.7 / 2.9 | 1,025–9,881 | 0.35–3.6 ms |
| adaptive 100 km | 11 of 12 (fails Phaethon 1.07 px) | 1.07 / 0.44 | 4,097–30,341 | 1.4–11 ms |
| adaptive 30 km | 12 of 12 | 0.47 / 0.19 | 6,549–54,649 | 2.3–20.7 ms |
| **adaptive 0.5 px (screen-space)** | **12 of 12** | **0.65 / 0.56** | **129–196** | **46–72 µs** (rebuilt on each camera change) |

- **Float32 dominates at close zoom whatever the rule.**
  - With today's heliocentric Float32 vertices, even a vertex exactly at the body leaves it 34.5 px (Eros) to 44,600 px (Halley) off the line at default focus. The rounding step at 1 AU is 8 to 16 km; at default focus one px is about 0.005 km.
  - With anchor-relative storage the error vanishes: ≤ 5 × 10⁻⁴ px.
  - So **anchor-relative storage is part of every passing rule** [Certain, by arithmetic and the table].
  - The product already places the line at −anchor in Float64 (`asteroid-renderer.ts:485`), so only the vertex packing has to change.
- **Frame time** (`frame-time.tsv`; **software-rendered, SwiftShader**, three r128 `LineSegments` as in the product, 1440×900, two runs each):
  - Any one orbit, up to 109,298 vertices: one vsync interval, 16.7 ms.
  - 50 orbits:

    | Rule | Vertices drawn | Frame time |
    |---|---|---|
    | Today (N = 128) | 12,800 | 16.7 ms |
    | Screen-space 0.5 px | 19,700 | 16.7 ms |
    | E-4096 + body | 409,700 | 66.6 ms |
    | 8,193 points per orbit (E-8192 + body; typical adaptive 30 km) | 819,200 | 100 ms |
    | Adaptive 30 km, worst body (2017 UR52) | 5,464,900 | 383 ms |

  - `renderer.render` + `gl.finish` timings came back at 0.1–0.5 ms in every case. In Chromium `finish` does not wait for the GPU process here, so those numbers are not used.
- **Hyperbolic and near-parabolic rows:**
  - **2015 D1** (e = 1.0035, the catalog's only e ≥ 1 body) gets **no line today**. The elliptic code rejects it (`keplerian.ts:61-62`), and the runtime filters it out (`slice9-runtime-asteroids.ts:80-90`). The closed-form sag identity in §4 holds for any conic, so the adaptive rule carries over with bisection in true anomaly and a cut at r ≤ 50 AU (its current r is 36.5 AU): 855 / 2,713 / 5,001 vertices for 1000 / 100 / 30 km. Even-in-E rules do not apply (E is undefined for e ≥ 1). No px rows exist, because the recon has no drawn states for it.
  - **Near-parabolic, measured:** 2017 UR52 (e = 0.9964), 2024 G8 (0.9917), 1P/Halley (0.9679). They are rows in `sampling.tsv`; E-8192 + body passes all three on the measured dates.

### 2.3 Recommendation

- **My position.** The simplest rule that meets ≤ 1 px at every measured state:
  - 8,192 chords even in eccentric anomaly;
  - one extra vertex at the body's current position;
  - vertices packed relative to the body (Float64 subtract, then Float32).

  It is a closed form with a fixed count: no camera input and no adaptivity. It builds in about 0.9 ms and is rebuilt (or has its body vertex moved) when the positions update.
- **Where it fails:**
  1. **Eccentric bodies near an apsis** [Certain, measured on synthetic apsis states, `data/apsis-check.tsv`].
     - Near the body, every chord must be shorter than about R/360, where R is the local radius of curvature. That holds at any zoom: the window and the px scale both grow with D.
     - At an apsis R = p and the E-step chord is a·√(1−e²)·2π/N, so N ≥ 720π/√(1−e²).
     - That gives 9,005 for Halley, 17,582 for 2024 G8 and 26,779 for 2017 UR52.
     - At N = 8,192 and default focus: 1.10 px (Halley), 2.15 px (2024 G8), 3.27 px (2017 UR52). 37 catalog bodies have 0.961 < e < 1.
     - The fix within the same family: N = max(8192, ⌈1440π/√(1−e²)⌉). That keeps a 0.5 px margin, but it is not measured here.
  2. **Cost when many lines are drawn.** At 8,193 vertices per orbit, 50 orbits cost about 100 ms per frame (software). Use the rule for the selected body's line only; keep the catalog batch coarse, or fade it at close zoom.
  3. **Float32 heliocentric storage** defeats it, as it does every rule (above).
- **Strongest counterargument: ship the screen-space rule instead.**
  - It meets the bound everywhere measured with 129–196 vertices, builds in 46–72 µs, costs nothing to draw 50 times, and holds by construction for any e and any curvature.
  - Its catch is the rebuild trigger: it must rebuild on every camera change (zoom, pan, focus transition) and on every positions update. A missed trigger means a visibly wrong line, which is the kind of stale-state bug UI-R1 is about.
- **Conclusion.**
  - Ship E-8192 + body + anchor-relative for the selected line now. It is the smallest change to today's code path: `sampleOrbitEllipse` in E with a bigger N.
  - Add the e-dependent N, or move to the screen-space rule, before any of the 37 bodies with e > 0.961 can be selected at close zoom.
  - Probability the fixed rule is good enough for the laptop as it stands: about 0.8 [Speculative]. The main risk is the frame cost if several such lines are drawn at once.

## 3. Selected-body mark (minimum on-screen size)

- **Prototype** (`patches/selected-mark.patch` against e574724; `tsc --noEmit` clean on the throwaway copy):
  - `SELECTED_ASTEROID_MIN_DIAMETER_PX = 10`.
  - `minimumMarkRadiusM(distanceM, viewportHeightPx, fovRad, minDiameterPx) = distanceM · tan(minDiameterPx · fovRad / (2 · viewportHeightPx))`. This is the inverse of `computeApparentDiameterPx` (`asteroid-renderer.ts:66`).
  - A selected body whose true apparent diameter is below the minimum is drawn by the focused mesh at max(true radius, minimum radius) instead of the instanced cells. Today that path uses `asteroid-cell-renderer.ts:263` and `asteroid-renderer.ts:438`, which give a sub-pixel true-size sphere.
  - The orbit fade still uses the true diameter.
- **Screenshots:** `shots/mark/`, 32 PNGs, 1.1 MB.
  - Bennu at recon day 0 (Home); camera at default focus (5,161 m), 0.001, 0.01 and 0.1 AU; minimum 0 (today), 6, 10 and 14 px; orbit line on and off.
  - DPR 2, the recon's 480×480 CSS clip.
  - The screenshot-only overrides (`__asterDiagMarkPx`, `__asterDiagHideOrbit`) live in the throwaway copy only.
- **What the screenshots show:**

  | Zoom | Bennu's true diameter | Today | With the floor |
  |---|---|---|---|
  | Default focus | 71.6 px | drawn as a mesh; the floor is inactive | same; the orbit line is 58% faded (fade 32 → 100 px, `asteroid-renderer.ts:459-466`) |
  | 0.001 AU | 0.0025 px | nothing visible at the body | visible |
  | 0.01 AU | 0.00025 px | nothing visible at the body | visible |
  | 0.1 AU | 0.000025 px | nothing visible at the body | visible |

  - The marks sit off today's line by the Part A offset: 28,112 km at day 0, which is ≈ 204, 20 and 2 px at the three zooms.
  - **The floor makes the line defect more visible, so it should ship together with the UI-R2 line fix** [Likely].
- **Size:**
  - 6 px sits close to the existing 8 px marker floor (`halos.ts:9`) and the 2.5 px point floor (`asteroid-points-shader.ts:43`).
  - 14 px starts to read as a resolved body.
  - 10 px is distinct from both floors and reads as "selected" [Speculative: a visual judgement from these PNGs].
- **Not-to-scale label.**
  - `DESIGN_RECOMMENDATIONS.md` is not in the repository, its history or any fetched branch [Certain]. `src/v2/SLICE_20_FOUNDING.md:574` already records its absence, and `tools/audit/sanity-69472a3/s19-5-runs/close-REPORT.md:15` notes no `claude/DESIGN_RECOMMENDATIONS.md` exists. The text below is therefore written from the honesty components that exist:
    - `honestyChips` (data-testid `scale-frame-chips`), `src/v2/app/solar-system/runtime.ts:1011-1012`. Its "Markers" line is at `runtime.ts:1030`, and the INV-026 rule that every number in it is the live constant is at `runtime.ts:1002-1010`.
    - `focusReadoutLine` (data-testid `focus-readout-line`), `runtime.ts:978-980`; its text is set at `runtime.ts:1885-1886`.
    - `EvidenceBadge`, `src/v2/app/design/components/EvidenceBadge.ts:15`, and `StatusBadge`, `src/v2/app/design/components/StatusBadge.ts:28`. These are badge components with an `observed` tone, available if the label should be a chip.
    - The marker floors `HALO_INVISIBLE_MIN_DIAMETER_PX` and `DEFAULT_MIN_HALO_DIAMETER_PX` (`src/v2/render/halos.ts:8-9`) and `ASTEROID_POINTS_MIN_SIZE_PX` (`src/v2/render/asteroid-points-shader.ts:43`).
  - **Proposed text** (all numbers are live constants or live values):
    - **Scale chip, "Markers" line:** `Markers — bodies smaller than 4 px on screen get a marker floored at 8 px (Saturn moons use a scaled floor); far-field asteroid points floor at 2.5 px; the selected asteroid is drawn at least 10 px across — markers are visibility aids, not sizes`. This adds only the clause "the selected asteroid is drawn at least ${SELECTED_ASTEROID_MIN_DIAMETER_PX} px across".
    - **Focus readout, only while the floor is active:** `Focus 101955 Bennu · camera 0.001 AU · shown 10 px, not to scale (true size 0.0025 px)`.

## 4. Re-derivation of the recon's Part A worst offsets (a different code path)

- **Exact identity.** For a chord between true anomalies ν_m ± Δ/2 on r = p/(1 + e cos ν):

  1/r_conic − 1/r_chord-line = (1/p)·(1 − cos(ν − ν_m)/cos(Δ/2))

  This is independent of e. Hence the perpendicular distance is

  h(ν) = (d/p)·r(ν)·(cos(ν − ν_m)/cos(Δ/2) − 1), with d = r₀r₁ sin Δ/|P₁ − P₀| (the chord line's distance from the Sun).
- **Route:** Python (`scripts/rederive.py`), closed form at each chord midpoint, maximised on a grid. It shares no code with the recon's JavaScript search.
- **Results** (`data/rederive.tsv`):

  | Body | N | Analytic worst sag | Recon measured | Difference | Leading order a(1+e)π²/(2N²(1−e)) |
  |---|---|---|---|---|---|
  | 101955 Bennu | 64 | 306,396 km | 306,400 km | −0.0013% | +0.12% |
  | 3200 Phaethon | 128 | 955,787 km | 955,787 km | −0.00004% | +2.7% |
  | 1P/Halley | 128 | 39,026,078 km | 39,026,052 km | +0.00007% | **+27%** |

- **Agreement:** well within 5%, so neither side is wrong [Certain].
- **Why the leading-order formula fails for Halley:** it assumes the worst chord is perpendicular to the radius. On even-in-ν spacing near Halley's aphelion, the radius changes about 3.6% across one chord, so the chord is tilted and d/r = 0.80. The exact form carries that tilt.
- **Worst chord:** in all three, it is the one ending at aphelion (ν_m = 177.19° or 178.59°), as in the recon (177–183°).

## Two routes (tripwire b)

| Quantity | Route 1 | Route 2 | Agreement |
|---|---|---|---|
| Worst sag | this run's sampling (JS, golden section) and the Python closed form | recon | 0.002% |
| Body-to-line km (60 states, today's rule, exact ν) | this run, in-plane Float64 | recon (3D, Float32 vertices) | median 0.0013%, max 0.21% |
| Build-time builder vertices vs the product's `sampleOrbitEllipse` (nu-64) | this bench | product | identical after Float32 (max difference 0 m) |

- The max 0.21% is Phaethon day 0: 5.8 km of 2,798 km, which is 0.004 px at 0.01 AU. It is explained by the recon's Float32 vertices.
- The px columns are **not** a route pair: face-on worst case here against the product's oblique camera in the recon. They differ by design (factor ≈ 2.3 for Phaethon day 137.5).

## What would change these conclusions

- **UI-R1:**
  - If the laptop's pass time drops below one frame (16.7 ms at 60 Hz), today's code stops freezing in LIVE. Fast scrubbing would still starve. The ruled fix stays correct either way, and costs about one pass of LIVE lag.
  - A main-thread apply cost per reply above about 20 ms on the laptop would make "one reply per pass" visibly janky; that would argue for throttling replies to the frame rate.
- **UI-R2:**
  - The px results assume a face-on view. A camera model that matches the product exactly would lower every px figure, not raise it.
  - If the product cannot store line vertices relative to the body, no measured rule meets ≤ 1 px at default focus.
  - If many lines (≥ 50) must be drawn at once, E-8192 is too heavy and the screen-space rule wins.
- **Mark:** if the design document turns up, its §3 wording supersedes the proposal above.

## Anything surprising

- **On this cloud machine today's code does not freeze in LIVE**, because the software renderer makes frames as slow as worker passes. The freeze needed an emulated slow worker to reproduce. A machine with a fast GPU and a slow CPU is the worst case.
- **The known-bad control showed a second failure.** In the slow regime the End request queued behind a 1 s/s backlog of LIVE requests and was never served in 20 s, so the cloud never left its load-time positions. The recon's 8.8 s backlog drain is the same effect.
- **Float32 heliocentric vertices alone put the body 35 to 44,600 px off its own line at default focus**, even with a perfect sampling rule.
- **A fixed-N rule's requirement near the body does not depend on zoom** (chord ≤ R/360). Only eccentricity, through the local curvature, sets the N needed.

## Files

| Path | What |
|---|---|
| `REPORT.md` | this report |
| `sampling.tsv` | rule × body: worst sag (km), worst px per zoom (face-on), body-to-line px (Float64, Float32 heliocentric, Float32 anchor-relative), pass flags, build µs; plus the 2015 D1 hyperbolic rows |
| `sampling-states.tsv` | all 3,840 rule × state rows, with the true anomaly used |
| `live-lag.tsv` | UI-R1 lag distributions: 6 runs × 3 scenarios |
| `frame-time.tsv` | 1 and 50 orbits, software-rendered |
| `patches/ui-r1.patch`, `patches/selected-mark.patch` | the prototypes, against e574724 |
| `patches/TEMP-DIAGNOSTIC-slow-worker-300ms.patch` | the emulation used for the known-bad regime (never to ship) |
| `shots/mark/*.png` | 32 selected-body screenshots |
| `shots/nostate-return-from-end.png` | the screen check, 3 builds × 5 moments |
| `data/` | raw JSON and TSV behind every number above; the UI-R1 test (`ui-r1.test.mjs.txt`) and its run record |
| `scripts/` | every script used; JavaScript stored as `.txt` |

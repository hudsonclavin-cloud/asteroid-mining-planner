# S21 UI recon, 2026-12-18: what the 3D solar-system page actually draws

Dispatch: `S21_UI_RECON_2026-12-18` (COPY-VERSION S21-UI-RECON-2026-12-18-A, Reviewed by Nova: 2026-12-18). Read-only: no tracked file outside `tools/slice21-research/ui-recon-1218/` was changed, nothing was pushed, nothing was fixed.

## Status

1. **Part A, measured:** the selected body is 2,798 km to 36 million km away from its own orbit line (up to 281 px for a near-Earth orbit at camera 0.01 AU, 670 px for Halley at 0.1 AU) because the line is a 64- or 128-sided polygon. The body itself is exactly on the true ellipse. Two routes agree to 0.08 px on 99 samples; the live site gives the same pixels as the local build.
2. **Part A, measured and new:** at 180 of 240 measured states the selected body has no visible mark at all. It is drawn as a true-size sphere with no minimum pixel size, so "the dot" Hudson compares with the line is not the selected body. I need his steps to know which mark he reads (question at the end of Part A).
3. **Part B, measured:** no control hides the other bodies and no "show only selected" state exists. With the whole orbit in view, 1,678 to 5,208 other dots sit within 100 px of the selected body. Mock screenshots of hide, dim and keep-near are in `shots/part-b/`.
4. **Part C, measured:** the spread is real. Drawn positions match Aster's kernel to Float32 rounding for 41,905 of 41,906 bodies; 59 % of the catalog is beyond 1.5 AU today. The one exception is a hyperbolic comet drawn at a fixed point 36 AU out.
5. **Surprise, measured on the throwaway copy:** while the clock shows LIVE, the asteroid positions never update (0 worker replies accepted in 15 s), and after 30 s of LIVE a time jump takes 8.8 s to reach the cloud. Parts D and E carry the rest. V2 and V4 reproduce; V1 is likely explained.

## Run facts

| Item | Value |
|---|---|
| Commit measured | `7555268` (`origin/main`), worktree `C:\Users\hudso\aster-ui-recon`, branch `s21-ui-recon` |
| Host | HUD, Windows 11 Home |
| Node | v26.7.0 |
| Chrome | 159.0.8154.59 (installed Chrome, `channel: 'chrome'`, headed, GPU on) |
| WebGL renderer | ANGLE (Intel, Intel(R) Arc(TM) 140T GPU (16GB) (0x00007D51) Direct3D11 vs_5_0 ps_5_0, D3D11), WebGL 2.0 |
| Playwright | 1.66.1, installed in `%TEMP%\aster-ui-recon-pw`, not in the repository |
| Viewport | 1440 x 900 CSS px, device scale factor 2 (all pixel figures below are CSS px) |
| Dev server | `node node_modules/vite/bin/vite.js --port 5173 --strictPort` (what `npm run dev` runs), started directly so its PID could be recorded |
| Live bundle checked | `/asteroid-mining-planner/assets/solarSystemV2-Bkw0_80l.js` |
| `npm run verify` | not run, as instructed |

Labels used below: **measured** (a number from this run), **likely** (inferred from measured facts and the code, not separately tested), **speculative** (a guess).

## The harness

Two routes, built once.

- **Scene route.** The page exposes no handle, so the worktree was copied to `%TEMP%\aster-ui-recon-throwaway` and patched there by `harness/make-throwaway.cjs` (three edits, each marked `// TEMP DIAGNOSTIC`): a read-only handle on the scene in `runtime.ts`, and two switches in `asteroid-renderer.ts` that do nothing unless the harness sets a global (the known-bad shift and the Part B mocks). That copy was served on port 5174. It was never committed.
- **Pixel route.** Screenshots of the unmodified build on port 5173 at device scale factor 2. A 480 x 480 px window around the canvas centre is searched for thin bright pixels, a straight line is fitted to them (RANSAC, then least squares), and the distance from the canvas centre to that line is reported.

Both builds were driven by the same inputs: the store's `selectBody` and `requestFocus` (what a catalog row click calls), `Home` / `End` / arrow `keydown` events, and wheel events.

Controls, all **measured**:

| Control | Result |
|---|---|
| Hooked copy against unmodified build, pixel route, 99 samples | 0.00 px difference on every sample: the hook changes no drawing |
| Scene route against pixel route, same frames, 99 samples | median 0.003 px, 95th percentile 0.04 px, worst 0.08 px. No sample over the 2 px / 1 % tripwire |
| Known-bad (table below) | both routes report the applied shift to 0.14 px (0.07 %) |
| Known-good | **not available as specified.** The page draws no planet orbit lines: the only line objects in `src/v2` are the two asteroid ones (`src/v2/render/asteroid-orbits.ts:98` and `:135`). Substitute: the body's drawn position against the kernel's own position for the same epoch is 0 km in all 240 states |
| Live site against local build, real UI only (search box, row click, Display buttons, keys, wheel), 4 states | identical to every printed digit (`part-a-live-ui-check.json`, `part-a-local-ui-check.json`) |

Known-bad control: Bennu, camera 52 km, the selected body's drawn position shifted along the camera's right axis in the throwaway copy.

<!--TABLE:knownBad-->
| Shift applied (km) | Expected (px) | Scene route (px) | Pixel route (px) | Routes differ (px) |
|---|---|---|---|---|
| 0 | 0.00 | 0.00 | 0.00 | 0.00 |
| 5 | 105.25 | 105.25 | 105.33 | 0.08 |
| 10 | 210.49 | 210.49 | 210.63 | 0.14 |
| -10 | -210.49 | -210.49 | -210.62 | 0.13 |
<!--/TABLE:knownBad-->

The pixel route found the body here by its colour (the selected body is a lit blue or orange sphere; catalog points are green).

Outcomes are kept apart. Over the 240 states (12 bodies, 5 dates, 4 zooms), none was "still loading" and none was "no line drawn":

| Zoom | Body drawn, line outside the view | Line drawn, body sub-pixel | Neither visible |
|---|---|---|---|
| Default focus (camera 5 km to 520 km) | 60 | 0 | 0 |
| Camera 0.001 AU | 0 | 36 | 24 |
| Camera 0.01 AU | 0 | 55 | 5 |
| Camera 0.1 AU | 0 | 60 | 0 |

At default focus the harness flagged 11 states as "both visible", but in each the nearest part of the line is 627 px or more from the body, which is outside or at the edge of the 1440 x 900 view, so I count them with "line outside the view". There is no state among the 240 in which a visible body and its line are close enough to compare by eye.

## Part A: the selected asteroid is not on its orbit line

**Verdict: measured. The body is on its true ellipse; the drawn line is not. The line is a polygon whose straight sides cut inside the ellipse by up to hundreds of thousands of km for ordinary near-Earth orbits and by millions of km for eccentric ones.**

### The three measurements

Twelve bodies, five dates across the 150-day scrub window (day 0, 1.25, 13.75, 137.5, 150), four zooms (the default focus distance, and camera distances of 0.001, 0.01 and 0.1 AU). All dates were measured with the clock paused and the propagation worker caught up (lag 0 s in all 240 states). Full rows: `part-a-table.tsv`; per-body digest: `part-a-summary.json`.

1. **Body to analytic ellipse.** 0 km against the kernel's own position for the drawn epoch, in all 240 states (**measured**). Against a 65,536-point sampling of the kernel's ellipse the distance is 0.1 to 0.9 km for the inner bodies, which is the spacing of that sampling, not an offset.
2. **Body to drawn polyline.** In the table: the range over the five dates in km, and the range in px at each zoomed-out level.
3. **Drawn polyline to analytic ellipse.** "Worst sag" in the table: the largest distance from any point of the true ellipse to the polygon.

<!--TABLE:partA-->
| Body | a (AU) | e | Chords N | Worst sag, line to ellipse (km) | a(1-cos(pi/N)) (km) | Body to its line, 5 dates (km) | px at 0.001 AU | px at 0.01 AU | px at 0.1 AU | Body to kernel position (km) |
|---|---|---|---|---|---|---|---|---|---|---|
| 101955 (Bennu) | 1.126 | 0.204 | 64 | 306,400 | 202,899 | 28,112 to 266,177 | 125 to 2,460 | 11 to 129 | 1 to 11 | 0 |
| 99942 (Apophis) | 0.922 | 0.191 | 64 | 244,538 | 166,208 | 10,819 to 241,603 | 76 to 671 | 8 to 150 | 1 to 16 | 0 |
| 2020 FK3 (2020 FK3) | 1.922 | 0.504 | 128 | 262,366 | 86,582 | 38,883 to 233,254 | 174 to 539 | 21 to 113 | 2 to 13 | 0 |
| 2015 A3 (high inclination (i=172.5 deg)) | 7.447 | 0.844 | 128 | 3,923,683 | 335,513 | 430,548 to 3,276,411 | 710 to 2,420 | 241 to 753 | 29 to 221 | 0 |
| 2017 UR52 (high eccentricity (e=0.996), a=353 AU) | 353.304 | 0.996 | 128 | 1,188,839,374 | 15,918,502 | 1,840,757 to 2,213,892 | 1,708 to 1,980 | 592 to 612 | 130 to 159 | 0 |
| 163693 (Atira) | 0.741 | 0.322 | 64 | 259,919 | 133,519 | 30,702 to 138,962 | 179 to 1,848 | 15 to 73 | 2 to 7 | 0 |
| 2024 G8 (large semi-major axis (a=141 AU)) | 141.044 | 0.992 | 128 | 472,108,624 | 6,354,868 | 395,507 to 604,841 | 1,934 to 2,075 | 297 to 465 | 28 to 43 | 0 |
| 100926 (V1 body (1998 MQ)) | 1.783 | 0.408 | 128 | 190,696 | 80,321 | 27,460 to 82,014 | 194 to 712 | 20 to 50 | 2 to 5 | 0 |
| 433 (Eros) | 1.458 | 0.223 | 64 | 413,038 | 262,772 | 20,417 to 410,990 | 143 to 2,762 | 15 to 231 | 1 to 18 | 0 |
| 3200 (Phaethon (e=0.89)) | 1.271 | 0.890 | 128 | 955,787 | 57,287 | 2,798 to 878,731 | 19 to 800 | 2 to 281 | 0 to 41 | 0 |
| 1P (comet 1P/Halley) | 17.929 | 0.968 | 128 | 39,026,052 | 807,794 | 33,967,648 to 36,209,669 | 101,245 to 108,305 | 5,060 to 5,755 | 654 to 670 | 0 |
| 1036 (Ganymed (largest NEA)) | 2.664 | 0.533 | 128 | 393,991 | 120,040 | 188,924 to 302,395 | 1,271 to 2,085 | 138 to 223 | 13 to 22 | 0 |
<!--/TABLE:partA-->

How to read the px columns: at camera 0.001 AU one px is 138 km, at 0.01 AU 1,378 km, at 0.1 AU 13,775 km. A range starting near 0 means the body happened to be near a polygon corner on one of the five dates.

Annotated worst cases (unmodified build, stars and labels on, as shipped):

- `shots/A1-eros-day13.75-0.01au.png`: 433 Eros, 231 px = 410,990 km.
- `shots/A2-phaethon-day137.5-0.01au.png`: 3200 Phaethon, 281 px = 878,731 km.
- `shots/A3-bennu-day150-0.001au.png`: Bennu, 213 px = 74,836 km.
- `shots/A4-2015A3-day0-0.1au.png`: 2015 A3, 221 px = 3,276,411 km.

### Ranked causes

**1. H1, chord sag: confirmed, and it is the whole of the measured offset (measured).**

- The line is built from `sampleOrbitEllipse(elements, N)` with N = 128 if the body is flagged curated or e >= 0.35, otherwise 64 (`src/v2/render/asteroid-orbits.ts:20-21`, `:38-42`; the focused line reuses the same samples, `:109-121`, and the fallback for bodies without a batch line uses the same rule, `src/v2/render/asteroid-renderer.ts:524-536`). No body in the catalog is flagged curated (0 of 41,906), so 13,800 bodies get 64 sides and 28,105 get 128.
- The samples are evenly spaced in true anomaly (`src/v2/core/propagators/keplerian.ts:176-177`).
- Decisive test: measurement 2 equals the local sag of the polygon at the body's position, and measurement 1 is zero. Nothing is left over for another cause.
- The dispatch's formula a(1 - cos(pi/N)) is the circular case. It under-predicts: measured worst sag is 1.5 times the formula for Bennu and Apophis, 17 times for Phaethon, 48 times for 1P/Halley and 75 times for 2017 UR52. The dispatch expected the worst near perihelion; it is the opposite. Even spacing in true anomaly puts the longest sides at aphelion, and the worst sag is at true anomaly 177 to 183 degrees for all twelve bodies.
- Across the catalog the circular formula alone gives a median of 105,380 km and a 95th percentile of 271,884 km (**measured** from the elements; real sags are larger).
- Bennu has 64 sides although the dispatch names it first: one side near its position is 19.3 million km long.

**2. New, not in the dispatch's list: the selected body is not drawn as a visible mark at most zooms (measured).**

- A selected body is taken out of the point cloud and drawn as a sphere of its estimated true radius: an instanced sphere below 32 px, a dedicated mesh above (`src/v2/render/asteroid-renderer.ts:88-102`, `:415-441`; scale set to the radius at `src/v2/render/asteroid-cell-renderer.ts:263` and `asteroid-renderer.ts:438`). Neither has a minimum size on screen.
- At the default focus distance the sphere is 7 to 115 px wide. At camera 0.001 AU it is 0.003 px for Bennu and 0.4 px for Ganymed, the largest body in the catalog. In 180 of the 240 states it is under 1 px, and the pixel route finds nothing at the centre.
- What remains at the body's position is the label pill, and its centre sits about 30 to 40 px to the right of the body (**likely**: read off two screenshots, not measured across bodies).
- So at the zooms where the orbit line is visible, the eye has the line, the label, and thousands of other green dots, but no dot for the selected body.

**3. H4, Float32 precision: real, and four to five orders of magnitude smaller than H1 (measured).**

- Line vertices are heliocentric metres rounded to Float32 (`asteroid-orbits.ts:118-120`), then moved by `line.position = -anchor` (`asteroid-renderer.ts:485`), so the subtraction of two numbers near 1.5e11 happens in the GPU's Float32.
- Decisive test: 24 small camera drags at camera 0.001 AU. The drawn line stayed within 0.14 px (about 20 km) of the Float64 prediction, and a Float32 emulation of the vertex shader predicts the same 0.14 px.

<!--TABLE:partAFloat-->
| Body | Float32 step at the body (km) | Worst vertex rounding (km) | Worst sag (km) | Sag / rounding |
|---|---|---|---|---|
| 101955 | 16.4 | 8.5 | 306,400 | 36,232 |
| 99942 | 16.4 | 6.6 | 244,538 | 36,897 |
| 2020 FK3 | 32.8 | 16.4 | 262,366 | 15,965 |
| 2015 A3 | 131.1 | 84.4 | 3,923,683 | 46,470 |
| 2017 UR52 | 262.1 | 4551.9 | 1,188,839,374 | 261,175 |
| 163693 | 16.4 | 5.1 | 259,919 | 50,506 |
| 2024 G8 | 131.1 | 756.5 | 472,108,624 | 624,049 |
| 100926 | 16.4 | 15.8 | 190,696 | 12,066 |
| 433 | 16.4 | 9.3 | 413,038 | 44,267 |
| 3200 | 32.8 | 11.3 | 955,787 | 84,289 |
| 1P | 524.3 | 122.4 | 39,026,052 | 318,815 |
| 1036 | 65.5 | 30.9 | 393,991 | 12,735 |
<!--/TABLE:partAFloat-->

- It would show as jitter only below a camera distance of roughly 20,000 km with the line passing through the view, a state none of the 240 reached because the sag keeps the line away. If H1 is fixed, H4 becomes the next visible error at close zoom (**likely**).

**4. H3, time mismatch: refuted as a cause of the offset; a separate defect was found (measured).**

- The line is built once from the elements and never rebuilt for a date (`asteroid-renderer.ts:469-482`), and a two-body position lies on that ellipse at every time, so a stale time moves the body along its line, never off it. With the clock paused the offset stayed at the H1 value, as the dispatch's test requires.
- The separate defect is in "Anything surprising".

**5. H2, frame or plane mismatch: refuted (measured).** The line and the position use the same rotation, `rotatePerifocalPositionToCanonicalFrame` (`keplerian.ts:137-161`, called at `:184` and `:240`). A 23.4 degree mismatch would give offsets of the order of 0.4 a; the body-to-ellipse distance is 0.

**6. H5, sprite placement: refuted for the selected body (measured).** It is a sphere, not a sprite. The known-bad control puts its centroid within 0.14 px of its position. The offset is constant in km across zooms, not constant in px.

**7. H6, focus target: refuted at rest, confirmed during the transition (measured).** At rest the camera's target is the body: the body projects to the canvas centre within 1e-13 px and its distance from the anchor is 0 m in all 240 states. During the 650 ms focus transition see V4 below.

### Parked issues

- **V4, `camera.far` clipping during the focus transition: reproduced (measured).** On selecting Bennu from the default view, the camera distance snaps to 5.2 km at once, so the far plane becomes 500,000 km (`src/v2/app/solar-system/runtime.ts:1773`), while the anchor slides from the Sun over 650 ms. The target was beyond the far plane in 36 of 54 sampled frames, until 660 ms; between 27 and 47 catalog points were inside the depth range.
- **V2, the cloud vanishes at high zoom-in: reproduced, cause measured.** Same line of code: far = 10 x camera distance, with a floor of 500,000 km. With Bennu selected:

<!--TABLE:zoomSweep-->
| Camera distance (km) | Far plane (km) | Catalog points between near and far | Of those, inside the view |
|---|---|---|---|
| 5 | 500,000 | 43 of 41,905 | 0 |
| 1,000 | 500,000 | 43 of 41,905 | 0 |
| 10,000 | 500,000 | 42 of 41,905 | 0 |
| 100,000 | 1,000,000 | 82 of 41,905 | 0 |
| 1,000,000 | 10,000,000 | 602 of 41,905 | 0 |
| 10,000,000 | 100,000,000 | 4,921 of 41,905 | 81 |
| 52,000,000 | 520,000,000 | 12,267 of 41,905 | 754 |
| 150,000,000 | 1,500,000,000 | 20,465 of 41,905 | 3,848 |
| 450,000,000 | 4,500,000,000 | 39,311 of 41,905 | 16,622 |
<!--/TABLE:zoomSweep-->

  Nothing tells the user the other bodies are clipped. Screenshots: `shots/controls/sweep-*.png`.
- **V1, straight green line on Bennu / 100926: likely explained, not reproduced as a picture.** The selected orbit is drawn as straight sides up to millions of km long that do not pass through the body, so at close zoom any side that crosses the view is a straight green line unconnected to the body (`shots/explore/local-Bennu-zoom7.png` shows the corners). I did not find the exact view in the STATUS entry, which gives no steps.

### Question for Hudson (tripwire d, in part)

The offset reproduces in km and in px against the body's true position. What does not reproduce is "a dot that is off the line": at every zoom where the line is on screen, the selected body has no dot. Tried: 12 bodies (list in `part-a-bodies.json`), days 0, 1.25, 13.75, 137.5 and 150 of the window, camera distances of 5 to 520 km, 0.001, 0.01 and 0.1 AU, window 1440 x 900. Which mark do you read as the asteroid after clicking: the label pill, the large sphere right after the click, or a nearby green dot? And at roughly what "camera" reading in the HUD?

### View, labelled as a view

Three separate things would each change what Hudson sees, and they belong to different owners: the polygon (a line that passes through the body needs either many more sides, sides spaced by time or eccentric anomaly, or the body's own position inserted as a vertex each frame); a visible marker for the selected body; and camera-relative line vertices for close zoom. I did not prototype any of them.

## Part B: the other asteroids cloud the view when one is selected

**Verdict: measured. Selecting a body changes nothing about the other 41,905: same colour, size and opacity, and no control can hide them. They disappear only by accident, when the far clip plane cuts them off at close zoom.**

### 1. What happens today

| Fact | Value | Where |
|---|---|---|
| Points submitted with a body selected | 41,905 (every body except the selected one, which leaves the point layer) | `src/v2/render/asteroid-renderer.ts:404-428` |
| What selection changes for the others | nothing: the point branch has no test on the selection | `asteroid-renderer.ts:415-428` |
| Colour | the screening colour: a green ramp from `0x00ff80` to `0x18a060` for low departure C3, `0x4080c0` for high C3, magenta and red for failures. Today 41,422 points are on the green ramp, 483 are blue and 1 is red | `src/v2/render/asteroid-screening-color.ts:21-59`, `src/v2/render/asteroid-points-shader.ts:144-152` |
| Size | 2.5 to 12 CSS px: `clamp(aSize x 1.5e12 / depth, 2.5, 12)`, with `aSize = max(1, log10(radius_m + 10))` | `asteroid-points-shader.ts:40`, `:43`, `:47`, `:66-69`; `asteroid-renderer.ts:424` |
| Opacity and blending | 0.4 at the centre with a soft falloff, additive, so overlapping dots add up to brighter green | `asteroid-points-shader.ts:39`, `:87-93`, `:167` |
| Selected body's orbit line | its screening colour at opacity 0.75, 1 device px wide (this GPU reports a line width range of 1 to 1) | `src/v2/render/asteroid-orbits.ts:19`, `:127-135` |
| Other orbit lines | two only (433 Eros and 1036 Ganymed, the bodies brighter than H 10.98), grey at opacity 0.18, always on | `asteroid-orbits.ts:17-18`, `src/v2/core/constants/asteroids.ts:13`, `:106-110` |
| Display controls | Starfield on/off and brightness; Labels on/off; "Hide near-zero-C3 windows", which changes catalog rows only | `src/v2/app/catalog-list/panel.ts:723`, `:740`, `:769-776` |
| Class filter and search box | filter the list only. The scene listens to three store signals: labels, starfield, focus requests | `panel.ts:668`; `src/v2/app/solar-system/runtime.ts:896`, `:1225`, `:1934` |
| "Show only selected" | does not exist anywhere in `src/v2` | no such signal in `src/v2/app/ui-store/store.ts:49-61` |

### 2. How bad it is

Six selected bodies, clock paused at day 0, three zooms: the default focus distance, camera 0.1 AU, and a "whole orbit" distance of five semi-major axes. Scene route; **measured**.

<!--TABLE:partB-->
| Selected body | Zoom | Camera | Others between near and far | Others on screen | Others within 100 px | Line samples under another body's sprite | Kept by the 0.1 AU mock |
|---|---|---|---|---|---|---|---|
| 101955 | default-focus | 5 km | 43 | 0 | 0 | line not in view | 16 |
| 101955 | 0.1au | 0.10 AU | 6,570 | 146 | 4 | 1.7 % | 16 |
| 101955 | whole-orbit | 5.63 AU | 41,885 | 32,759 | 2,835 | 55.5 % | 16 |
| 99942 | default-focus | 5 km | 44 | 0 | 0 | line not in view | 27 |
| 99942 | 0.1au | 0.10 AU | 12,211 | 455 | 7 | 5.4 % | 27 |
| 99942 | whole-orbit | 4.61 AU | 41,886 | 35,019 | 2,980 | 49.6 % | 27 |
| 2020 FK3 | default-focus | 5 km | 9 | 0 | 0 | line not in view | 4 |
| 2020 FK3 | 0.1au | 0.10 AU | 7,874 | 58 | 1 | 0.9 % | 4 |
| 2020 FK3 | whole-orbit | 9.61 AU | 41,897 | 41,814 | 1,678 | 54.5 % | 4 |
| 163693 | default-focus | 19 km | 43 | 0 | 0 | line not in view | 3 |
| 163693 | 0.1au | 0.10 AU | 11,836 | 1,303 | 35 | 13.8 % | 3 |
| 163693 | whole-orbit | 3.70 AU | 41,752 | 26,621 | 1,850 | 36.8 % | 3 |
| 433 | default-focus | 297 km | 24 | 0 | 0 | line not in view | 8 |
| 433 | 0.1au | 0.10 AU | 5,221 | 127 | 4 | 0.8 % | 8 |
| 433 | whole-orbit | 7.29 AU | 41,890 | 35,668 | 3,682 | 53.3 % | 8 |
| 3200 | default-focus | 47 km | 26 | 0 | 0 | line not in view | 2 |
| 3200 | 0.1au | 0.10 AU | 12,219 | 926 | 23 | 8.5 % | 2 |
| 3200 | whole-orbit | 6.36 AU | 41,890 | 39,937 | 5,208 | 44.2 % | 2 |
<!--/TABLE:partB-->

- **At the default focus zoom the problem does not exist**, for the wrong reason: 9 to 44 bodies are inside the far plane and none is on screen (V2).
- **With the whole orbit in view it is at its worst:** 1,678 to 5,208 other dots within 100 px of the selected body, and 26,621 to 41,814 on screen.
- **Share of the orbit line overdrawn: the two routes disagree, so this number is parked (tripwire b).** Geometrically, 37 % to 56 % of the line's on-screen samples lie under another body's sprite disc at the whole-orbit zoom. By pixels (line pixels that change by more than 24/255 when the others are drawn), 0.6 % to 1.6 %. The pixel figure is diluted because my "line pixels" also counted the HUD text and labels in the screenshot, and because a faint sprite edge over an already bright line changes it little. Neither figure should be quoted as "the share" until the pixel test is restricted to the line. The 100 px count above does not depend on this.

### 3. Options, as pictures

Mocked in the throwaway copy only (`harness/make-throwaway.cjs`, the two edits in `asteroid-renderer.ts`). Screenshots: `shots/part-b/<body>-whole-orbit-<mode>.png` for all six bodies, plus `asteroid_101955-0.1au-<mode>.png`. Stars off in all of them so the difference is the catalog dots; labels as shipped.

| Mode | What the mock does | Dots drawn at the whole-orbit zoom | An honest label would have to say | Cost in code |
|---|---|---|---|---|
| (c) today | nothing | 41,905 | nothing | none |
| (a) hide | skips every other body while one is selected | 0 | "41,905 other bodies hidden while 101955 is selected", with the way to bring them back | one early `continue` at `asteroid-renderer.ts:415`; a store signal beside `store.ts:58-60`; a subscription like `runtime.ts:896`; a button beside `panel.ts:723-740`; one HUD line beside `runtime.ts:978-980` |
| (b) dim | multiplies the others' colour by 0.1 | 41,905, but see below | "41,905 other bodies dimmed" | the three colour writes at `asteroid-renderer.ts:421-423`, plus the same signal, button and HUD line |
| (d) near | keeps only bodies within 0.1 AU of the selected body's current position | 2 to 27 | "16 bodies within 0.1 AU of 101955 shown; 41,889 hidden", and the count changes with the date | a distance test on `world` at `asteroid-renderer.ts:415`, plus the same signal, button and HUD line |

Facts that bear on the choice, **measured**:

- **Dim at 10 % is indistinguishable from hide.** The lit share of the screenshot is 2.14 % to 2.23 % for dim and 2.14 % to 2.22 % for hide, against 4.2 % to 5.8 % today. Additive dots at 0.4 x 0.1 opacity fall below what the screen shows. A dim that is meant to be seen would need about 25 % to 40 % (**speculative**, not mocked).
- **Hidden is not the same as unclickable.** Clicking picks from the point buffer and, separately, from the spatial cells (`runtime.ts:1982-1999`). In the hide and near mocks the skipped bodies leave the point buffer; in the dim mock they stay in it, so an invisible dot could still be clicked. I did not test picking in the mocks.
- **None of the three gives the selected body a dot.** In every mock, as today, the only marks for the selected body are its line and its label (Part A, cause 2).
- The two grey orbit lines of Eros and Ganymed stay in all modes. With the dots gone they read as planet orbits.

**My view, labelled as a view:** hide-by-default with a visible count and a one-click "show all" is the cleanest of the three in the pictures, and (d) is the most useful for a mission planner because "what else is near this body" is a real question. But a default that hides 41,905 bodies is a product decision about what the page is for, and the pictures alone do not settle it. Whatever is chosen, the count has to be on screen, and the selected body needs its own marker first, or hiding the others leaves a line and a label with nothing on the line.

## Part C: "super spread out"

**Verdict: measured. The spread is real, not a drawing artifact. Every propagated body is drawn where Aster's kernel puts it; the default view is wide enough that the region inside 1.5 AU is a tenth of the canvas, and most of the catalog is outside that region today.**

Source: the throwaway copy at its default view on load (clock LIVE, positions epoch 2026-12-19 TDB), scene route only. A pixel route cannot identify 41,906 individual dots, so this part has one route; the check on it is the body-by-body comparison in item 2. Files: `part-c-distribution.json`, `harness/catalog-dump.cjs`, `harness/part-c.cjs`.

### 1 and 2. Kernel against scene

<!--TABLE:partC-->
| Quantity (AU) | p1 | p5 | p25 | p50 | p75 | p95 | p99 | max |
|---|---|---|---|---|---|---|---|---|
| Heliocentric distance, kernel | 0.623 | 0.853 | 1.200 | 1.712 | 2.630 | 3.859 | 4.634 | 63.209 |
| Heliocentric distance, as drawn | 0.623 | 0.853 | 1.200 | 1.712 | 2.630 | 3.860 | 4.634 | 63.209 |
| Height above ecliptic (absolute), kernel | 0.001 | 0.009 | 0.055 | 0.142 | 0.308 | 0.847 | 1.578 | 25.863 |
| Height above ecliptic (absolute), as drawn | 0.001 | 0.009 | 0.055 | 0.142 | 0.308 | 0.847 | 1.578 | 25.958 |
<!--/TABLE:partC-->

- The two distributions agree to the fourth significant figure (**measured**). The small differences are the one body the kernel refuses, which the scene still draws.
- Body by body: for 41,905 bodies the drawn position differs from the kernel's by a median of 2.3e-8 and at most 5.8e-8 of the heliocentric distance. That is Float32 rounding (one part in 1.7e7), 170 times inside the dispatch's limit of 1 part in 1e5 (**measured**).
- **One body cannot be compared: 2015 D1.** Its elements are hyperbolic (a = -8.39 AU, e = 1.0035), the propagator refuses it, and the page draws its catalog anchor position instead, 36.46 AU from the Sun, on every date (`src/v2/app/solar-system/asteroid-propagation-worker.ts:30-41`, `runtime.ts:727-746`). The catalog has exactly one red (propagator-failed) point, which is likely this body; I did not match them by identifier.
- No body is at the origin (the closest is at 0.158 AU), and no position is non-finite.

### 3. The 20 farthest drawn bodies

<!--TABLE:partCOutliers-->
| Designation | Class | Drawn at (AU) | a (AU) | e | i (deg) | Aphelion (AU) | Verdict |
|---|---|---|---|---|---|---|---|
| 1937 D1 | HTC | 63.209 | 31.902 | 0.9813 | 26.29 | 63.21 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 35P | HTC | 56.355 | 28.844 | 0.974 | 64.21 | 56.94 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 1770 L1 | JFC | 44.063 | 43.105 | 0.8787 | 16.43 | 80.98 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 1917 F1 | HTC | 43.204 | 27.217 | 0.9928 | 32.28 | 54.24 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 109P | HTC | 43.086 | 26.092 | 0.9632 | 113.45 | 51.22 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 1989 A3 | HTC | 37.631 | 19.118 | 0.9778 | 82.83 | 37.81 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 2015 D1 | JFC | 36.464 | -8.39 | 1.0035 | 66.98 | none (hyperbolic) | unpropagated: drawn at the catalog anchor position |
| 1P | HTC | 35.153 | 17.929 | 0.9679 | 162.19 | 35.28 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 122P | HTC | 34.137 | 17.681 | 0.9627 | 85.38 | 34.7 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 23P | HTC | 33.591 | 17.069 | 0.972 | 19.33 | 33.66 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 1921 H1 | HTC | 33.477 | 17.296 | 0.9356 | 22.3 | 33.48 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 177P | HTC | 32.97 | 24.491 | 0.954 | 30.97 | 47.85 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 1999 XS35 | APO | 32.959 | 17.817 | 0.9471 | 19.58 | 34.69 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 2001 W2 | HTC | 32.005 | 17.775 | 0.9408 | 115.56 | 34.5 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 2009 SY63 | AMO | 28.776 | 19.681 | 0.9408 | 0.79 | 38.2 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 273P | HTC | 28.344 | 31.864 | 0.9748 | 136.17 | 62.92 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 2001 OG108 | HTC | 25.502 | 13.248 | 0.9258 | 80.25 | 25.51 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 2011 S2 | HTC | 25.256 | 16.323 | 0.9326 | 17.73 | 31.55 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 2014 PP69 | AMO | 24.398 | 21.429 | 0.9409 | 93.49 | 41.59 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
| 2016 XK24 | AMO | 24.356 | 133.25 | 0.9905 | 145.65 | 265.23 | real orbit: drawn radius lies between perihelion and aphelion and matches the kernel |
<!--/TABLE:partCOutliers-->

Nineteen are real, long-period orbits near their aphelia, and they are comets or comet-like: the catalog titled "NEA Catalog (41,906)" holds 208 bodies in comet classes (36 HTC, 6 ETC, 166 JFC) beside 14,516 Amor, 23,757 Apollo, 3,387 Aten and 38 Atira (**measured**). One, 2015 D1, is the unpropagated body above. None is a failed propagation drawn as a line or at the origin; V1 is not a Part C effect.

### 4. Scale and camera

| Item | Value |
|---|---|
| Scene unit | 1 unit = 1 m, heliocentric ICRF, re-centred on the focus each frame |
| Default camera | 8.00 AU from the Sun, looking down the ecliptic pole, field of view 45 degrees (`runtime.ts:101`, `:1229-1234`, `:1412-1414`) |
| View at the Sun's distance | 6.63 AU tall, 10.60 AU wide; 135.8 px per AU |
| Disc of radius 1.5 AU | 204 px radius; 45 % of the view's height; 10.1 % of the canvas area, 13.7 % of the canvas not under the sidebar |
| Bodies inside 1.5 AU today | 41.1 % |
| Inside 2.5 AU / 5 AU / 10 AU | 72.3 % / 99.45 % / 99.88 % |

So the reading "spread out" is correct, for two real reasons (**measured**): near-Earth asteroids are defined by where their perihelia are, not by where they are today, and the median body is at 1.71 AU with a quarter beyond 2.63 AU; and the default frame gives the inner region a tenth of the screen. A third thing adds to the impression (**likely**): every dot has a floor of 2.5 px (at least 75 % of the dots are at that floor in the default view), so the sparse outer region is drawn with the same weight per body as the dense inner one.

**My view, labelled as a view:** nothing here needs correcting for truth. If the default should read as "near-Earth", that is a framing choice (a closer default camera, or a distance cue), and the catalog title should say that it includes comets.

## Part D: "just a dot"

**Verdict: measured. An unselected body is a soft round sprite of 2.5 to 12 px whose size says almost nothing about the body; a selected body is a plain sphere at its estimated true size, which is large for a moment after the click and invisible at every zoom where its orbit can be seen.**

### How a body is drawn

| State | Primitive | Size on screen | Colour | Where |
|---|---|---|---|---|
| Unselected | `THREE.Points` sprite, round, soft edge, additive | `clamp(aSize x 1.5e12 / depth, 2.5, 12)` CSS px, with `aSize = max(1, log10(radius_m + 10))`. Size attenuation is on, but clamped at both ends | screening colour (green ramp, blue, magenta, red) | `asteroid-points-shader.ts:52-95`, `asteroid-renderer.ts:424` |
| Selected, under 32 px | instanced sphere (16 x 16 segments), Lambert-lit by the Sun | estimated true radius, no minimum | fixed blue `0x86a7d7`, not the screening colour | `asteroid-cell-renderer.ts:128-131`, `:263` |
| Selected, 32 px and over (28 px on the way down) | one sphere mesh (24 x 24 segments), Lambert-lit | estimated true radius | fixed orange `0xffb173` | `asteroid-renderer.ts:29-30`, `:207-214`, `:437-441` |

So a selected body changes colour twice (green dot, blue sphere, orange sphere) and none of the sphere colours carries its screening status.

Sizes at the four Part A zooms (**measured** for the selected body from the scene; the sprite column follows from the shader's uniforms, read from the running page):

| Camera distance | Selected: Bennu (R = 161 m) | Selected: Ganymed (R = 26,027 m) | Unselected sprites in view |
|---|---|---|---|
| Default focus (5.2 km / 520 km) | 71.6 px | 114.5 px | none on screen (V2) |
| 0.001 AU | 0.0025 px | 0.40 px | none or a few, all at the 12 px cap |
| 0.01 AU | 0.00025 px | 0.040 px | at the 12 px cap |
| 0.1 AU | 0.000025 px | 0.0040 px | 10 to 12 px |
| Default overview (8 AU, nothing selected) | not applicable | not applicable | 2.5 to 5.5 px; at least 75 % at the 2.5 px floor |

- **Smallest on screen:** an unselected body never goes below 2.5 px; a selected body has no floor and goes to millionths of a px.
- **Largest on screen:** an unselected body never exceeds 12 px. A selected body at the closest allowed camera distance (its radius plus 1 km, `runtime.ts:830`) is 316 px for Bennu and about 1,760 px for Ganymed, which is wider than the 900 px view.
- The sprite's size range is narrow by design: `aSize` runs from 1.01 to 4.42 over radii of 0.24 m to 26 km, so a body 100,000 times wider is drawn at most 4.4 times wider, and usually the same 2.5 px.

### Hover and selection

- **Hover:** the cursor becomes a pointer when an asteroid is within 8 px (`runtime.ts:90`, `:1961-1967`, `:2057-2058`). Nothing in the scene changes, and there is no tooltip; planets have one (`runtime.ts:2021-2050`).
- **Selection:** the body leaves the point layer and becomes the sphere above; its orbit line appears; a label pill with its designation appears beside it (`runtime.ts:1573-1583`); a HUD box at top left shows "designation · class" (`runtime.ts:598-608`); the catalog row is highlighted; the focus and light-time lines update.

### What Aster holds per body that a drawing could honestly use

| Data | Held? | Note |
|---|---|---|
| Absolute magnitude H and slope G | yes | `src/v2/boundary/slice9-nea-catalog.ts:120-121` |
| Radius | yes, but it is never a measurement | 41,696 bodies have exactly the radius derived from H with an assumed albedo of 0.14; the other 210 (those with no H, mostly comets) have the 250 m fallback (**measured** against the formula at `src/v2/core/constants/asteroids.ts:9`, `:74-87`; fallback at `slice9-runtime-asteroids.ts:10`, `:21-33`) |
| Diameter tier (measured / derived / assumed) | no | no field records which rule produced the radius; it can be recomputed as above |
| Albedo and its source | no | one constant, 0.14, for every body |
| Orbit quality: condition code, data arc, number of observations, sigma a, sigma e, INV-014 tier, quality rank | in the catalog fixture, dropped when the body is prepared for the scene | `slice9-nea-catalog.ts:125-132`; not copied at `slice9-runtime-asteroids.ts:49-71` |
| Fidelity tier L0 / L1 / L2 | yes, for the list chips and the light-time line | `runtime.ts:840`, `:1717-1745` |
| Screening status and minimum C3 | yes | the dot colour |
| Orbit class, NEO and PHA flags | yes | not used in the drawing |

### What would be invented if a body were drawn as a sphere at true scale

- **Size.** Every radius is H plus an assumed albedo. The HUD already says "asteroid radii estimated from brightness" (`runtime.ts:1029`), but a sphere 115 px wide reads as known.
- **Shape, surface, colour and lighting detail.** Nothing is held; the sphere, the blue and the orange are all invented.
- **Visibility.** At a camera distance of 1 AU a body 500 m across is 3.8e-6 px. Any mark that can be seen at the zooms where orbits are visible is a symbol with a floor, and has to be labelled as one, the way the scale chip already does for the 2.5 px points.

## Part E: the rest of the page, read cold

**Verdict: a short pass, mostly from frames already taken for Parts A to D. Ten findings, ordered by how much each misleads. Budget did not allow a separate walk-through of every control.**

| # | Finding | Label | Evidence |
|---|---|---|---|
| 1 | While the HUD says LIVE, the asteroid cloud does not move. See "Anything surprising" | measured (throwaway copy) | `part-a-h3-live.json`; no screenshot can show a frozen frame |
| 2 | A selected body has no visible mark at the zooms where its orbit is visible; the label pill sits to the right of the true position | measured / likely | `shots/A1-eros-day13.75-0.01au.png` |
| 3 | The selected orbit line does not pass through the body | measured | `shots/A2-phaethon-day137.5-0.01au.png`, `shots/A3-bennu-day150-0.001au.png` |
| 4 | Zooming in on a selected body silently removes the whole catalog (V2); nothing says the other bodies are clipped | measured | `shots/controls/sweep-1.0e+8.png`, table in Part A |
| 5 | During a time scrub the asteroids trail the planets and the date. With one arrow-key step per frame for 240 frames (5 simulated days) the cloud did not move at all: the lag grew by exactly the scrubbed amount, from 4.3 to 9.2 days, and settled 0.9 s after the key stopped. 60 steps sent together took 1.4 to 2.7 s to settle, 600 took 14 to 21 s, and 1,800 took about 65 s in a trial run whose file was not kept | measured (throwaway copy) | `part-a-controls.json`, `part-a-summary.json` |
| 6 | The two faint grey ellipses in the default view are the orbits of Eros and Ganymed. They are unlabelled, and they sit where a stranger expects the orbits of Earth and Mars | measured (what they are) / likely (how they read) | `shots/00-default-local.png` |
| 7 | The list is titled "NEA Catalog (41,906)" and its class buttons offer Aten, Apollo, Amor and Atira, but it holds 208 comet-class bodies, among them 1P/Halley, and one hyperbolic object frozen 36 AU out | measured | Part C; `shots/00-default-local.png` |
| 8 | For about 0.66 s after a click the target is beyond the far plane (V4) | measured | `part-a-controls.json`, `focusTransition` |
| 9 | The sidebar covers the left 385 px of the canvas (27 %), and the scene is centred on the whole canvas, so a focused body sits left of the middle of what is visible | measured (geometry) | `shots/00-default-local.png` |
| 10 | The first load logged one console error, a request answered 404. A later load with a response listener saw no failed request, so I could not identify it | measured (once) | `phase0-local.json`, `consoleErrors` |

V1, V2 and V4 are covered in Part A. V3 and V5 to V8 were not examined.

## What would change these conclusions

- **Part A, the offset.** If Hudson's steps show a visible dot for the selected body that I did not find (a different entry path, a different display, a state I did not reach), cause 2 is wrong and the question is reopened. The polygon measurement itself does not depend on that.
- **Part A, Float32.** All measurements are on one GPU (Intel Arc through ANGLE / D3D11). A GPU with different vertex-shader arithmetic could show more or less jitter. The 20 km figure is this machine's.
- **Part A and E, the LIVE freeze.** Measured only on the throwaway copy, because the unmodified page gives no way to read the positions epoch. The copy draws pixel-identical frames, so I expect the same on the live site (**likely**). A machine whose worker finishes one catalog pass in under one frame (16.7 ms at 60 Hz) would not freeze; this one takes longer.
- **Part B, the line-overdraw share** is parked until the pixel test is limited to the line.
- **Part C** is one date. The share inside 1.5 AU will drift over months, slowly.
- **Dates.** Five dates across a 150-day window, with the three middle ones near its ends, because scrubbing far is slow (finding 5). Bodies with long periods barely move in 150 days, so their "5 dates" are nearly one position.

## Anything surprising

1. **LIVE mode never updates the asteroids (measured, throwaway copy).** Every frame asks the worker for a whole-catalog propagation at "now" and marks that request as the only acceptable one (`runtime.ts:1518-1541`); a reply is dropped unless it answers the newest request (`runtime.ts:1393-1395`). One pass takes longer than one frame here, so no reply is ever accepted: 0 accepted in 15 s on a fresh load and 0 in 15 s after pressing Shift+N, while the lag between the displayed date and the positions grew one second per second. The requests also queue: after 30 s of LIVE, pressing Home took 8.8 s before the cloud reached the displayed date. At real-time rate the error grows by about 30 km per second of viewing for a typical body, so it is small over minutes; it is large when the user returns to LIVE from a scrubbed date, because the cloud stays at the scrubbed date. In one run it stayed 4.2 days behind the HUD.
2. **The selected body is invisible exactly when its orbit is visible** (Part A, cause 2). I expected a dot off a line; there is a line and no dot.
3. **The dispatch's sag formula points the wrong way for eccentric orbits.** The worst error is at aphelion and is up to 75 times the circular estimate.
4. **No body is flagged curated,** so the 128-side rule fires on eccentricity alone and Bennu and Apophis get 64 sides.
5. **Dimming to 10 % equals hiding** under additive blending at 0.4 opacity.
6. **Every asteroid radius in the scene is derived or assumed; none is a measurement** (Part D).
7. **The live site and the local build gave identical pixel measurements to 15 digits,** which says the deployed bundle draws what `7555268` draws.

## Scope file and housekeeping

`.dispatch-scope` is tracked, so it was rewritten for each commit, not staged, and restored with `git checkout -- .dispatch-scope` afterwards. Its contents at each commit (the letter changed per part):

```
# S21_UI_RECON_2026-12-18: read-only UI recon, part A
tools/slice21-research/ui-recon-1218/*
```

- Six commits on `s21-ui-recon`: one per part A to E, then one of text corrections and this section. All pre-commit hooks ran; `--no-verify` was not used.
- No tracked file outside `tools/slice21-research/ui-recon-1218/` is changed. Nothing was pushed, merged or deployed.
- Not committed, by design: the throwaway copy (`%TEMP%\aster-ui-recon-throwaway`), Playwright (`%TEMP%\aster-ui-recon-pw`), and the 10 MB full catalog dump (`%TEMP%\aster-ui-recon-dump.json`), which `harness/catalog-dump.cjs` regenerates.
- Parts C, D and E were written before a set of small text corrections was applied; the corrections are in the sixth commit, so read the report at the branch tip.

# W1 — Front D on the live site (verbatim record)

COPY-VERSION: S20-NIGHT-W1-2026-12-09-A · Reviewed by Nova: 2026-12-09 · everything below is LEADS until Nova reviews it.

- Run: 2026-12-09T06:52:36.151Z → 2026-12-09T06:53:55.805Z
- Driver: Playwright-core 1.65.2 in %TEMP%, installed Chrome `channel: 'chrome'` (157.0.8103.80), headless, Node v26.7.0
- Cache disabled via CDP `Network.setCacheDisabled` and a fresh browser context for every load. Live URLs only: https://hudsonclavin-cloud.github.io/asteroid-mining-planner/
- Panel text below is `innerText` of `section.porkchop-return-leg` (the sidebar Return leg panel). `title` attributes are listed separately.

## 1. Controls
- Positive: `https://hudsonclavin-cloud.github.io/asteroid-mining-planner/v2/compare/?bodies=99942` → HTTP 200, 1 table body rows, retrieved 2026-12-09T06:52:36.515Z → **PASSED**
- Negative: `https://hudsonclavin-cloud.github.io/asteroid-mining-planner/v2/w1-nonexistent-path-2026-12-09/` → HTTP 404, table rows 0, retrieved 2026-12-09T06:52:40.747Z → **PASSED (failed as required)**
- Negative page body (first 300 chars): "404\n\nFile not found\n\nThe site configured at this address does not contain the requested file.\n\nIf this is your site, make sure that the filename case matches the URL as well as any file permissions.\nFor root URLs (like http://example.com/) you must provide an index.html file.\n\nRead the full document"
- Screenshots: shots/ctl-positive-compare-99942.jpg, shots/ctl-negative-nonexistent.jpg

## 2. Bundle files loaded
Expected from `docs/assets` at `65aef1b`: `porkchopV2-Bk5qRnX9.js` (seen live: true; local docs/assets sha256 4367557add73830033a2652ec612f9da31cb9c72d6c502048ab1db15912e76ec); `compareV2-DuLB70uR.js` (seen live: true; local docs/assets sha256 b16ff9ba5e2af6dc282fab5725c066e0a6092dae5279741f6c03feea255caf43)

| page | file | HTTP | sha256 of live body |
|---|---|---|---|
| compare ?bodies=99942 (control) | `global-style-CBLOWN73.js` | 200 | a09981c4654fa00ceee5a1f88c256ac692033cc5df6c837d06c94d8095f62e4d |
| compare ?bodies=99942 (control) | `modulepreload-polyfill-B5Qt9EMX.js` | 200 | d2a32840421496e872ade591618d2fa5c33797605d1aec04301717e5a90757d0 |
| compare ?bodies=99942 (control) | `grid-compute-vN7489OC.js` | 200 | 4cc63440bcaf3de72f7681e17d4746a2ffa094b0e554adba419876035c547c5f |
| compare ?bodies=99942 (control) | `grid-span-UlbJ7q6s.js` | 200 | f6cf41f33ba10342646e435cce80ae27d9feb7170515bd2e5f0ee7096984fcce |
| compare ?bodies=99942 (control) | `compareV2-DuLB70uR.js` | 200 | b16ff9ba5e2af6dc282fab5725c066e0a6092dae5279741f6c03feea255caf43 |
| compare ?bodies=99942 (control) | `store-C4r6yexM.js` | 200 | 4d2f5518496da18d4f883c6682d72ea64336cf5ffeb990936829875a03a69d7d |
| compare 4-body | `compareV2-DuLB70uR.js` | 200 | b16ff9ba5e2af6dc282fab5725c066e0a6092dae5279741f6c03feea255caf43 |
| compare 4-body | `global-style-CBLOWN73.js` | 200 | a09981c4654fa00ceee5a1f88c256ac692033cc5df6c837d06c94d8095f62e4d |
| compare 4-body | `modulepreload-polyfill-B5Qt9EMX.js` | 200 | d2a32840421496e872ade591618d2fa5c33797605d1aec04301717e5a90757d0 |
| compare 4-body | `grid-compute-vN7489OC.js` | 200 | 4cc63440bcaf3de72f7681e17d4746a2ffa094b0e554adba419876035c547c5f |
| compare 4-body | `grid-span-UlbJ7q6s.js` | 200 | f6cf41f33ba10342646e435cce80ae27d9feb7170515bd2e5f0ee7096984fcce |
| compare 4-body | `store-C4r6yexM.js` | 200 | 4d2f5518496da18d4f883c6682d72ea64336cf5ffeb990936829875a03a69d7d |
| porkchop ?body=99942 | `porkchopV2-Bk5qRnX9.js` | 200 | 4367557add73830033a2652ec612f9da31cb9c72d6c502048ab1db15912e76ec |
| porkchop ?body=99942 | `grid-span-UlbJ7q6s.js` | 200 | f6cf41f33ba10342646e435cce80ae27d9feb7170515bd2e5f0ee7096984fcce |
| porkchop ?body=99942 | `global-style-CBLOWN73.js` | 200 | a09981c4654fa00ceee5a1f88c256ac692033cc5df6c837d06c94d8095f62e4d |
| porkchop ?body=99942 | `modulepreload-polyfill-B5Qt9EMX.js` | 200 | d2a32840421496e872ade591618d2fa5c33797605d1aec04301717e5a90757d0 |
| porkchop ?body=99942 | `grid-compute-vN7489OC.js` | 200 | 4cc63440bcaf3de72f7681e17d4746a2ffa094b0e554adba419876035c547c5f |
| porkchop ?body=99942 | `display-body-label-Qo2w4F-G.js` | 200 | 214e3c92cca87ded5f0f1c6b4230efa2e9f2a5b96e6d4904bf813fbe14f5b877 |
| porkchop ?body=99942 | `porkchop.worker-DJn6-iOJ.js` | 200 | d8deec0f607f6f95945142ca093d4d9bf532476b11e3270edb955182116d5f75 |

All distinct bundle files seen across the run: `compareV2-DuLB70uR.js`, `display-body-label-Qo2w4F-G.js`, `global-style-CBLOWN73.js`, `grid-compute-vN7489OC.js`, `grid-span-UlbJ7q6s.js`, `modulepreload-polyfill-B5Qt9EMX.js`, `porkchop.worker-DJn6-iOJ.js`, `porkchopV2-Bk5qRnX9.js`, `store-C4r6yexM.js`

## 3. Porkchop — Return leg panel
### 3.1 `/v2/porkchop/?body=99942`
- Retrieved 2026-12-09T06:52:47.775Z; HTTP 200; page title "Aster V2 — Porkchop"; bad HTTP responses: []; console errors: []
- Pin button used: "Lowest departure C3 among cells arriving before the 2028-09-12 Earth encounter 0.331176 km²/s² (200×100 grid · 25.7 d × 16.6 d steps) · families M=0 + M=1 · Departure 2026 May 09 · TOF 747.020 d" (disabled: false)
- Before pinning is D-2 text ("Pin a cell to see its paired return."): **true**
- After the click: D-34 ("Computing the paired return…") observed: **true**; settled out of D-34: **true** after 701 ms
- Panel transitions (ms after click → first 120 chars): [{"ms":2,"head":"Return leg — asteroid to Earth\nComputing the paired return (M=0 and M=1)…"},{"ms":701,"head":"Return leg — asteroid to Earth\nReturn departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a "}]

**Before pinning:**
```text
Return leg — asteroid to Earth
Pin a cell to see its paired return.
```
**After pin, settled (details closed):**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2028 Aug 24 · arrives at Earth 2029 Apr 14 · 232 d flight · 92 d at the asteroid
Asteroid-departure v∞ 0.026 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 5.854 km/s · arrival C3 34.267978 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination 30.8° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 12.524 km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile
Entry-control Δv 1.226 km/s — a burn on approach that lowers the entry speed to 12 km/s
Revolutions: M=0, single branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L1
Asteroid position propagated 2.3 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Download this return grid (JSON)
17096 return cells hidden: they depart the asteroid at or after the 2028-09-12 Earth encounter — show them
1319 return transfers refused: their arc passes within one solar radius of the Sun.
```
**`title` attributes inside the panel:**
```text
0.026 km/s (2028 Aug 24; requested grid)
---
5.854 km/s (2029 Apr 14; requested grid)
---
12.524 km/s (2029 Apr 14; requested grid)
---
1.226 km/s (2029 Apr 14; requested grid)
```
**Details block opened:**
```text
[details.open=true]
Vectors and constants
Earth-arrival v∞
[4.151172, 2.834942, 2.999809] km/s, ICRF equatorial
Asteroid-departure v∞
[-0.017168, 0.009558, 0.016901] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[22.384258, 28.103483, 11.020437] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[15.895312, -22.201550, -7.852494] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
```
**Whole panel with details open:**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2028 Aug 24 · arrives at Earth 2029 Apr 14 · 232 d flight · 92 d at the asteroid
Asteroid-departure v∞ 0.026 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 5.854 km/s · arrival C3 34.267978 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination 30.8° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 12.524 km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile
Entry-control Δv 1.226 km/s — a burn on approach that lowers the entry speed to 12 km/s
Revolutions: M=0, single branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L1
Asteroid position propagated 2.3 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Earth-arrival v∞
[4.151172, 2.834942, 2.999809] km/s, ICRF equatorial
Asteroid-departure v∞
[-0.017168, 0.009558, 0.016901] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[22.384258, 28.103483, 11.020437] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[15.895312, -22.201550, -7.852494] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
Download this return grid (JSON)
17096 return cells hidden: they depart the asteroid at or after the 2028-09-12 Earth encounter — show them
1319 return transfers refused: their arc passes within one solar radius of the Sun.
```
**D-17 download:** suggested file name `aster-return-asteroid-99942-2028-05-25.json` (15588717 bytes, deleted, not kept)

Screenshots: before-pin (D-2?) → `shots/pk-99942-default__1-before-pin.jpg`; computing (D-34) → `shots/pk-99942-default__2-computing-d34.jpg`; after-pin settled → `shots/pk-99942-default__3-after-pin.jpg`; details open → `shots/pk-99942-default__4-details-open.jpg`

### 3.2 `/v2/porkchop/?body=99942&unsupported=show`
- Retrieved 2026-12-09T06:52:55.997Z; HTTP 200; page title "Aster V2 — Porkchop"; bad HTTP responses: []; console errors: []
- Pin button used: "Lowest departure C3 in this grid 0.001175 km²/s² (200×100 grid · 25.7 d × 16.6 d steps) · families M=0 + M=1 · Departure 2028 Aug 08 · TOF 248.914 d · arrives at or after the 2028-09-12 encounter (unsupported region)near-zero C3" (disabled: false)
- Before pinning is D-2 text ("Pin a cell to see its paired return."): **true**
- After the click: D-34 ("Computing the paired return…") observed: **true**; settled out of D-34: **true** after 800 ms
- Panel transitions (ms after click → first 120 chars): [{"ms":2,"head":"Return leg — asteroid to Earth\nComputing the paired return (M=0 and M=1)…"},{"ms":800,"head":"Return leg — asteroid to Earth\nReturn departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a "}]

**Before pinning:**
```text
Return leg — asteroid to Earth
Pin a cell to see its paired return.
```
**After pin, settled (details closed):**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2029 Jun 12 · arrives at Earth 2030 Apr 23 · 315 d flight · 59 d at the asteroid
Asteroid-departure v∞ 1.107 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 7.850 km/s · arrival C3 61.621922 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination 27.5° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 13.572 km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile
Entry-control Δv 3.223 km/s — a burn on approach that lowers the entry speed to 12 km/s
Revolutions: M=0, single branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L1
Asteroid position propagated 3.1 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Download this return grid (JSON)
Showing 19996 return cells that depart the asteroid at or after the 2028-09-12 Earth encounter — hide them
1246 return transfers refused: their arc passes within one solar radius of the Sun.
```
**`title` attributes inside the panel:**
```text
1.107 km/s (2029 Jun 12; requested grid)
---
7.850 km/s (2030 Apr 23; requested grid)
---
13.572 km/s (2030 Apr 23; requested grid)
---
3.223 km/s (2030 Apr 23; requested grid)
```
**Details block opened:**
```text
[details.open=true]
Vectors and constants
Earth-arrival v∞
[5.834839, 3.798263, 3.626262] km/s, ICRF equatorial
Asteroid-departure v∞
[0.998583, 0.073607, 0.470978] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[35.540154, 5.617962, 3.401324] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[21.644982, -19.180812, -6.335693] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
```
**Whole panel with details open:**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2029 Jun 12 · arrives at Earth 2030 Apr 23 · 315 d flight · 59 d at the asteroid
Asteroid-departure v∞ 1.107 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 7.850 km/s · arrival C3 61.621922 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination 27.5° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 13.572 km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile
Entry-control Δv 3.223 km/s — a burn on approach that lowers the entry speed to 12 km/s
Revolutions: M=0, single branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L1
Asteroid position propagated 3.1 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Earth-arrival v∞
[5.834839, 3.798263, 3.626262] km/s, ICRF equatorial
Asteroid-departure v∞
[0.998583, 0.073607, 0.470978] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[35.540154, 5.617962, 3.401324] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[21.644982, -19.180812, -6.335693] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
Download this return grid (JSON)
Showing 19996 return cells that depart the asteroid at or after the 2028-09-12 Earth encounter — hide them
1246 return transfers refused: their arc passes within one solar radius of the Sun.
```
**D-17 download:** suggested file name `aster-return-asteroid-99942-2029-04-14.json` (15549766 bytes, deleted, not kept)

Screenshots: before-pin (D-2?) → `shots/pk-99942-show__1-before-pin.jpg`; computing (D-34) → `shots/pk-99942-show__2-computing-d34.jpg`; after-pin settled → `shots/pk-99942-show__3-after-pin.jpg`; details open → `shots/pk-99942-show__4-details-open.jpg`

### 3.3 `/v2/porkchop/?body=2020%20FK3`
- Retrieved 2026-12-09T06:53:04.405Z; HTTP 200; page title "Aster V2 — Porkchop"; bad HTTP responses: []; console errors: []
- Pin button used: "Lowest departure C3 in this grid 0.663623 km²/s² (200×100 grid · 25.7 d × 16.6 d steps) · families M=0 + M=1 · Departure 2027 Jun 24 · TOF 282.121 d" (disabled: false)
- Before pinning is D-2 text ("Pin a cell to see its paired return."): **true**
- After the click: D-34 ("Computing the paired return…") observed: **true**; settled out of D-34: **true** after 866 ms
- Panel transitions (ms after click → first 120 chars): [{"ms":2,"head":"Return leg — asteroid to Earth\nComputing the paired return (M=0 and M=1)…"},{"ms":866,"head":"Return leg — asteroid to Earth\nReturn departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a "}]

**Before pinning:**
```text
Return leg — asteroid to Earth
Pin a cell to see its paired return.
```
**After pin, settled (details closed):**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2028 Jul 23 · arrives at Earth 2033 Mar 29 · 1710 d flight · 113 d at the asteroid
Asteroid-departure v∞ 0.701 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 9.674 km/s · arrival C3 93.587963 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination -4.2° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 14.703 km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile
Entry-control Δv 5.047 km/s — a burn on approach that lowers the entry speed to 12 km/s
Revolutions: M=1, left branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L2
Asteroid position propagated 2.2 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Download this return grid (JSON)
1138 return transfers refused: their arc passes within one solar radius of the Sun.
```
**`title` attributes inside the panel:**
```text
0.701 km/s (2028 Jul 23; requested grid)
---
9.674 km/s (2033 Mar 29; requested grid)
---
14.703 km/s (2033 Mar 29; requested grid)
---
5.047 km/s (2033 Mar 29; requested grid)
```
**Details block opened:**
```text
[details.open=true]
Vectors and constants
Earth-arrival v∞
[8.749690, -4.066459, -0.703426] km/s, ICRF equatorial
Asteroid-departure v∞
[-0.283118, -0.436006, 0.470333] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[26.950387, 8.388027, 3.494426] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[12.998568, -31.166391, -12.449053] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
```
**Whole panel with details open:**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2028 Jul 23 · arrives at Earth 2033 Mar 29 · 1710 d flight · 113 d at the asteroid
Asteroid-departure v∞ 0.701 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 9.674 km/s · arrival C3 93.587963 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination -4.2° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 14.703 km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile
Entry-control Δv 5.047 km/s — a burn on approach that lowers the entry speed to 12 km/s
Revolutions: M=1, left branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L2
Asteroid position propagated 2.2 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Earth-arrival v∞
[8.749690, -4.066459, -0.703426] km/s, ICRF equatorial
Asteroid-departure v∞
[-0.283118, -0.436006, 0.470333] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[26.950387, 8.388027, 3.494426] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[12.998568, -31.166391, -12.449053] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
Download this return grid (JSON)
1138 return transfers refused: their arc passes within one solar radius of the Sun.
```
**D-17 download:** suggested file name `aster-return-asteroid-2020_FK3-2028-04-01.json` (13951437 bytes, deleted, not kept)

Screenshots: before-pin (D-2?) → `shots/pk-2020FK3-default__1-before-pin.jpg`; computing (D-34) → `shots/pk-2020FK3-default__2-computing-d34.jpg`; after-pin settled → `shots/pk-2020FK3-default__3-after-pin.jpg`; details open → `shots/pk-2020FK3-default__4-details-open.jpg`

### 3.4 `/v2/porkchop/?body=2020%20FK3&unsupported=show`
- Retrieved 2026-12-09T06:53:14.651Z; HTTP 200; page title "Aster V2 — Porkchop"; bad HTTP responses: []; console errors: []
- Pin button used: "Lowest departure C3 in this grid 0.663623 km²/s² (200×100 grid · 25.7 d × 16.6 d steps) · families M=0 + M=1 · Departure 2027 Jun 24 · TOF 282.121 d" (disabled: false)
- Before pinning is D-2 text ("Pin a cell to see its paired return."): **true**
- After the click: D-34 ("Computing the paired return…") observed: **true**; settled out of D-34: **true** after 1266 ms
- Panel transitions (ms after click → first 120 chars): [{"ms":2,"head":"Return leg — asteroid to Earth\nComputing the paired return (M=0 and M=1)…"},{"ms":1266,"head":"Return leg — asteroid to Earth\nReturn departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a "}]

**Before pinning:**
```text
Return leg — asteroid to Earth
Pin a cell to see its paired return.
```
**After pin, settled (details closed):**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2028 Jul 23 · arrives at Earth 2033 Mar 29 · 1710 d flight · 113 d at the asteroid
Asteroid-departure v∞ 0.701 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 9.674 km/s · arrival C3 93.587963 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination -4.2° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 14.703 km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile
Entry-control Δv 5.047 km/s — a burn on approach that lowers the entry speed to 12 km/s
Revolutions: M=1, left branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L2
Asteroid position propagated 2.2 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Download this return grid (JSON)
1138 return transfers refused: their arc passes within one solar radius of the Sun.
```
**`title` attributes inside the panel:**
```text
0.701 km/s (2028 Jul 23; requested grid)
---
9.674 km/s (2033 Mar 29; requested grid)
---
14.703 km/s (2033 Mar 29; requested grid)
---
5.047 km/s (2033 Mar 29; requested grid)
```
**Details block opened:**
```text
[details.open=true]
Vectors and constants
Earth-arrival v∞
[8.749690, -4.066459, -0.703426] km/s, ICRF equatorial
Asteroid-departure v∞
[-0.283118, -0.436006, 0.470333] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[26.950387, 8.388027, 3.494426] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[12.998568, -31.166391, -12.449053] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
```
**Whole panel with details open:**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2028 Jul 23 · arrives at Earth 2033 Mar 29 · 1710 d flight · 113 d at the asteroid
Asteroid-departure v∞ 0.701 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 9.674 km/s · arrival C3 93.587963 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination -4.2° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 14.703 km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile
Entry-control Δv 5.047 km/s — a burn on approach that lowers the entry speed to 12 km/s
Revolutions: M=1, left branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L2
Asteroid position propagated 2.2 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Earth-arrival v∞
[8.749690, -4.066459, -0.703426] km/s, ICRF equatorial
Asteroid-departure v∞
[-0.283118, -0.436006, 0.470333] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[26.950387, 8.388027, 3.494426] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[12.998568, -31.166391, -12.449053] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
Download this return grid (JSON)
1138 return transfers refused: their arc passes within one solar radius of the Sun.
```
**D-17 download:** suggested file name `aster-return-asteroid-2020_FK3-2028-04-01.json` (13951438 bytes, deleted, not kept)

Screenshots: before-pin (D-2?) → `shots/pk-2020FK3-show__1-before-pin.jpg`; computing (D-34) → `shots/pk-2020FK3-show__2-computing-d34.jpg`; after-pin settled → `shots/pk-2020FK3-show__3-after-pin.jpg`; details open → `shots/pk-2020FK3-show__4-details-open.jpg`

### 3.5 `/v2/porkchop/?body=1999%20AO10`
- Retrieved 2026-12-09T06:53:23.483Z; HTTP 200; page title "Aster V2 — Porkchop"; bad HTTP responses: []; console errors: []
- Pin button used: "Lowest departure C3 among cells arriving before the 2029-02-14 Venus encounter 3.618181 km²/s² (200×100 grid · 25.7 d × 16.6 d steps) · families M=0 + M=1 · Departure 2026 Jan 26 · TOF 414.949 d" (disabled: false)
- Before pinning is D-2 text ("Pin a cell to see its paired return."): **true**
- After the click: D-34 ("Computing the paired return…") observed: **true**; settled out of D-34: **true** after 615 ms
- Panel transitions (ms after click → first 120 chars): [{"ms":1,"head":"Return leg — asteroid to Earth\nComputing the paired return (M=0 and M=1)…"},{"ms":615,"head":"Return leg — asteroid to Earth\nReturn departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a "}]

**Before pinning:**
```text
Return leg — asteroid to Earth
Pin a cell to see its paired return.
```
**After pin, settled (details closed):**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2027 Aug 21 · arrives at Earth 2029 Jul 18 · 697 d flight · 157 d at the asteroid
Asteroid-departure v∞ 2.296 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 5.070 km/s · arrival C3 25.699885 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination 40.1° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 12.177 km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile
Entry-control Δv 0.442 km/s — a burn on approach that lowers the entry speed to 12 km/s
Revolutions: M=1, left branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L1
Asteroid position propagated 1.3 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Download this return grid (JSON)
896 return cells hidden: they depart the asteroid at or after the 2029-02-14 Venus encounter — show them
1364 return transfers refused: their arc passes within one solar radius of the Sun.
```
**`title` attributes inside the panel:**
```text
2.296 km/s (2027 Aug 21; requested grid)
---
5.070 km/s (2029 Jul 18; requested grid)
---
12.177 km/s (2029 Jul 18; requested grid)
---
0.442 km/s (2029 Jul 18; requested grid)
```
**Details block opened:**
```text
[details.open=true]
Vectors and constants
Earth-arrival v∞
[-1.638564, 3.514926, 3.265010] km/s, ICRF equatorial
Asteroid-departure v∞
[-1.907058, 1.276333, -0.059628] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[-28.077943, 16.024140, 5.907224] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[24.658052, 15.379541, 8.407338] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
```
**Whole panel with details open:**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2027 Aug 21 · arrives at Earth 2029 Jul 18 · 697 d flight · 157 d at the asteroid
Asteroid-departure v∞ 2.296 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 5.070 km/s · arrival C3 25.699885 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination 40.1° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 12.177 km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile
Entry-control Δv 0.442 km/s — a burn on approach that lowers the entry speed to 12 km/s
Revolutions: M=1, left branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L1
Asteroid position propagated 1.3 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Earth-arrival v∞
[-1.638564, 3.514926, 3.265010] km/s, ICRF equatorial
Asteroid-departure v∞
[-1.907058, 1.276333, -0.059628] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[-28.077943, 16.024140, 5.907224] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[24.658052, 15.379541, 8.407338] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
Download this return grid (JSON)
896 return cells hidden: they depart the asteroid at or after the 2029-02-14 Venus encounter — show them
1364 return transfers refused: their arc passes within one solar radius of the Sun.
```
**D-17 download:** suggested file name `aster-return-asteroid-1999_AO10-2027-03-17.json` (15484573 bytes, deleted, not kept)

Screenshots: before-pin (D-2?) → `shots/pk-1999AO10-default__1-before-pin.jpg`; computing (D-34) → `shots/pk-1999AO10-default__2-computing-d34.jpg`; after-pin settled → `shots/pk-1999AO10-default__3-after-pin.jpg`; details open → `shots/pk-1999AO10-default__4-details-open.jpg`

### 3.6 `/v2/porkchop/?body=1999%20AO10&unsupported=show`
- Retrieved 2026-12-09T06:53:31.474Z; HTTP 200; page title "Aster V2 — Porkchop"; bad HTTP responses: []; console errors: []
- Pin button used: "Lowest departure C3 in this grid 0.136600 km²/s² (200×100 grid · 25.7 d × 16.6 d steps) · families M=0 + M=1 · Departure 2037 May 25 · TOF 647.399 d · arrives at or after the 2029-02-14 encounter (unsupported region)" (disabled: false)
- Before pinning is D-2 text ("Pin a cell to see its paired return."): **true**
- After the click: D-34 ("Computing the paired return…") observed: **true**; settled out of D-34: **true** after 418 ms
- Panel transitions (ms after click → first 120 chars): [{"ms":3,"head":"Return leg — asteroid to Earth\nComputing the paired return (M=0 and M=1)…"},{"ms":418,"head":"Return leg — asteroid to Earth\nReturn departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a "}]

**Before pinning:**
```text
Return leg — asteroid to Earth
Pin a cell to see its paired return.
```
**After pin, settled (details closed):**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2039 Jul 02 · arrives at Earth 2040 Mar 23 · 266 d flight · 121 d at the asteroid
Asteroid-departure v∞ 1.388 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 4.211 km/s · arrival C3 17.731388 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination -5.2° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 11.846 km/s (inertial, at 125 km altitude) — within the NHATS 12 km/s entry profile
Revolutions: M=0, single branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L1
Asteroid position propagated 13.2 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Download this return grid (JSON)
18026 return cells refused: they arrive at Earth after 2040-12-31 00:00 TDB, beyond Aster's Earth positions.
Showing 1973 return cells that depart the asteroid at or after the 2029-02-14 Venus encounter — hide them
96 return transfers refused: their arc passes within one solar radius of the Sun.
```
**`title` attributes inside the panel:**
```text
1.388 km/s (2039 Jul 02; requested grid)
---
4.211 km/s (2040 Mar 23; requested grid)
---
11.846 km/s (2040 Mar 23; requested grid)
```
**Details block opened:**
```text
[details.open=true]
Vectors and constants
Earth-arrival v∞
[3.907905, 1.520503, -0.384364] km/s, ICRF equatorial
Asteroid-departure v∞
[0.580000, 0.108473, -1.256068] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[34.111002, -0.217651, -0.173683] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[5.105294, -25.864139, -12.254632] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
```
**Whole panel with details open:**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2039 Jul 02 · arrives at Earth 2040 Mar 23 · 266 d flight · 121 d at the asteroid
Asteroid-departure v∞ 1.388 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 4.211 km/s · arrival C3 17.731388 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination -5.2° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 11.846 km/s (inertial, at 125 km altitude) — within the NHATS 12 km/s entry profile
Revolutions: M=0, single branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L1
Asteroid position propagated 13.2 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Earth-arrival v∞
[3.907905, 1.520503, -0.384364] km/s, ICRF equatorial
Asteroid-departure v∞
[0.580000, 0.108473, -1.256068] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[34.111002, -0.217651, -0.173683] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[5.105294, -25.864139, -12.254632] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
Download this return grid (JSON)
18026 return cells refused: they arrive at Earth after 2040-12-31 00:00 TDB, beyond Aster's Earth positions.
Showing 1973 return cells that depart the asteroid at or after the 2029-02-14 Venus encounter — hide them
96 return transfers refused: their arc passes within one solar radius of the Sun.
```
**D-17 download:** suggested file name `aster-return-asteroid-1999_AO10-2039-03-03.json` (8287080 bytes, deleted, not kept)

Screenshots: before-pin (D-2?) → `shots/pk-1999AO10-show__1-before-pin.jpg`; computing (D-34) → `shots/pk-1999AO10-show__2-computing-d34.jpg`; after-pin settled → `shots/pk-1999AO10-show__3-after-pin.jpg`; details open → `shots/pk-1999AO10-show__4-details-open.jpg`

### 3.7 `/v2/porkchop/?body=2022%20SL6`
- Retrieved 2026-12-09T06:53:39.284Z; HTTP 200; page title "Aster V2 — Porkchop"; bad HTTP responses: []; console errors: []
- Pin button used: "Lowest departure C3 among cells arriving before the 2033-09-26 Earth encounter 1.083438 km²/s² (200×100 grid · 25.7 d × 16.6 d steps) · families M=0 + M=1 · Departure 2030 Feb 24 · TOF 647.399 d" (disabled: false)
- Before pinning is D-2 text ("Pin a cell to see its paired return."): **true**
- After the click: D-34 ("Computing the paired return…") observed: **true**; settled out of D-34: **true** after 849 ms
- Panel transitions (ms after click → first 120 chars): [{"ms":2,"head":"Return leg — asteroid to Earth\nComputing the paired return (M=0 and M=1)…"},{"ms":849,"head":"Return leg — asteroid to Earth\nReturn departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a "}]

**Before pinning:**
```text
Return leg — asteroid to Earth
Pin a cell to see its paired return.
```
**After pin, settled (details closed):**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2032 Oct 19 · arrives at Earth 2033 Oct 03 · 349 d flight · 320 d at the asteroid
Asteroid-departure v∞ 1.090 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 8.590 km/s · arrival C3 73.796073 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination 73.1° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 14.014 km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile
Entry-control Δv 3.963 km/s — a burn on approach that lowers the entry speed to 12 km/s
Revolutions: M=0, single branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L1
Asteroid position propagated 6.5 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Download this return grid (JSON)
1900 return cells hidden: they depart the asteroid at or after the 2033-09-26 Earth encounter — show them
675 return transfers refused: their arc passes within one solar radius of the Sun.
```
**`title` attributes inside the panel:**
```text
1.090 km/s (2032 Oct 19; requested grid)
---
8.590 km/s (2033 Oct 03; requested grid)
---
14.014 km/s (2033 Oct 03; requested grid)
---
3.963 km/s (2033 Oct 03; requested grid)
```
**Details block opened:**
```text
[details.open=true]
Vectors and constants
Earth-arrival v∞
[2.393920, 0.716617, 8.218983] km/s, ICRF equatorial
Asteroid-departure v∞
[-0.823110, 0.655442, 0.285598] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[-4.302084, -14.118338, -9.911240] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[-3.130273, 27.546624, 19.849224] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
```
**Whole panel with details open:**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2032 Oct 19 · arrives at Earth 2033 Oct 03 · 349 d flight · 320 d at the asteroid
Asteroid-departure v∞ 1.090 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 8.590 km/s · arrival C3 73.796073 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination 73.1° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 14.014 km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile
Entry-control Δv 3.963 km/s — a burn on approach that lowers the entry speed to 12 km/s
Revolutions: M=0, single branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L1
Asteroid position propagated 6.5 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Earth-arrival v∞
[2.393920, 0.716617, 8.218983] km/s, ICRF equatorial
Asteroid-departure v∞
[-0.823110, 0.655442, 0.285598] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[-4.302084, -14.118338, -9.911240] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[-3.130273, 27.546624, 19.849224] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
Download this return grid (JSON)
1900 return cells hidden: they depart the asteroid at or after the 2033-09-26 Earth encounter — show them
675 return transfers refused: their arc passes within one solar radius of the Sun.
```
**D-17 download:** suggested file name `aster-return-asteroid-2022_SL6-2031-12-04.json` (14972764 bytes, deleted, not kept)

Screenshots: before-pin (D-2?) → `shots/pk-2022SL6-default__1-before-pin.jpg`; computing (D-34) → `shots/pk-2022SL6-default__2-computing-d34.jpg`; after-pin settled → `shots/pk-2022SL6-default__3-after-pin.jpg`; details open → `shots/pk-2022SL6-default__4-details-open.jpg`

### 3.8 `/v2/porkchop/?body=2022%20SL6&unsupported=show`
- Retrieved 2026-12-09T06:53:47.557Z; HTTP 200; page title "Aster V2 — Porkchop"; bad HTTP responses: []; console errors: []
- Pin button used: "Lowest departure C3 in this grid 1.083438 km²/s² (200×100 grid · 25.7 d × 16.6 d steps) · families M=0 + M=1 · Departure 2030 Feb 24 · TOF 647.399 d" (disabled: false)
- Before pinning is D-2 text ("Pin a cell to see its paired return."): **true**
- After the click: D-34 ("Computing the paired return…") observed: **true**; settled out of D-34: **true** after 857 ms
- Panel transitions (ms after click → first 120 chars): [{"ms":2,"head":"Return leg — asteroid to Earth\nComputing the paired return (M=0 and M=1)…"},{"ms":856,"head":"Return leg — asteroid to Earth\nReturn departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a "}]

**Before pinning:**
```text
Return leg — asteroid to Earth
Pin a cell to see its paired return.
```
**After pin, settled (details closed):**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2032 Oct 19 · arrives at Earth 2033 Oct 03 · 349 d flight · 320 d at the asteroid
Asteroid-departure v∞ 1.090 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 8.590 km/s · arrival C3 73.796073 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination 73.1° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 14.014 km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile
Entry-control Δv 3.963 km/s — a burn on approach that lowers the entry speed to 12 km/s
Revolutions: M=0, single branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L1
Asteroid position propagated 6.5 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Download this return grid (JSON)
Showing 1900 return cells that depart the asteroid at or after the 2033-09-26 Earth encounter — hide them
675 return transfers refused: their arc passes within one solar radius of the Sun.
```
**`title` attributes inside the panel:**
```text
1.090 km/s (2032 Oct 19; requested grid)
---
8.590 km/s (2033 Oct 03; requested grid)
---
14.014 km/s (2033 Oct 03; requested grid)
---
3.963 km/s (2033 Oct 03; requested grid)
```
**Details block opened:**
```text
[details.open=true]
Vectors and constants
Earth-arrival v∞
[2.393920, 0.716617, 8.218983] km/s, ICRF equatorial
Asteroid-departure v∞
[-0.823110, 0.655442, 0.285598] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[-4.302084, -14.118338, -9.911240] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[-3.130273, 27.546624, 19.849224] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
```
**Whole panel with details open:**
```text
Return leg — asteroid to Earth
Return departures searched 8–730.5 d after arrival (730.5 d is a screening choice, not a sourced value); the return with the lowest asteroid-departure v∞ is shown. Families searched: M=0 and M=1.
Departs the asteroid 2032 Oct 19 · arrives at Earth 2033 Oct 03 · 349 d flight · 320 d at the asteroid
Asteroid-departure v∞ 1.090 km/s — the spacecraft's departure burn in this model
Earth-arrival v∞ 8.590 km/s · arrival C3 73.796073 km²/s² (200×100 grid · 3.6 d × 16.6 d steps)
Arrival declination 73.1° — of the v∞ velocity vector, ICRF equatorial (the incoming radiant has the opposite sign)
Natural entry speed 14.014 km/s (inertial, at 125 km altitude) — above the NHATS 12 km/s entry profile
Entry-control Δv 3.963 km/s — a burn on approach that lowers the entry speed to 12 km/s
Revolutions: M=0, single branch
Orbit elements: computed from a JPL Horizons state vector at 2026 May 01 (replacing JPL SBDB's elements) · tier L1
Asteroid position propagated 6.5 years from its orbit epoch (2026 May 01)
Not evaluated: B-plane, entry flight-path angle, entry location, atmosphere-relative entry speed, Earth–Moon capture, catch feasibility.
Vectors and constants
Earth-arrival v∞
[2.393920, 0.716617, 8.218983] km/s, ICRF equatorial
Asteroid-departure v∞
[-0.823110, 0.655442, 0.285598] km/s, ICRF equatorial
Lambert endpoint velocity at asteroid departure
[-4.302084, -14.118338, -9.911240] km/s, ICRF equatorial
Lambert endpoint velocity at Earth arrival
[-3.130273, 27.546624, 19.849224] km/s, ICRF equatorial
μ (Sun)
132712440018 km³/s²
Download this return grid (JSON)
Showing 1900 return cells that depart the asteroid at or after the 2033-09-26 Earth encounter — hide them
675 return transfers refused: their arc passes within one solar radius of the Sun.
```
**D-17 download:** suggested file name `aster-return-asteroid-2022_SL6-2031-12-04.json` (14972765 bytes, deleted, not kept)

Screenshots: before-pin (D-2?) → `shots/pk-2022SL6-show__1-before-pin.jpg`; computing (D-34) → `shots/pk-2022SL6-show__2-computing-d34.jpg`; after-pin settled → `shots/pk-2022SL6-show__3-after-pin.jpg`; details open → `shots/pk-2022SL6-show__4-details-open.jpg`

## 4. Compare — `/v2/compare/?bodies=99942,433,391508,2022%20SL6`
- Retrieved 2026-12-09T06:52:41.231Z; HTTP 200; bad HTTP: []; console errors: []
- Return burn column index (0-based, in thead): 9

**Header cells (text | title | aria-label):**
```text
[0] "TARGET" | title=null | aria=null
[1] "FIDELITY TIER" | title=null | aria=null
[2] "BEST PRACTICAL WINDOW" | title=null | aria=null
[3] "DISTINCT WINDOWS" | title=null | aria=null
[4] "WIDEST WINDOW" | title=null | aria=null
[5] "DELIVERED MASS — FALCON HEAVY — EXPENDABLE" | title=null | aria=null
[6] "THRESHOLD" | title=null | aria=null
[7] "SIZE (FROM BRIGHTNESS)" | title=null | aria=null
[8] "ORBIT QUALITY" | title=null | aria=null
[9] "RETURN BURN\nCompare searches single-revolution (M=0) returns only; for about half of bodies an M=1 return is cheaper, so this burn is an upper bound there." | title=null | aria=null
```
**Return burn column cells per row:**
```text
{"text":"0.0160 km/s asteroid-departure v∞ · departs 2028-06-19","title":"0.0160 km/s (2028 Jun 19; requested grid)"}
{"text":"3.03 km/s asteroid-departure v∞ · departs 2033-08-29","title":"3.03 km/s (2033 Aug 29; requested grid)"}
{"text":"1.09 km/s asteroid-departure v∞ · departs 2032-10-19","title":"1.09 km/s (2032 Oct 19; requested grid)"}
{"text":"—","title":null}
```
**All table rows (cell text, tab-separated):**
```text
99942 Apophis (2004 MN4)nondominated show porkchop show unsupported windows	L1 supported through 2028-09-12	1.06 km²/s² (731×100 grid · 7.0 d × 16.6 d steps) · single-revolution (M=0) departs 2027-06-03 · 349 d transfer 11 of the 13 windows that qualify without the filter have their best transfer (departure date and flight time) in no window that qualifies once arrivals at or after the 2028-09-12 Earth encounter are excluded — turn off the filter lowest supported C3 1.06 km²/s² (731×100 grid · 7.0 d × 16.6 d steps); cells arriving at or after the 2028-09-12 Earth encounter are excluded	3 2 meet the breadth qualifier (a window at least 2 departure cells wide: 14.0 days; one cell is 7.00 days)	196 d window — 29 departures in this window, 7.00 d sampling	10,047 kg delivered after 1.20 km/s ΔV budget launch payload at C3 1.06 km²/s²: 14,727 kg, interpolated between C3 0.00 km²/s² at 15,010 kg and C3 10.0 km²/s² at 12,345 kg (official-published curve)	6.06 km²/s² 5 km²/s² above this body's lowest supported C3 of 1.06 km²/s²	496 m – 878 m estimated from brightness (H 19.09) across dark-to-bright surface reflectivities (0.053–0.166) — an assumption, not a measurement at the survey-average reflectivity 0.14 assumed elsewhere in this tool: ≈ 540 m; a high-reflectivity surface (0.6) could shrink this ≈2.1×; a low-reflectivity surface (0.07) could enlarge it ≈1.4×	U = 0 tightly determined orbit — our banding, not an official tier < 1.0 arcsec of in-orbit drift per decade (MPC uncertainty scale 0–9) MPC: "The U value should not be used as a predictor for the uncertainty in the future motion of NEAs."	0.0160 km/s asteroid-departure v∞ · departs 2028-06-19
433 Eros (A898 PA)dominated show porkchop	L2 error exceeds certified bound	1.64 km²/s² (731×100 grid · 7.0 d × 16.6 d steps) · single-revolution (M=0) departs 2032-06-11 · 266 d transfer global minimum 1.64 km²/s² (731×100 grid · 7.0 d × 16.6 d steps)	2 2 meet the breadth qualifier (a window at least 2 departure cells wide: 14.0 days; one cell is 7.00 days)	91.1 d window — 14 departures in this window, 7.00 d sampling	9,942 kg delivered after 1.20 km/s ΔV budget launch payload at C3 1.64 km²/s²: 14,573 kg, interpolated between C3 0.00 km²/s² at 15,010 kg and C3 10.0 km²/s² at 12,345 kg (official-published curve)	6.64 km²/s² 5 km²/s² above this body's own floor of 1.64 km²/s²	27.3 km – 48.2 km estimated from brightness (H 10.39) across dark-to-bright surface reflectivities (0.053–0.166) — an assumption, not a measurement at the survey-average reflectivity 0.14 assumed elsewhere in this tool: ≈ 29.7 km; a high-reflectivity surface (0.6) could shrink this ≈2.1×; a low-reflectivity surface (0.07) could enlarge it ≈1.4×	U = 0 tightly determined orbit — our banding, not an official tier < 1.0 arcsec of in-orbit drift per decade (MPC uncertainty scale 0–9) MPC: "The U value should not be used as a predictor for the uncertainty in the future motion of NEAs."	3.03 km/s asteroid-departure v∞ · departs 2033-08-29
(2022 SL6)dominated show porkchop show unsupported windows	L1 supported through 2033-09-26	2.30 km²/s² (731×100 grid · 7.0 d × 16.6 d steps) · single-revolution (M=0) departs 2031-01-10 · 332 d transfer 2 of the 4 windows that qualify without the filter have their best transfer (departure date and flight time) in no window that qualifies once arrivals at or after the 2033-09-26 Earth encounter are excluded — turn off the filter lowest supported C3 2.30 km²/s² (731×100 grid · 7.0 d × 16.6 d steps); cells arriving at or after the 2033-09-26 Earth encounter are excluded	6 3 meet the breadth qualifier (a window at least 2 departure cells wide: 14.0 days; one cell is 7.00 days)	91.1 d window — 14 departures in this window, 7.00 d sampling	9,822 kg delivered after 1.20 km/s ΔV budget launch payload at C3 2.30 km²/s²: 14,397 kg, interpolated between C3 0.00 km²/s² at 15,010 kg and C3 10.0 km²/s² at 12,345 kg (official-published curve)	7.30 km²/s² 5 km²/s² above this body's lowest supported C3 of 2.30 km²/s²	44.8 m – 79.3 m estimated from brightness (H 24.31) across dark-to-bright surface reflectivities (0.053–0.166) — an assumption, not a measurement at the survey-average reflectivity 0.14 assumed elsewhere in this tool: ≈ 48.8 m; a high-reflectivity surface (0.6) could shrink this ≈2.1×; a low-reflectivity surface (0.07) could enlarge it ≈1.4×	U = 7 orbit solution is highly uncertain — JPL’s published threshold (code ≥ 7) < 33121 arcsec of in-orbit drift per decade (MPC uncertainty scale 0–9) MPC: "The U value should not be used as a predictor for the uncertainty in the future motion of NEAs."	1.09 km/s asteroid-departure v∞ · departs 2032-10-19
391508 (2007 RV17)insufficient data show porkchop show unsupported windows	L1 supported through 2026-06-01	No window qualifies once arrivals at or after the 2026-06-01 Venus encounter are excluded; 7 windows qualify without the filter — turn off the filter	0 0 meet the breadth qualifier (a window at least 2 departure cells wide: 14.0 days; one cell is 7.00 days)	—	— no window qualifies with the filter on	—	491 m – 870 m estimated from brightness (H 19.11) across dark-to-bright surface reflectivities (0.053–0.166) — an assumption, not a measurement at the survey-average reflectivity 0.14 assumed elsewhere in this tool: ≈ 535 m; a high-reflectivity surface (0.6) could shrink this ≈2.1×; a low-reflectivity surface (0.07) could enlarge it ≈1.4×	U = 0 tightly determined orbit — our banding, not an official tier < 1.0 arcsec of in-orbit drift per decade (MPC uncertainty scale 0–9) MPC: "The U value should not be used as a predictor for the uncertainty in the future motion of NEAs."	—
```
**`<main>` innerText (full):**
```text
(null)
```
Screenshot: `shots/compare__bodies-99942-433-391508-2022SL6.jpg`


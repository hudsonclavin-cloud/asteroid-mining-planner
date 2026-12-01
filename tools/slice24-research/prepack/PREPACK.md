# Slice 24 (Living Sky) — pre-research pack

**LEADS-grade research.** Nothing here is a DEC, an OQ closure or a locked fact. Written read-only by the S20_BURN run
(dispatch COPY-VERSION `S20-BURN-2026-11-28-A`, task G24) on the laptop, base `d0f1fc8`. Every `path:line` below was read
from the tree at that commit. The probe raw body is in `C:\Users\hudso\s20-burn-store\probes\g24\` (not committed).

## 1. Scope (quoted from `strategy/ASTER_ROADMAP_2026-11.md` §2-§3)

**MISSING.** `strategy/ASTER_ROADMAP_2026-11.md` was not attached to the S20_BURN session and exists nowhere on the
laptop or in any git ref (see `tools/slice20-research/burn/LOG.md`, T1). No scope text is quoted from it.

Nearest committed statements (older numbering; "Living Sky" was Slice 21-23 in the superseded August plan and "Slice 22" in the 2026-11-03 ephemeris ruling):

- `strategy/ASTER_ROADMAP_2026-08.md:87` — "## §3. Slices 21–23 — Living Sky Arc (new, from 2026-08-02 direction)"; `:95-106` ("### Slice 21 — Planets & Sites"): "Earth orientation done right: ERA/CIO chain per P2 (§9); WGS84 geodetic → ECEF → inertial site math (ellipsoidal, not spherical — 21.4 km flattening); texture seam aligned by a single audited constant rotation with the three-truth-point check …; launch/landing site markers from authoritative sources …; Uranus/Neptune added (absent from the shipped view — R2 premise correction); visual fidelity pass; the label system (toggleable, decluttered). Frame chain gets audit treatment."
- `tools/slice20-research/ephemeris-roll/MANIFEST.md:17-19` — "The real fix (per-body coverage: planets long, moon systems rolling) is Slice 22 Living Sky."
- `strategy/SLICE21_QOL_BACKLOG_TRIAGED.md:1` — "# Slice 21 (Living Sky) — QOL backlog, triaged" (mapped to files in section 2).

## 2. Code map (read from the code)

**The vendored kernel.** `vendor/naif/pck00010.tpc` exists: 126,143 bytes, 4,062 lines, 0 CR bytes, sha256 `59468328349aa730d18bf1f8d7e86efe6e40b75dfb921908f99321b3a7a701d2`; header `KPL/PCK`, "By: Nat Bachman (NAIF) 2011 October 21" (`:7`), version description `:129-133` ("This file was created on October 21, 2011 at NASA's Navigation and Ancillary Information Facility (NAIF)"). **It is byte-identical to NAIF's copy** (probe below).

**Planetary pole and prime-meridian lines in it** (each triple is the three polynomial coefficients exactly as the file writes them; the units and the time argument are defined in the kernel's own comment block, which this pack does not quote. The assignments that matter for a spin axis are `POLE_RA`, `POLE_DEC` and `PM`):

| Planet | Line | Text in the file |
|---|---|---|
| Mercury | 965-967 | `BODY199_POLE_RA = ( 281.0097 -0.0328 0. )`, `BODY199_POLE_DEC = ( 61.4143 -0.0049 0. )`, `BODY199_PM = ( 329.5469 6.1385025 0. )` |
| Venus | 1013-1015 | `BODY299_POLE_RA = ( 272.76 0. 0. )`, `BODY299_POLE_DEC = ( 67.16 0. 0. )`, `BODY299_PM = ( 160.20 -1.4813688 0. )` |
| Earth | 1032-1034 | `BODY399_POLE_RA = ( 0. -0.641 0. )`, `BODY399_POLE_DEC = ( 90. -0.557 0. )`, `BODY399_PM = ( 190.147 360.9856235 0. )` |
| Mars | 1146-1148 | `BODY499_POLE_RA = ( 317.68143 -0.1061 0. )`, `BODY499_POLE_DEC = ( 52.88650 -0.0609 0. )`, `BODY499_PM = ( 176.630 350.89198226 0. )` |
| Jupiter | 670-672 and again 1216-1218 (identical values) | `BODY599_POLE_RA = ( 268.056595 -0.006499 0. )`, `BODY599_POLE_DEC = ( 64.495303 0.002413 0. )`, `BODY599_PM = ( 284.95 870.5360000 0. )` |
| Saturn | 1297-1299 | `BODY699_POLE_RA = ( 40.589 -0.036 0. )`, `BODY699_POLE_DEC = ( 83.537 -0.004 0. )`, `BODY699_PM = ( 38.90 810.7939024 0. )` |
| Uranus | 1332-1334 | `BODY799_POLE_RA = ( 257.311 0. 0. )`, `BODY799_POLE_DEC = ( -15.175 0. 0. )`, `BODY799_PM = ( 203.81 -501.1600928 0. )` |
| Neptune | 1378-1380 | `BODY899_POLE_RA = ( 299.36 0. 0. )`, `BODY899_POLE_DEC = ( 43.46 0. 0. )`, `BODY899_PM = ( 253.18 536.3128492 0. )` |

(Pluto, `BODY999_*`, `:1467-1469`, not needed here.) Venus (-1.4813688) and Uranus (-501.1600928) have negative `PM` second coefficients as written. The file's own radii lines for Earth appear four times (`src/v2/core/constants/README.md:39`: lines 555, 562, 831, 3362), a reminder that this kernel repeats some blocks (Jupiter's pole appears twice, above).

**The code path that orients planets today: a render-only tilt about +X, no pole-from-kernel, no spin.**

| What | File:line |
|---|---|
| Hard-coded tilts: `export const MARS_RENDER_TILT_RAD = THREE.MathUtils.degToRad(25.19);` and `const SATURN_RENDER_TILT_RAD = THREE.MathUtils.degToRad(26.7);` | `src/v2/app/solar-system/runtime.ts:94`, `:96` |
| Mars: `marsTiltGroup.rotation.x = MARS_RENDER_TILT_RAD;` and the mesh added into it | `runtime.ts:701-720`, `:1257` (`marsTiltGroup.add(mesh)`) |
| Saturn: `saturnTiltGroup.rotation.x = SATURN_RENDER_TILT_RAD;`, mesh and rings added into it | `runtime.ts:1243-1248`, `:1272` |
| Jupiter and the others: no tilt group; Jupiter oblate module is `src/v2/render/jupiter-oblate.ts` (documented `jupiter-oblate.md`) | `render/jupiter-oblate.ts` |
| Rotation of any planet about its own axis | none: `grep rotat` over `runtime.ts` finds only the two tilt groups and the axis-triad counter-rotation (`:1320`); `src/v2/render/mars-oblate.md:54`: "Body rotation rendering remains deferred. Slice 6 uses a static render-only tilted oblate figure only." |
| **The page's own disclaimer** | `runtime.ts:995-997`: "Planet spin axes and Saturn's ring plane are not oriented correctly yet. Don't read pole or ring directions from this view." |
| Pole constants in code | **none**: `grep -i "poleRa\|poleDec\|pole_ra\|primeMeridian\|rotationPeriod"` over `src/v2/**/*.ts` returns nothing; the only obliquity constant is the ecliptic one, `src/v2/core/units.ts:5` (`J2000_ECLIPTIC_OBLIQUITY_RAD = 84381.448 * ARCSECONDS_TO_RADIANS`), used at `runtime.ts:265-270`, `core/propagators/keplerian.ts:90-95`, `boundary/horizons.ts:299-305` |
| Uranus and Neptune in the shipped view | **absent**: they appear only under `src/v2/prototypes/renderer-test/` (`atmosphere.ts:36-37`, `materials.ts:58`, `main.ts:57-58`) |
| Slice 19.5's plan for this, not implemented in `src/v2` as of this commit (no pole constants above) | `src/v2/SLICE_19_5_FOUNDING.md:229` ("G: pole data in `vendor/naif/pck00010.tpc` and the oblate/ring modules"), `:343-346` ("G1: read pole RA/Dec for each body from the vendored `pck00010.tpc` into core constants [P]. Verify-before-lock against the kernel text. G2: orient each body's pole from RA/Dec in the scene's ICRF basis, with the texture prime meridian if available, else stated as unmodelled.") |
| Existing tilt-versus-pole research | `tools/slice3-research/pck-extraction.md`, `tools/slice4-research/pck-extraction.md`, `tools/slice6-research/pck-extraction.md`; radii extraction with kernel line numbers: `src/v2/core/constants/README.md:7`, `:39`, `:41`, `:53-63` |

**Mapping of `strategy/SLICE21_QOL_BACKLOG_TRIAGED.md` items to files.** "Code found" is a `grep` result at `d0f1fc8`; it is not browser verification.

| Backlog item | Where it would live / what exists | File:line | Status found |
|---|---|---|---|
| C1 marker size 8 px, not 6 | `DEFAULT_MIN_HALO_DIAMETER_PX = 8`; per-body floor | `src/v2/render/halos.ts:9`, `:38-40` (`getMinimumHaloDiameterPx`) | constant matches the correction |
| C2 frame convention unverified | `TOP_DOWN_ECLIPTIC_NORMAL_ICRF` | `runtime.ts:361`, used `:490` (the backlog's "runtime.ts:447" is stale) | frame label still needs the transform-chain recon |
| T1-1 pan | `panOffsetM` | `runtime.ts:1417-1425`, reset `:1677` | code present |
| T1-2 home button | top-down preset key `'t'` (`TOP_DOWN_PRESET_KEY`) | `runtime.ts:100`, `:161-162` | key exists; a persistent button not searched for by name |
| T1-3 "?" overlay, T1-4 shortcut badges | `shortcut-help-button` with `'?'`; key table incl. "scrub time" | `runtime.ts:1080-1083`, `:1125-1144` | overlay present; tooltip badges not checked |
| T2-1 scale/frame chips | a "Scale — distances true scale (1 unit = 1 m); planet, moon and Sun radii true scale; aste…" line | `runtime.ts:1029` | scale line present; a verified frame line not found |
| T2-2 axis triad | `AxisTriad` | `src/v2/render/axis-triad.ts`; `runtime.ts:52`, `:1321`, `:2343` | present |
| T2-3 target/frame/time readout | `renderDateHud`, `buildLightTimeReadout` | `runtime.ts:659`, `:74`; `app/solar-system/light-time.ts` | date HUD and light-time present (K4, promoted to Slice 19 in the backlog) |
| T3-1 click priority | `THREE.Raycaster`, `ASTEROID_POINT_RAYCAST_PIXEL_THRESHOLD = 8` | `runtime.ts:90`, `:1445`, `:1952` | picking exists; the semantic-rank rule was not read |
| T3-2 label collision | body-occluder logic | `runtime.ts:1978`, `:2004` | partial (occlusion by bodies), no collision tiers found |
| T3-3 disambiguation picker | not found | | absent |
| T4-1 ecliptic plane / reference grid | `GridHelper`, "ecliptic plane" | | **not found** |
| T4-2 Frame Selected / Frame All | `frameAll`, `fitToView` | | **not found** |
| Titan focus key | `'k'` | `runtime.ts:161-162`, `:193` (`FOCUS_BODY_TO_KEYS`) | fixed (Slice 17 B0a) |
| Footer "click for details" concatenation | `FOOTER_CLICK_HINT = 'click for details'` | `src/v2/app/catalog-list/honesty-disclosure.ts:37` | still logged as open in `SLICE_20_FOUNDING.md:466-468` ("Missing space between … 'APOC3'") |

## 3. Existing evidence that binds this slice

- `runtime.ts:997`, the on-page disclaimer above, is the honesty baseline: any new orientation must remove or change that sentence only when it is true.
- `src/v2/render/mars-oblate.md:9`, `:50-54` and `saturn-oblate.md:25` document the render-only tilt as a deliberate Slice 4/6 choice ("tilted `26.7°` from the `FRAME_SATURN_J2000_ICRF` `Z` axis at the render layer"), kept off the moon states, which are already in the planet's own frame (`runtime.ts:711-718`).
- DEC-12-2 (LOCKED, `INVARIANTS.md:57-59`) on frames: "DLA components are already ICRF/equatorial … NO rotation." Any pole-from-RA/Dec work happens in the ICRF basis the pole angles are defined in; the scene's up vector is ecliptic (`TOP_DOWN_ECLIPTIC_NORMAL_ICRF`), so the two must be reconciled explicitly (C2).
- `MANIFEST.md:17-19` and `:11`: the rolling fixtures end 2027-03-31; "per-body coverage: planets long, moon systems rolling" is this slice's named fix, and `SLICE_11_FOUNDING.md:169` priced a long swap of the inner fixture at ~48× load and ~67× retained heap.
- INV-025 / INV-026 (trust-surface numbers come from a verified source) govern any new on-screen label (`strategy/SLICE21_QOL_BACKLOG_TRIAGED.md:C1`).

## 4. Data needs

| Dataset | Source | Licence / terms | Reachable? |
|---|---|---|---|
| Planet pole RA/Dec and prime meridian (IAU 2009 values as in `pck00010.tpc`) | already vendored, `vendor/naif/pck00010.tpc` | **MISSING.** The header carries no licence or copyright statement (searched for acknowledg, copyright; only NAIF process text at `:167-174`); NAIF's usage page was not read | local; probe below |
| Newer rotation models (`pck00011.tpc` or later) | NAIF generic kernels | MISSING (not read) | not probed |
| Planet textures and earth orientation (ERA/CIO, UT1) | named in the August scope text | MISSING (not read) | not probed |
| Long-span ephemerides for Jupiter and the outer planets | Horizons (see G21, G22 packs) | MISSING | Jupiter and Saturn 2041 reachable (G21) |

**Probe**

| Request | UTC | HTTP | Bytes | sha256 |
|---|---|---|---:|---|
| `GET https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00010.tpc` | 2026-11-28T07:55:22Z | 200 | 126,143 | `59468328349aa730d18bf1f8d7e86efe6e40b75dfb921908f99321b3a7a701d2` |

The response is **byte-identical** to `vendor/naif/pck00010.tpc` (`Buffer.compare` = 0).

## 5. Candidate open questions

- **OQ-24-1** — Which PCK is the source of truth for pole and prime meridian (`pck00010.tpc`, 2011, as vendored, or a later one): closes with the NAIF directory listing and the header of each (not read here).
- **OQ-24-2** — In what basis does the scene apply the pole: the angles are ICRF RA/Dec, the scene's top-down normal is ecliptic (`runtime.ts:361`): closes with the C2 transform-chain recon.
- **OQ-24-3** — Does a planet spin (PM with its rate) in the 3D scene, or only the pole is oriented: closes with a ruling on whether rotation is a visual feature (Mars oblate doc defers it) and the `PM` rows above.
- **OQ-24-4** — What replaces the moon systems' dependence on the tilt group (`runtime.ts:711-718`) once the tilt comes from the pole: closes with a test that moons stay in their own frames.
- **OQ-24-5** — Do Uranus and Neptune enter, and with which ephemerides (none in `src/v2/data`): closes with G21/G22's long-span Horizons fixtures and the band design.
- **OQ-24-6** — How are the QOL "not found" items prioritized (frame selected/all, reference grid, click-priority rule, label tiers): closes with a ruling per the backlog's decision rule (`strategy/SLICE21_QOL_BACKLOG_TRIAGED.md`, "Decision rule").
- **OQ-24-7** — Which frame label ships on the chip (backlog C2): closes only with that recon.

## 6. Oracle and validation candidates

1. **Kernel text as the oracle for constants** (verify-before-lock, `SLICE_19_5_FOUNDING.md:343-344`): each constant in code equals the kernel line above; a test compares code constants to values parsed from the vendored file, which is itself byte-identical to NAIF's.
2. **Angle tests** (`SLICE_19_5_FOUNDING.md:345-346`, "Tests assert the angle from +Z …"): the rendered spin axis, expressed in ICRF, makes the angle with +Z equal to 90° minus the kernel's Dec at J2000.
3. **Independent geometry check:** Earth's pole at J2000 is RA 0°, Dec 90° in the kernel (`:1032-1033`), i.e. along ICRF +Z; the scene's Earth axis must be +Z in ICRF, and 23.44° from the ecliptic normal (obliquity constant `units.ts:5`).
4. **Browser checks by Hudson** (AGENTS STOP gate for UI changes), with the three-truth-point idea from the August scope text (Greenwich equator, 90°E equator, north pole) for any Earth texture.
5. **Moons:** Phobos, Deimos and the Saturn and Jupiter moons stay put relative to their planet (existing tests `tests/v2-render-mars-system.test.mjs` and the per-system cutover tests).

## 7. Risks

- **Biggest:** replacing a deliberate render-only tilt with pole-from-kernel can change what every planet-centred view looks like, including the moon systems that currently rely on the tilt group being a sibling, not a parent (`runtime.ts:711-718`); this is a visible regression risk across Mars, Saturn and Jupiter views.
- **Likeliest failure:** a frame mix-up (ICRF angles used in an ecliptic scene), which would still look plausible; the disclaimer at `:997` would then be removed while the axis is wrong.
- **Scope creep:** the August scope text is large (ERA/CIO, WGS84, site markers, Uranus/Neptune, labels) and its own risk note says "fidelity is a bottomless pit" (`ASTER_ROADMAP_2026-08.md:104-105`, "Known trap: fidelity is a bottomless pit.").
- **Out of scope here:** math in `src/v2/core` beyond adding constants (any such change is protected and audit-gated).

## 8. Size

- **Roadmap's estimate: MISSING** (roadmap not supplied).
- **Measured here:** 8 planets' pole/PM triples are in one 126 kB kernel (about 24 lines to read); there are 2 hard-coded tilt constants and 2 tilt groups to replace; 0 pole constants exist in code; Uranus and Neptune are absent from the shipped view; of the 15 QOL rows in the table, 10 have some code present (T3-1 and T3-2 only partly), 3 were not found (T3-3, T4-1, T4-2), 1 is blocked on a recon (C2) and 1 is a logged open bug (the footer text).
- **What changes an estimate:** whether planets spin; whether the QOL tiers are in this slice; whether Uranus/Neptune and long outer-planet ephemerides enter (a new fixture and a payload cost, see G21/G22).

## Addendum 2026-12-01 — roadmap text for sections 1 and 8

The roadmap is now committed at `strategy/ASTER_ROADMAP_2026-11.md` (`734faa6`, sha256 `4f59059ba166a487e8673b3defa5a5748e2ef1c91d9e9f3ae45dd836752a0b59`). Sections 1 and 8 above are kept as written; this addendum supplies what they marked MISSING. The roadmap, adopted 2026-11-27, governs slice names and numbers.

**Section 1, from the roadmap's §2:**

| Slice | Name | Headline | Carried front (first) | Depends on | Est. h* | Window* |
|---|---|---|---|---|---|---|
| 24 | Living Sky | Planet axes corrected, Uranus and Neptune, launch sites, labels and QOL backlog | G (planetary axes, math-gated) | 21 | 24–32 | ≈ late May → early Jun |

**Section 1, from the roadmap's §3:**

- **24 Living Sky.** Planetary poles from the vendored PCK (G), Uranus and Neptune, launch and landing sites on WGS84, the label system and the triaged QOL backlog. Exit: axes within stated tolerance of reference images.

**Section 8, the roadmap's estimate:** 24–32 hours, window ≈ late May → early Jun; both [Speculative, ±30%] (roadmap §2 footnote).

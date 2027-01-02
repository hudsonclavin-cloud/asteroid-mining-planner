# SLICE 21 — HORIZON — FOUNDING DOCUMENT

STATUS: DRAFT — not locked. Hudson rules the PROPOSED DECs and the open questions, and locks with a dated line in §9.
Repo home when committed: `src/v2/SLICE_21_FOUNDING.md` (protected path; Hudson hand-commits).
Additive-only once committed. Written by Nova on 2026-12-26 at main = `30ec64f`; revised 2026-12-27 at `0555bd6` with the
full-catalog porkchop sweep: fact 7, DEC-21-4, OQ-21-12, and what is done in Fronts 1 and 2.

Each DEC says where its authority comes from. RULED means Hudson ruled it on the date given. PROPOSED means it waits for
the lock. The six rulings X-1 to X-6 of 2026-12-26 rest on Hudson's "go" of 22:33 EST, which Nova reads as "all as
recommended". Locking this document confirms that reading or corrects it.

## §1. Purpose and scope

Aster's planner stops at 2040 and shows one fixed 14-year grid. Slice 21 carries the position data to the end of 2060,
lets the user choose the departure dates, and makes the catalog's headline numbers rest only on windows Aster can stand
behind. Every label must be true for the range the user chose.

**Exit line** (`strategy/ASTER_LOCK_21_25_2026-12-09.md` §3, unchanged): no Earth-date refusal before 2060; regenerated
caches with provenance tests; the porkchop grid's span is chosen by the user, and every label is true for the chosen
span.

IN SCOPE: Fronts 1 to 6 (§6).

OUT OF SCOPE (each with its destination):
- Any change to how asteroid positions are computed, and the refresh of out-of-date catalog orbits: Slice 22 (lock §3;
  ruling 3 of 2026-12-26).
- Drawing Uranus and Neptune: Slice 24. A longer time range for the 3D page: Slice 23. Slice 21 ships the data both use.
- Hiding the other bodies on selection (UI-R3): Slice 23. The label system: Slice 24.
- One object under two designations: Slice 25 (lock §3). Four new cases are logged in §2.
- A time-of-flight range, and date ranges on Compare (lock §3).

**Lock rule 1 applies.** Nothing on the must list moves to another slice. A problem found inside the slice is fixed
inside it. A new feature goes to a later slice. So this document has no cut list (§5).

## §2. Inputs and pre-research

| Input | What it settles | Where |
|---|---|---|
| Charter rulings, 2026-12-16 | S21-R1 to S21-R14, all (a) | `tools/slice21-research/S21_CHARTER_RULINGS_2026-12-16.md` |
| Long run 1219 | Data steps, edge windows, range cost, last valid date | `tools/slice21-research/longrun-1219/` |
| UI recon 1218 and rulings, 2026-12-19 | UI-R1 to UI-R3, LR-R1 to LR-R4 | `tools/slice21-research/ui-recon-1218/` |
| Night A, 2026-12-24 | The ten-body pull to 2060, raw answers kept | `tools/slice21-research/night-1224/WS1/` |
| Christmas burn, 2026-12-25 | Loader, date range, cache, refresh job, tests: patches and measurements | `tools/slice21-research/xmas-1225/` (evidence branch, lands after Front 2) |
| Full JPL pull, 2026-12-26 | 41,891 of 41,906 bodies, weekly to 2060-12-27 | `tools/slice22-research/full-pull-1226/` (same) |
| Porkchop sweep, 2026-12-27 | C3, best window and return leg of 41,891 bodies, Aster's positions against JPL's | `tools/slice22-research/porkchop-sweep-1227/` (same) |

**Measured facts this document rests on.** Nova recomputed the ones marked (N); the others are the run's own numbers.

1. Position data at the ruled steps stays within 0.386 km of JPL at all 217,311 interval midpoints from 2026 to 2060
   (worst: Uranus). Night A's three-window check gave 0.377 km by another route.
2. The 3D page loads 155.0 MB of files today. 127.7 MB of that is the catalog and the tier table, each fetched twice (N:
   two callers each in the code). With the burn's loader patches: 84.4 MB. The porkchop page goes from 71.3 to 64.5 MB.
3. The date-range prototype: 8,923 labels checked over 15 bodies and 6 ranges against values recomputed by a separate
   route, none wrong. On the default URL no line is removed and every number and plot pixel is equal.
4. The regenerated cache (N, recounted): 1,259 bodies have no supported window, 1,248 of them outside L0. 3,026 supported
   windows sit on an edge of the grid, 2,433 of them at the shortest flight time.
5. The full pull (N, 2026-12-26): JPL has no data for 15 catalog bodies. Nine are in the destroyed tier (L0) already.
   Three more were destroyed and are shown as ordinary targets. Two no longer resolve to any JPL record. One is a comet
   fragment (73P-AJ) whose answer held no vectors.
6. The same pull (N): 4,419 bodies have a JPL orbit newer than the catalog's 2026-05-01 re-anchor. 1,141 stored states
   are more than 1,000 km from JPL's at their own date, 477 more than 100,000 km, 75 more than 10 million km.
7. The porkchop sweep (N): the best C3 a body shows is within 0.39 km²/s² of the true best for 90% of bodies, and "25 or
   below" is right for all but 36 of 41,890. Single cells are worse, and the error grows with the arrival year. Share of
   cells at C3 50 or below that are within 1 km²/s² of the value from JPL's path:

   | Arrival in | 2026 | 2030 | 2035 | 2040 | 2045 | 2050 | 2060 |
   |---|---|---|---|---|---|---|---|
   | L2 (no warning today) | 99% | 91% | 77% | 65% | 54% | 45% | 33% |
   | L1 before its encounter | 100% | 98% | 92% | 85% | 90% | none | none |

**Contradictions found while drafting**, recorded and not smoothed over:

- **An older draft has this file name.** The parked scaffold branch holds a `SLICE_21_FOUNDING.md` of 2026-11-06 about
  low-thrust scaffolds. It never reached `main`. Its DEC-21 and OQ-21 numbers have no force; this document's do, once
  locked.
- **LR-R2 is reversed (X-1).** Nova recommended it on 741 edge windows. That count held the departure edges only; with
  the shortest flight time it is 3,026. The chip says a departure at or below 25 km²/s² exists, and for these bodies one
  does. DEC-21-8 replaces it.
- **The charter's last departure date is wrong by a day.** S21-R3 says 2060-12-31. The Earth data ends 2060-12-31 00:00
  TDB, so the last valid UTC date is 2060-12-30 (longrun-1219 WS5; confirmed by the burn).
- **"21 of 198 catalog orbits are out of date" overstates it.** 21 had a newer JPL solution; 3 had moved more than
  1,000 km. Fact 6 replaces the sample.
- **The range to 2060 opens years where Aster is mostly wrong cell by cell.** Slice 21 adds the years, Slice 22 fixes the
  positions, and L2 has no warning in between (fact 7). DEC-21-4 as first drafted said "Aster has not checked positions
  that late". That is no longer true. OQ-21-12 asks Hudson.
- **Data to 2060 does not carry the 3D page to 2060.** That page's range is the overlap of 21 bodies, 13 of them moons
  that exist only as 150-day files. The lock puts the longer scene range in Slice 23, so there is no conflict with the
  exit line, which is about Earth-date refusals.
- **Duplicates found by the pull, logged for Slice 25:** 2026 JS4 is 2019 SB11, 2025 NR197 is 2P/Encke, and 2025 MN229 is
  141P/Machholz 2, each with both names in our catalog. 2025 NM2 now resolves to 2021 WL5, which we do not list.

## §3. Decisions

### DEC-21-1 — Position data to 2060. RULED (R-1; LR-R1, 2026-12-19).

- Ten bodies: the Sun, Mercury, Venus, Earth, the Moon, Mars, Jupiter, Saturn, Uranus and Neptune, from 2026-01-01 to
  2060-12-31 TDB.
- Steps: Mercury 6 h, the Moon 12 h, Jupiter 6 h, every other body 1 d. Each body is held to 0.5 km measured held-out
  error, under a published tolerance of 1 km. The page states the measured error per body.
- Source: Night A's committed raw answers, with URL, retrieval time and sha256 (INV-040). No new pull is needed.
- Wherever a new sample falls on a date of the committed 2026-2040 fixture (the Sun, Mercury, Venus, Earth, the Moon and
  Mars; sha256 `b278dd55…`), the two are equal bit for bit. A test checks it.
- Uranus and Neptune ship as data. They become product bodies in Slice 24.

### DEC-21-2 — Chunks and one loader. RULED (S21-R5); the file format is PROPOSED.

- One set of files, split by body and by decade. A page fetches only the bodies and years it uses. The porkchop page
  fetches Earth only.
- No page fetches the same resource twice. The catalog and the tier table go through the same rule.
- Format: Float64 columns, delta then byte-shuffled, in `.bin` files, with a manifest and a provenance file. All ten
  bodies are 10.43 MB raw, against 26.79 MB as JSON.
- The generator is committed, runs from a clean tree, and records commit, host and Node. A test checks the hashes.
- Starting point: `xmas-1225/WS2/patches/0001` to `0004`. They are prototypes. The dispatch re-derives and reviews them.

### DEC-21-3 — A date outside the data is refused. RULED (R-4); scope of "never clamp" PROPOSED.

- The loader and the date-range control refuse a date outside the loaded data, with a reason. They never move it.
- The end of the data is a refusal, not a crash. The burn found that when the Earth series ends where the grid ends, the
  porkchop page stops on an uncaught INV-008 assertion (`xmas-1225/WS2/REPORT.md`). A test covers the last date.
- The 3D page keeps its rolling window and its disclosed clamp ("NOT LIVE · clamped to …"). That behaviour is shown on
  the page, and its range is Slice 23's work.

### DEC-21-4 — What the page says about a late window. PROPOSED; rewritten 2026-12-27. Depends on OQ-21-12.

- With option (a): a pinned cell, a best window and a return leg say how often Aster's C3 agreed with JPL's path to
  1 km²/s² for that tier and that arrival year. The number comes from a small table, never from prose.
- The table is generated from the sweep's stored result by a committed script, with its hash checked by a test. The MCP
  carries the same field.
- L1 after its encounter keeps today's warning and filter.
- Aster still moves asteroids by two-body motion until Slice 22. The line goes away, or its numbers improve, when Slice 22
  ships.
- The burn lists eleven places (`xmas-1225/WS2/disclosure-inventory.tsv`). The wording goes through the copy sheet
  (DEC-21-14).
- The close-approach table still ends at 2045-06-06. A surface that rests on it says so for a later window.

### DEC-21-5 — The departure date range. RULED (R-4); details PROPOSED from the burn's rulings list.

- Two date inputs, Apply, and Reset. The grid keeps 200 × 100 cells and is recomputed over the chosen dates.
- The bounds come from the loaded data, never from a constant: 2026-01-01 to 2060-12-30 with DEC-21-1's data. The
  shortest span is 60 days.
- URL: `from` and `to`, YYYY-MM-DD. A missing side takes the default date. A refused URL shows the reason and computes
  nothing.
- The browser's own date inputs stay, and the chosen range is printed beside them as YYYY-MM-DD.
- A pin outside the new range is cleared, with a reason. A pin inside it moves to the nearest column, and the page says
  so.
- The body switch keeps the range. Compare and the demo do not (lock §3). The guided tour always runs on the default
  range.
- A new request replaces one in flight. No frame may show an old grid under new labels.
- The empty-extremes panel (B2) gets a designed state: on a late range it is the first thing many bodies show.
- Carried with this front, as the lock names them: B2, B3, B6, B12, B14 and the departure-window wording.

### DEC-21-6 — The half-step label. RULED (R-3); rounding PROPOSED.

- Every "lowest C3" on the planner, Compare and the MCP states the departure step and that the date is good to half a
  step.
- The half step is rounded up at the last printed digit, so the page never claims more accuracy than it has: 12.847 d
  prints 12.9 d. A step under 1 d prints three significant figures.

### DEC-21-7 — The default page. RULED (R-4; X-5, 2026-12-26).

- With no `from` or `to`: the same grid, the same numbers and the same plot pixels as today. The golden numbers hold. No
  line is removed. The labels this document rules are added.
- With Earth data to 2060, pins late in the default grid gain return-leg cells. That is the intended gain. The slice's
  notes say so.

### DEC-21-8 — The catalog's headline window. RULED (R-5; X-1 and X-2, 2026-12-26). Replaces LR-R2.

- The headline C3, its date and the LOW C3 chip use the best supported window.
- A supported window on the grid's edge keeps its headline and its chip. Its number is marked "at grid edge", because a
  lower one may exist outside the grid. All four edges count: first and last departure, shortest and longest flight.
- A body with no supported window shows a plain refusal in place of the headline C3 and has no chip. The overall best
  stays in the detail, flagged "not certified". PROPOSED: the L0 bodies get the same refusal. Today their C3 is dimmed but
  still shown.
- The 3D point colours follow the same status (ruled 2026-12-25).

### DEC-21-9 — One cache regeneration, at the slice's end. RULED (S21-R4, S21-R9, lock rule 5); storage PROPOSED.

- The screening span stays 2026-2040 and the catalog says so.
- Four fields are added to every row: supported C3, date, flight time, and the edge flag. This costs about 0.3 MB more
  over the wire than storing them only where they differ, and needs no new reader.
- It fixes B4-F14 (the metadata says 1,826 days; the generator stops at 1,802) and B4-F15 (the script hash). The file
  records commit, host and Node, and a test checks the hashes.
- Two machines agree when displayed values are exact and `minC3` is within 1e-12 relative (DEC-20-15).
- DEC-21-10 lands first, so the regeneration runs once, on a corrected catalog.

### DEC-21-10 — Destroyed and vanished bodies. RULED for 2008 TC3 and 2014 AA (X-6, 2026-12-26); the rest PROPOSED.

- **Destroyed, not flagged: 2008 TC3, 2014 AA and 2026 JN4.** JPL refuses all three after their impact times (2008-10-07,
  2014-01-02, 2026-05-15). They join L0 with JPL's own termination time. 2026 JN4 shows a LOW C3 chip today (1.50).
- **Wrong orbits: 2008 TC3 and 2014 AA.** Their stored orbits stay beyond 2.9 and 2.6 au, so they belong to other bodies.
  The page stops showing them as these asteroids' orbits.
- **No JPL record: 2015 FF415 and 2011 WE.** Both show a LOW C3 chip today (0.03 and 0.12). They get the refusal of
  DEC-21-8 and a sentence saying that JPL no longer lists the designation. One recorded request each confirms the status
  before anything changes.
- **Cause.** The re-anchor scripts of May 2026 (`tools/slice9-ingestion/`) never compare the name JPL returns with the
  name they asked for. [Likely] that is how the wrong orbits got in. Every script that writes catalog states now refuses
  an answer whose target name does not match, and a test plants a mismatch.
- The refresh job's coverage check (DEC-21-11) does not cover this. A destroyed body is found only by asking JPL about it.

### DEC-21-11 — The monthly sky-data job. RULED (S21-R6, S21-R7; X-3, 2026-12-26).

- Monthly: fetch the next 151-day window, run `npm run verify` and the golden check, then push one branch named
  `bot/rolling-sky-<date>` and open a pull request. It never pushes to `main` and never merges.
- The window starts the day before the run. One Horizons request at a time, with back-off and the project's User-Agent.
- A weekly check fails when fewer than 60 days are left.
- One existing test reads its dates from the data instead of from a literal (patch `ws4-04`). Without it the job fails its
  own check every month.
- A person rebuilds `docs/` and hand-commits the protected file. Hudson starts CI by closing and reopening the pull
  request.

### DEC-21-12 — MCP 0.3.0 at the slice's end. RULED (S21-R9).

- Added fields: the step and half step (DEC-21-6), and both windows with the edge flag (DEC-21-8). Two existing values
  change with them; the release note says which.
- 0.2.1 is on `main` and is published first.

### DEC-21-13 — The 3D page's LIVE mode, orbit line and selected mark. RULED (UI-R1, UI-R2, LR-R4; ruling 1 of 2026-12-26).

- Built on `s21-ui-fixes` and `s21-live-fix`. Hudson's gate on `solarSystemV2-Dq_-KAMU.js`: 2026-12-26. Reported frame
  times in LIVE: 16.7 ms p50 and 33.4 ms p95, equal to `main`. Nova's review of the bundle comes before the push.
- **Known and accepted at the gate:** while an arrow key is held, the cloud updates one to three times a second. The
  sorted-names patch (`xmas-1225/WS1/patches/0004`) makes each rebuild cheaper and goes in with the next change to that
  page.

### DEC-21-14 — One copy sheet and one copy dispatch. RULED (S21-R12).

- Nova writes every string from the running code, Hudson approves the sheet, and one text-only dispatch applies it. It
  holds: DEC-21-4's disclosure, the range control's refusals and notices, the refusals of DEC-21-8 and DEC-21-10, the
  distance line (D-1: distance first, km added, two significant figures), the catalog footer, and findings E6 and E7
  below.
- Text that a front needs in order to be true ships with that front, from the same sheet.

### DEC-21-15 — Checks. RULED (S21-R10, S21-R14); the hook change is PROPOSED.

- The loader and the interpolation (Front 3) get the four-lens audit before deploy. The burn's 16-row audit map is its
  starting list.
- The date range (Front 4) gets one audit aimed at false labels, with a truth sweep on ranges the builder did not use.
- Every audit breaks the fix in a throwaway clone and requires a test to fail. Audits run in a fresh session or by Nova.
- Ultrareview #2 covers the loader, the catalog changes and the regeneration script.
- From the burn's proposed tests: B04, R11 and R17 are taken.
- **The commit hook.** Its scope check starts new processes for every file against every scope line. The merge commit on
  `s21-live-fix`, with 445 files, took about two hours. The check reads the scope once instead, with the same verdicts,
  proved on accept and reject cases. `.githooks/` is protected, so Hudson hand-commits it.

### DEC-21-16 — The recon's other findings. PROPOSED.

The ten cold-read findings of `ui-recon-1218` Part E waited for this document.

| # | Finding | Place |
|---|---|---|
| E1, E2, E3 | Frozen cloud in LIVE; no mark on the selected body; the orbit line misses the body | Fixed in Front 2 |
| E4, E8 | Zooming in clips the whole catalog without saying so; the target is clipped for 0.66 s after a click | Fixed in Front 5: one cause, the far plane at 10 × the camera distance. Recon first |
| E5 | Asteroids trail the date during a scrub | Improved in Front 2; the rest is in DEC-21-13 |
| E6 | Two unlabelled ellipses are Eros and Ganymed | Copy sheet |
| E7 | "NEA Catalog (41,906)" holds 208 comet-class bodies | Copy sheet |
| E9 | A focused body sits left of centre behind the sidebar | Slice 23, with the scene's transform recon |
| E10 | One console 404 on one load | Closed: not seen again |

## §4. Open questions

**Closed before this document** (numbers from `tools/slice21-research/prepack/PREPACK.md`):

| OQ | Answer |
|---|---|
| OQ-21-1, how far | 2060-12-31 (lock) |
| OQ-21-2, one Horizons request per span | Yes for Earth's daily series (`night-1210/w3`); the finer steps go by year (Night A) |
| OQ-21-3, is 2026-2040 reproducible | Yes, byte for byte (`night-1210/w3` §3; `longrun-1219` WS1) |
| OQ-21-4, which bodies | All ten (lock) |
| OQ-21-5, the regeneration's time guard | No change: 2,222 s on the laptop and 1,827 s in the burn, against 4,500 s |
| OQ-21-6, does the departure end move | The bound follows the data (DEC-21-5); the default range does not move (DEC-21-7) |
| OQ-21-7, the sky-data window | 151 days (S21-R7) |

**Open:**

- **OQ-21-8 — Out-of-date orbits. Hudson's call at lock.** Ruling 3 of 2026-12-26 logged them for Slice 22, on a sample
  of 198. The full count is fact 6. The regeneration in this slice will compute windows from those stored orbits.
  - (a) Keep the ruling. The list goes to the Slice 22 charter. **Nova's pick:** today's two-body method drifts a median
    of 8 million km in 20 years, so refreshing 1,141 starting points would change numbers without making them good, and
    Slice 22 replaces both.
  - (b) Refresh the 75 worst (more than 10 million km) before the regeneration.
- **OQ-21-12 — L2 windows far in the future. Hudson's call at lock.** Fact 7. L2 has 31,739 bodies and no warning.
  - (a) Show the measured agreement for the tier and the arrival year wherever a window is shown (DEC-21-4). **Nova's
    pick:** it is true for every year, it needs no invented cut-off, and it keeps the exit line.
  - (b) Let the date range end at 2040 until Slice 22. It hides the weak years, and breaks the exit line.
  - (c) Ship the range with no L2 line. The best C3 mostly holds, so few verdicts change. But a user who picks a late cell
    is told nothing, and Aster knows better.
- **OQ-21-9 — Does GitHub Pages compress `.bin` files?** One `curl` on the live star-catalog file answers it. Default: the
  format of DEC-21-2 stands either way; only the published payload figure changes.
- **OQ-21-10 — Three leads in the burn's audit map.** The lookup on a 35-year series is 100 to 900 times slower on the 3D
  page; the UTC-to-TDB offset 69.184 s is written as a literal in seven places; the Sun is drawn up to 1.8 solar radii
  from where the planets place it. Default: VERIFY-FIRST in Front 3, and what is confirmed is fixed there (lock rule 1).
- **OQ-21-11 — The 151 remaining mutants.** The run was due in week 1. No result is on `main`. Default: it starts in a
  cloud session beside Front 3. Triage stays in Slice 22.

## §5. Cut rule

None. Lock rule 1: dates move, scope does not. If hours run out, the slice stays open.

Deploy points: Front 2; Front 3 after its audit; Front 4 after its audit; Front 5; Front 6 at the close.

## §6. Fronts

Each front is its own release, sized to about a week (S21-R10). Hours are Hudson's and [Speculative].

| Front | Content | Gate | Hours |
|---|---|---|---|
| 1. Carried audit front | 52 audit rows, catalog interim, test runner, secret scan, INV-040, C22, MCP 0.2.1 | Done (0.2.1 on npm since 2026-12-26) except OQ-21-11 | 0-1 |
| 2. LIVE and orbit fixes | DEC-21-13 | Merged 2026-12-27 (PR #68, `0555bd6`); the live bundle check is left | 0-1 |
| 3. Position data and loader | DEC-21-1, -2, -3, the double fetch, OQ-21-9, OQ-21-10 | Four-lens audit before deploy | 6-8 |
| 4. Date range | DEC-21-5, -6, -7, and DEC-21-4 on this page | Hudson's browser gate at three widths, truth sweep, audit, Clome read | 6-8 |
| 5. Catalog identity | DEC-21-10 with its refusals, the L0 refusal of DEC-21-8, E4 and E8, the hook change | Hudson's gate, Clome read | 3-5 |
| 6. Slice end | Copy dispatch, refresh job, regeneration with DEC-21-8's display, MCP 0.3.0, ultrareview, close record | Copy sheet approved; caches verified; Hudson's catalog gate; live bundles checked | 7-9 |

**Order.** 2, then 3, then 4. Front 4's bounds come from Front 3's data. Front 5 can run beside 3 or 4: it touches
other files, apart from the tier table's loader. The regeneration waits for Fronts 3 and 5. DEC-21-8's display ships with
it, because the supported window does not exist in the cache before then; the interim stays live until that point.

**Dispatches.** 3a loader and data; 3b its audit. 4a range rules and control; 4b its audit. 5a identity; 5b the far plane and
the hook. 6a copy; 6b refresh job; 6c regeneration, the catalog's display and MCP 0.3.0. The burn's patches are the starting point for 3a, 4a,
6b and 6c. They were built at `125cdc5` and are re-applied on current `main`, not trusted.

## §7. Acceptance

- `npm run verify` green, N of N. CI green on every pull request before merge. Live bundle hashes checked in a browser.
- No surface refuses a departure or a return for want of Earth data before 2060. A test walks the dates.
- Per-body held-out error published and at or under 0.5 km. The 2026-2040 samples equal the old fixture.
- No page fetches one resource twice, measured in a real browser. The payload per page is recorded before and after.
- Wherever a window is shown, the agreement figure equals the table's value for its tier and arrival year (OQ-21-12 (a)).
- The default porkchop page: golden numbers unchanged, no line removed, plot pixels equal.
- Truth sweep over ranges: every label equals a value recomputed by a separate route, with a planted fault that fails.
- Catalog: site and MCP give the same verdict for all 41,906 bodies. The 14 L0 bodies (11 today, plus three) and the two
  that JPL no longer lists show no C3 headline and no chip.
- The regenerated cache passes its hash test on a machine other than the one that made it.
- A Clome cold read finds no two strings in contradiction, and no number without unit, fidelity, provenance and a refusal
  state. Clome names the bundle it loaded first.

## §8. Entry / exit

- **ENTRY:** `0555bd6`, CI green, Slice 20 closed (`SLICE_20_FOUNDING.md` §9.29).
- **EXIT:** the exit line of §1, every row of §7 recorded, MCP 0.3.0 published, and the close record in §9.
- **Size** [Speculative, ±30%]: 23 to 33 h of Hudson's time from here. At 10 h a week to January 15 and 8 after, that is
  late January to mid-February.
- **Date that does not move:** the sky data on the front page ends 2027-05-14. The refresh job must have run once before
  then.
- **Biggest risk:** Front 3 changes the numbers under every page at once. The bit-for-bit fixture test and the audit are
  the control.
- **Likeliest failure:** a reader of the old constant keeps showing the default range under a custom grid. The burn's
  38-row reader inventory is the control, re-run on current `main`.
- **What would change this plan:** the Front 3 audit finding an interpolation error, or OQ-21-10 showing that the 3D page
  cannot use the long series.

**Handed to Slice 22** (evidence, not decided here): from one JPL state per body, with planets, 13 large asteroids,
relativity and JPL's own push terms, 41,887 of 41,891 bodies stay within 100,000 km of JPL for 20 years and 41,849 within
1,000 km. Today's method: 0. X-4 rules that Slice 22 plans on this method and uses the full pull as its truth. The share of
best supported cells with no supported return, which Slice 22 must report, is 37.1% of L1 bodies today and 0 with JPL's
positions and Earth data to 2060. Whether L2 is the right name for 31,739 bodies whose error grows like fact 7 is a question
for its charter.

## §9. Amendments and corrections
(Append only. Never edit above this line.)

### §9.1 Lock record — 2026-12-30 (Hudson)

- **Ruling:** Hudson, 2026-12-30 21:50 EST: "lock all as reccomended". Every DEC in §3 is LOCKED as drafted, the PROPOSED
  parts included. This confirms X-1 to X-6 as "all as recommended".
- **OQ-21-8 RULED (a):** the out-of-date catalog orbits go to Slice 22. This slice's regeneration uses the stored orbits.
- **OQ-21-12 RULED (a):** wherever a window is shown, the page gives the measured agreement for its tier and arrival year.
  DEC-21-4 holds as rewritten on 2026-12-27.
- **OQ-21-9, OQ-21-10 and OQ-21-11** keep the defaults written in §4. What is known since the draft:
  - OQ-21-10, the Sun: confirmed in the code. The 3D page draws the Sun at its place relative to the solar system's
    barycentre, and every other body relative to the Sun's centre. The Sun is off by 747,027 km (1.07 solar radii) on the
    first day of the current sky data, and the light on every planet comes from that place. Fixed in dispatch 3a.
  - OQ-21-10, the slow lookup: no page loads a long series on the 3D scene, so nothing is slow today. 3a adds the check.
  - OQ-21-11: 8 of the 151 mutants no longer exist, because their lines changed after 2026-12-10. 143 were moved to the
    source of `eba8f36` by their full text. The list and its dispatch are of 2026-12-30.
- **Order inside Fronts 3 and 4** (Nova; it changes no DEC): Front 3 ships the data to 2060 and the loader, and the pages keep
  asking for Earth to 2040-12-31, so every number a visitor sees stays the same and the audit has a clean control. Front 4
  opens the years after 2040, together with DEC-21-4's line. Late return legs never appear without it.
- **Input landed:** the evidence that §2 names as "lands after Front 2" is on `main` since PR #69 (`eba8f36`).
- **Checked for the lock:** Nova rebuilt all 40 data chunks from Night A's raw answers (112 files, every sha256 equal to the
  pull's manifest). They equal the burn's 40 chunks, made from a separate pull a day later, byte for byte.
- STATUS: this founding document is LOCKED as of 2026-12-30. This line supersedes the DRAFT header, which stays unedited
  under the additive rule.

### §9.2 Front 3 record: what the audit and its re-check changed — 2027-01-01 (Nova; words approved by Hudson when he pushes)

- **The planner's pages keep the order of §9.1.** They load Earth to 2040-12-31 and the files reach 2060. What changes
  here is how the pages say so: once the files reached 2060, "Aster has no Earth positions after 2040-12-31" was no
  longer true.
- **Words amended** (`SLICE_20_FOUNDING.md` §9.19 item 1 and §9.21 E-10; that document is not edited). `{earthEnd}` is
  still the last epoch the page has loaded:
  - D-18 `{n} return cells refused: they arrive at Earth after {earthEnd}, beyond the Earth positions this search uses.`
    (singular `1 return cell refused: it arrives at Earth after {earthEnd}, beyond the Earth positions this search uses.`)
  - D-23 `Every return in the search window arrives at Earth after {earthEnd}, beyond the Earth positions this search uses.`
  - E-10 `No estimate: this search uses Earth positions only up to {earthEnd}. A cell that arrives at the asteroid earlier might return by then.`
    The rule that the line says what would find the answer (§9.21 E-R1.2) is kept: the return search starts from the
    pinned cell's arrival at the asteroid.
- **The sources of the About page's numbers.** The validation panel has a row for the planet positions, with the error
  of each body, read from `errors.json`. So "Every number here carries its source file and commit in the validation
  panel beside the porkchop." is true of the new numbers. The sentence no longer names the held-out report, which
  covers launch-vehicle payload only.
- **Rulings of the fix dispatch** (S21 3c, started by Hudson 2027-01-01):
  - The 3D page reads the planets and the Moon from the same files as the planner. This ends the two-source rule of
    DEC-11C-5 for the planets and the Moon. The moons of Mars, Jupiter and Saturn still come from the monthly files.
    `INVARIANTS.md` gets the matching amendment by Hudson's hand.
  - The Sun's stored series is relative to the solar system's barycentre. No reader gets it as a heliocentric one.
  - A page refuses launch dates that the loaded Earth data does not cover, and says which dates it has and needs.
  - The 3D page says why when it cannot start. Without WebGL it says that it needs WebGL and does not advise a reload.
  - A browser that offers no hash function still loads the data. The live site is on https, where one is always offered.
  - "Light time from Earth" on the 3D page reads 0.98 AU where it read 0.99, because the Sun is now in its right place.
- **Standing check from here:** a front that changes the data behind a page re-reads every sentence on every page that
  names that data, in every mode, before its audit. Both failures of this front were a true sentence made false by new data.
- **Two corrections to this record** (the master audit of 2027-01-01, S21 3f). The sentence that failed audit 3b was new
  with 3a and had never been true of the 3D page; the two that failed the re-check had been true until the data changed.
  So the standing check covers new sentences as well as old ones. And the dates of a refused launch window are calendar
  dates on the porkchop page and in the 3D page's porkchop window, and Julian dates on Compare.
- **A finding that is already live** (ruling of 2027-01-02, S21 3f). A fault that `main` already shows, and that a branch
  neither causes nor makes worse, does not hold that branch back. It is fixed in the next build of the site, and a HIGH
  one at once. The first case: the last card of the porkchop page's guided tour, which does not fit the AMBER verdict.

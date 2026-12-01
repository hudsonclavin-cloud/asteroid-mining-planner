# Slice 27 (Momentum Bank) — pre-research pack

**LEADS-grade research.** Nothing here is a DEC, an OQ closure or a locked fact. Written read-only by the S20_BURN run
(dispatch COPY-VERSION `S20-BURN-2026-11-28-A`, task G27) on the laptop, base `d0f1fc8`. Every `path:line` below was read
from the tree at that commit. **No tether number is quoted in this pack**: Skyhook constants live only in Skyhook's
`params/rev_a.json` (`strategy/IDEA_KERNELS_2026-09.md:35`), and this pack gives that file's path, hash and key names only.

## 1. Scope (quoted from `strategy/ASTER_ROADMAP_2026-11.md` §2-§3)

**MISSING.** `strategy/ASTER_ROADMAP_2026-11.md` was not attached to the S20_BURN session and exists nowhere on the
laptop or in any git ref (see `tools/slice20-research/burn/LOG.md`, T1). No scope text is quoted from it.

Nearest committed statements (not the roadmap):

- `strategy/IDEA_KERNELS_2026-09.md:35` — "| 16 | Cislunar whiplash trampoline | **KERNEL K2** | The **Aster → Skyhook interface**: is an inbound payload's Earth-arrival v∞ inside the tether's catch envelope? K1 is the prerequisite. Tether constants come ONLY from Skyhook `params/rev_a.json`, never from memory. | L9 Momentum · CONCEPT (2027 lead) |"
- `tools/k2-momentum-research/README.md:3-6` — "**Status:** research prototype under `tools/`. It is NOT a slice, NOT in `src/v2/`, NOT deployed in `docs/`. Kernel K2 is still CONCEPT in `strategy/IDEA_KERNELS_2026-09.md`, and its prerequisite K1 (return-leg porkchop) does not exist."

**That last sentence is now out of date:** Front B (merged at `d0f1fc8`) added `computeReturnPorkchopGrid` (below). The prerequisite K1 exists in code; whether it is *audited* is a separate matter (STATUS.md: "Front B does not deploy until the four-lens audit passes").

## 2. Code map (read from the code)

**Where the K2 work is.** The remote branch `origin/claude/k2-momentum-bank` (tip `8cb8d54`, fetched 2026-11-28) is **already merged**: `git merge-base --is-ancestor` says it is an ancestor of `origin/main`, merged by `34716d0` (PR #1). `git diff --stat origin/main...origin/claude/k2-momentum-bank` is empty. The branch holds two commits on top of main's history, `f90bbba` ("momentum-bank catch-envelope prototype linking Aster v-inf to Skyhook Rev A") and `8cb8d54` ("ingest Perplexity K2 pre-research; add missed-catch outcome and second oracle"). So the on-main directory is the whole thing.

| K2 file (`tools/k2-momentum-research/`) | Size | Role | Key lines |
|---|---:|---|---|
| `k2-model.js` | 12,560 | pure model: machine derivation, catch ledger, entry, energy bank, facility perturbation, RK4 | input contract (comment) `:111-120`, `evaluate(revA, inp)` `:121`, `directEntry` `:98-101`, vis-viva `:127`, plane penalty `:134`, rocket-only `:146` |
| `rev-a-snapshot.js` | 7,488 | GENERATED copy of Skyhook `params/rev_a.json` with its sha256 and commit | header `:1-3` |
| `vinf-proxy.js` | 2,394 | GENERATED: histogram of per-body minimum **outbound** Earth-departure v∞ | `:2` ("OUTBOUND Earth-departure v-inf … NOT return-leg arrival v-inf"), provenance `:4-14`, `counted` `:52`, `noWindow` `:53`, `catalogSize` `:54` |
| `build-snapshots.mjs` | 4,396 | regenerates both snapshots (`--skyhook <path>`) | `:5-9` (what each snapshot is), `:27` (`join(skyhookRoot, 'params', 'rev_a.json')`) |
| `verify.mjs` | 5,642 | oracle gate A-D, must print `ALL PASS` | see README `:39-53` |
| `index.html` | 35,846 | the sim | reads `vinf-proxy.js` at `:224`, `PROXY = globalThis.VINF_PROXY` `:229`, hard-coded NHATS cap `:483` (`v: 4.63`), proxy bins `:490` |
| `literature/` | PDF 1,116,460 B, `K2_LEARNINGS.md` 5,406 B, `VERIFY_PROMPT.md` 2,727 B | Perplexity pre-research and triage | `K2_LEARNINGS.md:1-` |

**What `computeReturnPorkchopGrid` now returns** (`src/v2/porkchop/grid-compute.ts:390`, signature `(bodyElements, gridParams: PorkchopReturnGridParams, M, deps) => PorkchopReturnGridResult`):

- `PorkchopReturnGridResult` `:111-115`: `cells`, `earthSpanRefusedCount`, `compute_ms`.
- `PorkchopReturnCell` `:99-109`: `depJD`, `tofDays`, `status` (`'ok' | 'no_solution' | 'stall' | 'earth-span'`, `:68`), `M`, `asteroidDepartureTdbSeconds`, `earthArrivalTdbSeconds`, `earthLastSampleTdbSeconds?`, `branches`, `selectedBranch`.
- `PorkchopReturnBranch` `:70-97`: `branch`, `converged`, `asteroidDepartureTdbSeconds`, `earthArrivalTdbSeconds`, **`vInfE`** (vector) `:74`, **`vInfEKmps`** `:75`, `arrivalC3` `:76`, `vInfAsteroidDeparture` `:77`, `vInfAsteroidDepartureKmps` `:78`, `v1`, `v2`, `M`, `muKm3S2`, **`arrivalDeclinationDeg`** `:84` (definition `:225-230`: `atan2(z, hypot(x, y))` of `vInfE`), `refusalReason?`, `elementProvenance`, `tier`, `support`, and **`notEvaluated`** `:89-96` = `{ bPlane, entryFlightPathAngle, entryLocation, atmosphereRelativeEntrySpeed, earthMoonCapture, catchFeasibility }`, **all typed `null`**.
- Worker route: `src/v2/porkchop/porkchop.worker.ts:252` calls `computeReturnPorkchopGrid`; message types `:68`, `:81`. Entry-speed screen: `src/v2/porkchop/entry-speed.ts:22` (`naturalEntrySpeedKmps`), `:26` (`screenEntrySpeed`), `:35` (`entryControlDvModelBKmps`), constants `:5-14` (NHATS 125 km, 12 km/s).

**Field-by-field: what K2 consumes versus what Aster now returns**

| K2 input (`k2-model.js:111-120`) | Aster source | File:line | Gap / note |
|---|---|---|---|
| `vInf` — "Earth-arrival hyperbolic excess, km/s (Aster supplies this once K1 exists)" | `branches[selectedBranch].vInfEKmps` | `grid-compute.ts:75`, `:108-109` | value exists per cell and branch; K2 needs a rule for which cell (the window) it should take, and the K2 sim reads a **single** number |
| `decDeg` — "arrival-asymptote declination w.r.t. the facility's reference plane" | `branches[selectedBranch].arrivalDeclinationDeg` | `grid-compute.ts:84`, def `:225-230` | frame: the worker's v∞ components are **ICRF/equatorial** (DEC-12-2, LOCKED, `INVARIANTS.md:57-59`), so this is an equatorial declination; sign of v∞,E vs the incoming radiant is **OQ-20-6** (`SLICE_20_FOUNDING.md:222-223`, default "the v∞,E vector, labelled"); K2's use of `|dec|` against the facility plane must be checked against that |
| `incDeg` — facility orbit inclination ("[Speculative] input: Rev A does not lock it") | none | | K2-side input; not Aster's |
| `tolKms`, `ispS`, `mode`, `facilityMassT`, `payloadT` | none | | K2-side inputs (`k2-model.js:114-120`) |
| `directGammaDeg` — entry angle for the no-tether comparison | `notEvaluated.entryFlightPathAngle` is `null` | `grid-compute.ts:92` | Aster explicitly does not evaluate it |
| `vTip` / machine constants | none | | come from Rev A only (below) |
| (output) catch feasibility | `notEvaluated.catchFeasibility` is `null` | `grid-compute.ts:94` | this is the field a K2-backed slice would fill |
| (output) entry speed | `notEvaluated.atmosphereRelativeEntrySpeed` is `null`, but `entry-speed.ts:22` computes a two-body screen from `vInfEKmps` | `grid-compute.ts:93`, `entry-speed.ts:22-35` | two implementations of the same two-body formula: K2 `directEntry` (`k2-model.js:101`, interface radius 120 km per `K2_LEARNINGS.md` table) and Aster (`entry-speed.ts:5`, 125 km) |
| epoch of arrival | `earthArrivalTdbSeconds` | `grid-compute.ts:73`, `:105` | K2 has no time input; facility phase would need one |

**Where K2's population picture comes from, and why it is stale.** `build-snapshots.mjs:7-9`: "per-body minimum Earth-DEPARTURE v-inf = sqrt(minC3) from Aster's committed screening cache (`docs/lambert-screen-cache.json`) … This is an OUTBOUND quantity." The committed `vinf-proxy.js` records cache sha256 `bd27b9bd882a65343399f772e37218b5fb05644bea5a822aafcb65e81e750206`, `cacheGeneratedAt` 2026-05-30T04:43:31.918Z, solver commit `8471659bb1c66c7adc6998730e28da31e60b367d`. The cache now in `docs/` has sha256 `961bd7af7d6dfdea6936b10882302f750860f6d0534d7b425db685e28ac55469`, `generatedAt` 2026-11-17T22:57:02.088Z, solver commit `d3f20885adcd8c0074bcf1423b28e09354fedb69`. A catalog-wide **arrival** histogram does not exist: the return grid is per body on demand; the catalog-wide return screening cache is assigned to Slice 21 (`SLICE_20_FOUNDING.md:26`, DEC-20-6).

**Where Skyhook Rev A constants live.** The file is Skyhook's `params/rev_a.json`, which is **outside this repository**. On this laptop it is at `C:\Users\hudso\Downloads\skyhook_repo\params\rev_a.json` (7,260 bytes on disk, CRLF). Skyhook HEAD in that checkout is `34935cb` ("fix(ci): normalize newlines in provenance hashing so CRLF and LF agree"), the same commit K2 recorded (`rev-a-snapshot.js:2`: `34935cb1f67a8422a9fd49481e080faade2c0d92`). The Skyhook checkout has uncommitted changes in `.gitignore` and `tools/sims/skyhook_frontier.html`, **not** in `rev_a.json`. Top-level keys: `_meta, orbital, geometry, kinematics, materials, mass_ratio, reboost, market_thresholds, economics, heritage`. `_meta.revision` is "Rev A", `_meta.last_verified` "2026-07-02", `_meta.rule` "Rule 1 — all analysis must cite this revision. Any deviation must be explicit." (strings; no tether number is reproduced here). A second copy, generated and pinned, is `tools/k2-momentum-research/rev-a-snapshot.js`.

## 3. Existing evidence that binds this slice

- **K2's own gate** (`README.md:39-53`, verified 2026-10-06 at Skyhook `34935cb`, `rev_a` sha256 `d0828c1e…`): (A) reproduces Rev A's recorded derived values within 0.5% (1% for cislunar C3); the "tolerance covers Rev A's own rounding only"; (B) closed-form spot checks, which "restate the model's own formulas, so they guard against regressions; they are not an independent oracle"; (C) the snapshot hash matches the live `rev_a.json`; (D) Perplexity's independent recomputation, which "checks arithmetic only, from the same inputs". It also records that the first oracle draft used the IAU μ where Rev A pins a four-significant-figure value.
- **The `rev_a.json` pin, re-checked today.** `git show HEAD:params/rev_a.json` in the Skyhook checkout is 7,125 bytes with sha256 `d0828c1e1fae1521209cb4b81a2ebb2a25d79bf7702c04d10546e9d268db1fbd`, identical to K2's recorded value. The on-disk CRLF copy hashes to `e8972ffa30de8d8d8412f5d74f25e4f02bf38fe34acb0860e23b084fc57f871e`, and equals the pinned value once CRLF is normalized to LF. Any new hash check must say which one it uses.
- **Frame:** DEC-12-2 (LOCKED), `INVARIANTS.md:57-59`: DLA components are "already ICRF/equatorial … DLA = asin(vZ/|v|) directly, NO rotation."
- **Return leg and honesty:** `SLICE_20_FOUNDING.md:115-120` (DEC-20-3: return cells whose Earth arrival is after 2040-12-31 are refused); `grid-compute.ts:89-96` shows the six `notEvaluated` fields as `null` by design.
- **K2 findings are leads:** README "Findings so far (leads, not locks)"; `K2_LEARNINGS.md:1-5` ("Everything below is a lead. Nothing enters a DEC, an invariant or Skyhook `rev_a.json` until the verification pass … confirms it against the primary source.").
- Pinned return cells (Front B's oracle): `tests/fixtures/v2/return-pinned-cells.json`, `tests/v2-return-pinned-cells.test.mjs`.

## 4. Data needs

| Dataset | Source | Licence / terms | Reachable? |
|---|---|---|---|
| Skyhook Rev A parameters | `params/rev_a.json` in the Skyhook repo (local checkout above) | **MISSING.** The checkout's top level has no `LICENSE`/`COPYING` file (`ls`: `CLAUDE.md, MORNING_REPORT.md, README.md, docs, finance, handoff.md, materials, params, physics, scripts, skyhook, tests, tools`). | local file, yes |
| Aster return grid outputs (`vInfEKmps`, `arrivalDeclinationDeg`, `earthArrivalTdbSeconds`) | this repo, `grid-compute.ts:390` | MIT (repo licence) | yes |
| Catalog-wide arrival v∞ population | does not exist yet (needs the return screening cache, Slice 21 / DEC-20-6) | | |
| MXER and momentum-exchange literature | `tools/k2-momentum-research/literature/PERPLEXITY_RESULT_2026-10-06.pdf` (19 pages, sha256 `101d2784…` per `K2_LEARNINGS.md:3`) | MISSING (not read for terms) | local file |

No network request was needed for G27; **network probes: 0** (none attempted, none failed).

## 5. Candidate open questions

- **OQ-27-1** — Which cell supplies K2's single `vInf`: the minimum-arrival-v∞ cell over the window, the minimum-C3 cell, or a user-picked pinned cell: closes with a ruling plus the pinned-cell readout fields in section 2.
- **OQ-27-2** — Is the arrival declination Aster returns (equatorial, sign of the v∞,E vector) the quantity K2's plane-penalty formula wants (`k2-model.js:132-134`): closes with OQ-20-6's ruling and a worked case where the sign matters.
- **OQ-27-3** — Where does `catchFeasibility` live: Aster fills the `null` field, or K2 stays a separate overlay: closes with the slice charter (MISSING here) and `grid-compute.ts:94`.
- **OQ-27-4** — Do K2 and `entry-speed.ts` agree for the same v∞ once the interface radius is made equal (120 vs 125 km): closes with one test comparing `directEntry` and `naturalEntrySpeedKmps` at v∞ = 1..5 km/s.
- **OQ-27-5** — How is a population-scale arrival histogram produced (it replaces the stale outbound proxy): closes with the Slice 21 return screening cache and its provenance.
- **OQ-27-6** — Which Skyhook revision binds this slice (Rev A as of `34935cb`, `last_verified` 2026-07-02), and what is the process when Skyhook moves: closes with a pin-and-fail test on the LF-normalized hash of `rev_a.json`.

## 6. Oracle and validation candidates

1. K2's gate A-D (`verify.mjs`, must print `ALL PASS`) re-run against the pinned Skyhook commit.
2. The LF-normalized `rev_a.json` hash `d0828c1e…` as a pin (the blob hash), not the on-disk CRLF hash.
3. Perplexity's second oracle (arithmetic-only, same inputs) is explicitly not independent physics; an independent check would be Skyhook's own `physics/skyhook_physics.py` (K2 README: gives "the same v_upper, C3 and apogee to every printed digit") plus a literature value for a published MXER design (leads in `K2_LEARNINGS.md`, to be verified).
4. Front B's pinned return cells as the Aster-side oracle for `vInfEKmps` and `arrivalDeclinationDeg`.
5. A consistency test K2 `directEntry` vs Aster `naturalEntrySpeedKmps` (OQ-27-4).

## 7. Risks

- **Biggest:** the Skyhook revision is outside this repo and has no licence file here; the numbers can drift or be misquoted. Everything tether-related must come from `rev_a.json` with its hash, and a docs/UI claim about a catch envelope must not run ahead of "not evaluated".
- **Likeliest failure:** feeding K2 an arrival v∞ whose frame or declination sign differs from what K2's plane-penalty assumes (OQ-27-2); or a stale proxy shown as if current (the committed one is from the 2026-05-30 cache).
- **Honesty:** `notEvaluated.catchFeasibility` is `null` by design; a K2-backed readout needs the same labelled-screening treatment as the entry-speed screen.
- **Out of scope here:** facility mass framing, orbit shape (circular vs elliptical) and Rev B candidates (`K2_LEARNINGS.md` section 2: "our derivation, not a published statement"), aerocapture (not modeled by K2).

## 8. Size

- **Roadmap's estimate: MISSING** (roadmap not supplied).
- **Measured here:** K2 prototype is 8 files in the directory plus 3 in `literature/` (about 68 kB of js, mjs and html, 10 kB of markdown, and a 1.1 MB PDF); the Aster side already returns `vInfEKmps`, `arrivalDeclinationDeg` and `earthArrivalTdbSeconds` per cell; K2 reads **one** number plus a declination.
- **What changes an estimate:** (a) if the slice needs a population-scale arrival picture it depends on the Slice 21 return screening cache and its ~52-minute regeneration; (b) promoting K2 math from `tools/` into `src/v2/core/` triggers the multi-agent audit gate (K2 README:5-6); (c) the entry-speed formula duplicated in K2 and Aster should be reconciled once, not twice.

## Addendum 2026-12-01 — roadmap text for sections 1 and 8

The roadmap is now committed at `strategy/ASTER_ROADMAP_2026-11.md` (`734faa6`, sha256 `4f59059ba166a487e8673b3defa5a5748e2ef1c91d9e9f3ae45dd836752a0b59`). Sections 1 and 8 above are kept as written; this addendum supplies what they marked MISSING. The roadmap, adopted 2026-11-27, governs slice names and numbers.

**Section 1, from the roadmap's §2:**

| Slice | Name | Headline | Carried front (first) | Depends on | Est. h* | Window* |
|---|---|---|---|---|---|---|
| 27 | Momentum Bank | K2: Aster → Skyhook catch envelope from K1's v∞ vector | remainder of open fronts | 20, 22 | 32–40 | ≈ Aug 2027 |

**Section 1, from the roadmap's §3:**

- **27 Momentum Bank.** K2 made real: catch envelope from K1's vector against Skyhook Rev A (hash-pinned `rev_a.json`, never quoted from memory), recoil and reboost, missed-catch safety, destination comparison. Exit: a sourced answer to "can a Rev A tip catch this return?" per body.

**Section 8, the roadmap's estimate:** 32–40 hours, window ≈ Aug 2027; both [Speculative, ±30%] (roadmap §2 footnote).

**Roadmap §7 notes that bind this slice:**

- Slice 27: Skyhook's on-disk `rev_a.json` is CRLF and hashes differently from K2's pin. Pin the git blob, or hash after LF normalisation.

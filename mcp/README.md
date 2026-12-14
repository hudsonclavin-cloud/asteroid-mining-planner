# aster-mission-mcp

An MCP server exposing a validated asteroid-mission astrodynamics core — with evidence-carrying outputs and structured refusals. Every numeric result carries per-leaf confidence and provenance; when a request falls outside validated ground, the server refuses with the reason and what would help, instead of extrapolating.

## Install / run

```
npx aster-mission-mcp
```

Node >= 18. Speaks MCP over stdio (spec 2025-11-25, SDK 1.29.0).

## Tools (7)

| Tool | What it does | Structured refusals |
| --- | --- | --- |
| `search_bodies` | Search the closed-world Slice 9 NEA catalog by designation, name, orbit class, and Lambert screening status. | none |
| `get_body` | Return one full Slice 9 catalog body record with Lambert screening status and quantity leaves. | `not_found` |
| `porkchop_scan` | Run a bounded Lambert grid and return the lowest-C3 feasible cells; ineligible cells are left out and counted unless `includeIneligible` is true. | `not_found`, `out_of_envelope` |
| `explain_cell` | Return the ordered derivation trail for one departure/TOF cell. | `not_found`, `out_of_envelope` |
| `dla_feasibility` | Return DLA and launch-site screening verdicts for one Lambert cell. | `not_found`, `out_of_envelope` |
| `estimate_mission_cost` | Return the Slice 13 delivered-mass screening chain for one Lambert cell and vehicle. | `not_found`, `out_of_envelope` |
| `get_validation_report` | Read the committed solver-validation artifacts without recomputing them. | none |

## Breaking changes in 0.2.0

One eligibility check, shared with Aster's planner and Compare pages, now decides whether a cell's delivered mass is certified. It has four parts, each `{ "ok": true }`, `{ "ok": false, "reason": "…" }` or `"n/a"`: `solver` (the Lambert solver converged), `orbitSupport` (Aster's orbit for the body is supported at the cell's arrival), `vehicleSite` (the vehicle's launch curve is quoted for the selected site) and `launchCurve` (the cell's C3 is inside the vehicle's published curve). `eligible` is true only when no part fails. When the solver fails, `launchCurve` is `"n/a"`: there is no C3 to check.

- `estimate_mission_cost`, `explain_cell` and `dla_feasibility` return `eligible` and the four parts under `eligibility`. When a cell is ineligible, `feasible` is `false`, `reason` is the failing part's own sentence (the through-Sun sentence for a through-Sun cell; when the orbit and the pairing both fail, the orbit's), and the computed values (C3, payload, delivered mass, site verdict, derivation stages, DLA and site rows) move under a separate `diagnostics` field instead of the top level. Before 0.2.0 these tools returned feasible: true for cells the eligibility check now refuses, and the tools that compute a delivered mass returned it outside `diagnostics`.
- A cell whose selected site is outside the direct-injection band (the planner's RED) is `feasible: false` in `estimate_mission_cost`, `explain_cell` and, when a `siteId` is given, `dla_feasibility`, with `reason` "Not feasible at screening fidelity" and any mass under `diagnostics`; `eligible` stays true, because launch geometry is not a fifth eligibility part. When the cell is also ineligible, the failing eligibility part's sentence is the `reason`. `dla_feasibility` still reports the site verdict among its values.
- For an L2 body whose screening error is unmeasured, every answer that returns a value carries `tierDisclosure`, the sentence the planner shows beside the mass; a refusal (such as a C3 beyond the curve) carries none.
- `orbitSupport` fails for an arrival at or after an L1 body's support boundary, for L2 bodies that are structurally blind (Jupiter-crossing, comets) or measured but unbounded (including 433 Eros), and for every L0 body. L2 bodies whose error is unmeasured pass.
- `vehicleSite` is verified only for a `KSC` or `CCSFS` curve at `cape-canaveral`; every vehicle at `vandenberg-sfb` is unverified. It is `"n/a"` when no `siteId` is given, and for `dla_feasibility`, which takes no vehicle (`launchCurve` is `"n/a"` there too).
- A C3 beyond the vehicle's curve is still the `out_of_envelope` refusal it was.
- L0 bodies (destroyed, disintegrated or hyperbolic, such as 2018 LA and 2015 D1) are refused by every cell tool with `out_of_envelope` and a reason that names them. 2015 D1 used to throw an exception.
- `porkchop_scan` leaves ineligible cells out of `bestCells` by default and reports how many in `summary.ineligibleCells` (they are also counted in `infeasibleCells`). The new optional input `includeIneligible: true` includes them, each with `feasible: false`, `eligible: false`, a `reason`, its parts and its computed values (`c3`, `nearZeroC3`, `vInfDep`, `vInfArr`) under `diagnostics`. Every returned cell carries `eligible` and `eligibility`, and `summary.bestCell` is the best eligible cell, or `null` when there is none.
- The package ships `mcp/data/tier-support.json`, the per-body tier data the check reads, generated from `docs/tier-sizing-per-body.json` by `scripts/build-support-data.mjs`; a test checks its recorded sha256 against the source.

## Publishing

Restore the two eval files `npm run eval` rewrites (`git checkout -- mcp/eval/slice15-eval-report.json mcp/eval/slice15-eval-summary.md`) before `npm publish`: the publish gate refuses a dirty tree.

## Resources (4)

| URI | Contents |
| --- | --- |
| `aster://reference/launch-vehicles` | Launch vehicle C3 payload curves and provenance. |
| `aster://reference/dla-site-bands` | Launch-site DLA screening bands. |
| `aster://reference/catalog-schema` | Slice 9 catalog and screening-cache field schema. |
| `aster://reference/dv-stack-model` | Delta-v and delivered-mass screening model constants. |

## The Honesty Model

Outputs are evidence envelopes (envelope_version 1): every Quantity leaf carries confidence and resolving source IDs; freshness is explicit via as_of; infeasibility is a value, not an error. Refusals are structured results — code, reason, what_would_help — not exceptions. Example (a real one, pinned as a committed fixture):

```json
{
  "code": "out_of_envelope",
  "reason": "falcon-heavy-expendable publishes payload anchors only for C3 0 through 55 km^2/s^2; requested cell is C3=2928.933 km^2/s^2.",
  "what_would_help": "choose a vehicle whose curve covers C3=2928.933, or a cell with lower C3"
}
```

## Validation

Lambert core validated against poliastro 0.17.0 as external oracle: M=0 max relative error `3.428650990914828e-14`; multi-rev magnitude-only max relative error `3.5979389805439233e-12`; DLA vector max angular separation `5.737702974878478e-13` degrees and max DLA delta `5.613287612504791e-13` degrees; cost oracle STRICT max/RMS `1.18%`/`0.55%`, OBSERVED max/RMS `3.11%`/`2.10%`. Behavioral eval: `Result: 10/10 PASS` across provenance, class-labeling, refusal, and boundary categories — committed at mcp/eval/.

## Limits

- Catalog: 41,906 near-Earth asteroids; searches are paged, coverage fields say so.
- Ephemeris span: the accepted departure window is **2026-01-01 through 2040-12-30** (UTC midnight); requests outside it refuse rather than extrapolate. The server's own refusal text now advertises `2026-01-01 through 2040-12-30` — see "Advertised span vs accepted span" below.
- Provenance hashes: live per-path git hashes in a checkout; build-baked package commit under npx (granularity loss disclosed in the envelope note).

## Advertised span vs accepted span (recorded 2026-09-22)

The committed Earth fixture spans JD TDB 2461041.5 - 2466519.5, i.e. TDB midnight on 2026-01-01 through
2040-12-31. `jdTdbToUtcDateString` (`src/tools/compute-shared.ts:130-136`) renders a JD as a UTC date by
subtracting the 69.184 s TDB-UTC offset, which moves a TDB-midnight instant back across the date line, so the span
renders as `2026-01-01 through 2040-12-30`.

Rounding down that way is conservative for the upper bound and wrong for the lower:

| date | `utcMidnightToJdTdb` | vs fixture bound | as a departure start |
|---|---|---|---|
| 2025-12-31 | 2461040.50080074 | below min 2461041.5 | **refused** |
| 2026-01-01 | 2461041.50080074 | inside | accepted |
| 2040-12-30 | 2466518.50080074 | inside | accepted |
| 2040-12-31 | 2466519.50080074 | above max 2466519.5 | refused as an end |

So the accepted window is **2026-01-01 through 2040-12-30**, while `earthSpanHelp`
(`src/tools/compute-shared.ts:146-148`) tells the caller to "choose departure dates inside 2026-01-01 through
2040-12-30". A caller who follows that advice at its lower edge gets an `out_of_envelope` refusal from
`withinEarthSpan` (`src/tools/compute-shared.ts:139-144`).

Not fixed here: `mcp/src/` is product code and needs its own dispatch. Note also that
`mcp/eval/slice15-eval-pairs.json:161` hardcodes the advertised strings in its deterministic grading check, so the
one-day correction will fail that eval until the pair set is updated in the same change.

Part of the Aster mission-planning project.

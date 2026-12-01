# Slice 25 (Prospect) — pre-research pack

**LEADS-grade research.** Nothing here is a DEC, an OQ closure or a locked fact. Written read-only by the S20_BURN run
(dispatch COPY-VERSION `S20-BURN-2026-11-28-A`, task G25) on the laptop, base `d0f1fc8`. Every `path:line` below was read
from the tree at that commit. Probe raw bodies are in `C:\Users\hudso\s20-burn-store\probes\g25\` (not committed).

## 1. Scope (quoted from `strategy/ASTER_ROADMAP_2026-11.md` §2-§3)

**MISSING.** `strategy/ASTER_ROADMAP_2026-11.md` was not attached to the S20_BURN session and exists nowhere on the
laptop or in any git ref (see `tools/slice20-research/burn/LOG.md`, T1). No scope text is quoted from it.

Nearest committed statements about the Prospect lens (not the roadmap):

- `strategy/ASTER_FAMILY_MASTER_PLAN.md:34` — "| L2 | **Aster Prospect** | What body should we care about? | SHIPPED-IN-CORE (catalog + screening + honesty + Slice-13 ranking); productization CHARTERED | ~80% | spectral/taxonomy/albedo provenance enrichment (SBDB, SMASS/Bus-DeMeo, NEOWISE — leads, verify per charter) |"
- `strategy/ASTER_FAMILY_MASTER_PLAN.md:74` — "**Wave 1 (post-envelope, ≥80% reuse each, pick by audience signal):** Prospect productization (naming + provenance skin on the existing site), Dossier v0 (envelope→packet export), Ledger v0 (Slice-13 extension)."

The dispatch's G25 asks for three concrete things: the catalog payload, every consumer of the full catalog, and where the About page would mention `aster-mission-mcp`. Those are answered in sections 2-4.

## 2. Code map (read from the code)

**The catalog and its loader**

| What | File:line |
|---|---|
| Fixture URL used by the loader (`new URL('../../../tests/fixtures/v2/nea-catalog-slice9.json', import.meta.url)`) | `src/v2/boundary/slice9-nea-catalog.ts:161` |
| Body count constant | `slice9-nea-catalog.ts:20` (`SLICE9_NEA_CATALOG_TOTAL_BODIES = 41_906`) |
| Per-record shape (designation, spkId, class, H, G, estimatedRadiusM, anchor, elements, orbitClass, conditionCode, dataArcDays, nObsUsed, sigmaA, sigmaE, inv014Tier, qualityRank, …; **no albedo, no spectral or taxonomy field**) | `slice9-nea-catalog.ts:38-64` (fixture record), `:109-145` (`Slice9NeaBody`) |
| Ingest and load | `slice9-nea-catalog.ts:408` (`ingestSlice9Fixture`), `:488` (`loadSlice9NeaCatalogFixture`) |
| Default albedo behind `estimatedRadiusM` | `src/v2/core/constants/asteroids.ts:9` (`ASTEROID_DEFAULT_ALBEDO = 0.14`), `:72-88` |
| Shipped copy | `docs/assets/nea-catalog-slice9-BkYibDG0.json` — `cmp` against `tests/fixtures/v2/nea-catalog-slice9.json`: identical |

**Every consumer of the full catalog** (each calls the loader and gets all 41,906 bodies in memory):

| Consumer | Loader call | What it does with it | Needs |
|---|---|---|---|
| Solar-system runtime | `src/v2/app/solar-system/runtime.ts:838`; `:843` `Object.values(asteroidCatalog.asteroids).map(normalizeSlice9BodyForRuntime)` | renders every asteroid | **whole catalog** |
| Catalog list panel (mounted from the overlay, `src/v2/app/ui-overlay/overlay.ts:12`) | `overlay.ts:122` | `src/v2/app/catalog-list/panel.ts:109` `for (const body of Object.values(catalog.asteroids))` builds a row per body | **whole catalog** |
| Overlay open-body lookup | same load as above | `overlay.ts:227` `catalog?.asteroids[openBodyId] ?? null` | **one body** (but the load is the whole file) |
| Porkchop page | `src/v2/app/porkchop/main.ts:384` | `:390` `resolveSlice9CatalogBody(catalog, requestedBodyId)` | **one body** |
| Compare page | `src/v2/app/compare/main.ts:1015` | `:1036` `resolveSlice9CatalogBody(catalog, bodyId)` | **one body** (per selected body) |
| Porkchop smoke page | `src/v2/app/porkchop-smoke/main.ts:55` | `:58` `catalog.asteroids[BODY_ID]` with `BODY_ID = 'asteroid-99942'` (`:15`) | **one body** |
| Lambert screen cache generator (build time) | `tools/build/precompute-lambert-screen.mjs:91` (`ingestSlice9Fixture`), fixture path `:167` | screens every body | **whole catalog** |
| MCP, `search_bodies` | `mcp/src/tools/search-bodies.ts:32` -> `mcp/src/tools/catalog-shared.ts:56` `loadCatalogContext()` (the catalog path constant is `catalog-shared.ts:22`; the function body was not read) | catalog search (tool body not read) | **whole catalog** (presumed: a search tool) |
| MCP, `get_body` and the compute tools | `mcp/src/tools/get-body.ts:24`, `mcp/src/tools/compute-shared.ts:122` -> `loadCatalogContext()` | a single body per call (`get-body.ts:7` imports `fullBodyRecord`) | **one body**, via a call that returns the catalog context |
| Single-body resolver | `src/v2/boundary/resolve-catalog-body.ts:18` `resolveSlice9CatalogBody`; `:23-24` look up by body id, else scan `Object.values(catalog.asteroids)` for a designation | | one body |

So three runtime paths and one build step need all of it (solar-system render, the catalog list, `search_bodies` (presumed from its name; the tool body was not read), the cache generator); **four page paths and the MCP's `get_body` need exactly one body** yet pay for the whole file.

**Where the About page would mention `aster-mission-mcp`** (today the About source has **no** MCP mention: `grep -i "mcp\|model context"` over `v2/about/index.html`, `src/v2/app/about/main.ts`, `src/v2/app/about/audit-copy.ts` returns nothing)

| What | File:line |
|---|---|
| About mount page (29 lines, a mount point only) | `v2/about/index.html` |
| The page component | `src/v2/app/about/main.ts:301` `function AboutPage()` |
| "What this is" section, the natural home for one more sentence and a link | `main.ts:366-377` (paragraph `:368-373`, button row `:374-376`) |
| "How it was built" section (the next one) | `main.ts:379` |
| Section helper and styles | `main.ts:178` `section(title, ...children)`, `:187` `paragraph(...)`, `:123` `BODY_STYLE`, `:138` `INLINE_LINK_STYLE`, `:32` `REPO_ROOT_URL` |
| Existing statements of the MCP package elsewhere (for wording) | `README.md:25-31` ("## MCP package"; the `npx aster-mission-mcp # aster-mission-mcp@0.1.0 on npm (stdio MCP server)` line is `:28`; "Seven tools (…" is `:31`), `mcp/package.json` (`name aster-mission-mcp`, `version 0.1.0`, `license MIT`) |
| Tests that pin About copy | `tests/v2-about-copy.test.mjs:46` (the only top-level `test(` call in the file: "About decision record carries no emoji (tail2 F7)"), `tests/v2-about-evidence.test.mjs` |

## 3. Existing evidence that binds this slice

- **The catalog hash is the cache's provenance pin.** Measured today (Node Buffer): `tests/fixtures/v2/nea-catalog-slice9.json` sha256 `f88028d2839842299b7aae20644d15fef265b19e3bbca576c5dd0faf7d231418`, which is the `catalogFixtureSha256` in `tools/slice20-research/a-cache/REPORT.md:22` and in the cache metadata. Changing a single catalog byte (for example adding albedo or taxonomy fields) therefore invalidates the committed `lambert-screen-cache.json` until the ~52-minute generator is re-run (`STATUS.md:464-466`).
- **Front-door payload, measured in a browser.** `src/v2/SLICE_20_FOUNDING.md:466`: "`nea-catalog-slice9-*.json` is 8,979 kB transferred on `/v2/porkchop/` (12.4 MB transferred in all, 13 requests), and appears twice in solar-system's resource list."
- **Data-source notice.** `NOTICE:28-33` names JPL SBDB (`https://ssd-api.jpl.nasa.gov/sbdb_query.api`) as the catalog source; `NOTICE:35-42` names Horizons. **NOTICE carries no licence line for SBDB or Horizons** (its only "Public domain (US Government work)" line, `NOTICE:69`, belongs to the SVS night-lights texture).
- `src/v2/SLICE_20_FOUNDING.md:466` also logs: "The lambert cache is not loaded on the porkchop page at all."
- INV-033 (`INVARIANTS.md:207`) bars an unverified path, commit, count or URL from entering an envelope, fixture or provenance artifact; any new About/MCP wording that cites a version or count must be checked first.

## 4. Data needs

**Measured payload** (Node `zlib.gzipSync`, default level; sha256 via Buffer):

| File | Raw bytes | gzip bytes | Ratio | Entries | sha256 |
|---|---:|---:|---:|---:|---|
| `docs/assets/nea-catalog-slice9-BkYibDG0.json` (shipped) | 52,969,826 | 8,116,234 | 0.1532 | 41,906 | `f88028d2839842299b7aae20644d15fef265b19e3bbca576c5dd0faf7d231418` |
| `tests/fixtures/v2/nea-catalog-slice9.json` (source) | 52,969,826 | 8,116,234 | 0.1532 | 41,906 | same |
| `docs/lambert-screen-cache.json` (shipped) | 8,081,586 | 1,112,999 | 0.1377 | 41,906 | `961bd7af7d6dfdea6936b10882302f750860f6d0534d7b425db685e28ac55469` |
| `tests/fixtures/v2/lambert-screen-cache.json` | 8,081,586 | 1,112,999 | 0.1377 | 41,906 | same |

The browser-observed 8,979 kB transfer (above) is 10.6% higher than Node's default-level gzip of the same bytes (8,116 kB); the gap is consistent with a faster server-side compression level, which is an inference (the server's level was not measured).

**Enrichment datasets named by the master plan** (`ASTER_FAMILY_MASTER_PLAN.md:34`: "spectral/taxonomy/albedo provenance enrichment (SBDB, SMASS/Bus-DeMeo, NEOWISE — leads, verify per charter)"):

| Dataset | Source | Licence / terms | Reachable? |
|---|---|---|---|
| SBDB physical parameters (diameter, albedo, rotation period, spectral types `spec_T`/`spec_B`, colours `BV`/`UB`, GM, density) | `https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=<id>&phys-par=1` | **MISSING.** The API doc page (`https://ssd-api.jpl.nasa.gov/doc/sbdb.html`, 97,329 B) has no terms, licence, rate-limit, abuse, attribution, acknowledgement or public-domain statement (searched; the only "rate", "limit", "citation" hits are query parameters). | Yes |
| SMASS / Bus-DeMeo taxonomy | named in the master plan | MISSING (not read) | MISSING (not probed) |
| NEOWISE albedo/diameter | named in the master plan | MISSING (not read) | MISSING (not probed) |

**Probes**

| Request | UTC | HTTP | Bytes | sha256 |
|---|---|---|---:|---|
| `GET https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=433&phys-par=1` | 2026-11-28T07:29:09Z | 200 | 6,357 | `580b76fed0c37d20f44789852312b2f8a8da1c7b02699ed03fa8344022006302` |
| `GET https://ssd-api.jpl.nasa.gov/doc/sbdb.html` | 2026-11-28T07:29:11Z | 200 | 97,329 | `a7361e4de7c45407c2d929f3ec40db3bcedd4312fd322fe8a854b37065311390` |

Result: `signature` `{"version":"1.3","source":"NASA/JPL Small-Body Database (SBDB) API"}`; object "433 Eros (A898 PA)", `neo` true, `pha` false; `phys_par` names for Eros: `H, G, diameter, extent, GM, density, rot_per, pole, albedo, BV, UB, spec_T, spec_B` (H 10.40, G 0.46, diameter 16.84 ± 0.06 with a reference per value). So SBDB can supply albedo and spectral type for at least this body, with a per-value reference; coverage over the 41,906 bodies was **not** measured (one request, one body).

## 5. Candidate open questions

- **OQ-25-1** — Is "productization" a naming and provenance skin on the existing porkchop/catalog site (`MASTER_PLAN.md:74`) or a new page: closes with the roadmap's Slice 25 scope (MISSING here) and a Hudson ruling.
- **OQ-25-2** — Can the porkchop and compare pages stop downloading the whole 53 MB catalog to read one body: closes with the size of a slim list index plus per-body shards, measured against today's 8.1-9.0 MB transfer.
- **OQ-25-3** — Which fields does the catalog list row actually need: closes with `src/v2/app/catalog-list/types.ts` and `panel.ts` read field by field.
- **OQ-25-4** — What fraction of the 41,906 bodies has SBDB `albedo` and `spec_T`/`spec_B`: closes with a counted SBDB query (the one probe here covers one body).
- **OQ-25-5** — How is a new catalog field versioned so `catalogFixtureSha256` and the cache regenerate in one reviewed step: closes with the provenance code (`precompute-lambert-screen.mjs:182`) and the test `tests/v2-screen-cache-provenance.test.mjs`.
- **OQ-25-6** — Exact About-page wording for the MCP package that cites no version or tool count the code does not carry: closes with `mcp/package.json`, the tool registry (G29) and INV-033.
- **OQ-25-7** — Does `loadCatalogContext()` cache across MCP tool calls (it is called per call at `get-body.ts:24`, `search-bodies.ts:32`, `compute-shared.ts:122`): closes by reading `catalog-shared.ts:56-97`.

## 6. Oracle and validation candidates

1. **Payload:** re-measure with the same `zlib.gzipSync` default and compare with a browser's Network panel transfer for the same asset (the 8,979 kB figure is the existing reference).
2. **Catalog identity:** `catalogFixtureSha256` must still equal `f88028d2…` after any change that is meant to be additive-free; a changed value must come with a regenerated cache and a passing `tests/v2-screen-cache-provenance.test.mjs`.
3. **Field provenance:** for any enriched field, a fresh SBDB response for 10 sampled bodies must match the stored value and carry its reference string (SBDB returns one per value).
4. **MCP:** `npm --prefix mcp test` (29/29) and `npm --prefix mcp run eval` (10/10) at `d0f1fc8`; any About text about the package must match `mcp/package.json`.

## 7. Risks

- **Biggest:** a catalog byte change cascades into the cache provenance pin, the MCP's baked provenance and a 52-minute regeneration; sharding the catalog changes every consumer in the table above at once.
- **Likeliest failure:** enrichment fields with patchy coverage presented as if complete (an honesty-layer violation); a copy change on the About page that breaks a pinned About test.
- **Out of scope here:** deciding which bodies deserve a taxonomy badge (a product question), any change to screening math, the roadmap's own definition of Prospect (MISSING).

## 8. Size

- **Roadmap's estimate: MISSING** (roadmap not supplied).
- **Measured here:** the catalog is 52.97 MB raw / 8.12 MB gzip; the screening cache 8.08 MB raw / 1.11 MB gzip; the About page change is a few lines in one 457-line file plus its pinned tests.
- **What changes an estimate:** sharding the catalog touches all six page and tool paths listed above, not one; adding albedo and taxonomy to every record grows the 53 MB file and forces the cache regeneration (about 52 minutes recorded).

## Addendum 2026-12-01 — roadmap text for sections 1 and 8

The roadmap is now committed at `strategy/ASTER_ROADMAP_2026-11.md` (`734faa6`, sha256 `4f59059ba166a487e8673b3defa5a5748e2ef1c91d9e9f3ae45dd836752a0b59`). Sections 1 and 8 above are kept as written; this addendum supplies what they marked MISSING. The roadmap, adopted 2026-11-27, governs slice names and numbers.

**Section 1, from the roadmap's §2:**

| Slice | Name | Headline | Carried front (first) | Depends on | Est. h* | Window* |
|---|---|---|---|---|---|---|
| 25 | Aster Prospect | The catalog as a product: name and identity, lean per-body payload, About and MCP surfacing | F4 (token migration) | 23, 24 | 36–48 | ≈ Jun → early Jul |

**Section 1, from the roadmap's §3:**

- **25 Aster Prospect.** Name and identity (trademark knockout first, §6), the per-body record path (the porkchop stops downloading ~9 MB to draw one body), the MCP package on the About page, catalog restyle. Exit: a stranger understands "which asteroid should we care about" in one screen.

**Section 8, the roadmap's estimate:** 36–48 hours, window ≈ Jun → early Jul; both [Speculative, ±30%] (roadmap §2 footnote).

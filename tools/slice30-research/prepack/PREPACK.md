# Slice 30 (Launch Day) — pre-research pack

**LEADS-grade research.** Nothing here is a DEC, an OQ closure or a locked fact. Written read-only by the S20_BURN run
(dispatch COPY-VERSION `S20-BURN-2026-11-28-A`, task G30) on the laptop, base `d0f1fc8`. Terms are quoted from the
pages the run actually opened; where a terms page could not be read the entry says **MISSING**. No code from the
reference repository was copied or read beyond its README and LICENSE. Probe raw bodies are in
`C:\Users\hudso\s20-burn-store\probes\g30\` (not committed).

## 1. Scope (quoted from `strategy/ASTER_ROADMAP_2026-11.md` §2-§3)

**MISSING.** `strategy/ASTER_ROADMAP_2026-11.md` was not attached to the S20_BURN session and exists nowhere on the
laptop or in any git ref (see `tools/slice20-research/burn/LOG.md`, T1). No scope text is quoted from it.

"Launch Day" has **no definition in any committed text** (`grep -ri "launch day\|launch-day"` over `strategy/`, `src/v2/SLICE_20_FOUNDING.md`, `STATUS.md`, `tools/slice20-research` returns nothing). The dispatch's G30 describes it as a launch-day view built from satellite element sets, aircraft positions and weather climatology, with a reference design. The nearest committed text is the Traffic lens pre-work lead, `strategy/ASTER_FAMILY_CHARTERS.md:37`: "Viz-first v0 routed here; pre-work leads to verify before any build: SGP4 re-derivation cost, CelesTrak CORS/licensing status." and `strategy/ASTER_FAMILY_MASTER_PLAN.md:38` (L6 Traffic): "covariance/CDM semantics (TraCSS/CCSDS refs) — HIGH import cost, real adjacent market".

## 2. Code map (read from the code)

**What exists today:** nothing for satellites, aircraft or airspace. `grep -i "sgp4\|celestrak\|\bTLE\b\|opensky\|adsb\|aircraft\|airspace"` over `src/v2/**/*.ts` (non-test) returns **no matches**, and `package.json` has no Cesium dependency (the 3D stack is Three.js `^0.128.0`, see G23). What is nearest:

| Existing piece | File:line |
|---|---|
| Launch sites in the feasibility model: `CAPE_CANAVERAL` `:28`, `VANDENBERG_SFB` `:44`, `LAUNCH_SITES = [CAPE_CANAVERAL, VANDENBERG_SFB]` `:52` | `src/v2/core/lambert/feasibility.ts` |
| Feasibility class `'GREEN' \| 'AMBER' \| 'RED' \| null` | `feasibility.ts:22` |
| The honesty rule for launch displays, INV-016d: "Any launch-feasibility display must disclose, in a discoverable surface, (i) the launch site assumed and its parameters, (ii) the band model used to classify feasibility, and (iii) that dogleg/plane-change costs are advisory …"; amended by DEC-13-3: RED is "a 'not feasible at screening fidelity' verdict panel, never a fabricated number" | `INVARIANTS.md:116-120` |
| The 3D scene root a satellite or aircraft layer would attach to; Earth and moons added at | `src/v2/app/solar-system/runtime.ts:1223`, `:1281` (G23 pack) |
| Float64 to float32 camera-relative projection a LEO-scale layer would need | `src/v2/render/camera-relative.ts:32`, `:50`, `:66` |
| Fetch-at-runtime precedent and error handling for external data | `src/v2/livedata/` exists only on the unmerged `origin/infra/next-slice-scaffold-20261106` (G28 pack), flag-gated off |

## 3. Existing evidence that binds this slice

- **Honesty constraints for anything shown as a launch-day picture** (screening-grade; never a collision-avoidance or airspace clearance): INV-016d and DEC-13-3 above ("never a fabricated number"); INV-033 (`INVARIANTS.md:207`: no unverified path, commit, count or URL enters a provenance artifact); the on-page style of disclosure at `runtime.ts:995-997` ("… not oriented correctly yet. Don't read pole or ring directions from this view."); and the reference design's own habit of labelling a layer "informational only, not for flight planning" (README, FAA special-use-airspace row, below). The data providers say the same: Space-Track "is a platform primarily used by satellite owners/operators for spaceflight safety" (its docs), i.e. the authoritative conjunction products belong to those operators, not to a screening view.
- **CelesTrak's format change affects design now:** its usage policy (below) says that since 2026-07-11 "GP data will not be available for [6-digit catalog] objects using the TLE format", so a classic-TLE SGP4 pipeline silently misses every newly cataloged object.
- Family context: Traffic is CONCEPT and gated (`ASTER_FAMILY_CHARTERS.md:35-38`): "racing Aster Survey for the Wave-2 slot; v0 promotion decision retained by the mothership" (the "named user, data partner, or application deadline" gate quoted in that file is Survey's, not Traffic's).

## 4. Data needs: sources, terms and reachability

All terms below were read from the page named, at the time shown. "Automated use" means what that page says about scripted or machine access.

| Data | Source (class) | Terms read | Automated use allowed? | Reachable? |
|---|---|---|---|---|
| **Satellite element sets** (GP/OMM) | CelesTrak, `https://celestrak.org/usage-policy.php` (**official**, "by Dr. T.S. Kelso 2026 May 15 Updated 2026 Nov 16") | "All users need to comply with our usage policy to minimize overuse of CelesTrak"; "Only download the data you need, when you are going to use it, and only download data once per update. For GP data, updates are once every 2 hours."; "FORMAT=json is ~3 times the size of FORMAT=csv—please use FORMAT=csv"; "We support web compression (gzip & brotli)"; directory queries "more than once per hour" are discouraged; "M2M (machine-to-machine) software should immediately stop querying when it receives any non-HTTP 200 responses and report the results to a human"; "Repeatedly ignoring them will end up sending your IP address to the firewall"; "HTTP 500 or 503 … All requests should stop for at least 15 minutes"; "making data freely available to all users" is described as a long tradition. **No licence, redistribution or attribution clause on this page: MISSING** | **Yes, under those limits** | yes |
| Satellite element sets, catalog, decay, CDMs | Space-Track, `https://www.space-track.org/documentation` (**official**) | "Required from customer: Valid Space-Track.org user account"; "Limit API queries to less than 30 requests per 1 minute(s) and 300 requests per 1 hour(s)"; "do not exceed the following data retrieval rates for your automated scripts or your account may be suspended" (table incl. BOXSCORE 1/day, CDM 3/day, 60-day decay 1/week); "Do not use multiple space-track.org user accounts simultaneously to circumvent our API guidelines"; "USSPACECOM has provided express blanket approval for transfer/redistribution of basic SSA data and services accessed via www.Space-Track.org conditioned on appropriate citation." (Basic SSA data = TLEs, OMMs, SATCAT, decay/reentry). **The User Agreement itself was not read: MISSING** | **Yes, with an account and the limits above** | yes (page); login not attempted |
| **Aircraft positions** | OpenSky Network REST API, docs `https://openskynetwork.github.io/opensky-api/rest.html` (**official**) | credit tiers per endpoint: "Anonymous 400 Daily; Standard user 4,000 Daily; Active feeder (≥30% uptime/month) 8,000 Daily; Licensed user 14,400 Hourly"; anonymous users get "only the most recent state vectors … Time resolution is 10 seconds"; authenticated users "State vectors up to 1 hour in the past … Time resolution is 5 seconds". **The terms-of-use page `https://opensky-network.org/about/terms-of-use` returned HTTP 403: MISSING.** The docs text opened contains no "non-commercial", "research" or "terms of use" wording (0 hits), so any commercial-use restriction is **unverified from OpenSky itself**; the reference repo's LICENSE (below) says OpenSky and Google Maps "restrict commercial use and require you to supply your own credentials" (third-party statement) | **Yes, within the credit limits** | yes (docs); terms page blocked |
| Aircraft positions (alternate) | adsb.lol, named in the reference README | **MISSING** (not opened) | MISSING | not probed |
| Airspace / special-use | FAA SUA layer in the reference README ("informational only, not for flight planning") | **MISSING** (FAA terms not read) | MISSING | not probed |
| **Weather climatology** | NOAA NCEI Climate Data Online API, `https://www.ncdc.noaa.gov/cdo-web/webservices/v2` (**official**) | "An access token is required to use the API, and each token will be limited to five requests per second and 10,000 requests per day." Public-domain status of NOAA data comes from a search summary of NCEI's Open Data Policy ("These data are in the public domain in the United States"); that PDF was **not opened**, so it is a lead | **Yes, with a token and those limits** | yes (docs); token not requested |
| Weather climatology (reanalysis) | Copernicus Climate Data Store, `https://cds.climate.copernicus.eu/licences/licence-to-use-copernicus-products` (**official**, "Licence to use Copernicus Products (rev. 12)") | "This Licence is free of charge, worldwide, non-exclusive, royalty free and perpetual."; "Access to Copernicus Products is given for any purpose in so far as it is lawful"; "All users of Copernicus Products must provide clear and visible attribution to the Copernicus programme" (5.1). Whether ERA5 specifically is under this licence is **not verified** (the page is generic) | licence text only; the CDS API's own access rules were not read: MISSING | yes (licence page); API not probed |

**Probes (9 requests; 8 returned HTTP 200, 1 returned HTTP 403; none retried; the 403 was not worked around)**

| Request | UTC | HTTP | Bytes | sha256 |
|---|---|---|---:|---|
| `https://celestrak.org/usage-policy.php` | 2026-11-28T08:20:27Z | 200 | 16,642 | `42e41ddffaed00dcf4d321c8eb6b12acab97d03a80773e79c48295c0f36495dc` |
| `https://celestrak.org/NORAD/documentation/gp-data-formats.php` | 2026-11-28T08:20:30Z | 200 | 40,338 | `dab71e19885e70799c41dda8a8214718115586f2502694ae1f8c494d4f14e45e` (not read beyond the policy page) |
| `https://www.space-track.org/documentation` | 2026-11-28T08:20:33Z | 200 | 186,504 | `72e0f115ec32f7c6b1eb94850dae154a2bcdb182f226c8cfb3bf22a60343aed2` |
| `https://openskynetwork.github.io/opensky-api/rest.html` | 2026-11-28T08:20:36Z | 200 | 65,499 | `a040f7d15823c3ca0aabc1d56933c88bbdc7340b60819b06f1ef63af806c7ea4` |
| `https://opensky-network.org/about/terms-of-use` | 2026-11-28T08:20:38Z | **403** | 146 | `32f2fa940d4b4fe19aca1e53a24e5aac29c57b7c5ee78588325b87f1b649c864` (an nginx "403 Forbidden" page) |
| `https://www.ncdc.noaa.gov/cdo-web/webservices/v2` | 2026-11-28T08:20:41Z | 200 | 57,192 | `5c155faf8510f62dc840a5c7688a1f6b2de213b01216da156f62d3e3dfffc50c` |
| `https://cds.climate.copernicus.eu/licences/licence-to-use-copernicus-products` | 2026-11-28T08:20:43Z | 200 | 65,809 | `37d021912e06bd187210fd048db5bf725c618575318ac6335346a1e15976f47f` |
| `https://raw.githubusercontent.com/bilawalsidhu/gods-eye-view/main/README.md` | 2026-11-28T08:20:47Z | 200 | 79,383 | `09984ef126d490af2058cf13c8a1887a61aecb06e38ce9c17d57210a043e7727` |
| `https://raw.githubusercontent.com/bilawalsidhu/gods-eye-view/main/LICENSE` | 2026-11-28T08:20:49Z | 200 | 3,236 | `65bfc694b67094c80855179812bcac989da6e55840add547fd2e428b3e4175c3` |

Five `WebSearch` calls were also made to find these pages; their summaries are not used as terms except where marked "lead".

**Reference design: `github.com/bilawalsidhu/gods-eye-view`** (README and LICENSE read; no code copied or read)

- **Licence: MIT**, "Copyright (c) 2026 Bilawal Sidhu", **for the source code only**. The LICENSE's own note: "THE MIT LICENSE ABOVE COVERS THE SOURCE CODE ONLY. The datasets bundled under src/data/local_data/, and all data fetched from third-party providers at runtime, are owned by their respective sources and are NOT licensed under MIT." It names TeleGeography cables (CC BY-NC-SA 3.0, "NOT for commercial use"), OpenStreetMap-derived infrastructure (ODbL 1.0), NASA FIRMS (CC0), event imagery (CC BY-NC 4.0), and says live sources (Google Maps, OpenSky, adsb.lol, AISStream, CelesTrak, USGS, OSM Overpass, City of Austin, GBFS) "are fetched at runtime under each provider's terms; some (e.g. Google Maps, OpenSky) restrict commercial use and require you to supply your own credentials."
- **What it is** (README): "A spy-satellite simulator in your browser. Except the data is real."; Vue 3 and Pinia with **CesiumJS** and Vite, **Google Photorealistic 3D Tiles**, an OpenAI Realtime API voice layer; layers include live flights (OpenSky + adsb.lol), satellites from CelesTrak ("with a toggle and a live count each; Starlink loads its whole shell"), earthquakes (USGS), NOAA and ECMWF weather, a FAA special-use-airspace layer labelled "informational only, not for flight planning"; "SGP4 propagation with orbit rings that stay locked to their satellites via GMST realignment"; "An OpenSky credit governor, a TomTom daily tile budget, and disk-cached TLEs reduce repeated requests. These controls do not replace provider quotas or billing controls."
- **Fit with this repo:** different stack (Cesium and Google tiles versus Three.js r128 and no paid tiles), different purpose (global signal globe versus mission planning). Its useful ideas are the request governors and the per-layer data-source table; none of its code is reusable here without a licence review of each dependency, and none was copied.

## 5. Candidate open questions

- **OQ-30-1** — What is Launch Day: a view of the launch site's surroundings on one day, or a campaign view: closes with the slice charter (MISSING) and Hudson's definition.
- **OQ-30-2** — Which satellite format and SGP4 path: GP in CSV/OMM with 6-digit catalog numbers (the CelesTrak policy's direction) versus legacy TLE: closes with a clean-room SGP4 plan and its oracle (section 6).
- **OQ-30-3** — Does the web client call the providers directly (browser CORS, per-IP rate limits, no way to cache for others) or read a build-time snapshot: closes with the CORS test the Traffic charter already names ("CelesTrak CORS/licensing status", `CHARTERS.md:37`) and the policy line that a proxy cache must be run by the organization.
- **OQ-30-4** — Which aircraft source is acceptable for a public site: closes with OpenSky's terms (MISSING: 403) and adsb.lol's (MISSING).
- **OQ-30-5** — What does the view refuse to say (collision avoidance, airspace clearance, launch go/no-go): closes with a ruling and wording that follows INV-016d's "never a fabricated number" pattern.
- **OQ-30-6** — How is weather climatology (a statistic, not a forecast) kept from reading as a forecast: closes with a labelling ruling; NOAA's token limits and Copernicus's attribution clause constrain delivery.
- **OQ-30-7** — Are any of these data licences compatible with a public, MIT repository that also ships a static site: closes with each source's redistribution clause (CelesTrak: not stated; Space-Track: conditional on citation for basic SSA; OpenSky: MISSING; Copernicus: attribution).

## 6. Oracle and validation candidates

1. **SGP4 correctness:** reproduce published SGP4 test vectors. (The standard test-vector set is associated with Vallado's SGP4 revisit; **no source was retrieved in this run**, so the citation is MISSING.)
2. **Two independent official feeds:** the same object's elements from CelesTrak and from Space-Track at the same epoch, propagated to one time, agree within their stated precision.
3. **Aircraft:** the same ICAO24 at the same moment from two sources (OpenSky and adsb.lol) agree within a stated tolerance; dead-reckoning gaps are labelled.
4. **Climatology:** NOAA normals and a reanalysis value for the same site and month; differences stated, not hidden.
5. **Frame and time:** GMST/ERA consistency against the Earth orientation used by the 3D scene (G24 pack: Earth's spin is not modelled today).
6. **Honesty tests:** a rendered view for any conjunction-like or airspace-like layer carries the "screening only, not a clearance" statement (a test, like the footer and disclosure tests already in `tests/`).

## 7. Risks

- **Biggest:** presenting screening-grade positions as operational: the product's whole thesis is the honesty layer; a launch-day view that looks authoritative invites exactly that misuse. Every layer needs a visible grade and a refusal path.
- **Likeliest failure:** terms and quotas: CelesTrak blocks IPs that ignore non-200 responses; OpenSky's anonymous tier gives 400 credits a day with 10-second latest-only data; Space-Track needs an account and caps at 30 requests a minute; one public site on one IP can hit all of these, and OpenSky's terms are unread.
- **Also:** the TLE/5-digit catalog change (2026-07-11) breaks naive pipelines; Earth in this scene is not spun (G24) so a ground track has no frame to sit in; a Cesium-based reference design is a different architecture.
- **Out of scope:** collision avoidance, airspace clearance, any claim of operational use, anything in `src/v2/core` without the audit gate.

## 8. Size

- **Roadmap's estimate: MISSING** (roadmap not supplied).
- **Measured here:** zero existing satellite, aircraft or airspace code in `src/v2`; three data feeds each with its own quota, auth and terms (two official terms pages read in full for limits, one blocked); one clean-room SGP4 (not in the repo) plus an oracle; an Earth orientation that today is a static tilted figure.
- **What changes an estimate:** build-time snapshot versus live browser calls; whether aircraft are in scope at all; the legal reading of each licence (several are MISSING here); whether the ground track needs Earth rotation first (G24).

## Addendum 2026-12-01 — roadmap text for sections 1 and 8

The roadmap is now committed at `strategy/ASTER_ROADMAP_2026-11.md` (`734faa6`, sha256 `4f59059ba166a487e8673b3defa5a5748e2ef1c91d9e9f3ae45dd836752a0b59`). Sections 1 and 8 above are kept as written; this addendum supplies what they marked MISSING. The roadmap, adopted 2026-11-27, governs slice names and numbers.

**Section 1, from the roadmap's §2:**

| Slice | Name | Headline | Carried front (first) | Depends on | Est. h* | Window* |
|---|---|---|---|---|---|---|
| 30 | Launch Day | Hourly launch-window refinement: site geometry, satellite conjunction screen, weather climatology (Traffic base) | backlog hygiene | 29 | 36–48 | ≈ Jan → Mar 2028 |

**Section 1, from the roadmap's §3:**

- **30 Launch Day.** The first Traffic capability, as a lens the planner can ping: on a chosen day, which hour to launch given site geometry, a satellite conjunction screen and weather climatology. Labelled screening-grade, never a real collision-avoidance or airspace clearance. Exit: an hourly window with every input's provenance and its refusal state.

**Section 8, the roadmap's estimate:** 36–48 hours, window ≈ Jan → Mar 2028; both [Speculative, ±30%] (roadmap §2 footnote).

**Roadmap §7 notes that bind this slice:**

- Slice 30: CelesTrak stopped serving 6-digit catalog numbers in TLE format on 2026-07-11, so use the GP/OMM formats.
- Slice 30: data terms still MISSING (OpenSky returned 403; Space-Track needs an account and its user agreement read by Hudson).

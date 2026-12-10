# W4: Satellite data, terms, format, test vectors (Slice 24)

LEADS-grade research, written read-only on 2026-12-10 (UTC, about 04:49 to 04:54) by a Sonnet worker for Nova's review. Nothing here is a ruling,
a DEC or legal advice. Every claim is tagged `[measured]` (I ran it here), `[read]` (I read it in a page or file; the source is cited) or
`[inferred]`. Every request is in `MANIFEST.md` (row numbers `M#n` below point to it). Raw bodies are in `C:\Users\hudso\s21-night-store\W4\`.
Text renderings I made of the HTML pages (`*.txt`, same folder) are what the line numbers below refer to.

## 0. The five-line answer

1. CelesTrak has **no published redistribution, attribution or licence statement** on any page I could find [measured: searched five pages, read two more]. Its only
   written rules are a usage policy about how often and how to request. So "may a snapshot be published on Aster's site" is **not answered by CelesTrak's text**.
2. CelesTrak says its GP data comes from Space-Track / 18 SDS [read]. Space-Track's page gives "express blanket approval" to redistribute TLEs and OMMs
   **conditioned on appropriate citation**, and also carries an older user agreement that forbids transfer without approval. Both are on the same page [read].
3. The active-satellite JSON is 16,926 objects, 7.13 MB raw, and 1,149 of the objects have catalog numbers of 100000 or more, which the TLE format cannot hold [measured].
   An OMM (JSON/CSV/XML/KVN) path is therefore required, and the old SGP4 test set is TLE-only.
4. The standard SGP4 test set is `SGP4-VER.TLE`: 33 element sets (32 distinct satellites) in the 2006 archive; 34 in the maintained GitHub copy [measured].
   Licence: CelesTrak's FAQ says "no license"; the GitHub repo says AGPL-3.0 for most code but states the SGP4 C++ source keeps unrestricted terms [read].
5. Oracle candidates: Python `sgp4` 2.27 (MIT) and `satellite.js` 7.2.0 (MIT). Both are ports or wrappers of the same Vallado code, so neither is independent of it [read].

## 1. CelesTrak: terms, formats, request frequency

### 1.1 Is there a terms-of-use, data-use or redistribution statement?

Pages read in full (all fetched 2026-12-10, `M#2` to `M#7` and `M#16`): the home page; `usage-policy.php` ("CelesTrak Usage Policy", dated 2026 May 15, updated 2026 Nov 16);
`NORAD/documentation/gp-data-formats.php` ("A New Way to Obtain GP Data", updated 2026 Jun 23, last-updated stamp 2026 Dec 06); `webmaster.php`;
`NORAD/documentation/`; `NORAD/elements/` (the Current Data page); and the Vallado software page (`M#16`). I searched the text of five of them (home, usage policy, GP formats, webmaster, documentation index) for
`redistribut|copyright|attribut|licen[cs]|terms|permission|republish|mirror|cache|public domain|credit|cite`. **The only hit was the word "cache" in the usage policy,
in a sentence about companies caching queries behind a proxy** [measured; `usage-policy.txt:88`]. No page states a licence, a copyright claim, an attribution request or a
redistribution permission or prohibition for the data.

What I did not read: the "Simple Privacy Policy" link in every page footer (a privacy page, not terms). The site's `/brief-history.php` and the SATCAT format page were not read.
I also did not email anyone; the usage policy gives the webmaster's address (TS.Kelso@celestrak.org) and the dispatch forbids contacting sites, so the redistribution question has to be asked by a human.

Statements that come closest, quoted exactly:

- Usage policy, `usage-policy.txt:60`: "Only download the data you need, when you are going to use it, and only download data once per update." `[read]` https://celestrak.org/usage-policy.php
- Usage policy, `usage-policy.txt:88`: "It is up to those organizations to figure out a way to set up a proxy to cache these queries in a way that doesn't get all of their employees or devices blocked, by caching requests on their end." `[read]` (same URL). This is about request load, not about republication.
- GP formats page, final note: "CelesTrak makes these resources freely available to all users, but that doesn't mean it doesn't cost us anything to do so." `[read]` https://celestrak.org/NORAD/documentation/gp-data-formats.php. "Freely available" is not a licence.
- GP formats page: "CelesTrak will work to ensure that all GP data received via 18 SPCS and Space Track will be ingested in a way that supports users requesting GP data in any of the TLE or OMM formats", and, in the FAQ, "trying to get fresh GP data (which we get from Space Track)". `[read]` Same URL. **The upstream source is Space-Track (section 3).**
- Usage policy, bottom line: "There is no way for CelesTrak to set up a system to manage millions of users without having to charge for access, which would immediately break our long tradition of making data freely available to all users." `[read]`

`[inferred]` Silence is not permission. CelesTrak's text neither grants nor denies redistribution, and the upstream data is governed by Space-Track's text (section 3). The safe reading for a snapshot published
on Aster's site is: cite CelesTrak and Space-Track/18 SDS as the source, state the snapshot time, and ask Dr. Kelso in writing before relying on it. That last step is Nova's and Hudson's call, not mine.

### 1.2 What the format documentation says

All `[read]` from https://celestrak.org/NORAD/documentation/gp-data-formats.php unless noted.

| Topic | Text or fact |
|---|---|
| Query form | `https://celestrak.org/NORAD/elements/gp.php?{QUERY}=VALUE[&FORMAT=VALUE]`; `{QUERY}` is one of `CATNR`, `INTDES`, `GROUP`, `NAME`, `SPECIAL` and must be uppercase |
| Formats | `TLE`/`3LE`, `2LE`, `XML` (CCSDS OMM XML), `KVN` (OMM key-value), `JSON`, `JSON-PRETTY`, `CSV` |
| Default | "The FORMAT specification is optional, but defaults to CSV (as of 2026 May 09)." |
| JSON vs CSV | "The JSON format is 3 times the size of the comparable CSV data"; the usage policy asks "please use FORMAT=csv" |
| CCSDS basis | OMM is part of CCSDS 502.0-B-3; the page recommends the XML OMM (CCSDS 505.0-B-3, version 2.0) for operational use; JSON and CSV use the OMM keywords "but not currently part of that standard" |
| Fields omitted | null/blank or redundant mandatory fields (`CENTER_NAME`, `REF_FRAME`, `TIME_SYSTEM`, `MEAN_ELEMENT_THEORY`) are not included in JSON/CSV `[read]`; none appeared in the JSON I fetched `[measured]` |
| TLE end | "All newly cataloged objects have 6-digit catalog numbers of 100000+ and GP data will not be available for them using the TLE format." The banner says the 5-digit space ran out on 2026-07-11 and the SATCAT is at 101581 |
| Update rate | "CelesTrak only checks for new GP data once every 2 hours" and "the 18 SDS GP data only updates 2-3 times a day"; the Current Data page was "Current as of 2026 Dec 10 04:17:45 UTC" |
| Enforcement | "The first request will work fine, but the second will return ... (with an HTTP 403 response) until the GP data updates again" (since 2026 Mar 26, starting with the Active and Starlink groups) |
| Error limit | "we now set a limit on HTTP errors (301, 403, or 404) of 50 in a 2-hour period, at which point the IP address is sent to the firewall" |
| Bandwidth | "If you are using more than 100 MB/day you can expect that your IP address may end up in the firewall" |
| Compression | the usage policy: "We support web compression (gzip & brotli). Please request compressed data whenever possible." |
| Code in other languages | pointer to the "Space Data Standards" site by Digital Arsenal (C++, Kotlin, Java, C#, Go, Python, JavaScript, TypeScript, PHP, Dart, Lua, Lobster, Swift, JSON Schema) |

Request frequency in one line: at most one download per group per 2-hour update, at most 100 MB per day per IP, stop on any non-200 `[read]`.

**What this implies for the design (`[inferred]`).** A static snapshot rebuilt by Aster's own build, at most once per 2 hours and in practice once a day or less, stays inside the policy.
Every browser fetching `gp.php` directly would be a separate CelesTrak client; the policy's remedy for that is a caching proxy on the organisation's side. The CORS result in section 2 shows direct browser fetch is technically possible.

### 1.3 Groups the documentation lists (sizes from documentation only, nothing downloaded)

The Current Data page (`M#7`) lists `GROUP=` values via links such as `gp.php?GROUP=active&FORMAT=csv`, `last-30-days`, `fengyun-1c-debris`, `iridium-33-debris`, `cosmos-2251-debris`, plus an "Analyst Satellites" list,
"Active Geosynchronous", "Starlink" and many others `[read]`. **I found no all-catalog or general debris group in the documentation.** The three named debris groups are single debris events. The
documentation gives no object counts for any group.

The only size figures in the documentation are in the SATCAT Boxscore (https://celestrak.org/satcat/boxscore.php, "Current as of 2026 December 9", `M#29`). Its text extraction is jumbled; the All-sources row reads, in order,
20,646 / 7,876 / 28,522 / 17,590 / 14,984 / 28,034 / 43,018 / 35,630 / 35,910 / 71,540. Reading the columns as payloads (on orbit, decayed, total, active), debris (on orbit, decayed, total) and all (on orbit, decayed, total),
every total adds up `[inferred from the sums]`. That gives 35,630 objects on orbit and 71,540 ever catalogued; 17,590 active payloads. For comparison the active GP group I fetched has 16,926 objects `[measured]`.
The analyst list is "not included in SATCAT" per the same page `[read]`.

`[inferred]` Scaling my measured 421 bytes per object in JSON (section 2) to 35,630 on-orbit objects gives about 15 MB of JSON for a full on-orbit catalog. That is an extrapolation, not a measurement, and no such group is documented.

## 2. The active-satellite request

One request: `GET https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=json`, 2026-12-10T04:50:32.330Z, HTTP 200 (`M#8`). I used JSON because the dispatch named it, although CelesTrak asks for CSV.

| Measure | Value |
|---|---|
| Bytes (decoded body) | 7,127,417 `[measured]` |
| sha256 | `db8d1f71fe4fd003e3e8aaa5be177f784235a3c5096e3c3b5cea74ec8c5ce8cb` `[measured]` |
| Response encoding | brotli (`content-encoding: br`), `content-type: application/json; charset=UTF-8`, **no `content-length`** (streamed), so the on-the-wire size was not observed `[measured]` |
| Compressed size, my own estimate | gzip (Node zlib default) 1,076,634 bytes; brotli (Node zlib default quality) 740,990 bytes. These are my compressions of the decoded body, not CelesTrak's wire size `[measured]` |
| Object count | 16,926 records in one JSON array; 16,926 distinct `NORAD_CAT_ID` values `[measured]` |
| Bytes per object | 421.1 on average `[measured]` |
| Fields per object | 17, identical in every record: `OBJECT_NAME, OBJECT_ID, EPOCH, MEAN_MOTION, ECCENTRICITY, INCLINATION, RA_OF_ASC_NODE, ARG_OF_PERICENTER, MEAN_ANOMALY, EPHEMERIS_TYPE, CLASSIFICATION_TYPE, NORAD_CAT_ID, ELEMENT_SET_NO, REV_AT_EPOCH, BSTAR, MEAN_MOTION_DOT, MEAN_MOTION_DDOT` `[measured]` |
| Earliest element epoch | `2026-11-19T03:18:24.319872` (no timezone suffix; the OMM convention is UTC) `[measured]` |
| Latest element epoch | `2026-12-12T13:21:42.695424` `[measured]` |
| Epochs after the request time | 2: `25867 CXO 2026-12-12T13:21:42.695` and `25989 XMM-NEWTON 2026-12-10T20:55:10.576` `[measured]`. The GPE Statistics page lists a "Predicted GP Data" table `[read]`, so these may be predicted element sets; I did not check `[inferred]` |
| Age of epochs at request time | minimum -2.36 days (the two above), median 0.39 days, maximum 21.06 days; 17 objects older than 3.5 days, none older than 30 days `[measured]` |
| Catalog numbers | minimum 900, maximum 101581; **1,149 objects have `NORAD_CAT_ID` of 100000 or more** (first one: 100000 `SARAMAGO`, `2026-067CY`) `[measured]` |
| Ephemeris type | 0 for all objects; classification `U` for all `[measured]` |
| Orbits | 785 objects with mean motion below 6.4 rev/day (period over 225 min, the SGP4/SDP4 deep-space boundary); maximum eccentricity 0.8405 `[measured]` |
| Missing names / international designators | 0 of each `[measured]` |
| `Access-Control-Allow-Origin` | **absent** from the response to this request, which carried no `Origin` header `[measured]` |

**CORS probe** (`M#30`, `M#31`). Because a browser always sends `Origin`, I also made a small request (`CATNR=25544`, 423 bytes) with `Origin: https://example.com`.
The reply carried `access-control-allow-origin: *` and an `OPTIONS` preflight returned 204 with `access-control-allow-methods: GET, HEAD` and `access-control-allow-origin: *` `[measured]`.
I did not repeat the probe on the `active` group (that would be a second download inside one update, which the policy blocks), so I have not seen the header on the large response `[inferred: it is likely
set by the same code path]`.

Each of the JSON records has the shape (first record, `CALSPHERE 1`): `{"OBJECT_NAME":"CALSPHERE 1","OBJECT_ID":"1964-063C","EPOCH":"2026-12-09T18:38:58.335648","MEAN_MOTION":13.76792076,...,"NORAD_CAT_ID":900,...}` `[measured]`.

## 3. Space-Track (public pages only; no account, no registration)

Fetched https://www.space-track.org/documentation (`M#10`, 186,711 bytes) and https://www.space-track.org/ (`M#9`: HTTP 200 with an empty body). The "documentation" page is a single-page app that contains the FAQ, API guidelines and the User Agreement; some panels say
"Please login to view this content." I did not log in. Quotes below are from my text rendering `st_doc.txt`.

**Account.** Yes, an account is needed for data access. "Basic SSA Information": "Required from customer: Valid Space-Track.org user account" (`st_doc.txt:943`) `[read]`. Registration is a "New Registered User Application" (`:532-533`) `[read]`. The page also states "Each individual user or entity is required to obtain a separate account" (`:1378-1379`).

**Redistribution, the two statements side by side** (both on https://www.space-track.org/documentation):

- "USSPACECOM has provided express blanket approval for transfer/redistribution of basic SSA data and services accessed via www.Space-Track.org conditioned on appropriate citation." (`st_doc.txt:945-948`) The next lines define basic SSA data as "Two-Line Elements (TLEs) and Orbital Mean-element Messages (OMMs); SATCAT; and Satellite Decay and Reentry Data" (`:949-952`) `[read]`.
- User Agreement (marked "Current as of 1 August 2019", `:1410`): "The User agrees not to transfer any data or technical information received from this website, or other U.S. Government source, including the analysis of data, to any other entity without prior express approval." (`:1361-1364`, citing 10 USC 2274(c)(2)) `[read]`.
- The Contact section: "For permission to redistribute space-track data, information outside of what space-track provides ... please submit an Orbital Data Request." (`:1480-1482`) `[read]`.

`[inferred]` The two read together say: for TLEs and OMMs from Space-Track, redistribution is pre-approved if cited; anything beyond that needs an Orbital Data Request. The blanket-approval text has no date on it that I saw, and
the User Agreement is dated 2019, so which is newer is unknown. Whether it covers data obtained second-hand through CelesTrak is a legal question I cannot answer. The supplemental (SupGP) data CelesTrak publishes comes from operators, not 18 SDS, and
is outside that sentence `[inferred; not read in detail]`.

**API limits** (relevant only if Aster ever pulled from Space-Track itself, which needs an account): "less than 30 requests per 1 minute(s) and 300 requests per 1 hour(s)"; GP (TLEs) "1 / hour"; SATCAT "1 / day after 1700 (UTC)" (`st_doc.txt:50-95`) `[read]`.
The page also says Space-Track and CelesTrak "recommend that developers migrate their software to use the OMM standard ... because, again, legacy fixed-width TLE or 3LE format lacks support for numbers above 99,999" (`:197-201`) `[read]`.

**Analyst objects.** "USSPACECOM now shares positional data (in the form of ELSETs) for these well-tracked analyst objects with registered Space-Track users" (`:235-236`) `[read]`. CelesTrak's GP list includes an "Analyst Satellites" group `[read]`, so those objects reach the public by that route; I did not check the licence consequence.

## 4. SGP4 verification: published test cases

### 4.1 Where they are hosted

| Item | Where | Size / hash | Notes |
|---|---|---|---|
| Paper: Vallado, Crawford, Hujsak, Kelso, "Revisiting Spacetrack Report #3", AIAA 2006-6753 (Rev 3 PDF) | https://celestrak.org/publications/AIAA/2006-6753/AIAA-2006-6753-Rev3.pdf | 667,908 B; `3720341442fcda0d22c51c1803700e0921b63872e85f9576772ba28d4ec1d07d` (`M#14`) | page lists Rev 1, 2, 3; Rev 3 is the latest listed |
| Source archive (C++, C#, FORTRAN, Java, MATLAB, Pascal) | https://celestrak.org/publications/AIAA/2006-6753/AIAA-2006-6753.zip | 1,248,284 B; `3642043b706c76be87cf012db3f22e04da6b80498d00f515e51879e0ffadc115` (`M#12`) | the page says "Last updated: 2023 May 10"; 163 entries (files and folders) per `unzip -l` `[measured]` |
| Summary of changes | https://celestrak.org/publications/AIAA/2006-6753/AIAA-2006-6753-summary.pdf | 153,517 B; `e6b5c36ef35252eaf24a67aca08389589ad1e75b84d3dd5f38aa97188d8ec57f` (`M#13`) | |
| Newer maintained copy | https://github.com/CelesTrak/fundamentals-of-astrodynamics (the Vallado page points to it: "See CelesTrak's GitHub repository") | `pushed_at` 2026-11-24T07:04:59Z `[read]` | holds `datalib/SGP4-VER.TLE`, `software/*/SGP4*` outputs |

### 4.2 The test objects

| File | Source | Bytes | sha256 | Element sets | Distinct satellites |
|---|---|---:|---|---:|---:|
| `sgp4/cpp/testsgp4/SGP4-VER.TLE` (the same bytes appear in `.../TestSGP4/` and `sgp4/mat/`) | 2006 zip | 8,616 | `d246d1d9d768ace445a38a965713fa9ba52d80fd8a41a0502ff83d7acffe2881` | **33** | **32** (20413 appears twice) |
| `datalib/SGP4-VER.TLE` | GitHub, `main`, `M#19` | 8,897 | `034f655fb7afffac65edc8c4a8b1a50b28cfa3e0b588d23f8e5989e8994d4bcc` | **34** | 32 (20413 three times) |

`[measured]` by counting lines that start `1 ` and the 5-digit field in columns 3 to 7. The GitHub file adds one case: a second `20413` element set with ephemeris type `4`, introduced by the comment "test for sgp4XP ... to skip sgp4-xp type 4 element set"; it also corrects one comment typo ("failes" to "fails")
and appends "may not show because ephtype is blank" to one comment `[measured by diff]`. The file opens "Verification test cases" and each case has a comment on what it exercises (deep space, resonance, Lyddane choice, decayed orbits, the three error codes).
Each test line 2 carries extra numeric fields after the standard TLE columns (two in most cases, three in some: apparently start, stop and step in minutes since epoch, which I inferred from the Vallado drivers, not read in the file) `[measured]`, for example `... 10.82419157413667     0.00      4320.0`.

**Reference outputs.** The 2006 zip contains `sgp4/for/tforverf.out` (142,427 B), `sgp4/mat/tmatverDec2015.out` (143,430 B, CRLF) and `sgp4/java/JAVA_SGP4_v2/java_sgp4_ver.out` (140,162 B) `[measured]`. It does **not** contain the C++ output `tcppver.out` that would be the C++ counterpart of the other language outputs `[measured: no such file]`. GitHub has `software/matlab/SGP4/tmatverDec2015.out` (142,730 B, `77a0c3f1a07069852f692e875d58794ce3686523f9438a1df18cec5cf655b5a1`, `M#23`); after stripping CRs it is **identical** to the zip's MATLAB output (0 differing lines) `[measured]`; the two files differ only in line endings.
The MATLAB output has 33 case headers (` xx`), one per TLE in the 2006 file `[measured]`. Each output row starts with `time-since-epoch (min), x, y, z (km), vx, vy, vz (km/s)` followed by further columns I did not decode `[measured from the first rows; the FAQ gives the TEME state as the output]`.

`[inferred]` All reference outputs I found were produced by the Vallado code in different languages, not by an independent implementation. They agree with each other because they are the same algorithm.

**No OMM test vectors.** The test set is TLE only: its 5-digit catalog numbers and fixed columns cannot express the 100000+ objects now in the active list. A later slice that validates an OMM reader has to
convert these 33/34 cases to OMM itself, for example with Python `sgp4`'s `exporter.export_omm` (`pysgp4_README.rst:356-359`) `[read]`, and keep the TLE-derived outputs as the expected values.

### 4.3 Licence statements for the test set and code

- The CelesTrak FAQ for the paper (https://celestrak.org/publications/AIAA/2006-6753/faq.php, `M#15`, "Are there any Licenses required to use the SGP4 code?"): "There is no license associated with the code and you may use it for any purpose--personal or commercial--as you wish. We ask only that you include citations in your documentation and source code to show the source of the code and provide links to the main page, to facilitate communications regarding any questions on the theory or source code." `[read]` (the page prints an em dash).
- The 2006 zip itself: no licence file, and a search of all files for `licen|copyright|permission|redistribut|public domain|warrant` found only `Copyright © 2014` in two C# `AssemblyInfo.cs` files; the C++ file headers say "companion code for Fundamentals of Astrodynamics and Applications 2013 by David Vallado" with no licence `[measured]`.
- The GitHub repository `CelesTrak/fundamentals-of-astrodynamics`: the GitHub API reports `license: AGPL-3.0` (`M#17`). Its `README.md` says: "Most of this repository is released under the GNU Affero General Public License v3.0 ... **Exception - SGP4 C++ source:** The C++ SGP4 implementation (`software/cpp/SGP4/`) derives from Vallado et al., AIAA 2006-6753, which was released without restriction for any use. That code retains its original unrestricted terms." The `NOTICE` file (`M#24`) repeats this and adds that the Python, MATLAB and C# code in the repo is AGPL-3.0 `[read]`. `LICENSE` is the AGPL-3.0 text (34,273 B) `[measured]`.
- **Not stated anywhere I read:** the licence of the `SGP4-VER.TLE` data file or of the `.out` files. In the GitHub repo they sit in `datalib/` and `software/matlab/`, which fall under "all other code ... AGPL-3.0" if one reads the NOTICE literally, and the web FAQ says "no license" for the 2006 code. `[inferred]` The TLE lines are factual element data and the paper
  asks for citation; but the position on the GitHub copy is ambiguous, so the safest source for the vectors is the 2006 archive with the FAQ's citation request. This is for Nova to settle.

The paper's own test-case table (Table 1) says "A few other satellites are included in the full test set" `[read: Rev3 PDF]`.

## 5. An independent SGP4 implementation for later use as an oracle

Nothing was installed. Facts from the PyPI and npm registries and the project README (`M#25`, `M#26`, `M#27`):

| | `sgp4` (Python) | `satellite.js` (JavaScript) |
|---|---|---|
| Version | **2.27**, uploaded 2026-07-03 (32 releases on PyPI) `[read]` | **7.2.0** (`latest` on npm) `[read]` |
| Licence | **MIT** (`license_expression: MIT`) `[read]` | **MIT** `[read]` |
| What it is | "The C++ SGP4 routine that, given an Earth satellite TLE, computes its position"; it wraps Vallado's C++ (README: "Before this library pivoted to wrapping Vallado's official C++ code ...") `[read]` | "SGP4/SDP4 calculation library" `[read]`; I did not read its source, so how it was derived is not checked |
| Python | `>=2.7`, classifiers 3.10 to 3.14 `[read]` | n/a |
| OMM | `from sgp4 import omm` with `parse_csv`, `parse_json`, `parse_xml`, `omm.initialize(sat, fields)`; `exporter.export_omm` `[read]` (experimental per README) | not checked |
| Large catalog numbers | supports "Alpha-5" and OMM `[read]` | not checked |
| Modes | `'a'` AFSPC legacy and `'i'` improved `[read]` | not checked |
| Own claim of agreement | "Tests make sure that its positions agree to within 0.1 mm" with the reference, and "passes all of the automated tests in the August 2010 release of the reference implementation of SGP4 by Vallado et al." `[read]` | not checked |

**Caveat for Nova.** "Independent" has a limit: the Python package wraps the same Vallado C++ that produced the reference outputs, so agreement with those outputs proves a faithful transcription of that algorithm, not an independent derivation. A truly independent check would be a
from-scratch implementation written to the 2006 paper's equations, compared with the committed reference `.out` files and with `sgp4` as a second oracle. Neither package is the code that generates the official 18 SDS element sets; the paper itself says the public code
"no longer matches the code used by DoD to produce the TLEs" (Abstract, `[read]`).

## 6. Questions for Nova (at most 8)

1. CelesTrak states no redistribution terms. Does Hudson want to ask Dr. Kelso in writing (TS.Kelso@celestrak.org is on the usage-policy page) before any snapshot is published, and who sends it?
2. Is the intended design a static snapshot rebuilt by Aster's build, or a live browser fetch of `gp.php`? The policy and the CORS result (headers returned only when `Origin` is sent; unseen on the large response) point to different load profiles.
3. Space-Track's blanket redistribution approval covers TLEs and OMMs "conditioned on appropriate citation" while its 2019 user agreement forbids transfer without approval. Which text governs a second-hand copy via CelesTrak is a legal question; does it need a review before Slice 24 scope is fixed?
4. Which format for the shipped snapshot: JSON (3 times CSV, what I fetched), CSV (what CelesTrak requests and now defaults to), or OMM XML? At 421 bytes per object, 16,926 objects is 7.1 MB raw and about 0.74 to 1.08 MB compressed by my estimate.
5. The active list holds 16,926 objects but the SATCAT boxscore shows 35,630 on orbit and no all-catalog GP group is documented. Does "every publicly catalogued Earth satellite" mean the active group, the on-orbit catalog, or the catalog plus decayed objects?
6. For the test vectors, which source and licence reading do you accept: the 2006 archive (FAQ says "no license", citation requested) or the GitHub repo (AGPL-3.0 except the C++ SGP4 source)?
7. Should the oracle be the Python `sgp4` package plus the published `.out` files (all the same Vallado lineage), or is a from-scratch implementation needed for a claim of independent verification?
8. 1,149 active objects (6.8 percent) have catalog numbers of 100000 or more. Should the Slice 24 plan state explicitly that TLE input is out of scope and OMM is the only input format?

## 7. Surprising or worth knowing

- The CelesTrak banner reports the 5-digit catalog space ran out on 2026-07-11, so TLE data for new objects does not exist; the 2006 test file cannot represent them.
- The site's own pages say JSON is three times CSV and that CSV is now the default, yet the dispatch's example URL asks for JSON.
- Two elements in the active list have epochs after the request time (CXO, XMM-Newton).
- GitHub's licence field (AGPL-3.0) disagrees in kind with the CelesTrak FAQ ("no license"); the README's SGP4 C++ exception reconciles them only for the C++ source.
- The 2006 zip has no C++ verification output (`tcppver.out`); MATLAB, FORTRAN and Java outputs are there.
- `www.space-track.org/` itself returned an empty 200 body to a plain client; the documentation page loads.
- My one guessed URL (a CelesTrak "terms" page) returned 404; the site map has no terms page.

# Slice 21 pre-research: Perplexity prompts (Nova, 2026-12-16)

Use **Research** mode for each prompt, in a separate thread per prompt. Save each answer as plain text in Downloads as `S21_PPLX_P1.md` to `S21_PPLX_P4.md`, including its source list. Everything that comes back is a lead. Nova checks each load-bearing number against the primary source before it enters a DEC.

---

## P1: Positions for the Sun, the Moon and all eight planets, 2026 to 2060

```
I am building a browser-based asteroid mission-planning tool (two-body Lambert transfers, porkchop plots, a 3D solar-system view). I need heliocentric positions and velocities for the Sun, the Moon and all eight planets from 2026-01-01 to 2060-12-31, pulled once from JPL Horizons and shipped as static data files that the browser interpolates. Answer with primary sources (JPL, NASA NAIF, IPN Progress Reports, peer-reviewed papers) wherever they exist.

1. Which JPL planetary ephemeris does Horizons use today for the planets and the Moon (DE440, DE441 or later)? What time span does it cover, and how does DE440 differ from DE441 for dates between 2026 and 2060?
2. What position uncertainty does JPL state for each planet and for the Moon over 2026-2060? I especially need Uranus and Neptune, which are the least constrained. Give the figure and the document it comes from.
3. For a cubic Hermite interpolation between Horizons samples (position plus velocity at each node), what sampling interval keeps the interpolation error below 1 km for each body? The Moon around the Earth is likely the hardest case. Is there published guidance, or a standard way to measure it (for example, held-out samples)?
4. Horizons API: the maximum number of output steps per request, documented rate limits or usage rules, how to cite it, and whether its output can be redistributed inside an open-source project's data files.
5. For an Earth-departure Lambert transfer in a patched-conic screening tool, should the departure state be Earth's geocenter or the Earth-Moon barycenter? How large is the difference in departure C3, typically?
6. In which reference frame and time scale should the data be requested (ICRF, ecliptic or equatorial, TDB), so that it matches small-body positions computed from JPL SBDB orbital elements?

FOLLOW-UP CHAIN DIRECTIVE:
After answering the question above in full, continue as follows:

LEVEL 1 — State the 3 most decision-relevant follow-up questions your answer raises for an asteroid mission-planning tool that ships static ephemeris files, and answer each with sources.

LEVEL 2 — For each Level-1 answer that materially affects a design decision, pose and answer the single most important follow-up it raises, with sources.

LEVEL 3 — Repeat once more for any Level-2 answer that still carries open decision weight.

BUDGET: no more than 10 follow-up answers total across all levels. Prune by decision-relevance, not curiosity — drop branches that only add color.

For EVERY follow-up answer:
(a) open with one line stating why this follow-up matters for the tool,
(b) cite primary sources,
(c) flag each number as official-published vs third-party-estimated.

END with a section titled LOAD-BEARING NUMBERS: a flat list of every number in this entire response that a design decision might rest on — one line per number, with its source. This list feeds an independent verification pass.
```

---

## P2: Letting the user choose the departure date range on a porkchop plot

```
I am building a browser-based porkchop-plot tool for transfers from Earth to near-Earth asteroids. Today it computes one fixed grid: 200 departure dates by 100 times of flight, with departures 2026-2040 (about 26 days between columns) and flights of 182.5 to 1826 days. I want the user to choose the departure start and end dates and have the same 200x100 grid recomputed over that span, so that a narrow range gives finer steps. Answer with primary sources and the documentation of real tools.

1. How do existing mission-design tools let users set a launch or departure window? Cover NASA's Trajectory Browser, JPL's NHATS and Small-Body Mission Design tool, GMAT, poliastro/hapsira, pykep and Orekit. Give the controls, the defaults and any minimum or maximum span.
2. How narrow can a launch window to a near-Earth asteroid be, typically, in days? What departure step does a porkchop grid need so that such a window is not missed between columns?
3. What conventions do mission-design papers use for porkchop grid resolution: steps in departure and in flight time, and their relation to the target's synodic period?
4. For honesty: when a plot shows "lowest C3 in this grid", how do existing tools state which range and resolution the minimum was searched over? Are there known cases where users were misled by a grid minimum that changed with resolution?
5. When a user asks for a date outside the data the tool has, what do existing tools do: refuse with a message, or clamp silently? Is there published guidance on which is better?

FOLLOW-UP CHAIN DIRECTIVE:
After answering the question above in full, continue as follows:

LEVEL 1 — State the 3 most decision-relevant follow-up questions your answer raises for a porkchop-plot tool that recomputes its grid over a user-chosen span, and answer each with sources.

LEVEL 2 — For each Level-1 answer that materially affects a design decision, pose and answer the single most important follow-up it raises, with sources.

LEVEL 3 — Repeat once more for any Level-2 answer that still carries open decision weight.

BUDGET: no more than 10 follow-up answers total across all levels. Prune by decision-relevance, not curiosity — drop branches that only add color.

For EVERY follow-up answer:
(a) open with one line stating why this follow-up matters for the tool,
(b) cite primary sources,
(c) flag each number as official-published vs third-party-estimated.

END with a section titled LOAD-BEARING NUMBERS: a flat list of every number in this entire response that a design decision might rest on — one line per number, with its source. This list feeds an independent verification pass.
```

---

## P3: Best-window screening for asteroids whose orbit changes at a close Earth approach

```
My asteroid mission-planning tool screens about 42,000 near-Earth asteroids with two-body (Keplerian) propagation from one JPL SBDB orbit per body, and reports each body's best departure window (lowest launch energy, C3) between 2026 and 2040. For about 10,000 bodies the tool knows the date of the first close Earth approach large enough to change the orbit, after which two-body propagation from today's elements is no longer trustworthy. For 73% of those bodies the cached best window arrives after that date, so the headline window cannot be certified. Answer with primary sources (JPL CNEOS, NHATS documentation, ESA NEOCC, peer-reviewed papers).

1. How do JPL's NHATS and CNEOS close-approach services handle this? Do they propagate through close approaches with full N-body dynamics, and do they restrict or flag trajectories after an approach?
2. What do published asteroid accessibility studies (for example by Barbee, Elvis, Taylor, or Jedicke) do with the best transfer window when the orbit is perturbed in the window? Do they restrict the search to before the encounter, re-propagate, or flag the result?
3. What minimum approach distance, or what change in orbital velocity (delta-v from the encounter), do these sources treat as large enough to make two-body propagation unreliable after it?
4. For a screening catalog, which is more honest and more useful: (a) report the best window within the trustworthy span only, (b) report the overall best window with a flag, or (c) both? Are there examples of each in published catalogs?
5. Many of these near-zero-C3 "best windows" coincide with the close approach itself (the asteroid passing near Earth). How do accessibility studies treat these: as genuine opportunities, or as artifacts of two-body propagation?

FOLLOW-UP CHAIN DIRECTIVE:
After answering the question above in full, continue as follows:

LEVEL 1 — State the 3 most decision-relevant follow-up questions your answer raises for an asteroid screening catalog that must label which best windows it can certify, and answer each with sources.

LEVEL 2 — For each Level-1 answer that materially affects a design decision, pose and answer the single most important follow-up it raises, with sources.

LEVEL 3 — Repeat once more for any Level-2 answer that still carries open decision weight.

BUDGET: no more than 10 follow-up answers total across all levels. Prune by decision-relevance, not curiosity — drop branches that only add color.

For EVERY follow-up answer:
(a) open with one line stating why this follow-up matters for the tool,
(b) cite primary sources,
(c) flag each number as official-published vs third-party-estimated.

END with a section titled LOAD-BEARING NUMBERS: a flat list of every number in this entire response that a design decision might rest on — one line per number, with its source. This list feeds an independent verification pass.
```

---

## P4: Refreshing ephemeris data on a schedule for a static site

```
My tool is a static site on GitHub Pages, with no server. It ships ephemeris and sky data as JSON files that must be regenerated before they expire (one file runs out on 2027-03-31). I want a scheduled GitHub Actions job to pull fresh data from JPL Horizons, store the raw responses with their SHA-256 and retrieval time, regenerate the files, and open a pull request for a human to review, never committing straight to main. I also want each page to load only the data chunks it needs. Answer with primary sources (GitHub documentation, JPL API documentation).

1. Can GitHub Actions scheduled workflows reach ssd.jpl.nasa.gov? What are the reliability limits of scheduled workflows (delays, automatic disabling after inactivity)?
2. What does JPL say about automated or scheduled use of the Horizons API: rate limits, user-agent expectations, and contact requirements?
3. What is the recommended way for a workflow to open a pull request, rather than push, with least-privilege permissions?
4. GitHub Pages: does it serve JSON compressed (gzip or brotli)? What file-size and site-size limits apply? What is the practical way to split a large JSON dataset into chunks loaded on demand by date range?
5. How do scientific-data projects make generated data files reproducible and verifiable: recording the source URL, retrieval time, hashes and generator commit, and testing that provenance in CI?

FOLLOW-UP CHAIN DIRECTIVE:
After answering the question above in full, continue as follows:

LEVEL 1 — State the 3 most decision-relevant follow-up questions your answer raises for a static site that regenerates JPL data on a schedule, and answer each with sources.

LEVEL 2 — For each Level-1 answer that materially affects a design decision, pose and answer the single most important follow-up it raises, with sources.

LEVEL 3 — Repeat once more for any Level-2 answer that still carries open decision weight.

BUDGET: no more than 10 follow-up answers total across all levels. Prune by decision-relevance, not curiosity — drop branches that only add color.

For EVERY follow-up answer:
(a) open with one line stating why this follow-up matters for the tool,
(b) cite primary sources,
(c) flag each number as official-published vs third-party-estimated.

END with a section titled LOAD-BEARING NUMBERS: a flat list of every number in this entire response that a design decision might rest on — one line per number, with its source. This list feeds an independent verification pass.
```

---

## After the four answers

1. Nova reads each answer, then writes one verification prompt from the four LOAD-BEARING NUMBERS lists. That prompt has no follow-up chain: confirm, refute or unverifiable, one line each. Nova also checks the JPL numbers directly from a cloud session (Horizons, the DE440 documents, the NHATS pages).
2. Nova drafts the Slice 21 ruling sheet: every DEC, every new string and every changed assertion, each with its recommendation. Hudson approves the sheet before any build starts.
3. The answers are committed under `tools/slice21-research/literature/`, one commit per prompt, with the chain included.

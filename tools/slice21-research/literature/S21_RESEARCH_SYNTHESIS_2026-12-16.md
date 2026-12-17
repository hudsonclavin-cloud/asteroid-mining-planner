# Slice 21 pre-research: what the four Perplexity answers settle (Nova, 2026-12-16)

Inputs:
- the four answers (`S21_PPLX_P1` to `P4`);
- Nova's checks against the repository at `c24ad88` (the merge of PR #54 that closes Slice 20);
- the committed W3 run (`tools/slice21-research/night-1210/w3/HORIZONS_2060.md`, 351 Horizons requests, 2026-12-10);
- a held-out interpolation measurement Nova ran tonight on the committed fixture;
- two pages fetched directly: GitHub's "disabling a workflow" page and CNEOS's NHATS introduction.

Horizons itself was not reachable from this session. One permission request for the Horizons API documentation page is still pending.

**Nova miss.** P1 asked questions that the committed W3 run and the earlier prepack (`tools/slice21-research/prepack/PREPACK.md`, OQ-21-1 to OQ-21-7) had already answered by measurement. I wrote the prompts without reading `tools/slice21-research/` first. The measured answers win over Perplexity's wherever the two differ. Below they are marked [measured].

## 1. Positions to 2060 (P1)

| Question | Answer | Grade |
|---|---|---|
| Which ephemeris Horizons serves | Sun, Mercury, Venus, Earth and the Moon come from DE441. Mars is mar099; Jupiter jup365_merged; Saturn sat441l; Uranus ura184_merged; Neptune nep098_merged. These are taken from the response headers, identical in all 35 yearly chunks. Perplexity said "DE440/441" and did not know about the planet-system kernels. | [measured] W3 §2 |
| DE442 | Not in any response header, so Horizons has not adopted it. | [measured] |
| Can one request cover 2026-2060 | Yes. Earth at 1-day steps is 12,784 rows in one request, HTTP 200. That exceeds the 10,000-time TLIST limit, which applies only to discrete-time lists. All 350 yearly chunks returned 200. Perplexity's "90,000 steps" figure is third-party and never needed. | [measured] |
| Is regenerating 2026-2040 reproducible | Byte-identical: 7,214,102 bytes on both sides, sha256 `b278dd55…`. The extension can therefore be append-only. | [measured] |
| Frame | The fixture uses `REF_SYSTEM=ICRF`, `REF_PLANE=FRAME` (equatorial) and TDB. Perplexity recommends the ecliptic plane; **rejected**, because changing the plane would break byte-identity and every consumer. | [measured] |
| Geocentre or Earth-Moon barycentre | Aster already uses the geocentre (`399` centred `@sun`). Settled. | [measured] |
| Per-planet uncertainty 2026-2060 | No JPL table was found. Park et al. 2021 give fit residuals, not forecast uncertainties. Nova's rough figure for Uranus: about 10 mas at 19 au, roughly 100-140 km. That is negligible against asteroid two-body drift (0.46 to 330 million km), so the page discloses the source kernel and does not quote a number. | [Likely] |
| Redistributing Horizons output | Unverified. Aster has shipped Horizons output since Slice 10, so this is not a new exposure. It stays an open question, answered by asking JPL (contact-ssd@jpl.nasa.gov). | unverifiable |

**Interpolation: Nova measured it tonight.** Method: take the committed 1-day fixture, hold out every other sample, interpolate the held-out ones with cubic Hermite from 2-day spacing, and record the worst error. The 1-day error is extrapolated as 2-day error / 16, which assumes error scales as h⁴. That scaling is not measured. [measured at 2 d; Likely at 1 d]

| Body | Worst error at 2-day spacing | Today at 1 day | Spacing for 1 km, measured | Perplexity's circular bound |
|---|---:|---:|---:|---:|
| Mercury | 320 km | ~20 km | 0.47 d | 0.71 d |
| Moon (geocentric) | 81 km | ~5 km | 0.67 d | 0.77 d |
| Venus | 2.9 km | ~0.18 km | 1.53 d | 1.55 d |
| Earth | 1.6 km | ~0.10 km | 1.78 d | 2.33 d |
| Mars | 0.14 km | ~0.01 km | 3.27 d | 3.9 d |

Perplexity's bound is optimistic wherever eccentricity matters (Mercury). It is also optimistic for Earth, whose heliocentric path wobbles monthly around the Earth-Moon barycentre. Its "safety factor 2-3" covers the gap.

**The hidden assumption is mine.** P1 asked for "under 1 km", and that target was arbitrary. The porkchop reads only Earth, and Earth's error is about 0.1 km at 1 day. Mercury's 20 km and the Moon's 5 km affect only the 3D view, where they are invisible. **Proposed ruling R-1:** keep 1-day steps for the six inner bodies, because changing them would change every number. Choose each outer planet's step by measured held-out error under a stated tolerance; [Likely] 8 days is enough for Jupiter through Neptune. Publish the measured worst error per body beside the data.

**Bytes [measured, W3 §5].** Ten bodies at 1 day for 2026-2060: 27.9 MB raw, 7.8 MB gzip. Six bodies: 16.8 MB raw, 4.8 MB gzip. Earth alone: 2.8 MB raw, 0.8 MB gzip. Today the porkchop page downloads the six-body 2026-2040 file (2.1 MB transferred, per Hudson's screenshot) and needs only Earth. **R-2:** chunk by body and by decade. Each page fetches only the bodies and years it draws. The porkchop page then fetches Earth only, about 0.34 MB for 2026-2040. That is smaller than today, even with the longer span.

## 2. Departure date range (P2)

- Perplexity verified one primary source, NASA's Trajectory Browser guide. It reports solver steps of 5-16 days, and minimum-ΔV dates accurate only to within half a step. It leaves everything else unverified. The half-step figure goes into the verification pass.
- Aster's default departure step is about 25.7 days, coarser than NASA's. The default URL must stay byte-identical (golden numbers and the tour), so the default grid does not change.
- **R-3:** every "lowest C3 in this grid" statement names the departure step and says the date is accurate to within half a step. Example: "departure step 25.7 d: the true minimum may lie up to 12.9 d from the date shown". This changes a label on the default page, not a number; the copy is to be written from the code at the ruling sheet.
- **R-4:** the date-range brief stands as written: recompute, refuse dates outside the data and never clamp them, 60-day minimum span, two date inputs plus Reset, `from`/`to` in the URL. The only new item is that the upper bound moves to the new Earth span.
- No source gives a typical width for a near-Earth-asteroid launch window. That stays a gap. A narrow range already makes the step finer, so the user gets resolution where they want it without Aster asserting a width.

## 3. Best windows after a close approach (P3): the first carried front

- **NHATS** uses patched conics with "full precision JPL ephemerides for the Earth and NEAs", reprocessed daily. [fetched, CNEOS NHATS introduction] So NASA's accessibility numbers never trust a two-body orbit through an encounter.
- No published threshold says when two-body propagation stops being trustworthy. Aster's support boundary (the first material encounter) is Aster's own measured rule; P3's F3 is the experiment that already backs it (S20 NHATS cross-check, W4 100 of 100).
- **Near-zero-C3 windows that coincide with the encounter:** no source treats them. P3's judgement, which Nova shares: treat them as artifacts of two-body propagation until checked against an integrated ephemeris. [Likely] Most of the 7,400 L1 bodies whose best window is uncertified are this case: the "best window" is the asteroid passing Earth.
- **R-5 (Slice 21's catalog fix, within lock rule 5: one cache regeneration, at the slice's end):**
  - the regenerated screening cache stores two best windows per body: the best overall, and the best whose arrival falls before the support boundary;
  - the catalog's headline C3 and its LOW C3 chip use the supported window;
  - the overall best is shown only flagged "not certified";
  - a body with no supported window says so.
  This is P3's option (c), with the supported window as headline. It changes no asteroid positions, so it stays out of Slice 22's scope. Slice 22's integrator then removes the need for the split.
- Consequence to state at the ruling sheet: many famous "LOW C3" bodies will lose their chip. Apophis is the clearest example.

## 4. Refreshing data on a schedule (P4)

- **The rolling sky data runs from 2026-11-01 to 2027-03-31.** [measured: JD 2461345.5-2461495.5] That is 105 days from today. After that, the front page shows "NOT LIVE · clamped to 2027-03-31 TDB", with a disclosure. [read: `ephemeris-status.ts:84-87`] So expiry is honest, not broken. But the front door stops being live on April 1.
  - Slice 20 took about six weeks, so Slice 21 may not be finished by then. **R-6:** the rolling refresh ships first, as its own small data PR in the first week of Slice 21. It is the same generator, a new window, and a provenance test. The CI job follows later in the slice.
- **GitHub stops a scheduled workflow after 60 days with no repository activity.** It quotes: "In a public repository, scheduled workflows are automatically disabled when no repository activity has occurred in 60 days." [fetched, GitHub docs] **R-7:**
  - the job runs monthly and opens a PR, never pushes;
  - it uses `GITHUB_TOKEN` with `contents: write` and `pull-requests: write`, one request at a time, and an application-specific User-Agent with a contact address;
  - a separate weekly check fails loudly when coverage has less than 60 days left.
  W3 sent the User-Agent `Mozilla/5.0 (research)`. That should change.
- **GitHub Pages compresses on the fly.** Hudson's screenshot of the live solar-system page shows 30.0 MB transferred for 155 MB of resources. [observed] Pre-compressing files is not needed. `docs/` is 102 MB, under the 1 GB site limit. [measured]
- The same screenshot still shows `nea-catalog-slice9` (9 MB) and `tier-sizing-per-body.json` (1.3 MB) fetched twice. That is carried in §9.29 item 5.4. R-2's loader is the natural place to fix it.
- **JPL's fair-use rules** (one request at a time, back off, identify yourself) are Perplexity's claim. Nova could not find them on `ssd-api.jpl.nasa.gov/about/`, so they go into the verification pass. R-7 follows them either way.

## 5. Verification pass (no follow-up chain; paste into a new Perplexity thread)

```
Verification pass. For each numbered claim reply with one line: CONFIRM, REFUTE or UNVERIFIABLE.
- CONFIRM: the verdict line only.
- REFUTE: the verdict line plus exactly ONE corrective line: the correct value and its primary source (URL).
- UNVERIFIABLE: the verdict line plus ONE line naming the specific document that would settle it.
No other expansion and no follow-up questions. End with NEW LOAD-BEARING NUMBERS: a flat list of the corrected values your REFUTE lines introduced, one source each, or "none".

1. JPL DE440 covers the years 1550 to 2650, and DE441 covers -13,200 to +17,191 (Park et al. 2021, AJ 161:105).
2. Park et al. 2021 state that DE441 is less accurate than DE440 for the current century.
3. NASA's Trajectory Browser user guide states a solver time step of 5 to 16 days depending on mission duration, and that minimum-ΔV launch and arrival dates are accurate only to within half a time step.
4. JPL's SSD/CNEOS API documentation publishes a fair-use or usage policy that asks automated clients to send one request at a time and an application-specific User-Agent with contact information. Give its exact URL.
5. The JPL Horizons system should be cited as Giorgini et al. 1996, BAAS 28, 1158.
6. JPL publishes terms permitting redistribution of Horizons output in third-party open-source software. Give the URL of the terms.
7. NHATS's current search uses departures 2020-2045, C3 ≤ 60 km²/s², total Δv ≤ 12 km/s, mission duration ≤ 450 days, stay ≥ 8 days, Earth entry speed ≤ 12 km/s at 125 km altitude, and a 400 km parking orbit.
8. GitHub Pages published sites may be no larger than 1 GB, with a soft bandwidth limit of 100 GB per month and a 10-minute deployment timeout.
9. A pull request opened by a GitHub Actions workflow using GITHUB_TOKEN does not trigger pull_request workflow runs without a user approving them.
10. The Earth-Moon barycentre lies about 4,670 km from Earth's centre.
11. A published source states a typical launch-window width, in days, for low-Δv transfers to near-Earth asteroids. Give the source and the figure.
```

## 6. What goes on the Slice 21 ruling sheet from this research

R-1 to R-7 above, together with:
- the carried fronts (test-runner speed and splitting `v2-sample-return-total`, Node alignment, the secret scan, B-items);
- the process changes in `S20_DELAY_ANALYSIS_2026-12-16`;
- the verification results.

Nothing is built before Hudson approves the sheet.

## 7. Hudson's rulings on this research (2026-12-16, recorded by Nova)

1. **Catalog (R-5): supported window as headline.** The regenerated cache stores two windows: the best overall, and the best that arrives before the support boundary. The headline C3 and the LOW C3 chip use the supported one; the overall best is shown flagged "not certified". Bodies such as Apophis lose the chip.
2. **Sky data (R-6): first week of Slice 21.** The rolling refresh ships first, as one small data PR with the existing generator and a provenance test. The monthly CI job (R-7) follows later in the slice.
3. **Data steps (R-1, amended by Hudson): finer steps for Mercury and the Moon too.** Every body meets one stated tolerance, 1 km of held-out interpolation error, measured and published per body:
   - The four inner bodies the porkchop and cache read (Sun, Venus, Earth, Mars) stay at 1-day steps, which already meet 1 km. Their data stays byte-identical.
   - Mercury and the Moon get finer steps chosen by measurement. Tonight's held-out data puts 1 km at 0.47 d for Mercury and 0.67 d for the Moon, so [Likely] 6 h for Mercury and 12 h for the Moon.
   - Jupiter through Neptune get the coarsest step that meets 1 km.

   Consequences:
   - Mercury and the Moon need a new Horizons pull, because W3 pulled 1-day steps only.
   - Their files grow about fourfold (Mercury) and twofold (the Moon). With chunking (R-2), only the 3D page loads them, one decade at a time.
   - No porkchop or cache number changes, because neither reads Mercury or the Moon. The six-body 2026-2040 fixture's hash moves if those two bodies stay in it, so R-2's per-body split should land first.
4. **Labels (R-3): yes, on every surface.** The planner, Compare and the MCP each state the departure step, and that the minimum's date is accurate only to half a step (±12.9 d on the default grid). The default page's label text changes; its numbers do not.

## 8. Verification pass results (2026-12-16, 22:20 EST; Perplexity, new thread, no follow-up chain) and Nova's independent checks

Perplexity's verdicts are leads. Nova re-checked every UNVERIFIABLE line and every claim a ruling rests on by a different route (the primary page itself, fetched by Nova). "Status" is what the sheet may rely on.

| # | Claim (short) | Perplexity | Nova's check | Status |
|---|---|---|---|---|
| 1 | DE440 covers 1550-2650, DE441 -13,200 to +17,191 | CONFIRM | not re-checked; no ruling rests on it | lead |
| 2 | Park et al. 2021: DE441 less accurate than DE440 this century | CONFIRM | not re-checked; Horizons serves DE441 anyway [measured, W3] | lead |
| 3 | Trajectory Browser: step 5-16 d; min-ΔV dates only to half a step | UNVERIFIABLE | **CONFIRMED.** `trajbrowser.arc.nasa.gov/user_guide.php`, Table 4: "5-16 days depending on mission duration"; limitations list: "Launch and arrival dates for minimum-ΔV trajectory solutions can only be found to within a half time-step." (stored copy dated 2026-10-06) | R-3 rests on it: verified |
| 4 | SSD/CNEOS API fair-use policy: one request at a time, application-specific User-Agent | CONFIRM, `ssd-api.jpl.nasa.gov/doc/` | **CONFIRMED** on that page (stored copy 2026-12-16): one request at a time; no unnecessarily frequent or redundant requests; handle errors and rate limits; "a valid, application-specific User-Agent request header". The page asks for no contact address. **New:** "You may not embed these APIs in your website (per NASA CORS policy)." | R-7 rests on it: verified; new invariant proposed |
| 5 | Cite Horizons as Giorgini et al. 1996, BAAS 28, 1158 | CONFIRM | SSD's own page asks data users to cite "Solar System Dynamics. (Downloaded Year, Month, Date). (Title of the Page). https://ssd.jpl.nasa.gov" (`ssd.jpl.nasa.gov/about`) | cite both |
| 6 | JPL publishes terms allowing redistribution of Horizons output | UNVERIFIABLE | None found. data.gov's Horizons record (NASA-0000054) gives `accessLevel: public` and no license field. | open: ask JPL |
| 7 | NHATS search: 2020-2045, C3 ≤ 60, Δv ≤ 12, ≤ 450 d, stay ≥ 8 d, entry ≤ 12 km/s at 125 km, 400 km parking orbit | UNVERIFIABLE | **Partly confirmed** from the NHATS API docs (`ssd-api.jpl.nasa.gov/doc/nhats.html`, stored copy 2026-11-18): dv default 12 km/s, dur default 450 d, stay default 8 d, launch default 2020-2045. C3 ≤ 60, the entry-speed limit and the 400 km parking orbit are not on that page or on the NHATS introduction. | 4 of 7 verified; the 400 km figure Aster already relies on stays unverified from a primary page |
| 8 | GitHub Pages: 1 GB site, 100 GB/month soft bandwidth, 10-min deploy timeout | CONFIRM | `docs/` is 102 MB [measured] | lead; no ruling rests on the limits |
| 9 | A PR opened with GITHUB_TOKEN does not trigger pull_request workflows | CONFIRM | not re-checked | lead, but it changes R-7's design (sheet S21-R6) |
| 10 | Earth-Moon barycentre ~4,670 km from Earth's centre | CONFIRM | consistent with the Earth wobble Nova measured | lead |
| 11 | A published typical launch-window width for low-Δv NEA transfers | UNVERIFIABLE | none found | gap stands (synthesis §2) |

NEW LOAD-BEARING NUMBERS: none (no REFUTE lines).

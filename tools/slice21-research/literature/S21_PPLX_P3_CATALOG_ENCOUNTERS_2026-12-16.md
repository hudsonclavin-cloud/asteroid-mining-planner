---
PROVENANCE: Perplexity (Research mode), prompt P3 of tools/slice21-research/literature/S21_PERPLEXITY_PROMPTS_2026-12-16.md, fired by Hudson 2026-12-16, pasted into the Nova session and saved verbatim below.
STATUS: LEADS, not facts. See S21_RESEARCH_SYNTHESIS_2026-12-16.md for Nova's checks.
---

Short answer: JPL's tools don't use two-body propagation. They integrate full N-body dynamics, so your Keplerian approach is the weak point. I found no published distance or delta-v threshold for "two-body is no longer trustworthy." I also found no source for how Barbee, Elvis, Taylor or Jedicke treat perturbed windows, and I haven't checked their papers. I've marked those parts as gaps or as my own judgment.

1. How JPL handles it
CNEOS close approaches: CNEOS calculates NEO motion forward to 2200 and backward to 1900, and tabulates the Earth approach times and distances. [cneos.jpl.nasa.gov/ca/intro.html]

Sentry: Orbits are propagated by numerical integration of the equations of motion for at least 100 years.

Uncertainty: The tables carry uncertainty terms, including minimum possible distance, computed by linearized propagation. Close approaches are tabulated decades ahead for well-known orbits but only months to years ahead for poorly known ones.

Horizons: It numerically integrates asteroids and monitors encounters with the planets and the 16 most massive asteroids.

NHATS: The trajectory software uses patched conics for the spacecraft, with full-precision JPL ephemerides for Earth and the NEA. It reprocesses new NEAs and those with updated orbits daily. So the asteroid's position comes from a numerically integrated orbit, not a Keplerian one.

Flagging: I found no NHATS rule that restricts or flags trajectories after an approach. Its caveats page lists the filter constraints, and its object pages show the orbit condition code (OCC) and radar and optical opportunities around future close approaches.

2. Accessibility studies
NHATS-style studies search the full launch range (2015–2040 in the early papers, 2020–2045 now) against fixed criteria. These are C3 ≤ 60 km²/s², total Δv ≤ 12 km/s, duration ≤ 450 days, stay ≥ 8 days and entry speed ≤ 12 km/s. The early papers define "accessible" this way and say nothing about truncating the search at an encounter.

The 2024 YR4 mission study ran its search up to the December 2032 close approach and used numerical trajectories. I found no source that states a policy of restricting, re-propagating or flagging.

3. Thresholds
I found no official or peer-reviewed minimum distance or encounter Δv for "two-body unreliable." The physics suggests one approach. Compute the B-plane encounter and the resulting heliocentric Δv (Öpik/gravity-assist theory). Then pick a tolerance tied to your C3 error budget. This is my judgment, not a sourced threshold.

4. Which reporting option
I recommend (c): report both the best window inside the certified span and the overall best window with a flag. This is my judgment, and I found no published catalog that I could cite as an example of each option. The NHATS table is a partial precedent. It recomputes against the latest orbit and attaches OCC and observation-opportunity context rather than a certified span.

5. Windows that coincide with the approach
I found no study addressing this. Treat them as artifacts until you've verified them against a numerically integrated ephemeris. Near-zero C3 at a close approach means the asteroid is already near Earth, and the two-body position there is the least reliable part of the propagation.

Follow-ups
I stopped at three answers, because the remaining branches would have rested on sources I didn't find.

F1. Can you replace the Keplerian propagation with JPL ephemerides?

This matters because it removes the need to certify windows at all.

NHATS already does this, using full-precision JPL ephemerides for the NEA.

Horizons provides integrated asteroid ephemerides with encounter monitoring.

I haven't verified Horizons' per-body rate limits or batch feasibility for 10,000 bodies.

F2. Does a good integrated window mean it's certified?

This matters because the certified label depends on orbit uncertainty as well as dynamics.

CNEOS says close-approach uncertainty is linearized and grows with time, so poorly known orbits are only reliable for months to years.

You'd want a per-body uncertainty cutoff, such as the OCC or the minimum-possible-distance column. I found no official numeric cutoff.

F3. What validation can set your threshold empirically?

This matters because no published threshold exists.

Compare your Keplerian C3 against a C3 computed from JPL ephemerides for a sample of bodies. Then fit the error against encounter distance or Δv. That would give you a defensible, self-published threshold.

Load-bearing numbers
NHATS C3 ≤ 60 km²/s²: official,

NHATS Δv ≤ 12 km/s: official,

NHATS duration ≤ 450 days: official,

NHATS stay ≥ 8 days: official,

NHATS entry speed ≤ 12 km/s at 125 km altitude: official,

NHATS departure range 2020–2045: official,

Earlier NHATS range 2015–2040: official NASA paper,

Parking orbit altitude 400 km: official,

CNEOS propagation span 1900–2200: official,

Sentry propagation of at least 100 years: official,

Horizons monitors encounters with the planets and the 16 most massive asteroids (25 objects total): official,

No official threshold found for a minimum approach distance or encounter Δv. This is a gap, not a number.

Your 42,000, 10,000 and 73% figures come from your own tool and are not independently sourced.
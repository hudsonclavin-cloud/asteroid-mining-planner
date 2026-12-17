---
PROVENANCE: Perplexity (Research mode), prompt P2 of tools/slice21-research/literature/S21_PERPLEXITY_PROMPTS_2026-12-16.md, fired by Hudson 2026-12-16, pasted into the Nova session and saved verbatim below.
STATUS: LEADS, not facts. See S21_RESEARCH_SYNTHESIS_2026-12-16.md for Nova's checks.
---

I could only check one primary source in this session: NASA's Trajectory Browser user guide. Everything else below comes from my own recall of the tools' documentation and is not verified. I cite sources only for what I saw, and a full answer still needs a second pass for the other tools.

1. How existing tools set the window
NASA Trajectory Browser (verified).

The guide lists a fixed Earth launch window of Jan-01-2010 to Jan-01-2040 and a solver time step of 5–16 days, depending on mission duration.

It says minimum-ΔV launch and arrival dates are only accurate to within half a time step.

It picks the step to be "small enough to capture a trajectory sufficiently close to the local minimum of each porkchop".

For a few near-Earth asteroids with close approaches, it samples state vectors more coarsely around the close approach to improve accuracy.

I did not confirm what range the user can choose inside that window.

Unverified: NHATS, SBMDT, GMAT, poliastro/hapsira, pykep, Orekit.

From memory, the NHATS and Small-Body Mission Design tools let the user filter launch years and durations, within the limits of the data they hold.

GMAT and Orekit are general libraries with no built-in porkchop UI, so the span is whatever your script sweeps.

poliastro/hapsira and pykep take the date arrays you supply. I know of no enforced minimum or maximum span in them.

I haven't checked any of these against their documentation, so don't treat them as defaults or limits.

2. Window width and departure step
I found no primary source giving a typical width in days for near-Earth asteroid windows.

The Trajectory Browser's 5–16 day step is the only published figure I verified. A grid has to be finer than the narrowest feature you want to catch. The Trajectory Browser guide uses a half-step error bound for the same reason.

Your current step is about 26 days. That is coarser than the 5–16 days NASA uses.

3. Conventions in papers
One paper on low-thrust near-Earth asteroid rendezvous used a 3-year departure span (2029–2031), flight times of 200–1200 days and a 10-day step. That is third-party and was not tied to a synodic period.

I found no source in this session that ties the step to the synodic period.

4. Stating the range and resolution of a minimum
The Trajectory Browser documents its discretization and the half-step accuracy limit. That is the kind of statement your tool should show next to "lowest C3 in this grid".

A hobby Earth–Mars plotter reports that a 14-day step gave jagged, disconnected artifacts near the transfer-angle boundary. A 3-day step fixed them. This is third-party and anecdotal, but it shows resolution changing a plot.

I found no documented case of a published minimum being misleading.

5. Dates outside the data
I found nothing on whether tools refuse or clamp.

The Trajectory Browser has a fixed 2010–2040 launch window. I have no verified behavior for out-of-range requests, and I found no published guidance.

Follow-up chain
I stopped at Level 1 because I can't source Levels 2 and 3 yet.

Q1. Should the tool auto-cap the step so it stays at or below about 16 days?

Why it matters: a narrow span gets finer steps, but a wide span would stay as coarse as your current 26 days.

The Trajectory Browser uses 5–16 days (official-published).

Your 200 columns over a 14-year span give about 26 days (your own figure).

Q2. Should the tool show the half-step error next to the minimum?

Why it matters: it stops users reading a grid minimum as the true optimum.

NASA states that accuracy is within half a time step (official-published).

Q3. Should the tool refuse out-of-range dates?

Why it matters: your ephemeris data bounds the span the user can choose.

Silent clamping could give the same kind of misleading result as a minimum that changes with resolution.

I found no published guidance, so this is my judgment.

LOAD-BEARING NUMBERS
5–16 days solver time step: NASA Trajectory Browser guide (official-published).

Jan-01-2010 to Jan-01-2040 launch window: NASA Trajectory Browser guide (official-published).

Half-time-step accuracy of launch and arrival dates: NASA Trajectory Browser guide (official-published).

10-day step, 200–1200 day flights, 2029–2031 span: arXiv 2508.02920 (third-party paper).

14-day step with artifacts versus a 3-day step that fixed them: GitHub porkchop-plotter (third-party anecdote).

About 26 days between columns, and 200×100 points: your tool's own grid, not a source.
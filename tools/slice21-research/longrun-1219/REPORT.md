# S21 long run 1219 (cloud): report

## Status

1. **Complete.** All five streams ran and are committed. No stream or step was parked, and no tripwire fired.
2. **Product untouched.** Nothing changed in the product and no tracked file outside `tools/slice21-research/longrun-1219/` was edited. Nothing was pushed, merged or deployed, and no sub-agent or other session was used. Every prototype ran in throwaway clones in the store.
3. **WS4 headline.** R-5 takes the LOW C3 chip from 1,601 bodies. The S21-R2 interim alone would take it from 7,987. Both flag the same 8,095 bodies as uncertified, which reproduces §9.29 exactly.
4. **WS5 headline.** At today's 200 × 100 cells every date span costs about what today's page costs, so time needs no cap. R-4 does need two fixes:
   - a second compute request during a running one is refused;
   - with the 2026-2060 data, the last valid departure date is 2060-12-30.
5. **Delivery.** A bundle of `origin/main..research/s21-longrun-1219`: 6 commits on e574724, verified with `git bundle verify`. Its sha256 is in the delivery message, since it cannot sit inside the file it hashes.

## Run facts

| | |
|---|---|
| Dispatch | `S21-LONGRUN-2026-12-19-B (cloud)`, "Reviewed by Nova: 2026-12-19" |
| Base | e574724 (origin/main) |
| HEAD | the commit holding this file; its parent is 1608f67 |
| Branch | `research/s21-longrun-1219` |
| Commits | b656448 WS1, 491c0d6 WS2, f06632d WS3, 1eea4b0 WS4, 1608f67 WS5, then this report |
| Host | cloud container, Ubuntu 24.04.5 LTS, Linux 6.18.44, 4 vCPU Intel Xeon @ 2.30 GHz, 15 GB RAM, 54 GB disk free at the end |
| Node | v24.24.0 |
| Chrome | headless Chromium / Chrome for Testing 158.0.8127.88, through Playwright 1.63.0. WebGL is SwiftShader (software), so all render and timing figures are cloud-relative. |
| JPL | every request (WS1 only) went through one sequential fetcher with the dispatch's User-Agent. None came from a page or a browser (INV-040). |

## Verdicts (one sentence each, with evidence)

| Stream | Verdict | Evidence |
|---|---|---|
| WS1 | Every body meets 0.5 km of held-out error at Sun 16 d, Mercury 6 h, Venus 1 d, Earth 1 d, Moon 12 h, Mars 2 d, Jupiter 6 h, and Saturn, Uranus and Neptune 1 d. The 2026-2060 pull is complete (112 of 112 requests at HTTP 200), and its 2026-2040 part re-derives the committed fixture byte for byte. | `WS1/REPORT.md`, `WS1/steps.tsv`, `WS1/pull-checks.tsv` |
| WS2 | All 29 OPEN recon-0c rows are still open at e574724. They come down to 23 fixes, each with a test that fails on e574724, passes with a prototype and kills its mutant (29 mutants). The 16 NEEDS-RULING rows are written as rulings to ask. | `WS2/REPORT.md`, `WS2/open-rows.tsv`, `WS2/ruling-rows.md` |
| WS3 | UI-R1's ruled fix bounds LIVE lag in every case measured: with a worker slowed by 300 ms, the worst lag is 0.84 s against today's climb from 3.8 to 63.8 s. UI-R2 meets ≤ 1 px with E-8192 sampling plus a body vertex plus anchor-relative vertices (worst 0.761 px), except for e > 0.961 at apsis. | `WS3/REPORT.md`, `WS3/live-lag.tsv`, `WS3/sampling.tsv` |
| WS4 | R-5's supported window takes the LOW C3 chip from 1,601 bodies and leaves 1,259 with no supported window. The interim and the regeneration agree on all 41,895 bodies, 8,095 of them uncertified. The cache grows to 12,152,381 bytes raw and 1,568,330 gzip-6, from 8,081,586 and 1,112,999. | `WS4/REPORT.md`, `WS4/counts.tsv`, `WS4/sizes.tsv` |
| WS5 | At 200 × 100 cells every span from 60 d to 35 y costs 0.98 to 1.30× today's page (median 473–625 ms, worst 658 ms in the cloud), so no span needs a cap or a new progress state for time. Keeping today's step instead costs 2.58× at 35 y. | `WS5/REPORT.md`, `WS5/timing.tsv` |

## What would change each conclusion

- **WS1:**
  - A 1 km tolerance moves Jupiter to 12 h.
  - Drawing system barycentres instead of planet centres lets Jupiter go to 8 d and Saturn, Uranus and Neptune to 16 d.
  - A different interpolator changes every step.
- **WS2:** a prototype fix failing its own review when it lands. Also, regeneration on Hudson's Windows host differing in last bits, which the tests' tolerances absorb [Speculative].
- **WS3:**
  - If the laptop's worker pass is under one frame, today's LIVE freeze does not reproduce there; the fix is still correct.
  - If line vertices cannot be stored relative to the body, no rule meets 1 px at default focus.
  - If 50 or more lines are drawn at once, E-8192 is too heavy and the screen-space rule wins.
- **WS4:**
  - A different support rule (for example, L2 Jupiter-crossing or comet treated as supported, or `maxDriftEncounter` as the boundary) moves the 1,601, the 1,259 and the 8,095.
  - So does a re-pulled tier artifact.
  - A landing chip rule other than "supported C3 ≤ 25" changes the 1,601.
- **WS5:**
  - A laptop or phone where today's page already takes about 1 s or more makes the progress question one about the page, for every span equally.
  - R-4 choosing a fixed step over a fixed cell count puts 35 y at 2.58×.
  - A body with a heavier M=1 solve than 2020 FK3 would also change the numbers; only the default body was timed.

## Anything surprising

1. **Apophis keeps its chip under R-5** (supported window C3 1.03, 2027-04-29 + 392 d). R-5's text says "Apophis and similar bodies lose the chip". Only the interim, with no supported window to fall back on, removes it. The interim over-removes the chip for 6,386 bodies, R-5's 1,601 being the honest number (WS4 §4-5).
2. **Some "supported" windows are grid-edge artifacts.** 741 supported windows sit on the grid's edge (2026-01-01 or 182 d), some with C3 above 1,000 (2025 HD 1,878.7 at 2026-01-01 + 182 d). Their support boundary is in 2026, so a supported headline would print an absurd number (WS4 §8).
3. **The dispatch's "about 3,100 s" is the old run.** It was the schema-1 run (3,137.7 s). Today's cache records 2,222.2 s on the laptop, and the cloud took 1,199.8 s, or 1,278.7 s with R-5. The landing needs no guard change for 2026-2040 [Speculative: assumes R-5's +6.6% carries over to the laptop].
4. **13 `minC3` values differ between toolchains** in the last bits (≤ 7.7e-15 relative, same cells), between Node 26.7 on Windows and Node 24.24 on Linux. A byte-equality acceptance check across machines would fail (WS4 §2).
5. **R-4 must handle superseding requests.** "Porkchop client already has a compute in flight" is what a date change during a compute would show today (WS5).
6. **2060-12-31 is not a valid departure date** with Earth data ending 2060-12-31 00:00 TDB. UTC midnight is 69.184 s later in TDB, so INV-008 refuses it inside the worker (WS5).
7. **"15 y (today's)" is 14 y.** Today's porkchop span is 2026-01-01 to 2040-01-01, 5,113 d. Both were measured (WS5).
8. From earlier streams:
   - Jupiter needs 6 h because Horizons' 599 is the planet's centre, circling its barycentre with Io (WS1).
   - B4-F14 changes user-visible text, "TOF 182–1826 d" becoming 1802 (WS2).
   - On this cloud machine today's 3D view does not freeze in LIVE, because software frames are as slow as worker passes (WS3).
   - Float32 heliocentric vertices alone put a body 35 to 44,600 px off its own line (WS3).

## Parked items

None. No tripwire fired:

| Tripwire | Outcome |
|---|---|
| (a) Horizons | reachable throughout WS1: 112 of 112 HTTP 200 on the first attempt |
| (b) Routes | all second routes agreed: WS3 body-to-line 0.0013% median, 0.21% max; WS4 520 of 520 bodies bit-identical |
| (c) Tracked file outside the folder | never needed |
| (d) WS2 | every WS2 test fails on e574724 |
| (e) Disk | free disk was 58 GB at the start and 54 GB at the end; the whole store is 5.8 GB, so it never came near 10 GB |

## Store (not committed)

`/root/s21-longrun-1219-store/` holds:
- raw Horizons bodies (WS1, with manifests committed);
- the throwaway clones;
- WS4's two regenerated caches and per-body table (sha256s in `WS4/data/store-manifest.tsv`);
- WS5's extended Earth fixture (`WS5/data/manifest.tsv`).

The container is ephemeral: the store goes with it.

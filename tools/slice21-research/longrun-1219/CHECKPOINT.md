# CHECKPOINT (S21 longrun 1219)

written: 2026-12-19T08:04:22Z by heartbeat (pid 1057)
HEAD: 491c0d6 on research/s21-longrun-1219

```
stream: WS3 in progress (UI-R1 measurement, UI-R2 sampling)
done:
- Phase 0 complete: HEAD e574724, Node v24.24.0, Chromium 158.0.8127.88 (Playwright 1.63.0), Horizons 200
- WS1 COMMITTED b656448 (steps: sun 16d/1d pull, mercury 6h, venus 1d, earth 1d, moon 12h, mars 2d/1d pull, jupiter 6h, saturn/uranus/neptune 1d; byte identity agree)
- WS2 COMMITTED 491c0d6: 29 OPEN (23 distinct) all fail->pass->mutants killed; 16 ruling rows written; B4-F14 user-visible + before R-5
- WS3 so far: UI-R1 unit test fails on e574724, passes with prototype, mutant killed; lag runs base/fix at 1440 and 480 done (SwiftShader frames ~170 ms >= job ~180 ms: today's code does not freeze in LIVE here; fast scrub starves: 48600 s vs 1800 s);
  slowed-worker (+300 ms busy-wait, TEMP DIAGNOSTIC, both copies) base live60: 0 replies accepted, lag 3.8 -> 63.8 s (freeze reproduced); fix run pending
  UI-R2 sampling.mjs: nu-N and E-N fail <=1 px at all N<=512; adaptive rules pass in Float64; heliocentric Float32 vertices fail at default focus zoom (hundreds-thousands px) -> anchor-relative storage needed
next:
- WS3: fix-slow run, revert slow worker, no-internal-state check on unmodified origin/main :5173, build/frame timing, selected-body min size screenshots, analytic re-derivation, WS3/REPORT.md, commit
resume notes:
- source $HOME/s21-longrun-1219-store/env.sh ; commit via $S/commit.sh <msg> <files>
- vite servers I started: base :5174 pid 32094, fix :5175 pid 32097, main :5173 pid 702 (stop by PID at end); heartbeat pid 1057
```

## files under longrun-1219 (count, bytes)
```
213
3152065
```
## store disk
```
/dev/vda        252G   12G   58G  17% /
1.7G
```

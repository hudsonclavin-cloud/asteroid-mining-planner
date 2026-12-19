# CHECKPOINT (S21 longrun 1219)

written: 2026-12-19T08:40:23Z by heartbeat (pid 1057)
HEAD: 1eea4b0 on research/s21-longrun-1219

```
WS4 in progress (started 2026-12-19T08:10:19Z).
Throwaway: /root/s21-longrun-1219-store/ws4/clone (e574724 -> 99753e2 B4-F14 script fix + guard 4 h -> 45d033f R-5).
Two full-catalog runs in parallel, background:
  f14 (B4-F14 only): runner pid 13489, node pid 13496, log /root/s21-longrun-1219-store/ws4/run-f14.log
  r5 (B4-F14 + R-5):  runner pid 13490, node pid 13497, log /root/s21-longrun-1219-store/ws4/run-r5.log
Smoke test on 16 bodies passed: overall fields identical to today's cache; Apophis supported 1.032 (2027-04-29, 392 d) vs overall ~0 (2028-09-14, 212 d).
Next: analysis script (counts.tsv, interim vs regenerated, reconciliation with 8,095 / 7,400), sizes raw + gzip level 6 (Node zlib default; today 8,081,586 / 1,112,999).
Earlier: WS1 b656448, WS2 491c0d6, WS3 f06632d. No tripwire fired.
PIDs to stop at end: vite main 702, vite mark 1717, vite base wrapper 32094 (+child), vite fix wrapper 32097 (+child), heartbeat 1057.
2026-12-19T08:16:56Z: WS4 runs ~1/3; analysis tools ready (/root/s21-longrun-1219-store/ws4/tools); WS5 harness built (/root/s21-longrun-1219-store/ws5/clone/ws5-dist), worker byte-identical to docs/assets/porkchop.worker-DJn6-iOJ.js; WS5 timing waits for WS4 runs to finish.
2026-12-19T08:34:52Z: WS4 done (analysis in /root/s21-longrun-1219-store/ws4/out, caches in /root/s21-longrun-1219-store/ws4/caches); WS5 timing running: http.server pid 14609 :5180, driver pid 14613
```

## files under longrun-1219 (count, bytes)
```
241
3336411
```
## store disk
```
/dev/vda        252G   16G   54G  23% /
5.8G
```

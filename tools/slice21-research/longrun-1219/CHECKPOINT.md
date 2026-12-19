# CHECKPOINT (S21 longrun 1219)

written: 2026-12-19T06:48:21Z by heartbeat (pid 1057)
HEAD: e574724 on research/s21-longrun-1219

```
stream: WS1 step 5 (full pull) running
done:
- Phase 0 complete (see REPORT later): HEAD e574724, Node v24.24.0, Chromium 158.0.8127.88 (Playwright 1.63.0), Horizons 200
- WS1 step 3-4: 30 measurement pulls OK (measure-manifest.tsv); errors.tsv + steps.candidate.tsv written
  chosen (worst<=0.5 km all 3 windows): sun 16d, mercury 6h, venus 1d, earth 1d, moon 12h, mars 2d, jupiter 6h, saturn 1d, uranus 1d, neptune 1d
  pull steps: sun/venus/earth/mars 1d (dispatch rule), others as chosen; mercury/moon/jupiter split by year
next:
- WS1 step 5 full pull (scripts/full-pull.mjs, resumable via pull-manifest.tsv), then overlap, bytes, report
- extra (labelled): planet barycentres 5,6,7,8 @sun 2027 1h, 4 requests
resume notes:
- source $HOME/s21-longrun-1219-store/env.sh ; raw in $S/ws1/raw
```

## files under longrun-1219 (count, bytes)
```
17
117118
```
## store disk
```
/dev/vda        252G   11G   59G  16% /
297M
```

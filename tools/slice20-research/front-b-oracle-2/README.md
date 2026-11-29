# Slice 20 Front B kernel-backed oracle

This is the corrected B-1 oracle run required by Hudson's 2026-11-28 ruling. The production source was compiled from commit `15fb53984246e284247a4abdbf902874ab67cf85` with the repository TypeScript compiler: 14 entries, `tscStatus: 0`, Node `v26.7.0`, on the Windows laptop. The independent oracle used Python `3.12.10`, poliastro `0.17.0`, numpy `1.26.4`, astropy `5.3.4`, and the existing `tools/slice20-research/overnight/on2-oracle/oracle_driver.py`. No network was used.

The sample is the run-1 ON2 selection: 100 bodies, a 40 x 40 grid, and return M = 0, 1, 2. The production harness calls `computeReturnPorkchopGrid` through the worker's indexed-Earth dependency path. It does not call `lambertMultiRev` directly on the Aster side. The relevant production imports are:

```ts
// src/v2/porkchop/porkchop.worker.ts
import { interpolateIndexedBodyStateSeries } from './earth-index.js';
  computeReturnPorkchopGrid,

// src/v2/porkchop/grid-compute.ts
import { assessSunArc, type SunArcAssessment } from './sun-arc.js';
import { isReturnDepartureUnsupported, selectReturnBranch } from './return-selection.js';
```

The kernel produced 480,000 cells: 64,449 strict Earth-span refusals, 4,800 asteroid-propagation refusals, 131,507 no-solution cells, and 949 stalls. Return metadata had 0 mismatches and 0 missing provenance fields. The independent izzo comparison had 0 existence disagreements. Maximum `|dv_inf_E|` was `3.8229881124498924e-11` km/s for M0, `3.8149314918186135e-11` km/s for M1, and `1.1913132739957885e-11` km/s for M2.

For M0 Vallado, 136,494 cells converged at the default settings with maximum `|dv_inf_E|` `6.018206580500975e-7` km/s; 136,692 converged with `numiter: 200, rtol: 1e-12`, with maximum `9.531501341892306e-9` km/s. Thus the exact exclusions are 423 default and 225 tight cells from the 136,917 Aster-converged population. The cause experiment reran those 225 with `numiter: 1000, rtol: 1e-12`: 35 converged, all 35 matched Aster within `1e-9` km/s, and 190 remained non-convergent.

Universal-variable closure for perihelion at least 0.1 AU had maximum misses of `0.00014576278753497868` km (M0), `0.00011503284480203896` km (M1), and `0.00009181310883287565` km (M2). Sun-grazing flagged branches are recorded separately in `summary.json`.

All 200 committed NHATS trajectories were passed through the production outbound and return kernels at M0 and through `porkchop/entry-speed.js`; no local entry-speed formula or Earth-mu copy was used. 199/200 matched the published printed precision. The sole miss is the ruled Bennu outlier, designation `101955`, `min_dur_traj`; the row and residual are preserved in `nhats-summary.json`. All 200 rows carried the return body provenance fields and result metadata.

The 410,751 compact per-cell records are in `dataset.part1of24.jsonl.gz` through `dataset.part24of24.jsonl.gz`. Each part begins with a provenance record. `summary.json` records the measured commit, host, Node, Python, poliastro, numpy, harness hashes, and the hashes of the external full cell/oracle/cause outputs. `nhats-summary.json` records the same provenance for its harness.

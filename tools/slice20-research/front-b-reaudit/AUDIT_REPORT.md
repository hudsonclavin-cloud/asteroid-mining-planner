S20-FRONT-B-REAUDIT: PASS-WITH-NOTES

AUDITED: s20-front-b-fix @ 0815757b9cb16daf9f68f32b44ac3f9d902c209f, from bc65f08.
- origin/main: verified bc65f08
- Node: v26.7.0; oracle Python: 3.12.10; poliastro 0.17.0
- Root verify: 119/119 files, 405 passed, 0 failed
- MCP tests: 29/29
- MCP eval: 10/10
- docs/ diff from base: empty
- Canonical repository: clean
- Scratch clone and temporary report: deleted as requested
CLOSED: B-1, B-2, F-1.3, F-3.5, F-M1..M4, F-4.1, F-2.3, F-2.4, F-4.4.

STILL OPEN: no item in this re-audit scope. Existing Front D notes remain documented.
ID	Severity	State	Evidence
C2	NOTE	VERIFIED	Ten worst cells rerun through Aster and poliastro from identical serialized inputs; maximum residual collapsed to 7.149698361352147e-14 km/s. The ~20× aggregate increase is a JSON/input-precision harness artifact. Commands: kernel rebuild, Node rerun harness, oracle_driver.py, comparison script.
N1	NOTE	VERIFIED	Audit ran Node 26 while CI reference is Node 24. Recorded in front-b-oracle-2/README.md:3.


Key verification
- B-1: build-return-cells.mjs:39-52,93,181 uses computeReturnPorkchopGrid, indexed Earth lookup, production propagation, Sun-arc assessment, and return selection. Provenance fields are emitted by build-return-cells.mjs, split-dataset.mjs, and run-nhats.mjs. Old oracle directory changed only by CORRECTION-2026-11-28.md.
- F-1.3: grid-compute.ts:461-471 strictly refuses arrivals after the final Earth sample; porkchop.worker.ts:235,263 derives the Earth endpoint itself. Exact-boundary, one-day-late, C3, C4, and worker-ignore-series mutants all failed behaviorally.
- F-3.5: grid-compute.ts:519-523 reports stall when no selectable branch remains.
- F-4.1: metadata and not-supplied markers are present at grid-compute.ts:84-92,272-279,332-334; Earth μ is centralized at delta-v.ts:1-4 and imported by entry-speed.ts:2.
- NHATS: 200 trajectories ran through production kernels and entry-speed.js; 199 matched printed precision, with the documented Bennu 101955 min_dur_traj outlier.
Named mutants
All 11 were replanted individually and killed by behavioral assertions:

B2, E4, G2, G3, G4, G6, G7, G10, F1, F2, F4.

MUTANTS: re-planted 11, killed 11 · new 5, killed 5.
Check 3
- FK3 outbound showcase (asteroid-2020 FK3): M=0 and M=1, 20,000 cells each, identical to base.
- All four pinned Lambert cells: identical.
- All nine agent commits contain Executed-by: agent (S20_FRONT_B_FIX).
- No agent commit touched docs/, protected paths, or .dispatch-scope.
- SLICE_20_FOUNDING.md: 9 additions, 0 deletions.
- Survivor 15 was dropped and survivor 11 retained in the new note; burn outcome file unchanged.
Not checked: browser verification, production build, deploy, push, merge, or live-page content.

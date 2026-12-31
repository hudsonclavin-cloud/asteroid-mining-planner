# WS1. LIVE frame time after UI-R1

```
STATUS    done to "Done when". JPL requests: 0. Parked: L1, L2, L3, the UI-R1 test file (branch ABSENT; ../PARKED.md).
KNOWN BAD a reconstruction: main 125cdc5 + the 2026-12-19 UI-R1 prototype. s21-ui-fixes is ABSENT.
CAUSE     [Measured] each accepted reply runs the full cell rebuild in the message handler: 101 ms p50 (n=317).
          Partition 62 ms, mesh creation 12 ms, far-field points loop 14.5 ms. No GPU upload in the default view.
FIX       [Measured, CLOUD-RELATIVE] P1+P2+P3: LIVE frame 83.3 / 100.1 ms (p50 / p95) = paused 83.3 / 100.1.
          Unfixed in the same batch: 200.0 / 266.7. Handler 0.5 / 0.6 ms (was 111.8 / 157.2).
CORRECT   [Measured] 0 differences against unfixed: 1,499,895 drawn instances, 16,000 pick rays, 20 times x 4 cameras.
MEMORY    [Measured] heap flat over 10 min. One view draws a cell: unfixed +1 GPU buffer per reply, patch set +0.
TESTS     12 new tests, 14 mutants, 14 killed. Verify: 174 files / 748 tests before, 177 / 760 after, 0 failed.
PATCHES   0001 P1, 0002 P2, 0003 P3 apply in order on main 125cdc5 (stated: the branch is ABSENT). 0004 P5 optional.
NOT FIXED scrubbing: every scrub reply still rebuilds (200 ms frames). Optional P5 brings it to 133 ms.
NOT KNOWN any laptop number. Every frame time here is software-rendered. scripts/laptop-confirm.mjs is the gate.
```

Every claim below is marked [Measured] (with its file), [Likely] or [Speculative]. All browser numbers are CLOUD-RELATIVE: the only renderer on this host is software.

## 1. Host, builds, method

| | |
|---|---|
| Host | `vm`, Linux 6.18.44, 4 x Intel Xeon 2.30 GHz, 15.7 GiB, Node v22.24.0 (CI pins Node 24) |
| Browser | Playwright 1.63.0, bundled Chromium 159.0.8154.112, headless |
| WebGL renderer | `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`: software, no GPU |
| Pages | production builds (`npm run build`) of throwaway clones, served on 127.0.0.1 under `/asteroid-mining-planner/`, cache disabled, 1440x900 (and 640x400 where said), 60 s per run |
| Frame time | interval between `requestAnimationFrame` callbacks. On this host it only takes multiples of 16.67 ms, so two medians that differ by one step (for example 66.7 and 83.3) are the same within the noise. Paused p50 was 66.7 ms in some runs and 83.3 ms in others of the same build |
| "Accepted" reply | a worker reply whose id is the newest request id, the rule `runtime.ts` uses |
| Handler ms | wall time of the page's `message` handler for an accepted reply, measured from outside by wrapping `Worker` |

Clones (all from `125cdc5`, never committed anywhere):

| Clone | Content | Commit |
|---|---|---|
| `ws1-main` | unmodified main (known good in the laptop regime) | 125cdc5 |
| `ws1-bad` | main + UI-R1 prototype of 2026-12-19, re-anchored (known bad) | 5bb7e9a |
| `ws1-p1`, `ws1-p2`, `ws1-p3`, `ws1-p13`, `ws1-p123` | `ws1-bad` + the named prototypes | d07878c, 6f8ce45, ac44b91, 5bb4f30, d895b47 |
| `ws1-proof-uir1` | fresh clone + `reference/ui-r1-port` + patch files 0001, 0002, reference 0003, 0004 | 1c122d5 |
| `ws1-patchset` | fresh clone + patch commits P1, P2, P3, P5 on main (no UI-R1) | b33549b |
| `ws1-bad-diag`, `ws1-p123-diag` | the above + `// TEMP DIAGNOSTIC` timers | b914282, dc421ce |

**The known-bad case is not the branch.** `s21-ui-fixes` has no remote ref. The dispatch allows building the bad case another way and asks that it be said: it is main plus the 2026-12-19 UI-R1 prototype (`patches/reference/ui-r1-port-on-125cdc5.patch`; the original patch's first hunk no longer applies on 125cdc5, so its four edits were re-anchored). Work that exists only on the branch (`asteroid-orbits.ts`, `asteroid-renderer.ts`, `render/index.ts` per dispatch 4.2) is not in any number here.

**A slow worker had to be emulated to see main's good state.** [Measured, `data/ctl-main-live-1440-d0.json`] On this host main accepts every reply in LIVE (298 of 298), so main LIVE is as slow as the reconstruction (200.0 ms p50). Night B's laptop had main accepting 0 replies. `--delay-replies 300` delivers each worker reply 300 ms late, which makes main ignore every reply as it did on the laptop (0 of 719 accepted, frame 83.3 ms) while the reconstruction still accepts them. Rows marked "d300" are that regime. It is an emulation of the laptop's reply timing, not of its GPU.

## 2. Controls (step 1)

[Measured, `frames-all.tsv`; 1440x900, 60 s each, three batches about 50 minutes apart]

| Case | Frame p50 / p95 ms | Replies accepted | Handler p50 / p95 ms | LIVE lag p50 / max s |
|---|---|---|---|---|
| main, paused | 83.3 / 100.0, 66.7 / 100.0, 83.4 / 116.6 | 0 | n/a | n/a |
| main, LIVE d300 (known good) | 83.3 / 100.1, 66.7 / 100.0, 83.3 / 100.1 | 0 of 719, 826, 731 | n/a | n/a |
| main, LIVE natural | 200.0 / 266.6, 183.3 / 250.0 | 298, 319 | 100.0 / 148.1, 92.4 / 147.1 | 0.27 / 0.43, 0.25 / 0.39 |
| unfixed, paused | 83.4 / 100.1, 83.3 / 100.1 | 0 | n/a | n/a |
| unfixed, LIVE natural (known bad) | 200.0 / 250.0, 183.4 / 250.1, 200.0 / 266.7 | 288, 309, 284 | 113.0 / 156.3, 103.1 / 160.8, 111.8 / 157.2 | 0.40 / 0.57, 0.37 / 0.58, 0.41 / 0.67 |
| unfixed, LIVE d300 | 100.0 / 216.6, 66.7 / 166.7 | 99, 111 | 109.0 / 142.0, 88.3 / 120.6 | 1.01 / 1.37, 0.89 / 1.26 |

The harness separates good from bad in a browser on this host: paused 66.7 to 83.4 ms against LIVE 183 to 200 ms. The 2026-12-19 run could not reproduce the freeze; this one reproduces both the freeze on main (d300: 0 replies accepted) and the slow frames.

Night B measured 290 accepted replies in 60 s on the laptop; the reconstruction here accepts 284 to 309. [Likely] the reply rate on both machines is set by the handler's own cost (about 100 ms on the main thread per reply), not by the GPU, which is why a software-rendered host lands on the same count.

## 3. Cost split of one accepted reply (step 2)

[Measured: browser `data/split-bad-diag-live.json`, n = 317 replies; Node `data/node-cost-bad-diag-default.json`, n = 240 replies; real catalog, 41,906 bodies; full table `cost-split.tsv`]

| Piece | Browser p50 / p95 ms | Node p50 / p95 ms |
|---|---|---|
| Whole `updateVisibleState()` in the handler | 101.0 / 149.9 | 109.5 / 158.4 |
| Buffer copy into vectors | 0.4 / 0.6 | 0.5 / 0.6 |
| Per-body object map | 1.5 / 10.3 | 1.2 / 3.1 |
| Partition | **62.1 / 90.8** | **61.2 / 93.2** |
| Mesh removal | 0.9 / 1.5 | 3.2 / 5.9 |
| Mesh creation, one `InstancedMesh` per leaf | 11.9 / 30.2 | 19.1 / 30.6 |
| Matrix loop | 2.4 / 3.4 | 2.5 / 3.7 |
| Far-field points update | 14.5 / 26.8 | 18.9 / 29.7 |
| First frame after the reply: `updateVisibleState()` again | 16.2 / 25.8 | (idle update 29.1 / 40.4) |
| First frame after the reply: `renderer.render` | 1.0 / 1.4 | n/a |

The two routes agree within about 10% on the whole and on the partition.

Three things differ from the dispatch's expectation:

- **2,947 leaf cells, not about a thousand.** [Measured] The real catalog gives 2,943 to 2,947 leaf cells. Nova's 1,027 came from synthetic positions.
- **There is no GPU upload in the default view.** [Measured] In the default view, and with the camera focused close on Bennu (`data/focus-bad-diag-live-30s.json`; the focused body is then its own mesh), 0 cells and 0 bodies are drawn through the cell meshes: every other asteroid is a far-field point. The render after a reply takes 1.0 ms, 22 draw calls, and the count of WebGL buffers created stays at 68 with 0 deleted (30 s focused run). The new meshes are never rendered, so three.js never creates buffers for them. Section 7 has the one view where a cell is drawn.
- **Three quarters of the partition is string comparison.** [Measured, `data/partition-bench.json`] One partition makes 15,167 calls of `localeCompare(key, 'en', { numeric: true })`. With one cached `Intl.Collator` the same partition takes 22.8 ms instead of 90.4 ms p50 (Node, 40 runs, 3 busy neighbours on the machine) and returns the same leaf cells in the same order.

Hypotheses:

| | Verdict | Evidence |
|---|---|---|
| H1: the cost is the full rebuild: partition, about a thousand new meshes, first GPU upload | **Confirmed in part.** The rebuild is the cost (decisive checks below). It is the partition (about 60%) and mesh creation (12 to 18%). The upload part is false in the default view (nothing is uploaded) and tiny in the one view that draws a cell (one small buffer per reply, section 7) | [Measured] table above |
| H2: in LIVE almost no body changes leaf cell between replies | **Confirmed.** 17 of 3,000 replies (0.6%) over 10 minutes, never more than 1 body | [Measured] `leaf-changes.tsv` |
| H3: `updateVisibleState()` in the handler adds a second full update to the frame | **Confirmed.** The handler's update (101 ms) is followed by the frame's own (16.2 ms). With P1 alone the handler still costs 18.5 ms p50 | [Measured] table above; `data/proto/p1-live-1440-d0.json` |
| H4: removed meshes are never disposed, so memory grows in LIVE | **Confirmed for GPU buffers in one view, false for the JS heap.** Default view, 10 minutes: heap flat, 0 new WebGL buffers. Focused and zoomed-out view (one cell drawn): unfixed creates one WebGL buffer per reply (127 to 1,506 in 3 minutes) and the page deletes none; with P2 or the patch set, 0 new buffers | section 7 |
| H5: the per-frame asteroid update is already expensive with no replies | **Confirmed in kind.** The asteroid update takes 18.8 ms p50 / 27.2 ms p95 of script per frame while paused (production build), of which the points loop is 16.1 ms; the whole `updateVisibleState()` is 20.0 / 28.8 ms. Night B's dev build showed about 24 ms | [Measured] `data/split-bad-diag-paused.json`, n = 655 frames |

H5 is a separate cost that this patch set does not touch: it is why paused frames on this host are 66.7 to 83.3 ms and not 16.7 ms. [Speculative] On the laptop it is a few milliseconds of a 16.7 ms frame and invisible; on a slower phone it may not be.

## 4. Decisive checks (step 3)

[Measured, `decisive-checks.tsv`, `leaf-changes.tsv`]

| Check | Browser, handler update p50 / p95 ms | Node p50 / p95 ms |
|---|---|---|
| Normal reply on the unfixed code | 101.0 / 149.9 (n=317) | 105.9 / 149.0 (n=240) |
| (i) revision bumped, no position changed | 106.4 / 153.3 (n=302) | 106.5 / 149.4 |
| (ii) new positions, rebuild skipped | 17.6 / 22.8 (n=669) | 22.6 / 39.5 |
| Idle update, no reply (good control) | paused frame update 20.0 / 28.8 | 29.2 / 41.4 |

(i) The cost does not depend on the positions changing: H1 holds. (ii) With the rebuild skipped the cost collapses to an ordinary frame update and the frame time returns to the paused value (83.4 ms): H1 holds.

(iii) Bodies that change leaf cell per reply:

| Case | Replies | Replies needing a rebuild | Bodies changed per reply p50 / p95 / max |
|---|---|---|---|
| LIVE, a reply every 0.2 s, 10 minutes (Node) | 3,000 | 17 (0.6%) | 0 / 0 / 1 |
| LIVE, a reply every 1 s, 10 minutes (Node) | 600 | 17 (2.8%) | 0 / 0 / 1 |
| LIVE in the page, 60 s (browser) | 317 | 3 (0.9%) | 0 / 0 / 1 |
| Scrub in the page, a 30-minute key every 33 ms (browser) | 205 | 205 (100%) | 59 / 71 / 249 |
| Scrub, 30 minutes per reply (Node) | 200 | 200 (100%) | 60 / 71 / 86 |
| Scrub, 1 day per reply (Node) | 200 | 200 (100%) | 2,830 / 3,090 / 3,258 |

In LIVE a rebuild is needed about once every 35 seconds, whatever the reply rate. In scrub every reply needs one. So a membership check removes the LIVE cost and cannot remove the scrub cost.

## 5. Prototypes (step 4)

**P1: rebuild only when a body has left its leaf cell.** `slice9HybridMembershipOf` records, for each body, its coarse cell index and, only if its coarse cell is sub-partitioned, its fine index. `slice9HybridMembershipChanged` recomputes those integers from the new positions with the partition's own arithmetic. If nothing changed, a fresh partition would be the same partition (same leaf keys, same order, same bodies, same bounds: the bounds come from the indices, not from the body positions), so the cells are kept and only the stored positions are updated.

*What happens to a body that leaves:* a full rebuild on that same revision, exactly the unfixed code path. No body is ever moved between cells by hand and no body is ever left in a cell it is outside of, not even for one frame. Nothing can be hidden: the frame that first uses the new positions also uses the new cells. A sparse cell that gains a body and crosses the density trigger changes the leaf of bodies that did not move; that case also starts with one body changing coarse cell, so it also rebuilds (test 6 below).

**P2: reuse meshes across a rebuild and dispose what is dropped.** A leaf that keeps its key keeps its `InstancedMesh` when the mesh has room for the leaf's bodies; otherwise a new mesh is made. Meshes that are not reused are removed and disposed. `dispose()` of the renderer now disposes the cell meshes too.

**P3: the handler records, the next frame applies.** One line removed: the handler no longer calls `updateVisibleState()`. It still copies the buffer (0.4 ms), sets the epoch and bumps the revision, which is the "dirty" mark; `renderFrame` already calls `updateVisibleState()` once per frame. The UI-R1 lines that send the newest target stay.

**P4 (a cap on applied replies): not built.** P1 to P3 reach main's frame time, which was the condition for P4.

**P5 (optional, not in the dispatch's list): one cached collator in the partition.** Same order, a quarter of the time. It is here because the cost split pointed at it and because it is the only one of the five that helps scrubbing.

Measured exactly like the controls [Measured, `frames-all.tsv`; 1440x900, 60 s]:

| Clone | LIVE natural: frame p50 / p95 / max ms | Replies | Handler p50 / p95 ms | Lag p50 / max s | LIVE d300: frame p50 / p95 ms |
|---|---|---|---|---|---|
| unfixed (same batch) | 183.4 / 250.1 / 350.0 | 309 | 103.1 / 160.8 | 0.37 / 0.58 | 66.7 / 166.7 |
| main (same batch) | 183.3 / 250.0 / 333.3 | 319 | 92.4 / 147.1 | 0.25 / 0.39 | 66.7 / 100.0 (0 accepted) |
| P1 | 83.3 / 100.1 / 199.9 | 700 | 18.5 / 23.8 | 0.16 / 0.28 | 66.7 / 100.0 |
| P2 | 166.6 / 216.7 / 333.3 | 364 | 84.6 / 118.1 | 0.31 / 0.53 | not run |
| P3 | 150.1 / 200.0 / 366.7 | 368 | 0.5 / 0.7 | 0.31 / 0.58 | 66.7 / 133.4 |
| P1+P3 | 66.7 / 83.4 / 166.6 | 864 | 0.4 / 0.6 | 0.13 / 0.28 | 66.7 / 83.3 |
| P1+P2+P3 | 66.6 / 66.8 / 150.0 | 944 | 0.4 / 0.6 | 0.12 / 0.21 | 66.7 / 83.3 |
| paused, same batch | main 66.7 / 100.0; unfixed 83.3 / 100.1; P1 66.7 / 99.9; P1+P3 83.4 / 116.7; P1+P2+P3 83.3 / 100.1 | | | | |

The exact patch files, applied in fresh clones and built (a later batch, with its own controls):

| Clone | Mode | Frame p50 / p95 / max ms | Replies | Handler p50 / p95 ms | Lag p50 / max s |
|---|---|---|---|---|---|
| UI-R1 + 0001 + 0002 + ref 0003 + 0004 | LIVE natural | 83.3 / 100.1 / 133.4 | 748 | 0.5 / 0.6 | 0.15 / 0.25 |
| same | LIVE d300 | 66.7 / 100.0 / 150.0 | 128 | 0.5 / 0.6 | 0.73 / 1.11 |
| same | paused | 83.3 / 100.1 / 166.7 | 0 | | |
| main + 0001 to 0004 (no UI-R1) | LIVE natural | 83.3 / 100.0 / 116.7 | 770 | 0.4 / 0.6 | 0.14 / 0.21 |
| main | paused | 83.4 / 116.6 / 166.7 | 0 | | |
| main | LIVE d300 | 83.3 / 100.1 / 166.7 | 0 of 731 | | |
| unfixed | LIVE natural | 200.0 / 266.7 / 366.7 | 284 | 111.8 / 157.2 | 0.41 / 0.67 |

At 640x400: P1+P3 LIVE 50.0 / 83.3, P1+P2+P3 LIVE 50.0 / 66.7, against paused 50.0 / 66.7 (P1+P3) and 50.1 / 66.7 (main); unfixed LIVE was 166.7 / 233.3.

Reading: P1 removes the rebuild, P3 removes the doubled update, and each alone leaves the frame slow or the handler slow. Together LIVE equals paused within the one-step noise of this host. P2 alone does little here because mesh creation is 12 to 18% of the rebuild and nothing is uploaded; with P1 it only matters on the rare reply that rebuilds (about one every 35 s of LIVE).

The cost of applying one reply with P1+P2+P3 [Measured, `data/split-p123-diag-live.json`, `data/split-p123-diag-paused.json`]: handler 0.5 ms p50 / 0.7 ms p95 (n=663), and the frame that applies it spends 20.4 / 28.1 ms in `updateVisibleState()` against 19.4 / 26.3 ms for a paused frame: about 1.0 ms more at the median (the membership check and the position copy; cell update 3.3 ms against 2.3 ms). The Node route gives a larger difference: 30.0 ms for an applied reply against 25.9 ms idle, about 4.1 ms (`data/node-cost-p123-default.json`; P1 alone 31.1 against 26.6, `data/node-cost-p1-default.json`). Both routes are under 8 ms. They do not agree on the size of the remainder (1.0 ms against 4.1 ms); the browser is the one that counts.

The rare rebuild is still a visible hitch: the largest LIVE frame with P1+P2+P3 was 150.0 ms (133.4 ms with P5), about once per 35 s by section 4.

**Scrub (not the question of this stream, measured so it is not a surprise later)** [Measured, `data/scrub/`, `data/final/`; a 30-minute key every 33 ms for 60 s]:

| Clone | Frame p50 / p95 ms | Replies applied |
|---|---|---|
| main | 150.0 / 250.0 | 156 of 238 |
| unfixed | 200.1 / 266.6 | 209 |
| P1+P3 | 216.7 / 300.0 | 260 |
| P1+P2+P3 | 216.6 / 250.0 | 281 |
| P1+P2+P3+P5 on UI-R1 | 133.3 / 166.8 | 438 |
| P1+P2+P3+P5 on main | 133.3 / 166.7 | 440 |

Without P5 the prototypes do not make scrubbing smoother: every scrub reply needs a rebuild, and because replies are applied faster, every frame now carries one. Frame time is one noise step worse than unfixed (216.6 against 200.1) while 34% more replies are applied. With P5 the rebuild is cheap enough that the frame drops to 133 ms with twice the replies. [Likely] the real fix for scrub is to re-home only the bodies that moved instead of partitioning all 41,906; that is a larger change than this stream was asked for.

## 6. Correctness against the unfixed code (step 5)

[Measured, `correctness.tsv`, `data/correctness-*.json`; `scripts/correctness.mjs`]

Both clones' own `AsteroidCellRenderer` classes are driven in Node through the same 20 times (0, 0.2 s, 0.4 s, 1 s, 60 s, 600 s, 1 h, 6 h, 1 d, 3 d, 10 d, 30 d, 90 d, 180 d, 365 d, 366 d, 730 d, 730 d + 0.2 s, 1,826 d, 3,652 d), the revision bumped each time, every body marked as instanced so that the cells decide what is drawn, from 4 cameras (8 AU overview, 3 AU oblique, 0.05 AU and 2,000 km from one body). The large jumps move thousands of bodies across cell walls.

| Prototype | Drawn instances compared | Max abs difference | Cell or visible-count mismatches | Pick rays (hits) | Pick mismatches |
|---|---|---|---|---|---|
| P1 | 1,499,895 | 0 | 0 of 80 | 16,000 (5,762) | 0 |
| P2 | 1,499,895 | 0 | 0 of 80 | 16,000 (5,762) | 0 |
| P1+P3 | 1,499,895 | 0 | 0 of 80 | 16,000 (5,762) | 0 |
| P1+P2+P3 | 1,499,895 | 0 | 0 of 80 | 16,000 (5,762) | 0 |
| exact patch files incl. P5, on UI-R1 | 1,499,895 | 0 | 0 of 80 | 16,000 (5,762) | 0 |

Controls in every run: unfixed against a second copy of unfixed scores 0 everywhere (known good). A prototype whose check always answers "unchanged" is caught at the first time (80 of 80 count mismatches, 5,360 pick mismatches). A prototype that stops rebuilding after its first update is first caught at the 600 s jump (55 of 80, 2,005 pick mismatches): the harness needs a membership error to reach a cell that is culled or picked differently, so one or two misplaced bodies at 60 s go unseen by it. The unit tests of section 8 close that gap: they compare the membership answer itself with a fresh partition.

P3 is not in this table on its own: it does not touch the renderer. Its effect on what is drawn is that a reply's positions appear one frame later; the LIVE lag columns above show that lag went down, not up.

- **UI-R1 tests.** `tests/v2-runtime-live-propagation.test.mjs` does not exist on main (parked, P-WS1-4). Stand-in: the 2026-12-19 UI-R1 test, 3 of 3 pass on the final clone [Measured, `data/tests/ui-r1-standin-on-final-uir1.txt`]. It tests the function that decides what to send, which P1 to P3 do not change, so it could not have failed. The evidence that UI-R1 still works is in the browser: every reply accepted (748 of 748, 128 of 128 at d300) and one request in flight.
- **LIVE lag.** Largest lag 0.25 s (natural) with the patch set, against 0.57 to 0.67 s unfixed here and 0.59 s in Night B (the figure the dispatch gives). At d300 the largest lag is 1.11 s against 1.26 to 1.37 s unfixed; most of that is the 300 ms the harness adds.

## 7. Memory (step 6)

[Measured, `memory.tsv`, `data/memory/`, `data/memory-instanced/`]

JS heap is `performance.memory.usedJSHeapSize` read after a forced collection (`HeapProfiler.collectGarbage`). WebGL buffers are counted by the harness on the page's own context: calls of `createBuffer` and of `deleteBuffer`. That is the buffer count the host exposes; GPU memory itself is not exposed. These runs are for counts, not frame times (the first batch shared the machine with other work).

**Default view, 10 minutes of LIVE each:**

| Clone | Replies applied | JS heap MB, start → end (change) | WebGL buffers created, start → end | deleted |
|---|---|---|---|---|
| unfixed | 2,491 | 132.3 → 129.4 (-2.9) | 58 → 58 (+0) | 0 |
| P1 | 5,310 | 116.4 → 118.1 (+1.6) | 58 → 58 (+0) | 0 |
| P2 | 3,076 | 123.0 → 126.6 (+3.6) | 58 → 58 (+0) | 0 |
| P3 | 3,359 | 116.1 → 116.9 (+0.8) | 58 → 58 (+0) | 0 |
| patch set (0001, 0002, ref 0003, 0004 on UI-R1) | 8,331 | 118.7 → 120.3 (+1.6) | 58 → 58 (+0) | 0 |

In the default view the unfixed code builds about 2,947 meshes for every reply and disposes none: 2,491 replies in ten minutes, more than 7 million mesh objects. The heap after a collection does not grow, and not one WebGL buffer is created. The meshes are never drawn, so they hold nothing on the GPU, and the collector takes them. Heap changes of a few MB in either direction show no trend with the number of replies.

**The one view in which cells are drawn, 3 minutes of LIVE each.** A body is drawn through the cell meshes only when it is the focused body and smaller than 32 px on screen, or when an unfocused body is 2 px or larger (`asteroid-renderer.ts:27-30`, `:88-113`). Reached here by clicking Bennu's catalog row and zooming out with the wheel (`frames.mjs --focus-row Bennu --wheel 800`): the instrumented builds report 1 cell with 1 body drawn.

| Clone | Replies applied | JS heap MB, start → end (change) | WebGL buffers created, start → end | deleted | Cells drawn |
|---|---|---|---|---|---|
| unfixed | 1,373 | 132.8 → 129.9 (-2.9) | 127 → 1,506 (+1,379) | 0 | n/a |
| unfixed, instrumented | 1,339 | 130.8 → 131.4 (+0.7) | 128 → 1,473 (+1,345) | 0 | 1 |
| P3 | 1,454 | 117.0 → 117.5 (+0.5) | 130 → 1,588 (+1,458) | 0 | n/a |
| P1 | 3,602 | 118.1 → 118.7 (+0.6) | 69 → 73 (+4) | 0 | n/a |
| P2 | 1,433 | 124.1 → 124.4 (+0.3) | 68 → 68 (+0) | 0 | n/a |
| patch set (0001, 0002, ref 0003, 0004 on UI-R1) | 4,494 | 118.6 → 119.4 (+0.9) | 68 → 68 (+0) | 0 | n/a |
| P1+P2+P3, instrumented | 4,521 | 119.2 → 120.9 (+1.6) | 68 → 68 (+0) | 0 | 1 |

- Unfixed: one new WebGL buffer per reply (1,379 buffers for 1,373 replies), none deleted by the page. P3 alone is the same: it keeps the rebuild.
- P1 alone: 4 new buffers in 3 minutes, none deleted. [Likely] one for each of its rare rebuilds (section 4 gives about one rebuild per 35 s, so about 5 in 3 minutes).
- P2 alone, and the patch set: no new buffer at all. P2 alone still rebuilds on every reply (1,433 times here) and reuses the mesh each time.

So H4 holds in exactly the view where a cell is drawn, as a WebGL buffer per reply per drawn cell, and not as JS heap. What is not known: whether the browser frees such a buffer on its own when the JavaScript object is collected (the count here is of calls, not of live GPU memory), and how large the effect is with many drawn cells; here it was 1 cell and each buffer is small. No run here made the page call `deleteBuffer`: in these three minutes no drawn leaf was dropped, so P2's dispose path is shown by the unit tests (three.js `dispose` events), not by a browser count.

## 8. Tests and mutants (step 7)

Three test files, 12 tests, all behavioural: they drive the real renderer and partition and look at drawn instance matrices, pick results, reported cells, the scene graph and three.js `dispose` events.

| File | Tests | With patch |
|---|---|---|
| `tests/v2-render-asteroid-cell-rebuild.test.mjs` | 7 | 0001 |
| `tests/v2-render-asteroid-cell-mesh-reuse.test.mjs` | 3 | 0002 |
| `tests/v2-render-slice9-partition-order.test.mjs` | 2 | 0004 |

Fail first [Measured, `data/tests/fail-first-*.txt`]:

- On unfixed main the rebuild file fails 3 of 7: "revisions that keep every body in its leaf cell leave the cells and their meshes alone", "crossing a fine cell wall inside a sparse cell is not a membership change", and the membership property test. The other 4 pass on unfixed code, and must: they say that a body crossing a wall is re-homed, which the unfixed code does by always rebuilding. They exist to catch a P1 that rebuilds too little, and their evidence is the mutants.
- The mesh-reuse file fails 3 of 3 before 0002.
- The partition-order file passes before and after 0004 by design: 0004 must not change the order. It is a guard, with two mutants.
- P3 has no Node test. The handler is a closure inside `mountSolarSystem` and cannot be called without a DOM and WebGL. Its gate is the browser: handler p95 0.6 ms with P3, 23.8 ms with P1 alone (the "P3 reverted" mutant, `data/proto/p1-live-1440-d0.json`). `laptop-confirm.mjs` prints that number.

Mutants [Measured, `data/tests/mutants-ws1.tsv`; `scripts/mutants.mjs` with `scripts/mutants-ws1.json`; control: the unmutated clone passes 12 of 12]:

| Mutant | Killed by |
|---|---|
| M1 membership check removed, so it never rebuilds | 4 tests, first: coarse wall crossing |
| M2 always rebuilds | 2 tests, first: no rebuild without a membership change |
| M3 fine index ignored | fine wall crossing in a sub-partitioned cell; property test |
| M4 coarse z ignored | property test |
| M5 positions not copied when the rebuild is skipped | test 1: bodies still move (drawn and picked) when the rebuild is skipped |
| M6 membership not refreshed after a rebuild | density trigger test |
| M7 fine index recorded for sparse cells | 3 tests |
| M8 dropped mesh not disposed | mesh-reuse test 1 |
| M9 dropped mesh left in the scene | mesh-reuse test 1 |
| M10 capacity check removed | mesh-reuse test 2 |
| M11 never reuses | mesh-reuse test 1 |
| M12 `dispose()` keeps the cell meshes | mesh-reuse test 3 |
| M13 collator not numeric | partition-order tests |
| M14 code-unit order | partition-order tests |

14 of 14 killed, 0 not applied, clone clean afterwards.

Verify in the proof clone (a second fresh clone at 125cdc5), `npm run verify`, before and after `git apply` of 0001 to 0004 [Measured, store `logs/ws1-proof-verify-*.log`, summarised in `data/tests/verify-before-after.txt`]:

| `npm run verify` in `tw/ws1-proof` | Files discovered | Files passed | Files failed | LOAD-TIMEOUT | Tests passed | Tests failed | Wall clock |
|---|---|---|---|---|---|---|---|
| Before: fresh clone at 125cdc5 | 174 | 174 | 0 | 0 | 748 | 0 | 741.5 s |
| After: 0001, 0002, 0003, 0004 applied with `git apply` | 177 | 177 | 0 | 0 | 760 | 0 | 819.2 s |

The difference is the three new test files and their 12 tests. No existing test failed after the patches. The Phase 0 baseline in the run clone gave the same 174 and 748. Node here is v22.24.0; CI pins Node 24 and the runner prints that warning.

## 9. `scripts/laptop-confirm.mjs` (step 8)

```
$env:XMAS_PW_DIR = "<folder of a playwright package outside the repository>"
node tools/slice21-research/xmas-1225/WS1/scripts/laptop-confirm.mjs <built clone> --main <built clone of main> [--bad <built clone of the unfixed branch>]
```

It serves each clone's built `docs/` locally, opens the 3D page in installed Chrome (`channel: 'chrome'`), and prints LIVE and paused frame-time distributions, replies accepted, handler p50 and p95, LIVE lag, the host and the WebGL renderer string. It warns when the renderer is software. It says which controls were present (paused always; main and the unfixed branch when given), checks that the unfixed branch really is slower than its own paused run on that machine, and sets the numbers against the three proposed thresholds as "met", "NOT met" or "faster" (the candidate beats main by more than the tolerance, which happens where main itself accepts replies in LIVE). It does not rule.

Run here once as a smoke test with the bundled browser (`--channel bundled --seconds 20`, output in `data/laptop-confirm-smoke-cloud.txt`): all six runs complete, the known-bad check sees the slowdown, the candidate scores "faster" on p50 (66.7 ms against main's 183.3 ms, because main accepts replies on this host), "met" on the other two. Not verified here: the script has not been run with `channel: 'chrome'` (no installed Chrome on this host) or on Windows. It was written to be path-safe on Windows (`fileURLToPath`, `process.execPath`), and the harness it calls, `frames.mjs`, ran more than 60 times in this stream with the bundled Chromium.

## 10. The numbers against Nova's proposed thresholds (no ruling)

[Measured, `thresholds.tsv`; candidate = the exact patch files on the UI-R1 reconstruction; same batch]

| Proposed threshold | Candidate | Reference | Difference |
|---|---|---|---|
| LIVE frame p50 equal to main's | 83.3 ms | main LIVE d300 (accepts 0 replies): 83.3 ms | 0.0 |
| | 83.3 ms | main paused: 83.4 ms | -0.1 |
| | 66.7 ms (d300) | main LIVE d300: 83.3 ms | -16.6 (one noise step) |
| | 83.3 ms | main LIVE natural on this host, where main itself is slow: 183.3 ms | -100.0 |
| LIVE frame p95 at most twice main's p95 | 100.1 ms | 2 x 100.1 = 200.2 ms | -100.1 |
| Script time to apply one reply at most 8 ms p95 | handler 0.6 ms p95 (n=748), plus about 1.0 ms more in the frame that applies it | 8 ms | under |
| (unfixed, for scale) | handler 157.2 ms p95 | 8 ms | over |

The threshold "script time to apply one reply" needs one word from Hudson and Nova before it is a gate: with P3 the handler is 0.5 ms because the work moved to the next frame. Counted as handler only, it is 0.6 ms p95. Counted as handler plus the extra work of that frame, it is about 1.5 to 2.5 ms in the browser. Both readings are under 8 ms on this host.

## 11. The recommended patch set

`patches/INDEX.tsv` lists each patch with its base. Base of all: `125cdc51395ac2b161da9423b30d9b26ec13ec4a` (origin/main). **Stated as the dispatch asks: the set is proven on main, not on the branch tip, because the branch is ABSENT.**

| Patch | What | Recommended |
|---|---|---|
| `0001-p1-rebuild-cells-only-on-membership-change.patch` | P1 + its 7 tests + `getPartitionBuildCount()` | yes |
| `0002-p2-reuse-and-dispose-cell-meshes.patch` | P2 + its 3 tests | yes |
| `0003-p3-reply-handler-defers-apply.patch` | P3 for a tree without UI-R1 | yes (on main) |
| `reference/0003-p3-on-ui-r1-port.patch` | P3 for a tree with UI-R1; replaces 0003 there | yes (on the branch) |
| `0004-p5-optional-cached-collator.patch` | P5 + its 2 guard tests | optional |
| `reference/ui-r1-port-on-125cdc5.patch` | how the known-bad case was built | no, reference |

`git apply --check` [Measured]: 0001, 0002, 0003, 0004 apply in order in a fresh clone at the base (`tw/ws1-proof`). On the base plus the UI-R1 port (`tw/ws1-proof-uir1`): 0001, 0002 and 0004 apply; 0003 is refused, as expected (its context is the handler without the UI-R1 lines); `reference/0003` applies. No patch touches a protected path.

On the real branch, [Likely] 0001, 0002 and 0004 apply unchanged: dispatch 4.2 says `asteroid-cell-renderer.ts` is not changed by `s21-ui-fixes`, and `slice9-spatial-partition.ts` is not in its diff list. P3 is one removed line in the handler; whichever of the two files fits the branch's context, the edit is the same.

Why P2 is in the set although it changes no frame time here: it is 15 lines, and section 7 measured what it is for. With P1 alone each of the rare rebuilds still leaves a new WebGL buffer behind for every drawn cell (4 in 3 minutes with one cell drawn); with P2 there is none. Its three tests pin it. If Hudson wants the smallest change, P1 + P3 alone give the same LIVE frame times on this host and reduce the buffer growth from one per reply to one per rebuild.

One added public method: `AsteroidCellRenderer.getPartitionBuildCount()`. It exists so a test can say "50 updates, 0 rebuilds" without looking at private state. With P2 in the set the scene graph no longer shows whether a rebuild happened, so the "always rebuilds" mutant needs it.

## 12. Night B loose ends

- **L1, L2, L3: parked.** Each needs `s21-ui-fixes` (and L3 also the Night B evidence). `../PARKED.md` P-WS1-1 to P-WS1-3.
- **L4: answered on main.** [Measured, `data/l4-hyperbolic.json`, `scripts/l4-hyperbolic.mjs`] 1 of 41,906 catalog bodies has e of 1 or more: `2015 D1`, C/2015 D1 (SOHO), e = 1.0035, a = -8.39 AU, no H, no radius. This agrees with the 2026-12-19 run. What main does with it:
  - the worker does not propagate it: `asteroid-propagation-worker.ts:29-41` writes its anchor position at every time (`isSlice9RuntimeEllipticBody`, `slice9-runtime-asteroids.ts:80-90`). Measured: it moves 0 m in 20 years and sits at its anchor, 36.46 AU from the Sun. The control, 433 Eros, moves 2.445 AU.
  - the main thread does the same before the worker is ready: `runtime.ts:776`.
  - it is drawn as a far-field point with the fallback magnitude 99 and radius 250 m (`slice9-runtime-asteroids.ts:11`, `:48-67`).
  - it has no orbit line: `hasOrbitLineForBody(99)` is false (`core/constants/asteroids.ts:106-111`, threshold 10.98), so it is not in the orbit batch built at `asteroid-renderer.ts:161-163`.
  - its light-time readout is the failure state: `runtime.ts:1774-1776` returns `prop-fail`.
  - the Keplerian propagator itself refuses e of 1 or more (`core/propagators/keplerian.ts:61`, `:115`), which is why the callers filter first.

## 13. Surprises and leads

- [Measured] On this host main accepts every worker reply in LIVE, so main is as slow as the unfixed reconstruction here. The freeze on main is a property of reply timing, not of the code path alone.
- [Measured] A clean `npm run build` at 125cdc5 gives `solarSystemV2` and `porkchopV2` bundles with other content hashes than the committed `docs/` (recorded in Phase 0). The committed `docs/` was built from an earlier source state.
- [Likely, by reading `asteroid-cell-renderer.ts:106-126`; seen once in a test of this stream] The cell pick test subtracts two squared distances. For a body of radius r seen from distance d the result is noise once d is more than about 7e7 x r: a 10 km body 40 AU away is missed about every time, a 1 km body beyond roughly 0.5 AU may be. In the page this path only serves bodies drawn as instanced meshes, which are near, so it may never matter. Lead only.
- [Measured] The cell meshes draw nothing in the default view or when focused close on a body. The 2,947 meshes that the unfixed code rebuilds five times a second are, in those views, never drawn. They draw one body when the focused body is under 32 px (section 7).

## 14. Limits of this stream

- Every frame time is software-rendered and quantised to 16.67 ms steps. The relative result (LIVE equals paused with the patch set, 2.4 times slower without) is robust here; no absolute number transfers to the laptop.
- The unfixed case is a reconstruction. The branch's own extra work per reply, if any, is unmeasured.
- GPU buffers are counted as `createBuffer` and `deleteBuffer` calls by the page, in a view with one drawn cell. Live GPU memory is not exposed, and a view with many drawn cells was not reached.
- `laptop-confirm.mjs` has not run with installed Chrome or on Windows.
- The first before/after verify of the patch set was pinned to one core beside a browser batch; two files hit the runner's 120 s limit there. That run is not evidence (log kept in the store, marked INVALID). The counts in section 8 are from the rerun, alone on the machine.

## 15. What would change this conclusion

| Condition | Command |
|---|---|
| On the laptop, the patch set's LIVE frame p50 is more than 5% or 1 ms above main's, or its handler p95 is above 8 ms | `node tools/slice21-research/xmas-1225/WS1/scripts/laptop-confirm.mjs <clone of s21-ui-fixes + patches, built> --main <clone of main, built> --bad <clone of s21-ui-fixes, built>` |
| On the branch tip, `git apply --check` refuses 0001, 0002 or 0004, or the branch does more per reply than the reconstruction (unfixed LIVE handler far from 100 ms on the same host) | `git apply --check tools/slice21-research/xmas-1225/WS1/patches/0001-*.patch` in a clone of the tip; `node frames.mjs --clone <built clone of the tip> --label branch --mode live` |
| A view in which instanced cells are drawn shows a difference between prototype and unfixed, or WebGL buffers that grow | `node correctness.mjs <unfixed clone> <patched clone>` (expected 0 differences); `node frames.mjs --clone <built clone> --heap --seconds 180 --focus-row Bennu --wheel 800` (today: unfixed +1 buffer per reply, patch set +0) |
| In LIVE more than a few percent of replies need a rebuild (a catalog or cell-size change), so P1 stops helping | `node leaf-changes.mjs <clone> --sets live02,live1` (today: 0.6% and 2.8%) |
| The partition order changes with P5 | `node --test tests/v2-render-slice9-partition-order.test.mjs` in the patched clone |

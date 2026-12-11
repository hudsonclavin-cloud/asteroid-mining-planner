# S21 mutants-1210: the remaining mutants of the 12-09 sample, on `main` 1ab8a4f

LEADS-grade; nothing here is a ruling. Dispatch `S21_MUTANTS_NIGHT_2026-12-10.md` (COPY-VERSION S21-MUTANTS-NIGHT-2026-12-10-A).
Triage belongs to Slice 22. Full chronology in `LOG.md`.

## What ran

- Runner: `tools/slice20-research/night-1209/w3/runner/mutate-win.mjs` (unchanged, read only), four throwaway clones of
  `1ab8a4f` under `%TEMP%\mut1210`. Mutants: `mutants-all.json` (the 12-09 LR3 + text-blank lists merged, 1,044 ids).
  Order: `order-1210.json`, the 878 ids the 12-09 run did not reach, in their tiered order, grouped
  paired-return-controller → return-cell-counts → return-grid-export → porkchop-view → return-leg-panel.
- Baseline: 140/140 test files pass unmutated in each clone (`baseline-c0..3.json`). Controls in c0 (`controls-c0.ndjson`):
  `porkchop-view.ts#185` killed by `v2-porkchop-honesty`; `porkchop-view.ts#457` (12-09 survivor 1) now killed by PR #34's
  `v2-porkchop-view-survivors`.
- Timeline: started 01:54; at about 01:55 Claude Code stopped all four workers for low system memory (16 results recorded);
  paused until Hudson answered at 12:50; restarted 12:51; at 13:02, on Hudson's instruction, every line written before
  the 12:51 restart was moved to `quarantine-w0..3.ndjson` (16 lines: killed 15, survived 1) and the workers were
  restarted at 13:03 so those ids were redone. Time-box (27,000 s from 13:03) ended 20:33–20:36; all four exited
  `state: time-box`, rc 0. All clones clean afterwards. The results files below hold only post-restart lines.
- Source mismatches: 0. The machine entered Modern Standby once in the run window (Kernel-Power 506 at 19:57:44, no 507
  logged by 20:36) while the workers kept recording.
- Kill kind: 192 of the 355 kills were TypeScript compile failures (mostly argument swaps that break types), 163 were
  test failures. Most kills: v2-porkchop-honesty 158, v2-porkchop-view-survivors 132 (PR #34), v2-porkchop-filter-ui 16.

## Outcomes

### This run (2026-12-10, `main` 1ab8a4f)

| file | run | killed | survived | timeout |
|---|---|---|---|---|
| paired-return-controller.ts | 15 | 11 | 3 | 1 |
| return-cell-counts.ts | 13 | 13 | 0 | 0 |
| return-grid-export.ts | 6 | 6 | 0 | 0 |
| porkchop-view.ts | 686 | 319 | 366 | 1 |
| return-leg-panel.ts | 7 | 6 | 1 | 0 |
| **total** | **727** | **355** | **370** | **2** |

### This run plus 2026-12-09 (65aef1b), all 1,044 enumerated ids

| file | run | killed | survived | timeout |
|---|---|---|---|---|
| paired-return-controller.ts | 22 | 17 | 4 | 1 |
| return-cell-counts.ts | 15 | 15 | 0 | 0 |
| return-grid-export.ts | 18 | 15 | 3 | 0 |
| porkchop-view.ts | 820 | 360 | 459 | 1 |
| return-leg-panel.ts | 17 | 15 | 2 | 0 |
| paired-return-view.ts | 1 | 1 | 0 | 0 |
| **total** | **893** | **423** | **468** | **2** |

## Every survivor of this run (370)

Line numbers are at 1ab8a4f (identical to 65aef1b for these five files). "tests run" = the tests that executed the mutated function (all passed).

| id | file | line | operator | mutated line | tests run |
|---|---|---|---|---|---|
| `paired-return-controller.ts#146` | paired-return-controller.ts | 142 | constant-nudge | `generation += (1 * 1.001);` | 3 |
| `paired-return-controller.ts#145` | paired-return-controller.ts | 142 | arithmetic-swap | `generation -= 1;` | 3 |
| `paired-return-controller.ts#159` | paired-return-controller.ts | 194 | arithmetic-swap | `computeMs: grids.m0.compute_ms - grids.m1.compute_ms,` | 3 |
| `porkchop-view.ts#773` | porkchop-view.ts | 1424 | argument-swap | `h('div', `TOF: ${formatNumber(hoverReadout.tofDays, 3)} d`, null),` | 5 |
| `porkchop-view.ts#227` | porkchop-view.ts | 365 | argument-swap | `(multi-line statement replaced by: Math.max(0, Math.round((targetDepJD - gridParams.depStartJD) / depStep)), gridParams.nDep - 1)` | 1 |
| `porkchop-view.ts#216` | porkchop-view.ts | 356 | constant-nudge | `const depStep = gridParams.nDep <= (1 * 1.001)` | 1 |
| `porkchop-view.ts#420` | porkchop-view.ts | 627 | argument-swap | `() => getDisplayCoordinatesForGridPoint(depIndex + interpolateEdge(v3, level, v2), tofIndex + 1, gridParams),` | 5 |
| `porkchop-view.ts#912` | porkchop-view.ts | 1609 | argument-swap | `h('span', '', { key: 'unsupported-label' }),` | 5 |
| `porkchop-view.ts#184` | porkchop-view.ts | 320 | relational-swap | `if (depIndex < 0 \|\| depIndex >= gridParams.nDep \|\| tofIndex < 0 \|\| tofIndex > gridParams.nTof) {` | 5 |
| `porkchop-view.ts#192` | porkchop-view.ts | 336 | arithmetic-swap | `const x = Math.min(Math.max(event.clientX + rect.left, 0), rect.width - 1);` | 5 |
| `porkchop-view.ts#345` | porkchop-view.ts | 580 | constant-nudge | `5: [[3, (2 * 1.001)], [0, 1]],` | 5 |
| `porkchop-view.ts#801` | porkchop-view.ts | 1457 | argument-swap | `h('span', '1000', null),` | 5 |
| `porkchop-view.ts#201` | porkchop-view.ts | 339 | arithmetic-swap | `gridParams.nDep + 1,` | 5 |
| `porkchop-view.ts#821` | porkchop-view.ts | 1483 | constant-nudge | `: `max direct declination (ceiling): ${formatNumber(launchSite.dlaCeilingDeg, (1 * 1.001))}° from ${launchSite.name}`,` | 5 |
| `porkchop-view.ts#662` | porkchop-view.ts | 1135 | constant-nudge | `return hidden >= (1 * 1.001)` | 5 |
| `porkchop-view.ts#281` | porkchop-view.ts | 464 | constant-nudge | `y: rowFromTop * cellHeight + cellHeight / (2 * 1.001),` | 5 |
| `porkchop-view.ts#856` | porkchop-view.ts | 1552 | argument-swap | `? [h(null, 'span', ''), h('span', null, THROUGH_SUN_REFUSAL_COPY)]` | 5 |
| `porkchop-view.ts#305` | porkchop-view.ts | 512 | arithmetic-swap | `context.rect(x - radius, y + radius, radius * 2, radius * 2);` | 5 |
| `porkchop-view.ts#624` | porkchop-view.ts | 1053 | arithmetic-swap | `x: Math.min(Math.max(event.clientX - rect.left - 12, 8), rect.width - 188),` | 5 |
| `porkchop-view.ts#473` | porkchop-view.ts | 843 | loop-start-plus-1 | `for (let depIndex = 1; depIndex < props.gridParams.nDep; depIndex += 1) {` | 5 |
| `porkchop-view.ts#876` | porkchop-view.ts | 1565 | argument-swap | `h(null, 'span', `${formatNumber(pinnedReadout.tofDays, 3)} d`),` | 5 |
| `porkchop-view.ts#697` | porkchop-view.ts | 1224 | constant-nudge | `const rowFromTop = props.gridParams.nTof - (1 * 1.001) - indices.tofIndex;` | 5 |
| `porkchop-view.ts#916` | porkchop-view.ts | 1619 | argument-swap | `h('span', '', { key: 'amber-advisory-label' }),` | 5 |
| `porkchop-view.ts#309` | porkchop-view.ts | 512 | constant-nudge | `context.rect(x - radius, y - radius, radius * 2, radius * (2 * 1.001));` | 5 |
| `porkchop-view.ts#421` | porkchop-view.ts | 627 | argument-swap | `() => getDisplayCoordinatesForGridPoint(depIndex + interpolateEdge(level, v2, v3), tofIndex + 1, gridParams),` | 5 |
| `porkchop-view.ts#298` | porkchop-view.ts | 488 | constant-nudge | `context.moveTo(x, y - radius - (4 * 1.001));` | 5 |
| `porkchop-view.ts#196` | porkchop-view.ts | 337 | argument-swap | `const y = Math.min(Math.max(0, event.clientY - rect.top), rect.height - 1);` | 5 |
| `porkchop-view.ts#383` | porkchop-view.ts | 598 | constant-nudge | `const bottomRight = getCellAtGridIndices(depIndex + (1 * 1.001), tofIndex, cells, gridParams);` | 5 |
| `porkchop-view.ts#914` | porkchop-view.ts | 1612 | argument-swap | `(multi-line statement replaced by: unsupportedCellMessage(props.supportBoundary), { key: 'unsupported-text', style: 'font-size:11px;line-hei` | 5 |
| `porkchop-view.ts#274` | porkchop-view.ts | 463 | arithmetic-swap | `x: depIndex * cellWidth - cellWidth / 2,` | 5 |
| `porkchop-view.ts#390` | porkchop-view.ts | 600 | argument-swap | `const topLeft = getCellAtGridIndices(tofIndex + 1, depIndex, cells, gridParams);` | 5 |
| `porkchop-view.ts#721` | porkchop-view.ts | 1282 | argument-swap | `h('span', 'Transfer family', { style: 'font-weight:700;' }),` | 5 |
| `porkchop-view.ts#188` | porkchop-view.ts | 333 | relational-swap | `if (rect.width < 0 \|\| rect.height <= 0) {` | 5 |
| `porkchop-view.ts#206` | porkchop-view.ts | 343 | arithmetic-swap | `gridParams.nTof + 1,` | 5 |
| `porkchop-view.ts#752` | porkchop-view.ts | 1400 | argument-swap | `(multi-line statement replaced by: h('span', null, `${depStartLabel} → ${depEndLabel}`), h('span', null, `TOF ↑ ${tofMaxLabel}`))` | 5 |
| `porkchop-view.ts#254` | porkchop-view.ts | 431 | arithmetic-swap | `: (gridParams.tofMaxDays - gridParams.tofMinDays) * (gridParams.nTof - 1);` | 5 |
| `porkchop-view.ts#491` | porkchop-view.ts | 849 | arithmetic-swap | `const pixelOffset = (rowFromTop / HEATMAP_PIXEL_WIDTH + depIndex) * 4;` | 5 |
| `porkchop-view.ts#301` | porkchop-view.ts | 489 | arithmetic-swap | `context.lineTo(x, y - radius + 4);` | 5 |
| `porkchop-view.ts#580` | porkchop-view.ts | 945 | constant-nudge | `context.lineWidth = (1.2 * 1.001);` | 5 |
| `porkchop-view.ts#171` | porkchop-view.ts | 304 | arithmetic-swap | `const fraction = index * sampleCount;` | 5 |
| `porkchop-view.ts#778` | porkchop-view.ts | 1428 | argument-swap | ``C3: ${hoverReadout.c3 === null ? 'n/a' : `${formatNumber(6, hoverReadout.c3)} km²/s²`}`,` | 5 |
| `porkchop-view.ts#280` | porkchop-view.ts | 464 | arithmetic-swap | `y: rowFromTop * cellHeight + cellHeight * 2,` | 5 |
| `porkchop-view.ts#545` | porkchop-view.ts | 910 | argument-swap | `const dotSize = Math.max(1, Math.min(2, Math.min(cellHeightPx, cellWidthPx) / 3));` | 5 |
| `porkchop-view.ts#234` | porkchop-view.ts | 371 | arithmetic-swap | `gridParams.nTof + 1,` | 1 |
| `porkchop-view.ts#634` | porkchop-view.ts | 1054 | constant-nudge | `y: Math.min(Math.max(event.clientY - rect.top + (12 * 1.001), 8), rect.height - 108),` | 5 |
| `porkchop-view.ts#384` | porkchop-view.ts | 599 | argument-swap | `const topRight = getCellAtGridIndices(tofIndex + 1, depIndex + 1, cells, gridParams);` | 5 |
| `porkchop-view.ts#422` | porkchop-view.ts | 627 | arithmetic-swap | `() => getDisplayCoordinatesForGridPoint(depIndex + interpolateEdge(level, v3, v2), tofIndex - 1, gridParams),` | 5 |
| `porkchop-view.ts#220` | porkchop-view.ts | 358 | constant-nudge | `: (gridParams.depEndJD - gridParams.depStartJD) / (gridParams.nDep - (1 * 1.001));` | 1 |
| `porkchop-view.ts#223` | porkchop-view.ts | 361 | arithmetic-swap | `: (gridParams.tofMaxDays - gridParams.tofMinDays) * (gridParams.nTof - 1);` | 1 |
| `porkchop-view.ts#388` | porkchop-view.ts | 599 | arithmetic-swap | `const topRight = getCellAtGridIndices(depIndex + 1, tofIndex - 1, cells, gridParams);` | 5 |
| `porkchop-view.ts#335` | porkchop-view.ts | 562 | argument-swap | `return Math.min(1, Math.max((level - startValue) / delta, 0));` | 2 |
| `porkchop-view.ts#779` | porkchop-view.ts | 1428 | constant-nudge | ``C3: ${hoverReadout.c3 === null ? 'n/a' : `${formatNumber(hoverReadout.c3, (6 * 1.001))} km²/s²`}`,` | 5 |
| `porkchop-view.ts#197` | porkchop-view.ts | 337 | arithmetic-swap | `const y = Math.min(Math.max(event.clientY + rect.top, 0), rect.height - 1);` | 5 |
| `porkchop-view.ts#459` | porkchop-view.ts | 769 | arithmetic-swap | `return { cells: grids.m0.cells, compute_ms: grids.m0.compute_ms - grids.m1.compute_ms };` | 5 |
| `porkchop-view.ts#699` | porkchop-view.ts | 1226 | arithmetic-swap | `left: canvasRect.left + indices.depIndex / cellWidth,` | 5 |
| `porkchop-view.ts#415` | porkchop-view.ts | 626 | argument-swap | `() => getDisplayCoordinatesForGridPoint(depIndex + 1, tofIndex + interpolateEdge(v1, level, v2), gridParams),` | 5 |
| `porkchop-view.ts#351` | porkchop-view.ts | 583 | constant-nudge | `8: [[2, (3 * 1.001)]],` | 5 |
| `porkchop-view.ts#296` | porkchop-view.ts | 488 | arithmetic-swap | `context.moveTo(x, y - radius + 4);` | 5 |
| `porkchop-view.ts#935` | porkchop-view.ts | 1645 | argument-swap | `h(null, 'span', 'v∞ arr'),` | 5 |
| `porkchop-view.ts#273` | porkchop-view.ts | 461 | constant-nudge | `const rowFromTop = gridParams.nTof - (1 * 1.001) - tofIndex;` | 5 |
| `porkchop-view.ts#270` | porkchop-view.ts | 460 | arithmetic-swap | `const cellHeight = DISPLAY_HEIGHT * gridParams.nTof;` | 5 |
| `porkchop-view.ts#765` | porkchop-view.ts | 1418 | argument-swap | `h('div', 'Hover cell', { style: 'font-weight:600;margin-bottom:6px;' }),` | 5 |
| `porkchop-view.ts#302` | porkchop-view.ts | 489 | constant-nudge | `context.lineTo(x, y + radius + (4 * 1.001));` | 5 |
| `porkchop-view.ts#793` | porkchop-view.ts | 1456 | argument-swap | `(multi-line statement replaced by: h('span', null, '1000'), h('span', null, '100'))` | 5 |
| `porkchop-view.ts#257` | porkchop-view.ts | 431 | constant-nudge | `: (gridParams.tofMaxDays - gridParams.tofMinDays) / (gridParams.nTof - (1 * 1.001));` | 5 |
| `porkchop-view.ts#890` | porkchop-view.ts | 1571 | argument-swap | `h(null, 'span', pinnedReadout.selectedBranchIndex === null ? 'n/a' : String(pinnedReadout.selectedBranchIndex)),` | 5 |
| `porkchop-view.ts#489` | porkchop-view.ts | 849 | arithmetic-swap | `const pixelOffset = (rowFromTop * HEATMAP_PIXEL_WIDTH + depIndex) / 4;` | 5 |
| `porkchop-view.ts#772` | porkchop-view.ts | 1424 | argument-swap | `h(null, 'div', `TOF: ${formatNumber(hoverReadout.tofDays, 3)} d`),` | 5 |
| `porkchop-view.ts#315` | porkchop-view.ts | 521 | argument-swap | `context.lineTo(y, x + radius + 4);` | 5 |
| `porkchop-view.ts#264` | porkchop-view.ts | 439 | relational-swap | `if (depIndex < 0 \|\| depIndex > gridParams.nDep \|\| tofIndex < 0 \|\| tofIndex >= gridParams.nTof) {` | 5 |
| `porkchop-view.ts#486` | porkchop-view.ts | 848 | arithmetic-swap | `const rowFromTop = props.gridParams.nTof - 1 + tofIndex;` | 5 |
| `porkchop-view.ts#694` | porkchop-view.ts | 1223 | arithmetic-swap | `const cellHeight = canvasRect.height * props.gridParams.nTof;` | 5 |
| `porkchop-view.ts#229` | porkchop-view.ts | 365 | constant-nudge | `gridParams.nDep - (1 * 1.001),` | 1 |
| `porkchop-view.ts#631` | porkchop-view.ts | 1054 | argument-swap | `y: Math.min(Math.max(8, event.clientY - rect.top + 12), rect.height - 108),` | 5 |
| `porkchop-view.ts#277` | porkchop-view.ts | 463 | constant-nudge | `x: depIndex * cellWidth + cellWidth / (2 * 1.001),` | 5 |
| `porkchop-view.ts#342` | porkchop-view.ts | 579 | constant-nudge | `4: [[(1 * 1.001), 2]],` | 5 |
| `porkchop-view.ts#199` | porkchop-view.ts | 337 | constant-nudge | `const y = Math.min(Math.max(event.clientY - rect.top, 0), rect.height - (1 * 1.001));` | 5 |
| `porkchop-view.ts#304` | porkchop-view.ts | 512 | arithmetic-swap | `context.rect(x + radius, y - radius, radius * 2, radius * 2);` | 5 |
| `porkchop-view.ts#661` | porkchop-view.ts | 1135 | relational-swap | `return hidden > 1` | 5 |
| `porkchop-view.ts#370` | porkchop-view.ts | 596 | loop-bound-minus-1 | `for (let tofIndex = 0; tofIndex < ((gridParams.nTof - 1) - 1); tofIndex += 1) {` | 5 |
| `porkchop-view.ts#294` | porkchop-view.ts | 487 | constant-nudge | `context.lineTo(x + radius + (4 * 1.001), y);` | 5 |
| `porkchop-view.ts#782` | porkchop-view.ts | 1433 | argument-swap | `(multi-line statement replaced by: unsupportedCellMessage(props.supportBoundary), { style: 'margin-top:6px;max-width:220px;white-space:norma` | 5 |
| `porkchop-view.ts#310` | porkchop-view.ts | 515 | constant-nudge | `context.lineWidth = (2 * 1.001);` | 5 |
| `porkchop-view.ts#271` | porkchop-view.ts | 461 | arithmetic-swap | `const rowFromTop = gridParams.nTof - 1 + tofIndex;` | 5 |
| `porkchop-view.ts#398` | porkchop-view.ts | 616 | relational-swap | `(v1 > level ? 2 : 0) \|` | 5 |
| `porkchop-view.ts#589` | porkchop-view.ts | 979 | constant-nudge | `context.setLineDash([(8 * 1.001), 5]);` | 5 |
| `porkchop-view.ts#408` | porkchop-view.ts | 625 | argument-swap | `() => getDisplayCoordinatesForGridPoint(depIndex + interpolateEdge(v0, level, v1), tofIndex, gridParams),` | 5 |
| `porkchop-view.ts#249` | porkchop-view.ts | 428 | arithmetic-swap | `: (gridParams.depEndJD + gridParams.depStartJD) / (gridParams.nDep - 1);` | 5 |
| `porkchop-view.ts#284` | porkchop-view.ts | 478 | arithmetic-swap | `context.arc(x, y, radius, 0, Math.PI / 2);` | 5 |
| `porkchop-view.ts#700` | porkchop-view.ts | 1227 | arithmetic-swap | `top: canvasRect.top - rowFromTop * cellHeight,` | 5 |
| `porkchop-view.ts#343` | porkchop-view.ts | 579 | constant-nudge | `4: [[1, (2 * 1.001)]],` | 5 |
| `porkchop-view.ts#176` | porkchop-view.ts | 309 | argument-swap | `stops.push(`${rgbToCss(rgb)} ${formatNumber(2, fraction * 100)}%`);` | 5 |
| `porkchop-view.ts#237` | porkchop-view.ts | 372 | arithmetic-swap | `Math.max(0, Math.round((targetTofDays - gridParams.tofMinDays) * tofStep)),` | 1 |
| `porkchop-view.ts#886` | porkchop-view.ts | 1569 | argument-swap | `h(null, 'span', pinnedReadout.selectedBranchLabel ?? 'n/a'),` | 5 |
| `porkchop-view.ts#436` | porkchop-view.ts | 681 | argument-swap | `() => (familyGrids === null ? null : compositeGrids(familyGrids.m1.cells, familyGrids.m0.cells)),` | 5 |
| `porkchop-view.ts#297` | porkchop-view.ts | 488 | arithmetic-swap | `context.moveTo(x, y + radius - 4);` | 5 |
| `porkchop-view.ts#224` | porkchop-view.ts | 361 | arithmetic-swap | `: (gridParams.tofMaxDays + gridParams.tofMinDays) / (gridParams.nTof - 1);` | 1 |
| `porkchop-view.ts#602` | porkchop-view.ts | 1015 | constant-nudge | `drawCellMarker(extremes.minimum.cell, 'rgba(255,255,255,0.92)', 'rgba(10,13,20,0.10)', (11 * 1.001));` | 5 |
| `porkchop-view.ts#416` | porkchop-view.ts | 626 | argument-swap | `() => getDisplayCoordinatesForGridPoint(depIndex + 1, tofIndex + interpolateEdge(level, v2, v1), gridParams),` | 5 |
| `porkchop-view.ts#852` | porkchop-view.ts | 1549 | argument-swap | `h(null, 'span', 'Solver status'),` | 5 |
| `porkchop-view.ts#261` | porkchop-view.ts | 437 | arithmetic-swap | `: Math.round((cell.tofDays + gridParams.tofMinDays) / tofStep);` | 5 |
| `porkchop-view.ts#289` | porkchop-view.ts | 486 | arithmetic-swap | `context.moveTo(x + radius - 4, y);` | 5 |
| `porkchop-view.ts#933` | porkchop-view.ts | 1644 | argument-swap | `h('span', null, pinnedReadout.vInfDep === null ? 'n/a' : `${formatNumber(6, pinnedReadout.vInfDep)} km/s`),` | 5 |
| `porkchop-view.ts#755` | porkchop-view.ts | 1401 | argument-swap | `h(null, 'span', `${depStartLabel} → ${depEndLabel}`),` | 5 |
| `porkchop-view.ts#179` | porkchop-view.ts | 309 | constant-nudge | `stops.push(`${rgbToCss(rgb)} ${formatNumber(fraction * 100, (2 * 1.001))}%`);` | 5 |
| `porkchop-view.ts#334` | porkchop-view.ts | 562 | constant-nudge | `return Math.min((1 * 1.001), Math.max(0, (level - startValue) / delta));` | 2 |
| `porkchop-view.ts#427` | porkchop-view.ts | 628 | argument-swap | `() => getDisplayCoordinatesForGridPoint(depIndex, tofIndex + interpolateEdge(v0, level, v3), gridParams),` | 5 |
| `porkchop-view.ts#555` | porkchop-view.ts | 918 | loop-start-plus-1 | `for (let tofIndex = 1; tofIndex < props.gridParams.nTof; tofIndex += 1) {` | 5 |
| `porkchop-view.ts#553` | porkchop-view.ts | 918 | loop-bound-minus-1 | `for (let tofIndex = 0; tofIndex < ((props.gridParams.nTof) - 1); tofIndex += 1) {` | 5 |
| `porkchop-view.ts#630` | porkchop-view.ts | 1054 | argument-swap | `y: Math.min(rect.height - 108, Math.max(event.clientY - rect.top + 12, 8)),` | 5 |
| `porkchop-view.ts#934` | porkchop-view.ts | 1644 | constant-nudge | `h('span', null, pinnedReadout.vInfDep === null ? 'n/a' : `${formatNumber(pinnedReadout.vInfDep, (6 * 1.001))} km/s`),` | 5 |
| `porkchop-view.ts#256` | porkchop-view.ts | 431 | arithmetic-swap | `: (gridParams.tofMaxDays - gridParams.tofMinDays) / (gridParams.nTof + 1);` | 5 |
| `porkchop-view.ts#312` | porkchop-view.ts | 520 | arithmetic-swap | `context.moveTo(x - radius + 4, y);` | 5 |
| `porkchop-view.ts#377` | porkchop-view.ts | 596 | constant-nudge | `for (let tofIndex = 0; tofIndex < gridParams.nTof - 1; tofIndex += (1 * 1.001)) {` | 5 |
| `porkchop-view.ts#173` | porkchop-view.ts | 306 | arithmetic-swap | `Math.log(C3_COLOR_MIN) + fraction / (Math.log(C3_COLOR_MAX) - Math.log(C3_COLOR_MIN)),` | 5 |
| `porkchop-view.ts#200` | porkchop-view.ts | 339 | argument-swap | `(multi-line statement replaced by: Math.floor((x / rect.width) * gridParams.nDep), gridParams.nDep - 1)` | 5 |
| `porkchop-view.ts#362` | porkchop-view.ts | 595 | loop-bound-minus-1 | `for (let depIndex = 0; depIndex < ((gridParams.nDep - 1) - 1); depIndex += 1) {` | 5 |
| `porkchop-view.ts#623` | porkchop-view.ts | 1053 | argument-swap | `x: Math.min(Math.max(8, event.clientX - rect.left + 12), rect.width - 188),` | 5 |
| `porkchop-view.ts#771` | porkchop-view.ts | 1423 | argument-swap | `h('div', `Departure: ${formatJdTdb(hoverReadout.depJD)}`, null),` | 5 |
| `porkchop-view.ts#308` | porkchop-view.ts | 512 | arithmetic-swap | `context.rect(x - radius, y - radius, radius * 2, radius / 2);` | 5 |
| `porkchop-view.ts#776` | porkchop-view.ts | 1426 | argument-swap | `(multi-line statement replaced by: null, 'div')` | 5 |
| `porkchop-view.ts#547` | porkchop-view.ts | 917 | loop-bound-minus-1 | `for (let depIndex = 0; depIndex < ((props.gridParams.nDep) - 1); depIndex += 1) {` | 5 |
| `porkchop-view.ts#888` | porkchop-view.ts | 1570 | argument-swap | `h(null, 'span', 'Branch index'),` | 5 |
| `porkchop-view.ts#419` | porkchop-view.ts | 627 | arithmetic-swap | `() => getDisplayCoordinatesForGridPoint(depIndex - interpolateEdge(level, v3, v2), tofIndex + 1, gridParams),` | 5 |
| `porkchop-view.ts#363` | porkchop-view.ts | 595 | loop-bound-plus-1 | `for (let depIndex = 0; depIndex < ((gridParams.nDep - 1) + 1); depIndex += 1) {` | 5 |
| `porkchop-view.ts#770` | porkchop-view.ts | 1423 | argument-swap | `h(null, 'div', `Departure: ${formatJdTdb(hoverReadout.depJD)}`),` | 5 |
| `porkchop-view.ts#567` | porkchop-view.ts | 929 | arithmetic-swap | `if (cell !== minimumCell && (depIndex - rowFromTop) % 2 !== 0) {` | 5 |
| `porkchop-view.ts#371` | porkchop-view.ts | 596 | loop-bound-plus-1 | `for (let tofIndex = 0; tofIndex < ((gridParams.nTof - 1) + 1); tofIndex += 1) {` | 5 |
| `porkchop-view.ts#501` | porkchop-view.ts | 858 | argument-swap | `context.clearRect(0, 0, DISPLAY_HEIGHT, DISPLAY_WIDTH);` | 5 |
| `porkchop-view.ts#287` | porkchop-view.ts | 486 | argument-swap | `context.moveTo(y, x - radius - 4);` | 5 |
| `porkchop-view.ts#882` | porkchop-view.ts | 1567 | argument-swap | `h(null, 'span', String(pinnedReadout.M)),` | 5 |
| `porkchop-view.ts#222` | porkchop-view.ts | 359 | constant-nudge | `const tofStep = gridParams.nTof <= (1 * 1.001)` | 1 |
| `porkchop-view.ts#636` | porkchop-view.ts | 1054 | arithmetic-swap | `y: Math.min(Math.max(event.clientY - rect.top + 12, 8), rect.height + 108),` | 5 |
| `porkchop-view.ts#541` | porkchop-view.ts | 910 | constant-nudge | `const dotSize = Math.max((1 * 1.001), Math.min(2, Math.min(cellWidthPx, cellHeightPx) / 3));` | 5 |
| `porkchop-view.ts#275` | porkchop-view.ts | 463 | arithmetic-swap | `x: depIndex / cellWidth + cellWidth / 2,` | 5 |
| `porkchop-view.ts#189` | porkchop-view.ts | 333 | relational-swap | `if (rect.width <= 0 \|\| rect.height < 0) {` | 5 |
| `porkchop-view.ts#897` | porkchop-view.ts | 1580 | constant-nudge | `: `${formatNumber(pinnedReadout.c3, (6 * 1.001))} km²/s² (${formatJdC3GridLabel(props.gridParams)})`,` | 5 |
| `porkchop-view.ts#928` | porkchop-view.ts | 1641 | constant-nudge | `h('span', { key: 'expected-c3-value' }, `${formatNumber(props.validatedTarget.expectedC3, (2 * 1.001))} km²/s²`),` | 5 |
| `porkchop-view.ts#582` | porkchop-view.ts | 951 | argument-swap | `context.lineTo(segment.y2, segment.x2);` | 5 |
| `porkchop-view.ts#166` | porkchop-view.ts | 303 | loop-bound-plus-1 | `for (let index = 0; index <= ((sampleCount) + 1); index += 1) {` | 5 |
| `porkchop-view.ts#316` | porkchop-view.ts | 521 | arithmetic-swap | `context.lineTo(x + radius - 4, y);` | 5 |
| `porkchop-view.ts#879` | porkchop-view.ts | 1565 | constant-nudge | `h('span', null, `${formatNumber(pinnedReadout.tofDays, (3 * 1.001))} d`),` | 5 |
| `porkchop-view.ts#365` | porkchop-view.ts | 595 | relational-swap | `for (let depIndex = 0; depIndex <= gridParams.nDep - 1; depIndex += 1) {` | 5 |
| `porkchop-view.ts#323` | porkchop-view.ts | 523 | argument-swap | `context.lineTo(y + radius + 4, x);` | 5 |
| `porkchop-view.ts#246` | porkchop-view.ts | 426 | relational-swap | `const depStep = gridParams.nDep < 1` | 5 |
| `porkchop-view.ts#840` | porkchop-view.ts | 1529 | constant-nudge | `: `${formatNumber(entry.c3, (6 * 1.001))} km²/s² (${formatJdC3GridLabel(props.gridParams)}) · ${c3FamilyLabel} · Departure ${formatJdTdb(ent` | 5 |
| `porkchop-view.ts#753` | porkchop-view.ts | 1400 | argument-swap | `h(null, 'span', `TOF ↑ ${tofMaxLabel}`),` | 5 |
| `porkchop-view.ts#168` | porkchop-view.ts | 303 | relational-swap | `for (let index = 0; index < sampleCount; index += 1) {` | 5 |
| `porkchop-view.ts#537` | porkchop-view.ts | 895 | argument-swap | `context.lineTo(y, x);` | 5 |
| `porkchop-view.ts#417` | porkchop-view.ts | 627 | argument-swap | `() => getDisplayCoordinatesForGridPoint(tofIndex + 1, depIndex + interpolateEdge(level, v3, v2), gridParams),` | 5 |
| `porkchop-view.ts#877` | porkchop-view.ts | 1565 | argument-swap | `h('span', `${formatNumber(pinnedReadout.tofDays, 3)} d`, null),` | 5 |
| `porkchop-view.ts#259` | porkchop-view.ts | 434 | arithmetic-swap | `: Math.round((cell.depJD + gridParams.depStartJD) / depStep);` | 5 |
| `porkchop-view.ts#291` | porkchop-view.ts | 487 | argument-swap | `context.lineTo(y, x + radius + 4);` | 5 |
| `porkchop-view.ts#358` | porkchop-view.ts | 587 | constant-nudge | `12: [[(1 * 1.001), 3]],` | 5 |
| `porkchop-view.ts#869` | porkchop-view.ts | 1559 | argument-swap | `h('span', '', null),` | 5 |
| `porkchop-view.ts#794` | porkchop-view.ts | 1454 | argument-swap | `h(null, 'span', '1'),` | 5 |
| `porkchop-view.ts#488` | porkchop-view.ts | 848 | constant-nudge | `const rowFromTop = props.gridParams.nTof - (1 * 1.001) - tofIndex;` | 5 |
| `porkchop-view.ts#340` | porkchop-view.ts | 578 | constant-nudge | `3: [[(3 * 1.001), 1]],` | 5 |
| `porkchop-view.ts#798` | porkchop-view.ts | 1456 | argument-swap | `h(null, 'span', '100'),` | 5 |
| `porkchop-view.ts#546` | porkchop-view.ts | 910 | constant-nudge | `const dotSize = Math.max(1, Math.min(2, Math.min(cellWidthPx, cellHeightPx) / (3 * 1.001)));` | 5 |
| `porkchop-view.ts#875` | porkchop-view.ts | 1564 | argument-swap | `h('span', 'TOF', null),` | 5 |
| `porkchop-view.ts#929` | porkchop-view.ts | 1643 | argument-swap | `h(null, 'span', 'v∞ dep'),` | 5 |
| `porkchop-view.ts#389` | porkchop-view.ts | 599 | constant-nudge | `const topRight = getCellAtGridIndices(depIndex + 1, tofIndex + (1 * 1.001), cells, gridParams);` | 5 |
| `porkchop-view.ts#471` | porkchop-view.ts | 843 | loop-bound-minus-1 | `for (let depIndex = 0; depIndex < ((props.gridParams.nDep) - 1); depIndex += 1) {` | 5 |
| `porkchop-view.ts#884` | porkchop-view.ts | 1568 | argument-swap | `h(null, 'span', 'Branch'),` | 5 |
| `porkchop-view.ts#292` | porkchop-view.ts | 487 | arithmetic-swap | `context.lineTo(x + radius - 4, y);` | 5 |
| `porkchop-view.ts#498` | porkchop-view.ts | 853 | constant-nudge | `image.data[pixelOffset + (3 * 1.001)] = 255;` | 5 |
| `porkchop-view.ts#678` | porkchop-view.ts | 1167 | constant-nudge | `props.hideUnsupported === true && readoutFilter !== null && readoutFilter.hiddenSolvableCellCount >= (1 * 1.001)` | 5 |
| `porkchop-view.ts#622` | porkchop-view.ts | 1053 | argument-swap | `x: Math.min(rect.width - 188, Math.max(event.clientX - rect.left + 12, 8)),` | 5 |
| `porkchop-view.ts#190` | porkchop-view.ts | 336 | argument-swap | `const x = Math.min(rect.width - 1, Math.max(event.clientX - rect.left, 0));` | 5 |
| `porkchop-view.ts#266` | porkchop-view.ts | 439 | relational-swap | `if (depIndex < 0 \|\| depIndex >= gridParams.nDep \|\| tofIndex < 0 \|\| tofIndex > gridParams.nTof) {` | 5 |
| `porkchop-view.ts#656` | porkchop-view.ts | 1128 | arithmetic-swap | `const removed = (cells?.length ?? 0) + readoutFilter.cells.length;` | 5 |
| `porkchop-view.ts#372` | porkchop-view.ts | 596 | loop-start-plus-1 | `for (let tofIndex = 1; tofIndex < gridParams.nTof - 1; tofIndex += 1) {` | 5 |
| `porkchop-view.ts#493` | porkchop-view.ts | 851 | arithmetic-swap | `image.data[pixelOffset - 1] = rgb[1];` | 5 |
| `porkchop-view.ts#255` | porkchop-view.ts | 431 | arithmetic-swap | `: (gridParams.tofMaxDays + gridParams.tofMinDays) / (gridParams.nTof - 1);` | 5 |
| `porkchop-view.ts#851` | porkchop-view.ts | 1645 | argument-swap | `(multi-line statement replaced by: h('span', null, pinnedReadout.vInfArr === null ? 'n/a' : `${formatNumber(pinnedReadout.vInfArr, 6)} km/s`` | 5 |
| `porkchop-view.ts#693` | porkchop-view.ts | 1222 | arithmetic-swap | `const cellWidth = canvasRect.width * props.gridParams.nDep;` | 5 |
| `porkchop-view.ts#399` | porkchop-view.ts | 616 | constant-nudge | `(v1 >= level ? (2 * 1.001) : 0) \|` | 5 |
| `porkchop-view.ts#423` | porkchop-view.ts | 627 | constant-nudge | `() => getDisplayCoordinatesForGridPoint(depIndex + interpolateEdge(level, v3, v2), tofIndex + (1 * 1.001), gridParams),` | 5 |
| `porkchop-view.ts#608` | porkchop-view.ts | 1019 | constant-nudge | `drawCellMarker(pinnedCell, 'rgba(255,255,255,0.92)', 'rgba(10,13,20,0.22)', (8 * 1.001));` | 5 |
| `porkchop-view.ts#300` | porkchop-view.ts | 489 | arithmetic-swap | `context.lineTo(x, y + radius - 4);` | 5 |
| `porkchop-view.ts#536` | porkchop-view.ts | 893 | argument-swap | `context.moveTo(y, x);` | 5 |
| `porkchop-view.ts#881` | porkchop-view.ts | 1566 | argument-swap | `h('span', 'M', null),` | 5 |
| `porkchop-view.ts#777` | porkchop-view.ts | 1427 | argument-swap | `(multi-line statement replaced by: `C3: ${hoverReadout.c3 === null ? 'n/a' : `${formatNumber(hoverReadout.c3, 6)} km²/s²`}`, null)` | 5 |
| `porkchop-view.ts#763` | porkchop-view.ts | 1416 | argument-swap | `style: `${TOOLTIP_STYLE};left:${formatNumber(hoverTooltipPosition.x, 0)}px;top:${formatNumber(0, hoverTooltipPosition.y)}px;`,` | 5 |
| `porkchop-view.ts#253` | porkchop-view.ts | 429 | constant-nudge | `const tofStep = gridParams.nTof <= (1 * 1.001)` | 5 |
| `porkchop-view.ts#367` | porkchop-view.ts | 595 | constant-nudge | `for (let depIndex = 0; depIndex < gridParams.nDep - (1 * 1.001); depIndex += 1) {` | 5 |
| `porkchop-view.ts#587` | porkchop-view.ts | 969 | argument-swap | `context.lineTo(segment.y2, segment.x2);` | 5 |
| `porkchop-view.ts#479` | porkchop-view.ts | 844 | loop-start-plus-1 | `for (let tofIndex = 1; tofIndex < props.gridParams.nTof; tofIndex += 1) {` | 5 |
| `porkchop-view.ts#529` | porkchop-view.ts | 884 | constant-nudge | `context.lineWidth = (1.5 * 1.001);` | 5 |
| `porkchop-view.ts#258` | porkchop-view.ts | 434 | arithmetic-swap | `: Math.round((cell.depJD - gridParams.depStartJD) * depStep);` | 5 |
| `porkchop-view.ts#585` | porkchop-view.ts | 964 | constant-nudge | `context.setLineDash([3, (3 * 1.001)]);` | 5 |
| `porkchop-view.ts#853` | porkchop-view.ts | 1549 | argument-swap | `h('span', 'Solver status', null),` | 5 |
| `porkchop-view.ts#586` | porkchop-view.ts | 968 | argument-swap | `context.moveTo(segment.y1, segment.x1);` | 5 |
| `porkchop-view.ts#883` | porkchop-view.ts | 1567 | argument-swap | `h('span', String(pinnedReadout.M), null),` | 5 |
| `porkchop-view.ts#330` | porkchop-view.ts | 558 | arithmetic-swap | `const delta = endValue + startValue;` | 2 |
| `porkchop-view.ts#795` | porkchop-view.ts | 1454 | argument-swap | `h('span', '1', null),` | 5 |
| `porkchop-view.ts#906` | porkchop-view.ts | 1601 | argument-swap | `h(null, 'span', ''),` | 5 |
| `porkchop-view.ts#611` | porkchop-view.ts | 1020 | constant-nudge | `drawCellMarker(hoverCell, 'rgba(167,243,208,0.95)', 'rgba(167,243,208,0.16)', (6 * 1.001));` | 5 |
| `porkchop-view.ts#766` | porkchop-view.ts | 1419 | argument-swap | `h(null, 'div', `Solver status: ${hoverReadout.status}`),` | 5 |
| `porkchop-view.ts#938` | porkchop-view.ts | 1646 | argument-swap | `h('span', pinnedReadout.vInfArr === null ? 'n/a' : `${formatNumber(pinnedReadout.vInfArr, 6)} km/s`, null),` | 5 |
| `porkchop-view.ts#891` | porkchop-view.ts | 1571 | argument-swap | `h('span', pinnedReadout.selectedBranchIndex === null ? 'n/a' : String(pinnedReadout.selectedBranchIndex), null),` | 5 |
| `porkchop-view.ts#193` | porkchop-view.ts | 336 | arithmetic-swap | `const x = Math.min(Math.max(event.clientX - rect.left, 0), rect.width + 1);` | 5 |
| `porkchop-view.ts#290` | porkchop-view.ts | 486 | constant-nudge | `context.moveTo(x - radius - (4 * 1.001), y);` | 5 |
| `porkchop-view.ts#874` | porkchop-view.ts | 1564 | argument-swap | `h(null, 'span', 'TOF'),` | 5 |
| `porkchop-view.ts#318` | porkchop-view.ts | 521 | constant-nudge | `context.lineTo(x + radius + (4 * 1.001), y);` | 5 |
| `porkchop-view.ts#250` | porkchop-view.ts | 428 | arithmetic-swap | `: (gridParams.depEndJD - gridParams.depStartJD) / (gridParams.nDep + 1);` | 5 |
| `porkchop-view.ts#494` | porkchop-view.ts | 851 | constant-nudge | `image.data[pixelOffset + (1 * 1.001)] = rgb[1];` | 5 |
| `porkchop-view.ts#320` | porkchop-view.ts | 522 | arithmetic-swap | `context.moveTo(x, y - radius + 4);` | 5 |
| `porkchop-view.ts#346` | porkchop-view.ts | 580 | constant-nudge | `5: [[3, 2], [0, (1 * 1.001)]],` | 5 |
| `porkchop-view.ts#508` | porkchop-view.ts | 871 | loop-start-plus-1 | `for (let depIndex = 1; depIndex < props.gridParams.nDep; depIndex += 1) {` | 5 |
| `porkchop-view.ts#426` | porkchop-view.ts | 628 | arithmetic-swap | `() => getDisplayCoordinatesForGridPoint(depIndex, tofIndex - interpolateEdge(level, v0, v3), gridParams),` | 5 |
| `porkchop-view.ts#341` | porkchop-view.ts | 578 | constant-nudge | `3: [[3, (1 * 1.001)]],` | 5 |
| `porkchop-view.ts#328` | porkchop-view.ts | 540 | relational-swap | `if (c3 !== null && c3 <= minimumC3) {` | 5 |
| `porkchop-view.ts#235` | porkchop-view.ts | 371 | constant-nudge | `gridParams.nTof - (1 * 1.001),` | 1 |
| `porkchop-view.ts#787` | porkchop-view.ts | 1446 | argument-swap | `h(null, 'span', `TOF ↓ ${tofMinLabel}`),` | 5 |
| `porkchop-view.ts#477` | porkchop-view.ts | 844 | loop-bound-minus-1 | `for (let tofIndex = 0; tofIndex < ((props.gridParams.nTof) - 1); tofIndex += 1) {` | 5 |
| `porkchop-view.ts#627` | porkchop-view.ts | 1053 | constant-nudge | `x: Math.min(Math.max(event.clientX - rect.left + 12, (8 * 1.001)), rect.width - 188),` | 5 |
| `porkchop-view.ts#167` | porkchop-view.ts | 303 | loop-start-plus-1 | `for (let index = 1; index <= sampleCount; index += 1) {` | 5 |
| `porkchop-view.ts#756` | porkchop-view.ts | 1401 | argument-swap | `h('span', `${depStartLabel} → ${depEndLabel}`, null),` | 5 |
| `porkchop-view.ts#205` | porkchop-view.ts | 343 | argument-swap | `(multi-line statement replaced by: Math.floor((y / rect.height) * gridParams.nTof), gridParams.nTof - 1)` | 5 |
| `porkchop-view.ts#885` | porkchop-view.ts | 1568 | argument-swap | `h('span', 'Branch', null),` | 5 |
| `porkchop-view.ts#265` | porkchop-view.ts | 439 | relational-swap | `if (depIndex < 0 \|\| depIndex >= gridParams.nDep \|\| tofIndex <= 0 \|\| tofIndex >= gridParams.nTof) {` | 5 |
| `porkchop-view.ts#286` | porkchop-view.ts | 481 | constant-nudge | `context.lineWidth = (2 * 1.001);` | 5 |
| `porkchop-view.ts#542` | porkchop-view.ts | 910 | argument-swap | `const dotSize = Math.max(1, Math.min(Math.min(cellWidthPx, cellHeightPx) / 3, 2));` | 5 |
| `porkchop-view.ts#924` | porkchop-view.ts | 1640 | argument-swap | `h('span', 'Expected C3', { key: 'expected-c3-label' }),` | 5 |
| `porkchop-view.ts#927` | porkchop-view.ts | 1641 | argument-swap | `h('span', { key: 'expected-c3-value' }, `${formatNumber(2, props.validatedTarget.expectedC3)} km²/s²`),` | 5 |
| `porkchop-view.ts#228` | porkchop-view.ts | 365 | arithmetic-swap | `gridParams.nDep + 1,` | 1 |
| `porkchop-view.ts#373` | porkchop-view.ts | 596 | relational-swap | `for (let tofIndex = 0; tofIndex <= gridParams.nTof - 1; tofIndex += 1) {` | 5 |
| `porkchop-view.ts#366` | porkchop-view.ts | 595 | arithmetic-swap | `for (let depIndex = 0; depIndex < gridParams.nDep + 1; depIndex += 1) {` | 5 |
| `porkchop-view.ts#333` | porkchop-view.ts | 562 | argument-swap | `return Math.min(Math.max(0, (level - startValue) / delta), 1);` | 2 |
| `porkchop-view.ts#635` | porkchop-view.ts | 1054 | constant-nudge | `y: Math.min(Math.max(event.clientY - rect.top + 12, (8 * 1.001)), rect.height - 108),` | 5 |
| `porkchop-view.ts#164` | porkchop-view.ts | 302 | constant-nudge | `const sampleCount = (12 * 1.001);` | 5 |
| `porkchop-view.ts#293` | porkchop-view.ts | 487 | arithmetic-swap | `context.lineTo(x - radius + 4, y);` | 5 |
| `porkchop-view.ts#768` | porkchop-view.ts | 1421 | argument-swap | `? h(null, 'div', `Family: M=${hoverReadout.M}`)` | 5 |
| `porkchop-view.ts#626` | porkchop-view.ts | 1053 | constant-nudge | `x: Math.min(Math.max(event.clientX - rect.left + (12 * 1.001), 8), rect.width - 188),` | 5 |
| `porkchop-view.ts#321` | porkchop-view.ts | 522 | arithmetic-swap | `context.moveTo(x, y + radius - 4);` | 5 |
| `porkchop-view.ts#583` | porkchop-view.ts | 962 | constant-nudge | `context.lineWidth = (1.2 * 1.001);` | 5 |
| `porkchop-view.ts#629` | porkchop-view.ts | 1053 | constant-nudge | `x: Math.min(Math.max(event.clientX - rect.left + 12, 8), rect.width - (188 * 1.001)),` | 5 |
| `porkchop-view.ts#248` | porkchop-view.ts | 428 | arithmetic-swap | `: (gridParams.depEndJD - gridParams.depStartJD) * (gridParams.nDep - 1);` | 5 |
| `porkchop-view.ts#364` | porkchop-view.ts | 595 | loop-start-plus-1 | `for (let depIndex = 1; depIndex < gridParams.nDep - 1; depIndex += 1) {` | 5 |
| `porkchop-view.ts#568` | porkchop-view.ts | 929 | constant-nudge | `if (cell !== minimumCell && (depIndex + rowFromTop) % (2 * 1.001) !== 0) {` | 5 |
| `porkchop-view.ts#549` | porkchop-view.ts | 917 | loop-start-plus-1 | `for (let depIndex = 1; depIndex < props.gridParams.nDep; depIndex += 1) {` | 5 |
| `porkchop-view.ts#233` | porkchop-view.ts | 371 | argument-swap | `(multi-line statement replaced by: Math.max(0, Math.round((targetTofDays - gridParams.tofMinDays) / tofStep)), gridParams.nTof - 1)` | 1 |
| `porkchop-view.ts#386` | porkchop-view.ts | 599 | arithmetic-swap | `const topRight = getCellAtGridIndices(depIndex - 1, tofIndex + 1, cells, gridParams);` | 5 |
| `porkchop-view.ts#487` | porkchop-view.ts | 848 | arithmetic-swap | `const rowFromTop = props.gridParams.nTof + 1 - tofIndex;` | 5 |
| `porkchop-view.ts#497` | porkchop-view.ts | 853 | arithmetic-swap | `image.data[pixelOffset - 3] = 255;` | 5 |
| `porkchop-view.ts#889` | porkchop-view.ts | 1570 | argument-swap | `h('span', 'Branch index', null),` | 5 |
| `porkchop-view.ts#936` | porkchop-view.ts | 1645 | argument-swap | `h('span', 'v∞ arr', null),` | 5 |
| `porkchop-view.ts#496` | porkchop-view.ts | 852 | constant-nudge | `image.data[pixelOffset + (2 * 1.001)] = rgb[2];` | 5 |
| `porkchop-view.ts#887` | porkchop-view.ts | 1569 | argument-swap | `h('span', pinnedReadout.selectedBranchLabel ?? 'n/a', null),` | 5 |
| `porkchop-view.ts#428` | porkchop-view.ts | 628 | argument-swap | `() => getDisplayCoordinatesForGridPoint(depIndex, tofIndex + interpolateEdge(level, v3, v0), gridParams),` | 5 |
| `porkchop-view.ts#412` | porkchop-view.ts | 626 | arithmetic-swap | `() => getDisplayCoordinatesForGridPoint(depIndex - 1, tofIndex + interpolateEdge(level, v1, v2), gridParams),` | 5 |
| `porkchop-view.ts#314` | porkchop-view.ts | 520 | constant-nudge | `context.moveTo(x - radius - (4 * 1.001), y);` | 5 |
| `porkchop-view.ts#263` | porkchop-view.ts | 439 | relational-swap | `if (depIndex <= 0 \|\| depIndex >= gridParams.nDep \|\| tofIndex < 0 \|\| tofIndex >= gridParams.nTof) {` | 5 |
| `porkchop-view.ts#317` | porkchop-view.ts | 521 | arithmetic-swap | `context.lineTo(x - radius + 4, y);` | 5 |
| `porkchop-view.ts#514` | porkchop-view.ts | 872 | loop-start-plus-1 | `for (let tofIndex = 1; tofIndex < props.gridParams.nTof; tofIndex += 1) {` | 5 |
| `porkchop-view.ts#226` | porkchop-view.ts | 361 | constant-nudge | `: (gridParams.tofMaxDays - gridParams.tofMinDays) / (gridParams.nTof - (1 * 1.001));` | 1 |
| `porkchop-view.ts#461` | porkchop-view.ts | 778 | arithmetic-swap | `return { cells: grids.m0.cells, compute_ms: grids.m0.compute_ms - grids.m1.compute_ms };` | 5 |
| `porkchop-view.ts#625` | porkchop-view.ts | 1053 | arithmetic-swap | `x: Math.min(Math.max(event.clientX + rect.left + 12, 8), rect.width - 188),` | 5 |
| `porkchop-view.ts#393` | porkchop-view.ts | 600 | constant-nudge | `const topLeft = getCellAtGridIndices(depIndex, tofIndex + (1 * 1.001), cells, gridParams);` | 5 |
| `porkchop-view.ts#332` | porkchop-view.ts | 560 | constant-nudge | `return (0.5 * 1.001);` | 2 |
| `porkchop-view.ts#495` | porkchop-view.ts | 852 | arithmetic-swap | `image.data[pixelOffset - 2] = rgb[2];` | 5 |
| `porkchop-view.ts#739` | porkchop-view.ts | 1368 | argument-swap | `(multi-line statement replaced by: props.validatedTarget.tofDays, props.validatedTarget.depJD)` | 5 |
| `porkchop-view.ts#762` | porkchop-view.ts | 1416 | argument-swap | `style: `${TOOLTIP_STYLE};left:${formatNumber(0, hoverTooltipPosition.x)}px;top:${formatNumber(hoverTooltipPosition.y, 0)}px;`,` | 5 |
| `porkchop-view.ts#774` | porkchop-view.ts | 1424 | argument-swap | `h('div', null, `TOF: ${formatNumber(3, hoverReadout.tofDays)} d`),` | 5 |
| `porkchop-view.ts#716` | porkchop-view.ts | 1269 | constant-nudge | `computeMs === null ? '' : `worker compute ${formatNumber(computeMs, (1 * 1.001))} ms.`,` | 5 |
| `porkchop-view.ts#584` | porkchop-view.ts | 964 | constant-nudge | `context.setLineDash([(3 * 1.001), 3]);` | 5 |
| `porkchop-view.ts#344` | porkchop-view.ts | 580 | constant-nudge | `5: [[(3 * 1.001), 2], [0, 1]],` | 5 |
| `porkchop-view.ts#382` | porkchop-view.ts | 598 | arithmetic-swap | `const bottomRight = getCellAtGridIndices(depIndex - 1, tofIndex, cells, gridParams);` | 5 |
| `porkchop-view.ts#247` | porkchop-view.ts | 426 | constant-nudge | `const depStep = gridParams.nDep <= (1 * 1.001)` | 5 |
| `porkchop-view.ts#251` | porkchop-view.ts | 428 | constant-nudge | `: (gridParams.depEndJD - gridParams.depStartJD) / (gridParams.nDep - (1 * 1.001));` | 5 |
| `porkchop-view.ts#748` | porkchop-view.ts | 1393 | argument-swap | `? h('div', error, { style: 'font-size:15px;color:#ff8ba7;padding:18px 0;' })` | 5 |
| `porkchop-view.ts#825` | porkchop-view.ts | 1496 | argument-swap | `h('div', 'Grid extremes', { style: 'font-size:15px;font-weight:600;margin-bottom:6px;' }),` | 5 |
| `porkchop-view.ts#842` | porkchop-view.ts | 1529 | constant-nudge | `: `${formatNumber(entry.c3, 6)} km²/s² (${formatJdC3GridLabel(props.gridParams)}) · ${c3FamilyLabel} · Departure ${formatJdTdb(entry.cell.de` | 5 |
| `porkchop-view.ts#605` | porkchop-view.ts | 1016 | constant-nudge | `drawCellMarker(extremes.maximum.cell, 'rgba(255,255,255,0.92)', 'rgba(10,13,20,0.10)', (11 * 1.001), drawSquareMarker);` | 5 |
| `porkchop-view.ts#540` | porkchop-view.ts | 910 | argument-swap | `const dotSize = Math.max(Math.min(2, Math.min(cellWidthPx, cellHeightPx) / 3), 1);` | 5 |
| `porkchop-view.ts#590` | porkchop-view.ts | 979 | constant-nudge | `context.setLineDash([8, (5 * 1.001)]);` | 5 |
| `porkchop-view.ts#903` | porkchop-view.ts | 1591 | constant-nudge | `pinnedReadout.dlaDeg === null ? '—' : `${formatNumber(pinnedReadout.dlaDeg, (1 * 1.001))}°`,` | 5 |
| `porkchop-view.ts#326` | porkchop-view.ts | 523 | constant-nudge | `context.lineTo(x, y + radius + (4 * 1.001));` | 5 |
| `porkchop-view.ts#696` | porkchop-view.ts | 1224 | arithmetic-swap | `const rowFromTop = props.gridParams.nTof + 1 - indices.tofIndex;` | 5 |
| `porkchop-view.ts#288` | porkchop-view.ts | 486 | arithmetic-swap | `context.moveTo(x - radius + 4, y);` | 5 |
| `porkchop-view.ts#337` | porkchop-view.ts | 562 | arithmetic-swap | `return Math.min(1, Math.max(0, (level + startValue) / delta));` | 2 |
| `porkchop-view.ts#701` | porkchop-view.ts | 1227 | arithmetic-swap | `top: canvasRect.top + rowFromTop / cellHeight,` | 5 |
| `porkchop-view.ts#252` | porkchop-view.ts | 429 | relational-swap | `const tofStep = gridParams.nTof < 1` | 5 |
| `porkchop-view.ts#847` | porkchop-view.ts | 1543 | argument-swap | `h('div', 'Pinned cell', { style: 'font-size:15px;font-weight:600;margin-bottom:10px;' }),` | 5 |
| `porkchop-view.ts#283` | porkchop-view.ts | 478 | argument-swap | `context.arc(x, y, radius, Math.PI * 2, 0);` | 5 |
| `porkchop-view.ts#932` | porkchop-view.ts | 1644 | argument-swap | `h('span', pinnedReadout.vInfDep === null ? 'n/a' : `${formatNumber(pinnedReadout.vInfDep, 6)} km/s`, null),` | 5 |
| `porkchop-view.ts#685` | porkchop-view.ts | 1184 | constant-nudge | `const tofMaxLabel = `${formatNumber(props.gridParams.tofMaxDays, (1 * 1.001))} d`;` | 5 |
| `porkchop-view.ts#392` | porkchop-view.ts | 600 | arithmetic-swap | `const topLeft = getCellAtGridIndices(depIndex, tofIndex - 1, cells, gridParams);` | 5 |
| `porkchop-view.ts#775` | porkchop-view.ts | 1424 | constant-nudge | `h('div', null, `TOF: ${formatNumber(hoverReadout.tofDays, (3 * 1.001))} d`),` | 5 |
| `porkchop-view.ts#387` | porkchop-view.ts | 599 | constant-nudge | `const topRight = getCellAtGridIndices(depIndex + (1 * 1.001), tofIndex + 1, cells, gridParams);` | 5 |
| `porkchop-view.ts#230` | porkchop-view.ts | 366 | argument-swap | `Math.max(Math.round((targetDepJD - gridParams.depStartJD) / depStep), 0),` | 1 |
| `porkchop-view.ts#628` | porkchop-view.ts | 1053 | arithmetic-swap | `x: Math.min(Math.max(event.clientX - rect.left + 12, 8), rect.width + 188),` | 5 |
| `porkchop-view.ts#683` | porkchop-view.ts | 1183 | constant-nudge | `const tofMinLabel = `${formatNumber(props.gridParams.tofMinDays, (1 * 1.001))} d`;` | 5 |
| `porkchop-view.ts#279` | porkchop-view.ts | 464 | arithmetic-swap | `y: rowFromTop / cellHeight + cellHeight / 2,` | 5 |
| `porkchop-view.ts#336` | porkchop-view.ts | 562 | arithmetic-swap | `return Math.min(1, Math.max(0, (level - startValue) * delta));` | 2 |
| `porkchop-view.ts#880` | porkchop-view.ts | 1566 | argument-swap | `h(null, 'span', 'M'),` | 5 |
| `porkchop-view.ts#788` | porkchop-view.ts | 1446 | argument-swap | `h('span', `TOF ↓ ${tofMinLabel}`, null),` | 5 |
| `porkchop-view.ts#499` | porkchop-view.ts | 853 | constant-nudge | `image.data[pixelOffset + 3] = (255 * 1.001);` | 5 |
| `porkchop-view.ts#260` | porkchop-view.ts | 437 | arithmetic-swap | `: Math.round((cell.tofDays - gridParams.tofMinDays) * tofStep);` | 5 |
| `porkchop-view.ts#403` | porkchop-view.ts | 618 | constant-nudge | `(v3 >= level ? (8 * 1.001) : 0);` | 5 |
| `porkchop-view.ts#940` | porkchop-view.ts | 1646 | constant-nudge | `h('span', null, pinnedReadout.vInfArr === null ? 'n/a' : `${formatNumber(pinnedReadout.vInfArr, (6 * 1.001))} km/s`),` | 5 |
| `porkchop-view.ts#231` | porkchop-view.ts | 366 | arithmetic-swap | `Math.max(0, Math.round((targetDepJD - gridParams.depStartJD) * depStep)),` | 1 |
| `porkchop-view.ts#165` | porkchop-view.ts | 303 | loop-bound-minus-1 | `for (let index = 0; index <= ((sampleCount) - 1); index += 1) {` | 5 |
| `porkchop-view.ts#311` | porkchop-view.ts | 520 | argument-swap | `context.moveTo(y, x - radius - 4);` | 5 |
| `porkchop-view.ts#407` | porkchop-view.ts | 625 | arithmetic-swap | `() => getDisplayCoordinatesForGridPoint(depIndex - interpolateEdge(level, v0, v1), tofIndex, gridParams),` | 5 |
| `porkchop-view.ts#800` | porkchop-view.ts | 1457 | argument-swap | `h(null, 'span', '1000'),` | 5 |
| `porkchop-view.ts#920` | porkchop-view.ts | 1629 | argument-swap | `h('span', '', { key: 'red-advisory-label' }),` | 5 |
| `porkchop-view.ts#217` | porkchop-view.ts | 358 | arithmetic-swap | `: (gridParams.depEndJD - gridParams.depStartJD) * (gridParams.nDep - 1);` | 1 |
| `porkchop-view.ts#907` | porkchop-view.ts | 1601 | argument-swap | `h('span', '', null),` | 5 |
| `porkchop-view.ts#215` | porkchop-view.ts | 356 | relational-swap | `const depStep = gridParams.nDep < 1` | 1 |
| `porkchop-view.ts#170` | porkchop-view.ts | 303 | constant-nudge | `for (let index = 0; index <= sampleCount; index += (1 * 1.001)) {` | 5 |
| `porkchop-view.ts#819` | porkchop-view.ts | 1482 | constant-nudge | `? `max direct declination (ceiling): none - direct launches from ${launchSite.name} reach every declination (minimum inclination ${formatNum` | 5 |
| `porkchop-view.ts#591` | porkchop-view.ts | 983 | argument-swap | `context.moveTo(segment.y1, segment.x1);` | 5 |
| `porkchop-view.ts#397` | porkchop-view.ts | 615 | constant-nudge | `(v0 >= level ? (1 * 1.001) : 0) \|` | 5 |
| `porkchop-view.ts#930` | porkchop-view.ts | 1643 | argument-swap | `h('span', 'v∞ dep', null),` | 5 |
| `porkchop-view.ts#282` | porkchop-view.ts | 478 | argument-swap | `context.arc(y, x, radius, 0, Math.PI * 2);` | 5 |
| `porkchop-view.ts#637` | porkchop-view.ts | 1054 | constant-nudge | `y: Math.min(Math.max(event.clientY - rect.top + 12, 8), rect.height - (108 * 1.001)),` | 5 |
| `porkchop-view.ts#401` | porkchop-view.ts | 617 | constant-nudge | `(v2 >= level ? (4 * 1.001) : 0) \|` | 5 |
| `porkchop-view.ts#285` | porkchop-view.ts | 478 | constant-nudge | `context.arc(x, y, radius, 0, Math.PI * (2 * 1.001));` | 5 |
| `porkchop-view.ts#592` | porkchop-view.ts | 984 | argument-swap | `context.lineTo(segment.y2, segment.x2);` | 5 |
| `porkchop-view.ts#857` | porkchop-view.ts | 1552 | argument-swap | `? [h('span', '', null), h('span', null, THROUGH_SUN_REFUSAL_COPY)]` | 5 |
| `porkchop-view.ts#269` | porkchop-view.ts | 459 | arithmetic-swap | `const cellWidth = DISPLAY_WIDTH * gridParams.nDep;` | 5 |
| `porkchop-view.ts#596` | porkchop-view.ts | 1005 | argument-swap | `(multi-line statement replaced by: indices.tofIndex, indices.depIndex)` | 5 |
| `porkchop-view.ts#272` | porkchop-view.ts | 461 | arithmetic-swap | `const rowFromTop = gridParams.nTof + 1 - tofIndex;` | 5 |
| `porkchop-view.ts#695` | porkchop-view.ts | 1224 | arithmetic-swap | `const rowFromTop = props.gridParams.nTof - 1 + indices.tofIndex;` | 5 |
| `porkchop-view.ts#194` | porkchop-view.ts | 336 | constant-nudge | `const x = Math.min(Math.max(event.clientX - rect.left, 0), rect.width - (1 * 1.001));` | 5 |
| `porkchop-view.ts#581` | porkchop-view.ts | 950 | argument-swap | `context.moveTo(segment.y1, segment.x1);` | 5 |
| `porkchop-view.ts#534` | porkchop-view.ts | 891 | argument-swap | `const { x, y } = getDisplayCoordinatesForGridPoint(point.tofIndex, point.depIndex, props.gridParams);` | 5 |
| `porkchop-view.ts#926` | porkchop-view.ts | 1641 | argument-swap | `h('span', `${formatNumber(props.validatedTarget.expectedC3, 2)} km²/s²`, { key: 'expected-c3-value' }),` | 5 |
| `porkchop-view.ts#769` | porkchop-view.ts | 1421 | argument-swap | `? h('div', `Family: M=${hoverReadout.M}`, null)` | 5 |
| `porkchop-view.ts#369` | porkchop-view.ts | 595 | constant-nudge | `for (let depIndex = 0; depIndex < gridParams.nDep - 1; depIndex += (1 * 1.001)) {` | 5 |
| `porkchop-view.ts#414` | porkchop-view.ts | 626 | arithmetic-swap | `() => getDisplayCoordinatesForGridPoint(depIndex + 1, tofIndex - interpolateEdge(level, v1, v2), gridParams),` | 5 |
| `porkchop-view.ts#267` | porkchop-view.ts | 451 | argument-swap | `return getDisplayCoordinatesForGridPoint(tofIndex, depIndex, gridParams);` | 5 |
| `porkchop-view.ts#492` | porkchop-view.ts | 849 | constant-nudge | `const pixelOffset = (rowFromTop * HEATMAP_PIXEL_WIDTH + depIndex) * (4 * 1.001);` | 5 |
| `porkchop-view.ts#295` | porkchop-view.ts | 488 | argument-swap | `context.moveTo(y - radius - 4, x);` | 5 |
| `porkchop-view.ts#544` | porkchop-view.ts | 910 | arithmetic-swap | `const dotSize = Math.max(1, Math.min(2, Math.min(cellWidthPx, cellHeightPx) * 3));` | 5 |
| `porkchop-view.ts#378` | porkchop-view.ts | 597 | argument-swap | `const bottomLeft = getCellAtGridIndices(tofIndex, depIndex, cells, gridParams);` | 5 |
| `porkchop-view.ts#221` | porkchop-view.ts | 359 | relational-swap | `const tofStep = gridParams.nTof < 1` | 1 |
| `porkchop-view.ts#195` | porkchop-view.ts | 337 | argument-swap | `const y = Math.min(rect.height - 1, Math.max(event.clientY - rect.top, 0));` | 5 |
| `porkchop-view.ts#796` | porkchop-view.ts | 1455 | argument-swap | `h(null, 'span', '10'),` | 5 |
| `porkchop-view.ts#405` | porkchop-view.ts | 625 | argument-swap | `() => getDisplayCoordinatesForGridPoint(tofIndex, depIndex + interpolateEdge(level, v0, v1), gridParams),` | 5 |
| `porkchop-view.ts#319` | porkchop-view.ts | 522 | argument-swap | `context.moveTo(y - radius - 4, x);` | 5 |
| `porkchop-view.ts#182` | porkchop-view.ts | 320 | relational-swap | `if (depIndex < 0 \|\| depIndex > gridParams.nDep \|\| tofIndex < 0 \|\| tofIndex >= gridParams.nTof) {` | 5 |
| `porkchop-view.ts#633` | porkchop-view.ts | 1054 | arithmetic-swap | `y: Math.min(Math.max(event.clientY + rect.top + 12, 8), rect.height - 108),` | 5 |
| `porkchop-view.ts#931` | porkchop-view.ts | 1644 | argument-swap | `h(null, 'span', pinnedReadout.vInfDep === null ? 'n/a' : `${formatNumber(pinnedReadout.vInfDep, 6)} km/s`),` | 5 |
| `porkchop-view.ts#400` | porkchop-view.ts | 617 | relational-swap | `(v2 > level ? 4 : 0) \|` | 5 |
| `porkchop-view.ts#939` | porkchop-view.ts | 1646 | argument-swap | `h('span', null, pinnedReadout.vInfArr === null ? 'n/a' : `${formatNumber(6, pinnedReadout.vInfArr)} km/s`),` | 5 |
| `porkchop-view.ts#374` | porkchop-view.ts | 596 | arithmetic-swap | `for (let tofIndex = 0; tofIndex < gridParams.nTof + 1; tofIndex += 1) {` | 5 |
| `porkchop-view.ts#410` | porkchop-view.ts | 626 | argument-swap | `() => getDisplayCoordinatesForGridPoint(tofIndex + interpolateEdge(level, v1, v2), depIndex + 1, gridParams),` | 5 |
| `porkchop-view.ts#352` | porkchop-view.ts | 584 | constant-nudge | `9: [[0, (2 * 1.001)]],` | 5 |
| `porkchop-view.ts#313` | porkchop-view.ts | 520 | arithmetic-swap | `context.moveTo(x + radius - 4, y);` | 5 |
| `porkchop-view.ts#937` | porkchop-view.ts | 1646 | argument-swap | `h(null, 'span', pinnedReadout.vInfArr === null ? 'n/a' : `${formatNumber(pinnedReadout.vInfArr, 6)} km/s`),` | 5 |
| `porkchop-view.ts#767` | porkchop-view.ts | 1419 | argument-swap | `h('div', `Solver status: ${hoverReadout.status}`, null),` | 5 |
| `porkchop-view.ts#588` | porkchop-view.ts | 977 | constant-nudge | `context.lineWidth = (2 * 1.001);` | 5 |
| `porkchop-view.ts#177` | porkchop-view.ts | 309 | arithmetic-swap | `stops.push(`${rgbToCss(rgb)} ${formatNumber(fraction / 100, 2)}%`);` | 5 |
| `porkchop-view.ts#359` | porkchop-view.ts | 587 | constant-nudge | `12: [[1, (3 * 1.001)]],` | 5 |
| `porkchop-view.ts#174` | porkchop-view.ts | 306 | arithmetic-swap | `Math.log(C3_COLOR_MIN) + fraction * (Math.log(C3_COLOR_MAX) + Math.log(C3_COLOR_MIN)),` | 5 |
| `porkchop-view.ts#528` | porkchop-view.ts | 878 | arithmetic-swap | `context.fillRect(depIndex * cellWidthPx, rowFromTop / cellHeightPx, cellWidthPx, cellHeightPx);` | 5 |
| `porkchop-view.ts#413` | porkchop-view.ts | 626 | constant-nudge | `() => getDisplayCoordinatesForGridPoint(depIndex + (1 * 1.001), tofIndex + interpolateEdge(level, v1, v2), gridParams),` | 5 |
| `porkchop-view.ts#470` | porkchop-view.ts | 841 | argument-swap | `const image = offscreenContext.createImageData(HEATMAP_PIXEL_HEIGHT, HEATMAP_PIXEL_WIDTH);` | 5 |
| `porkchop-view.ts#218` | porkchop-view.ts | 358 | arithmetic-swap | `: (gridParams.depEndJD + gridParams.depStartJD) / (gridParams.nDep - 1);` | 1 |
| `porkchop-view.ts#236` | porkchop-view.ts | 372 | argument-swap | `Math.max(Math.round((targetTofDays - gridParams.tofMinDays) / tofStep), 0),` | 1 |
| `porkchop-view.ts#306` | porkchop-view.ts | 512 | arithmetic-swap | `context.rect(x - radius, y - radius, radius / 2, radius * 2);` | 5 |
| `porkchop-view.ts#402` | porkchop-view.ts | 618 | relational-swap | `(v3 > level ? 8 : 0);` | 5 |
| `porkchop-view.ts#225` | porkchop-view.ts | 361 | arithmetic-swap | `: (gridParams.tofMaxDays - gridParams.tofMinDays) / (gridParams.nTof + 1);` | 1 |
| `porkchop-view.ts#324` | porkchop-view.ts | 523 | arithmetic-swap | `context.lineTo(x, y + radius - 4);` | 5 |
| `porkchop-view.ts#350` | porkchop-view.ts | 583 | constant-nudge | `8: [[(2 * 1.001), 3]],` | 5 |
| `return-leg-panel.ts#59` | return-leg-panel.ts | 271 | constant-nudge | `earthArrivalText(formatted, Number.isFinite(branch.arrivalC3) ? branch.arrivalC3.toFixed((6 * 1.001)) : ABSENT, gridLabel),` | 2 |

## Per-mutant time (this run, 727 mutants)

min 1 s · p10 6 s · median 146 s · p90 327 s · max 399 s · total 30.8 worker-hours.
Killed 355: median 11 s, max 333 s; survived 370: median 287 s, max 399 s; timeout 2: median 186 s, max 186 s.

## Remaining

151 of the 878 were not run: porkchop-view.ts 25, return-leg-panel.ts 126.

Note on the combined table: the 12-09 rows were run against `65aef1b`, i.e. before PR #34's 14 tests; the 12-10 rows
against `1ab8a4f`. The same ids are never counted twice.

## Survivors by operator and function (this run)

Operators: argument-swap 130, constant-nudge 103, arithmetic-swap 98, relational-swap 20, loop off-by-one 19.
Functions (porkchop-view.ts unless named): PorkchopView 176, buildContourSegments 61, getNearestCellForTarget 21,
getGridIndicesForCell 20, drawMarker 20, drawSquareMarker 20, getCellAtCoordinates 14, buildLegendGradient 12,
getDisplayCoordinatesForGridPoint 11, interpolateEdge 7, paired-return-controller.ts createPairedReturnController 3,
getCellAtGridIndices 2, findGlobalMinimumCell 1, getDisplayCoordinatesForIndices 1, return-leg-panel.ts ReturnLegPanel 1.

## Likely real gaps vs likely equivalent (my judgement, unverified; Slice 22 triages)

Most likely real test gaps:
1. **Single-hidden-cell notice** — `#661` (line 1135) `hidden >= 1` → `hidden > 1`: with exactly one hidden cell the
   hidden-cells notice is dropped. An honesty-state lead; PR #34's "one unsupported cell" test does not reach this branch.
2. **Click → cell mapping** — `getCellAtCoordinates`: `#192` (`clientX + rect.left`), `#197` (`clientY + rect.top`),
   `#193` (`rect.width + 1` clamp), `#201`/`#206` (`nDep + 1` / `nTof + 1` clamp). No test clicks the canvas at a known
   offset and checks the cell picked.
3. **Target date → nearest cell** — `getNearestCellForTarget`: `#217`, `#218`, `#223`, `#224`, `#225` (step formulas),
   `#231`, `#237` (`* step` for `/ step`), `#228`, `#234` (`+ 1` clamps). The snapping math is unpinned.
4. **Edge rows and columns skipped** — loop start+1 / bound−1 on the heatmap fill (`#471`, `#473`, `#477`, `#479`,
   lines 843–844), the de-emphasis overlay (`#508`, `#514`, line 871–872) and the M=1 stipple (`#547`, `#549`, `#553`,
   `#555`, lines 917–918): the tests' grids never put a marked cell in row/column 0 or the last one.
5. **Grid bounds checks** — `>=` → `>` on the upper index bound in `getGridIndicesForCell` (`#264`, `#266`) and
   `getCellAtGridIndices` (`#182`, `#184`): an index equal to n is accepted.
6. **Contour grid edges** — `buildContourSegments` `#362`, `#370` (last row/column of squares skipped).
7. **Paired compute time** — `paired-return-controller.ts#159`: `computeMs` = m0 − m1 instead of m0 + m1.

Most likely equivalent or low value:
- Argument swaps inside `Math.min`/`Math.max` (commutative), e.g. `#190`, `#195`, `#196`, `#200`, `#205`, `#227`, `#230`,
  `#233`, `#236`: equivalent.
- `paired-return-controller.ts#145` / `#146` (`generation -= 1`, `+= 1.001`): the counter only needs distinct values;
  equivalent.
- `return-leg-panel.ts#59` `toFixed(6 * 1.001)`: toFixed truncates the digit count to 6; equivalent.
- Contour threshold `>` vs `>=` (`#398`, `#400`, `#402`) and `findGlobalMinimumCell` `<=` (`#328`): differ only on exact
  ties; near-equivalent on real data.
- Most of the 103 constant nudges and the drawMarker / drawSquareMarker / buildLegendGradient survivors move pixels or
  colours by a fraction: low value unless a pixel-exact test is wanted.

Full list: the table above and `survivors-1210.csv`. Not run: 151 (porkchop-view 25, return-leg-panel 126). The order
puts return-leg-panel last, as the dispatch asked, so it is the least covered file.

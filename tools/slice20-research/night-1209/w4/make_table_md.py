#!/usr/bin/env python
"""Render comparison_table.csv as comparison_table.md (the readable per-body table). No computation beyond formatting."""
import csv
rows = sorted(csv.DictReader(open('comparison_table.csv')), key=lambda r: r['des'])
def f(x, fmt='{:.6f}'):
    return '' if x in (None, '') else fmt.format(float(x))
lines = ['# W4 comparison table (filter ON = the panel default; Aster = production kernel + selectPairedReturn, mine = lamberthub Izzo + own rule and selection)', '',
         'Cell is (departure index, TOF index) on the 200 x 100 paired-return grid; "=" means both sides picked the same cell. Filter-off agreement and the full numeric columns are in comparison_table.csv.', '',
         '| body | filter-on Aster kind | cell (dep,tof) | M / branch | asteroid-dep v-inf km/s | Earth-arr v-inf km/s | arr C3 km2/s2 | abs diff (v-inf dep, v-inf E, C3) | filter-off agree | Earth-span / hidden / through-Sun (Aster; DIFFERS if mine differs) |',
         '|---|---|---|---|---|---|---|---|---|---|']
for r in rows:
    if r['on_asterKind'] == 'selected':
        cell = r['on_asterCell'] + (' =' if r['on_asterCell'] == r['on_mineCell'] else ' != ' + r['on_mineCell']); mb = f"{r['on_asterM']} / {r['on_asterBranch']}"
        vd = f(r['on_asterVdep']); ve = f(r['on_asterVE']); c3 = f(r['on_asterC3'], '{:.4f}')
        df = f"{float(r['on_dVdep']):.1e}, {float(r['on_dVE']):.1e}, {float(r['on_dC3']):.1e}"
    else:
        cell = mb = vd = ve = c3 = df = '-'
    cnt = f"{r['asterEarthSpanCells']} / {r['asterHiddenCells']} / {r['asterRefusedThroughSun']}" + ('' if r['countsAgree'] == 'True' else ' DIFFERS')
    lines.append(f"| {r['des']} | {r['on_asterKind']} | {cell} | {mb} | {vd} | {ve} | {c3} | {df} | {r['off_agree']} | {cnt} |")
open('comparison_table.md', 'w', encoding='utf8').write('\n'.join(lines) + '\n')
print(len(lines))

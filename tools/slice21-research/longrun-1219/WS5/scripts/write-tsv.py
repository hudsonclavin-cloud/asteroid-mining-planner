# WS5: timing.tsv from timing.json (median and worst of 5 runs per config).
import json, statistics, sys
t = json.load(open(sys.argv[1])); out = sys.argv[2]
rows = [['span', 'mode', 'nDep', 'nTof', 'cells_per_family', 'dep_step_days', 'wall_ms_runs', 'wall_ms_median', 'wall_ms_worst', 'm0_compute_ms_median', 'm0_compute_ms_worst', 'm1_compute_ms_median', 'm1_compute_ms_worst', 'm0_ok_cells', 'm1_ok_cells', 'wall_vs_today_default_median']]
base = None
for c in t['configs']:
    if c['cfg']['mode'] == 'default-cells' and c['cfg']['endUtc'] == '2040-01-01':
        base = statistics.median(r['wallMs'] for r in c['runs'])
for c in t['configs']:
    cfg, runs = c['cfg'], c['runs']
    w = [r['wallMs'] for r in runs]; m0 = [r['m0ComputeMs'] for r in runs]; m1 = [r['m1ComputeMs'] for r in runs]
    rows.append([cfg['label'].split(' | ')[0], cfg['mode'], cfg['nDep'], cfg['nTof'], runs[0]['cells'], f"{runs[0]['depStepDays']:.3f}", ' '.join(f'{x:.0f}' for x in w),
                 f'{statistics.median(w):.0f}', f'{max(w):.0f}', f'{statistics.median(m0):.0f}', f'{max(m0):.0f}', f'{statistics.median(m1):.0f}', f'{max(m1):.0f}',
                 runs[0]['m0Ok'], runs[0]['m1Ok'], f'{statistics.median(w)/base:.2f}'])
c = t['cold']
rows.append(['14 y (today), cold first compute after page load', 'default-cells', 200, 100, c['cells'], f"{c['depStepDays']:.3f}", f"{c['wallMs']:.0f}", f"{c['wallMs']:.0f}", f"{c['wallMs']:.0f}", c['m0ComputeMs'], c['m0ComputeMs'], c['m1ComputeMs'], c['m1ComputeMs'], c['m0Ok'], c['m1Ok'], ''])
r = t['todayFixtureCheck']['runs']; w = [x['wallMs'] for x in r]
rows.append(["14 y (today), today's 2026-2040 fixture (check)", 'default-cells', 200, 100, r[0]['cells'], f"{r[0]['depStepDays']:.3f}", ' '.join(f'{x:.0f}' for x in w), f'{statistics.median(w):.0f}', f'{max(w):.0f}',
             f"{statistics.median(x['m0ComputeMs'] for x in r):.0f}", f"{max(x['m0ComputeMs'] for x in r):.0f}", f"{statistics.median(x['m1ComputeMs'] for x in r):.0f}", f"{max(x['m1ComputeMs'] for x in r):.0f}", r[0]['m0Ok'], r[0]['m1Ok'], f'{statistics.median(w)/base:.2f}'])
open(out, 'w').write('\n'.join('\t'.join(str(x) for x in row) for row in rows) + '\n')
print(json.dumps({'browser': t['browserVersion'], 'page': t['page'], 'started': t['startedUtc'], 'ended': t.get('endedUtc')}))

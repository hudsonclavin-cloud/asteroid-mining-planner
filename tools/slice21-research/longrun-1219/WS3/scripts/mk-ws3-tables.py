# Join the WS3 UI-R2 outputs into the delivered tables.
import json, sys, csv, io
S = sys.argv[1]; OUT = sys.argv[2]
summ = [l.rstrip('\n').split('\t') for l in open(f'{S}/out/sampling.tsv')]
bt = {}
for l in list(open(f'{S}/out/buildtime.tsv'))[1:]:
    r = l.rstrip('\n').split('\t'); bt[(r[0], r[1])] = (r[4], r[3])
H = summ[0] + ['build_us_median_of_5_this_machine', 'vertices_built_in_bench']
rows = ['\t'.join(H)]
for r in summ[1:]:
    b = bt.get((r[0], r[1]), ('', '')); rows.append('\t'.join(r + list(b)))
# hyperbolic rows: no recon states (no line is drawn today), so no px columns
for l in list(open(f'{S}/out/hyperbolic.tsv'))[1:]:
    h = l.rstrip('\n').split('\t'); d = dict(zip(open(f'{S}/out/hyperbolic.tsv').readline().rstrip('\n').split('\t'), h))
    if float(d['cut_at_r_au']) != 50.0: continue
    rule = d['rule'].split(' ')[0]
    rec = {k: '' for k in H}; rec.update({'rule': rule + ' (true-anomaly bisection, cut at r <= 50 AU)', 'body': '2015 D1', 'why': 'hyperbolic (e=1.0035): no line drawn today (keplerian.ts:61-62, slice9-runtime-asteroids.ts:80-90)', 'a_AU': '-8.390', 'e': f"{float(d['e']):.4f}",
               'vertices_min': d['vertices'], 'vertices_max': d['vertices'], 'worst_sag_km': f"{float(d['worst_sag_km']):.0f}", 'meets_1px_all_20_states_float64': 'n/a (no recon states)', 'meets_1px_all_20_states_float32_anchor_relative': 'n/a (no recon states)'})
    rows.append('\t'.join(rec[k] for k in H))
open(f'{OUT}/sampling.tsv', 'w', newline='\n').write('\n'.join(rows) + '\n')
# per-state table
st = json.load(open(f'{S}/out/sampling.json'))
K = ['rule', 'body', 'why', 'day', 'zoom', 'camKm', 'nuDegUsed', 'vertices', 'worstKm', 'worstNuDeg', 'worstPxInView', 'bodyToLineKm', 'bodyToLinePx', 'bodyToLineF32Px', 'bodyToLineAnchorF32Px', 'reconWorstSagKm', 'reconDotToPolyKm']
fmt = lambda v: f'{v:.6g}' if isinstance(v, float) else str(v)
open(f'{OUT}/sampling-states.tsv', 'w', newline='\n').write('\n'.join(['\t'.join(K)] + ['\t'.join(fmt(x[k]) for k in K) for x in st]) + '\n')
# frame time
fb = json.load(open(f'{S}/out/lines-bench.json'))
FH = ['label', 'rule', 'orbits_drawn', 'points_per_orbit', 'vertices_drawn', 'raf_frame_ms_p50_run1', 'raf_frame_ms_p95_run1', 'raf_frame_ms_p50_run2', 'raf_frame_ms_p95_run2']
agg = {}
for r in fb['rows']: agg.setdefault((r['rule'], r['nOrbits'], r['nPoints'], r['vertices']), []).append(r)
fl = ['\t'.join(FH)]
for (rule, n, pts, v), rs in agg.items():
    fl.append('\t'.join(['SOFTWARE-RENDERED (SwiftShader), 1440x900, three r128 LineSegments', rule, str(n), str(pts), str(v)] + [f"{x:.1f}" for r in rs for x in (r['rafFrameMsP50'], r['rafFrameMsP95'])]))
open(f'{OUT}/frame-time.tsv', 'w', newline='\n').write('\n'.join(fl) + '\n')
print('ok', len(rows), len(st))

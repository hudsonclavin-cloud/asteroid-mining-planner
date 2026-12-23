# WS3 step 4: analytic worst chord sag of an even-in-true-anomaly polygon on an ellipse (independent of the recon's
# numerical search: closed form, Python, no golden-section).
# Exact identity: for the chord between true anomalies nu_m - D/2 and nu_m + D/2 of r = p/(1+e cos nu),
#   1/r_conic(nu) - 1/r_chordline(nu) = (1/p) * (1 - cos(nu - nu_m)/cos(D/2))      (independent of e)
# so the perpendicular distance from the conic point at nu to the chord line is
#   h(nu) = (d/p) * r(nu) * (cos(nu - nu_m)/cos(D/2) - 1),   d = r0 r1 sin D / |P1 - P0|  (chord line's distance from the Sun)
# With a vertex at nu = 0 and N even, a vertex sits at aphelion and the worst chord is either neighbour of it.
# Its maximum is at nu_m to within a factor (1 + O(kappa^2 D^2)), kappa = r'/r at nu_m; we take the maximum of h on a
# fine grid as well, to show the midpoint value is the maximum to the printed digits.
import json, math, sys
bodies = json.load(open(sys.argv[1])); summ = json.load(open(sys.argv[2]))['bodies']
out = []
for bid, name in [('asteroid-101955', 'Bennu'), ('asteroid-3200', 'Phaethon'), ('asteroid-1P', '1P/Halley')]:
    b = bodies[bid]; a = b['elements']['aM'] / 1000.0; e = b['elements']['e']; N = summ[bid]['segments']
    p = a * (1 - e * e); r = lambda nu: p / (1 + e * math.cos(nu)); D = 2 * math.pi / N
    best = None
    for k in range(N):  # every chord, closed form at its midpoint
        n0, n1 = k * D, (k + 1) * D; r0, r1 = r(n0), r(n1)
        chord = math.sqrt(r0 * r0 + r1 * r1 - 2 * r0 * r1 * math.cos(D)); d = r0 * r1 * math.sin(D) / chord
        nm = (n0 + n1) / 2; h_mid = (d / p) * r(nm) * (1 / math.cos(D / 2) - 1)
        if best is None or h_mid > best[0]: best = (h_mid, k, d, nm)
    h_mid, k, d, nm = best
    # same closed form, maximised over the chord on a 20001-point grid
    h_grid = max((d / p) * r(nm + u) * (math.cos(u) / math.cos(D / 2) - 1) for u in [(-D / 2) + D * j / 20000 for j in range(20001)])
    lead = a * (1 + e) * math.pi ** 2 / (2 * N * N * (1 - e))
    recon = summ[bid]['worstSagKm']
    out.append(dict(body=name, a_km=a, e=e, N=N, worst_chord=k, worst_chord_mid_deg=math.degrees(nm), d_over_r_mid=d / r(nm),
                    analytic_mid_km=h_mid, analytic_max_km=h_grid, leading_order_km=lead, recon_km=recon,
                    diff_pct=100 * (h_grid - recon) / recon, leading_order_diff_pct=100 * (lead - recon) / recon))
hdr = list(out[0].keys()); print('\t'.join(hdr))
for o in out: print('\t'.join(f'{o[h]:.6g}' if isinstance(o[h], float) else str(o[h]) for h in hdr))

# WS3 UI-R2 hyperbolic row: 2015 D1 (e = 1.0035, the catalog's one e >= 1 body). Today it gets no line: the elliptic
# propagator and sampleOrbitEllipse reject e >= 1 (keplerian.ts:61-62) and the runtime filters it out
# (slice9-runtime-asteroids.ts:80-90). The chord-sag identity used in rederive.py holds for any conic with p > 0, so the
# adaptive rule carries over; the line must be cut at a finite radius. Bisection here is in true anomaly.
import json, math, sys
cat = json.load(open(sys.argv[1]))['asteroids']['asteroid-2015 D1']
a = cat['elements']['aKm']; e = cat['elements']['e']; p = a * (1 - e * e); q = a * (1 - e)
AU = 149597870.7; r_now = math.sqrt(sum(x * x for x in cat['anchor']['positionKm']))
r = lambda nu: p / (1 + e * math.cos(nu))
def sag(n0, n1):
    D = n1 - n0; r0, r1 = r(n0), r(n1); ch = math.sqrt(r0 * r0 + r1 * r1 - 2 * r0 * r1 * math.cos(D)); d = r0 * r1 * math.sin(D) / ch
    return (d / p) * r((n0 + n1) / 2) * (1 / math.cos(D / 2) - 1)
rows = []
for rmax_au in [r_now / AU, 50.0]:
    nu_lim = math.acos((p / (rmax_au * AU) - 1) / e)
    for T in [1000, 100, 30]:
        v = [-nu_lim]
        def rec(n0, n1, dpt):
            if dpt < 40 and sag(n0, n1) > T: m = (n0 + n1) / 2; rec(n0, m, dpt + 1); rec(m, n1, dpt + 1)
            else: v.append(n1)
        for k in range(16): rec(-nu_lim + 2 * nu_lim * k / 16, -nu_lim + 2 * nu_lim * (k + 1) / 16, 0)
        worst = max(sag(v[i], v[i + 1]) for i in range(len(v) - 1))
        rows.append(dict(body='2015 D1 (hyperbolic)', e=e, q_au=q / AU, cut_at_r_au=rmax_au, nu_limit_deg=math.degrees(nu_lim), nu_asymptote_deg=math.degrees(math.acos(-1 / e)),
                         rule=f'adaptive-km-{T} (bisect in true anomaly)', vertices=len(v), worst_sag_km=worst))
hdr = list(rows[0].keys()); print('\t'.join(hdr))
for o in rows: print('\t'.join(f'{o[h]:.6g}' if isinstance(o[h], float) else str(o[h]) for h in hdr))

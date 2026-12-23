# WS3 UI-R2: where E-N+body fails. Synthetic states with the body exactly on an apsis (worst case: a grid vertex there,
# so both neighbouring chords are full length), default focus camera depth D, same view model as sampling.mjs.
# Prediction: deviation at the window edge ~ halfW * L / (2 R) <= 1 px needs L <= R/360 (independent of D), i.e.
# N >= 720 pi / sqrt(1 - e^2) for even-in-E sampling at an apsis.
import json, math, sys
bodies = json.load(open(sys.argv[1])); cat = json.load(open(sys.argv[2]))['asteroids']
TAN = math.tan(math.radians(22.5))
def worst_px(a, e, N, nuB, D):
    p = a * (1 - e * e); r = lambda nu: p / (1 + e * math.cos(nu)); P = lambda nu: (r(nu) * math.cos(nu), r(nu) * math.sin(nu))
    E2nu = lambda E: 2 * math.atan2(math.sqrt(1 + e) * math.sin(E / 2), math.sqrt(1 - e) * math.cos(E / 2))
    Eb = 2 * math.atan2(math.sqrt(1 - e) * math.sin(nuB / 2), math.sqrt(1 + e) * math.cos(nuB / 2))
    halfW = D * TAN * 1440 / 900; kpp = 2 * D * TAN / 900; b = P(nuB); worst = 0
    for side in (-1, 1):
        n0, n1 = nuB, E2nu(Eb + side * 2 * math.pi / N)
        if side < 0 and n1 > n0: n1 -= 2 * math.pi
        if side > 0 and n1 < n0: n1 += 2 * math.pi
        p0, p1 = P(n0), P(n1); dx, dy = p1[0] - p0[0], p1[1] - p0[1]; L = math.hypot(dx, dy)
        span = min(abs(n1 - n0), 2 * halfW / r(nuB)) * (1 if n1 > n0 else -1)  # sample only the arc inside the window
        for j in range(1, 4001):
            nu = n0 + span * j / 4000; q = P(nu)
            if math.hypot(q[0] - b[0], q[1] - b[1]) > halfW: break
            worst = max(worst, abs((q[0] - p0[0]) * dy - (q[1] - p0[1]) * dx) / L / kpp)
    return worst
print('body\te\tapsis\tN\tworst_px_default_focus_D_5.2km\tpredicted_N_min')
for bid in ['asteroid-101955', 'asteroid-3200', 'asteroid-1P', 'asteroid-2024 G8', 'asteroid-2017 UR52']:
    b = bodies[bid]; a = b['elements']['aM'] / 1000; e = b['elements']['e']
    for nuB, name in [(0.0, 'perihelion'), (math.pi, 'aphelion')]:
        for N in (4096, 8192, 16384, 32768):
            print(f"{b['designation']}\t{e:.4f}\t{name}\t{N}\t{worst_px(a, e, N, nuB, 5.2):.3g}\t{720 * math.pi / math.sqrt(1 - e * e):.0f}")
es = [v['elements']['e'] for v in cat.values() if v['elements']['e'] is not None]
print('catalog bodies', len(es), 'with 0.961 < e < 1:', sum(1 for x in es if 0.961 < x < 1), '| e >= 1:', sum(1 for x in es if x >= 1))

"""Numbers of the porkchop sweep, from results/parts. Standard library only.   python3 summarize.py > results/SUMMARY.txt"""
import csv, glob, gzip, io, json, os
here = os.path.dirname(os.path.abspath(__file__)); rows = []; hist = None
for f in sorted(glob.glob(os.path.join(here, 'results', 'parts', '*.json.gz'))):
    j = json.load(gzip.open(f)); rows += list(csv.DictReader(io.StringIO(j['table']), delimiter='\t')); hist = j['hist'] if hist is None else [a + b for a, b in zip(hist, j['hist'])]
n = lambda r, k: float(r[k]) if r[k] != '' else None
def q(x):
    x = sorted(x); at = lambda p: x[min(len(x) - 1, int(p * len(x)))]
    return f'n {len(x)}, median {at(.5):.3g}, 90% under {at(.9):.3g}, 99% under {at(.99):.3g}, largest {x[-1]:.3g}'
D = [r for r in rows if r['state'] == 'done']; T = {t: [r for r in D if r['tier'] == t] for t in ('L0', 'L1', 'L2')}
def both(rs, a, b): return [(n(r, a), n(r, b)) for r in rs if r[a] != '' and r[b] != '']
print(f'Bodies: {len(rows)}; measured {len(D)}; without JPL data {sum(r["state"] == "failed" for r in rows)}; errors {sum(r["state"] == "sweep-error" for r in rows)}. L0 {len(T["L0"])}, L1 {len(T["L1"])}, L2 {len(T["L2"])}')
c = [n(r, 'cache_rel') for r in D if r['cache_rel'] != '']; print(f'Control 1: published best C3 reproduced within 1e-8 for {sum(x < 1e-8 for x in c)} of {len(c)}; worst {max(c):.2e}')
print(f'Control 2: {sum(int(r["b_arcs"]) for r in D)} arcs flown; bodies with a miss over 100 km: ' + ', '.join(f'{r["des"]} {n(r, "b_arc_miss_km"):.3g} km' for r in D if n(r, 'b_arc_miss_km') > 100) + ' (the checker, not the solver: see README)')
for name, rs in [('All', D), ('L1', T['L1']), ('L2', T['L2'])]:
    print(f'\n{name}'); print('  Best C3 shown against the true best, screening grid, launches to 2040:', q([abs(a - b) for a, b in both(rs, 'a_site_c3', 'a_real_c3')]))
    print('  The exact cell shown, shown against true:', q([abs(a - b) for a, b in both(rs, 'a_site_c3', 'a_site_real_c3')]))
    d = [abs(a - b) for a, b in both(rs, 'a_site_day', 'a_real_day')]; print(f'  True best launch date: within 7 d {sum(x <= 7 for x in d) / len(d):.1%}, over 30 d away {sum(x > 30 for x in d) / len(d):.1%}, over a year {sum(x > 365 for x in d) / len(d):.1%}')
    p = both(rs, 'a_site_c3', 'a_real_c3'); print(f'  C3 at or below 25: right {sum(a <= 25 and b <= 25 for a, b in p)}, shown but not true {sum(a <= 25 < b for a, b in p)}, true but not shown {sum(b <= 25 < a for a, b in p)}')
    print(f'  No supported return for the best supported cell: today {sum(r["r_today"] != "selected" for r in rs)} of {len(rs)} ({sum(r["r_today"] != "selected" for r in rs) / len(rs):.1%}); with JPL positions and Earth data to 2060 {sum(r["r_next"] != "selected" for r in rs)}')
s = both(D, 'r_today_dv', 'r_same_dv'); print('\nReturn leg, same leg with JPL positions: departure v-infinity error km/s:', q([abs(a - b) for a, b in s])); s = both(D, 'r_today_entry', 'r_same_entry'); print('  entry speed error km/s:', q([abs(a - b) for a, b in s]))
print('Grid step alone, JPL positions: best on the 7 d x 30 d grid above the best on the 1 d x 10 d grid:', q([a - b for a, b in both(D, 'a_real_c3', 'c_c3')]))
print(f'Flights under 182 d, which the screening grid leaves out: better by more than 1 for {sum(a - b > 1 for a, b in both(D, "c_c3", "c_any_c3"))} bodies; {sum(b <= 25 < a for a, b in both(D, "c_c3", "c_any_c3"))} of them come to 25 or below only that way')
print('\nCells with C3 of 50 or below (site or JPL), share within 0.1 and 1 km2/s2 of the JPL value, and share off by more than 10')
for ti, t in enumerate(('L0', 'L1', 'L2')):
    for s in (0, 1):
        h = [hist[((ti * 2 + s) * 35 + y) * 6:((ti * 2 + s) * 35 + y) * 6 + 6] for y in range(35)]; a = [sum(x[k] for x in h) for k in range(6)]; m = sum(a)
        if m: print(f'  {t} {"supported" if s else "after its encounter"}: {int(m)} cells, {sum(a[:2]) / m:.1%}, {sum(a[:3]) / m:.1%}, {a[5] / m:.1%}')
        if m and t != 'L0': print('    within 1, by arrival year: ' + ', '.join(f'{2026 + y} {sum(x[:3]) / sum(x):.0%}' for y, x in enumerate(h) if sum(x)))

"""Lists from the measured pull: stored orbits that are out of date, and bodies the integrator misses. Standard library only."""
import csv, glob, gzip, os
here = os.path.dirname(os.path.abspath(__file__)); rows = []
for f in sorted(glob.glob(os.path.join(here, 'results', 'batches', '*.tsv.gz'))): rows += list(csv.DictReader(gzip.open(f, 'rt', encoding='utf-8'), delimiter='\t'))
n = lambda r, k: float(r[k]) if r[k] != '' else -1.0
def out(name, rs, cols):
    with open(os.path.join(here, 'results', name), 'w', encoding='utf-8', newline='\n') as w: w.write('\t'.join(cols) + '\n'); [w.write('\t'.join(r[c] for c in cols) + '\n') for r in rs]
a = sorted((r for r in rows if n(r, 'stale_km') >= 1000), key=lambda r: -n(r, 'stale_km')); out('stale-orbits.tsv', a, ['des', 'class', 'tier', 'stale_km', 'solution', 'solution_date', 'target'])
b = sorted((r for r in rows if n(r, 'int20_km') >= 1000), key=lambda r: -n(r, 'int20_km')); out('misses-over-1000km.tsv', b, ['des', 'class', 'tier', 'int20_km', 'int20_jd', 'earth_km', 'earth_jd', 'jupiter_km'])
print(f'{len(rows)} bodies; stored orbit off by 1,000 km or more: {len(a)}, 100,000: {sum(n(r, "stale_km") >= 1e5 for r in a)}, 10 million: {sum(n(r, "stale_km") >= 1e7 for r in a)}; integrator misses of 1,000 km or more to 2045: {len(b)}, 100,000: {sum(n(r, "int20_km") >= 1e5 for r in b)}')

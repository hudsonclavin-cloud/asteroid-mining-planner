#!/usr/bin/env python
"""W4 extra cross-check: poliastro 0.17 core izzo (a second Izzo implementation lineage, numba) against Aster's own
per-branch output, on a seeded random sample of cells of every dumped body. Reads dump.mjs's output only.
Usage: python crosscheck_poliastro.py --dump DIR --out FILE [--per-body N]"""
import argparse, json, os, re, sys
import numpy as np
from poliastro.core import iod
import poliastro
NDEP, NTOF = 200, 100; NC = NDEP * NTOF
SLOT = {0: (0, True), 1: (1, False), 2: (1, True)}  # Aster slot -> (M, lowpath) as measured for lamberthub (same lineage)

ap = argparse.ArgumentParser(); ap.add_argument('--dump', required=True); ap.add_argument('--out', required=True); ap.add_argument('--per-body', type=int, default=400)
a = ap.parse_args()
names = json.load(open(os.path.join(a.dump, 'sample.json')))['names']
rng = np.random.default_rng(20261209)
tot = 0; worst_dep = 0.0; worst_e = 0.0; exist_dis = 0; fails = 0; worst_body = None
for n in names:
    tag = re.sub(r'[^A-Za-z0-9]+', '_', n)
    meta = json.load(open(os.path.join(a.dump, tag + '.json')))
    raw = np.fromfile(os.path.join(a.dump, tag + '.f64'), dtype='<f8'); o = 0
    def take(k):
        global o
        x = raw[o:o + k]; o += k; return x
    take(NDEP); take(NDEP); tof = take(NTOF); ast = take(NDEP * 6).reshape(NDEP, 6); take(NC); earth = take(NC * 6).reshape(NC, 6); A = take(3 * NC * 5).reshape(3, NC, 5)
    mu = float(meta['grid']['muKm3S2'])
    for c in rng.choice(NC, size=a.per_body, replace=False):
        if np.isnan(earth[c, 0]): continue
        i, j = divmod(int(c), NTOF)
        for slot, (M, lp) in SLOT.items():
            a_conv = A[slot, c, 0] == 1
            try:
                res = iod.izzo(mu, ast[i, :3], earth[c, :3], tof[j] * 86400.0, M, True, lp, 100, 1e-12)
                v1, v2 = np.asarray(res[0]), np.asarray(res[1])
                p_ok = bool(np.all(np.isfinite(v1)))
            except Exception:
                p_ok = False
            if p_ok != a_conv:
                exist_dis += 1; continue
            if p_ok:
                d1 = abs(np.linalg.norm(v1 - ast[i, 3:]) - A[slot, c, 1]); d2 = abs(np.linalg.norm(v2 - earth[c, 3:]) - A[slot, c, 2])
                tot += 1
                if d1 > worst_dep: worst_dep = float(d1); worst_body = n
                worst_e = max(worst_e, float(d2))
out = {'poliastro': poliastro.__version__, 'numpy': np.__version__, 'per_body_cells': a.per_body, 'branches_compared': tot,
       'max_abs_diff_vInfDep_kmps': worst_dep, 'max_abs_diff_vInfE_kmps': worst_e, 'existence_disagreements': exist_dis, 'worst_body': worst_body}
print(json.dumps(out, indent=1)); json.dump(out, open(a.out, 'w'), indent=1)

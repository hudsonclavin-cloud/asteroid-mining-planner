"""W4 independent side: poliastro 0.17.0 core izzo on the SAME positions Aster used (binary dumps from w4/dump.mjs).

Per return cell: M=0 (single solution) and M=1 (lowpath True and False = both branches), prograde=True in the
same ICRF-equatorial frame Aster uses. Asteroid-departure |v_inf| = |v1 - v_asteroid|. Per body: the minimum at
M=0, at M=1, whether M=1 is the minimum (exact ties stay with M=0), and the same over cells NOT flagged as a
through-Sun arc (transfer perihelion < 695,700 km AND the flown arc passes perihelion; implemented here from the
DEC-20-14 definition, not from Aster's code).

Usage: python -I izzo_rederive.py <bin_dir> <out_json> [numiter] [rtol] [workers]
"""
import json
import math
import os
import struct
import sys
import time
from multiprocessing import Pool

import numpy as np

SOLAR_RADIUS_KM = 695_700.0


def read_bin(path):
    with open(path, 'rb') as f:
        buf = f.read()
    (hl,) = struct.unpack_from('<I', buf, 0)
    header = json.loads(buf[4:4 + hl].decode('utf-8'))
    off = 4 + hl
    nd, nt = header['nDep'], header['nTof']
    ast_r = np.frombuffer(buf, dtype='<f8', count=nd * 3, offset=off).reshape(nd, 3); off += nd * 3 * 8
    ast_v = np.frombuffer(buf, dtype='<f8', count=nd * 3, offset=off).reshape(nd, 3); off += nd * 3 * 8
    earth_r = np.frombuffer(buf, dtype='<f8', count=nd * nt * 3, offset=off).reshape(nd, nt, 3)
    return header, ast_r, ast_v, earth_r


def through_sun(r1, v1, r2, mu, M):
    h = np.cross(r1, v1)
    hn = np.linalg.norm(h)
    rn = np.linalg.norm(r1)
    e_vec = np.cross(v1, h) / mu - r1 / rn
    e = np.linalg.norm(e_vec)
    p = hn * hn / mu
    q = p / (1.0 + e)
    if q >= SOLAR_RADIUS_KM:
        return False, q
    if M >= 1:
        return True, q  # a full revolution of a closed orbit passes perihelion
    if e < 1e-12:
        return False, q
    # true anomalies in the orbit plane, measured from e_vec in the direction of motion
    def nu(r):
        cosv = np.dot(e_vec, r) / (e * np.linalg.norm(r))
        sinv = np.dot(np.cross(e_vec, r), h) / (e * np.linalg.norm(r) * hn)
        return math.atan2(sinv, cosv)  # (-pi, pi]
    n1, n2 = nu(r1), nu(r2)
    if e < 1.0:
        a1 = n1 % (2 * math.pi)
        dnu = (n2 - n1) % (2 * math.pi)
        return a1 + dnu >= 2 * math.pi, q
    return n1 < 0.0 <= n2, q


def solve_body(args):
    path, numiter, rtol = args
    from poliastro.core.iod import izzo
    header, ast_r, ast_v, earth_r = read_bin(path)
    mu = header['mu']
    tofs = np.asarray(header['tofDays']) * 86400.0
    nd, nt = header['nDep'], header['nTof']
    best = {0: math.inf, 1: math.inf}
    best_unf = {0: math.inf, 1: math.inf}
    counts = {'refused': 0, 'm0Solved': 0, 'm0NoSolution': 0, 'm0Failed': 0,
              'm1Branches': 0, 'm1NoSolution': 0, 'm1Failed': 0, 'flaggedBranches': 0}
    t0 = time.time()
    for i in range(nd):
        r1 = np.ascontiguousarray(ast_r[i]); va = ast_v[i]
        for j in range(nt):
            r2 = earth_r[i, j]
            if r2[0] != r2[0]:
                counts['refused'] += 1
                continue
            r2 = np.ascontiguousarray(r2)
            for M, paths in ((0, (True,)), (1, (True, False))):
                for low in paths:
                    try:
                        v1, _v2 = izzo(mu, r1, r2, tofs[j], M, True, low, numiter, rtol)
                    except ValueError:
                        counts['m0NoSolution' if M == 0 else 'm1NoSolution'] += 1
                        break  # no feasible solution at this M: both lowpath values share it
                    except RuntimeError:
                        counts['m0Failed' if M == 0 else 'm1Failed'] += 1
                        continue
                    if M == 0:
                        counts['m0Solved'] += 1
                    else:
                        counts['m1Branches'] += 1
                    v = float(np.linalg.norm(v1 - va))
                    if v < best[M]:
                        best[M] = v
                    if v < best_unf[M]:
                        flagged, _q = through_sun(r1, v1, r2, mu, M)
                        if flagged:
                            counts['flaggedBranches'] += 1
                        else:
                            best_unf[M] = v
    fin = lambda x: x if math.isfinite(x) else None
    m0, m1 = fin(best[0]), fin(best[1])
    u0, u1 = fin(best_unf[0]), fin(best_unf[1])
    return {
        'bin': os.path.basename(path), 'des': header['des'], 'seconds': round(time.time() - t0, 2),
        'minM0': m0, 'minM1': m1,
        'm1Wins': 1 if (m1 is not None and (m0 is None or m1 < m0)) else 0,
        'minM0Unflagged': u0, 'minM1Unflagged': u1,
        'm1WinsUnflagged': 1 if (u1 is not None and (u0 is None or u1 < u0)) else 0,
        'counts': counts,
    }


if __name__ == '__main__':
    bin_dir, out_json = sys.argv[1], sys.argv[2]
    numiter = int(sys.argv[3]) if len(sys.argv) > 3 else 35
    rtol = float(sys.argv[4]) if len(sys.argv) > 4 else 1e-8
    workers = int(sys.argv[5]) if len(sys.argv) > 5 else 8
    files = sorted(os.path.join(bin_dir, f) for f in os.listdir(bin_dir) if f.endswith('.bin'))
    import numba, poliastro
    meta = {'python': sys.version.split()[0], 'poliastro': poliastro.__version__, 'numba': numba.__version__,
            'numpy': np.__version__, 'numiter': numiter, 'rtol': rtol, 'workers': workers}
    results = []
    with Pool(workers) as pool:
        for k, r in enumerate(pool.imap(solve_body, [(f, numiter, rtol) for f in files])):
            results.append(r)
            if k % 20 == 0:
                print(k, r['des'], r['seconds'], r['minM0'], r['minM1'], flush=True)
    with open(out_json, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'meta': meta, 'bodies': results}, f, indent=1)
        f.write('\n')
    print('done', len(results))

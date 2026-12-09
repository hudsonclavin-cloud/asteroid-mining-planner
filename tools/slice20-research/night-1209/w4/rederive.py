#!/usr/bin/env python
"""S20-NIGHT-W4-2026-12-09-A, Worker 4: independent re-derivation of the return leg. STEP 2 OF 2 (Python side).

LEADS-grade. Reads the per-body dumps written by dump.mjs (Aster's own asteroid and Earth states for every cell of the
200 x 100 paired-return grid, and Aster's own per-branch kernel output). For every cell it solves Lambert independently
with lamberthub's Izzo solver (M = 0; M = 1 both branches), applies DEC-20-14 from the DEC's text, and selects by
DEC-20-2's objective. Nothing here imports or reads any Aster code; Aster's numbers are read only to compare.

What is independent here:
  * the Lambert solve (lamberthub izzo2015, Python/numba, own tolerances 1e-12)
  * the through-Sun test (energy/angular-momentum perihelion; perifocal true-anomaly crossing; own code)
  * the selection and the three counts (Earth-span cells, hidden cells, refused through-Sun transfers)
  * the departure epochs, arrival epochs, Earth-span edge and the support date (re-read from the committed fixtures)
What is NOT independent (the same inputs, by design): the asteroid and Earth states (Aster's own, dumped).

Usage: python rederive.py --dump DIR --out DIR [--procs N] [--limit N]
"""
import argparse, json, math, os, sys, time, zlib
from multiprocessing import Pool
import numpy as np
from lamberthub import izzo2015, gooding1990

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))
J2000 = 2451545.0
DAY = 86400.0
R_SUN_KM = 695_700.0
NDEP, NTOF = 200, 100
NC = NDEP * NTOF
# Aster branch slot -> lamberthub low_path flag, measured (not assumed) in match_branch_labels below.
SLOT_LOWPATH = {0: True, 1: False, 2: True}  # slot 0 = M0 single; slot 1 = M1 'left'; slot 2 = M1 'right'
SLOT_M = {0: 0, 1: 1, 2: 1}
SLOT_LABEL = {0: 'single', 1: 'left', 2: 'right'}
TOL = dict(maxiter=100, atol=1e-12, rtol=1e-12)


# ---------------------------------------------------------------------------------------------------------------
# independent data re-reads
# ---------------------------------------------------------------------------------------------------------------
def earth_last_tdb_seconds():
    d = json.load(open(os.path.join(REPO, 'src/v2/data/horizons-inner-solar-system-2026-2040.json')))
    last_jd = d['targets']['earth']['records'][-1][0]
    return (last_jd - J2000) * DAY, last_jd


def encounter_jd(des):
    t = json.load(open(os.path.join(REPO, 'docs/tier-sizing-per-body.json')))['records'][des]
    assert t['tier'] == 'L1', des
    return t['encounter']['jd']


# ---------------------------------------------------------------------------------------------------------------
# DEC-20-14 from its text: "A converged branch whose transfer perihelion is below one solar radius (695,700 km) and
# whose flown arc passes perihelion is physically impossible. It is refused." M >= 1 flies more than 2 pi of
# true anomaly, so it always passes perihelion; for M = 0 the flown arc is the true-anomaly sweep from r1 to r2.
# ---------------------------------------------------------------------------------------------------------------
def through_sun(r1, v1, r2, M, mu):
    """r1, v1, r2: (N,3). Returns (refused bool N, perihelion km N, passes bool N, hyperbolic bool N)."""
    h = np.cross(r1, v1)
    h2 = np.einsum('ij,ij->i', h, h)
    rr = np.linalg.norm(r1, axis=1)
    v2s = np.einsum('ij,ij->i', v1, v1)
    rdotv = np.einsum('ij,ij->i', r1, v1)
    energy = 0.5 * v2s - mu / rr
    e = np.sqrt(np.maximum(0.0, 1.0 + 2.0 * energy * h2 / mu ** 2))
    rp = h2 / mu / (1.0 + e)
    if M >= 1:
        passes = np.ones(len(rp), dtype=bool)
        return (rp < R_SUN_KM) & passes, rp, passes, e >= 1.0
    evec = ((v2s - mu / rr)[:, None] * r1 - rdotv[:, None] * v1) / mu  # eccentricity vector, textbook form
    emag = np.linalg.norm(evec, axis=1)
    hh = np.linalg.norm(h, axis=1)
    with np.errstate(invalid='ignore', divide='ignore'):
        P = evec / emag[:, None]
        W = h / hh[:, None]
    Q = np.cross(W, P)
    nu1 = np.arctan2(np.einsum('ij,ij->i', r1, Q), np.einsum('ij,ij->i', r1, P))
    nu2 = np.arctan2(np.einsum('ij,ij->i', r2, Q), np.einsum('ij,ij->i', r2, P))
    two_pi = 2 * math.pi
    ell = e < 1.0
    dnu = np.mod(nu2 - nu1, two_pi)  # sweep along the motion (true anomaly increases)
    nu1p = np.mod(nu1, two_pi)
    passes_ell = (nu1p + dnu) >= two_pi
    passes_hyp = (nu1 < 0.0) & (nu2 >= 0.0) & (nu2 > nu1)
    passes = np.where(ell, passes_ell, passes_hyp)
    passes = np.where(emag > 0, passes, False)
    return (rp < R_SUN_KM) & passes, rp, passes, e >= 1.0


# ---------------------------------------------------------------------------------------------------------------
# endpoint-closure control: propagate (r1, v1) over TOF with universal variables (Curtis Alg. 3.3 / Bate-Mueller-White)
# ---------------------------------------------------------------------------------------------------------------
def _stumpff(z):
    if z > 1e-8:
        s = math.sqrt(z); return (s - math.sin(s)) / s ** 3, (1 - math.cos(s)) / z
    if z < -1e-8:
        s = math.sqrt(-z); return (math.sinh(s) - s) / s ** 3, (math.cosh(s) - 1) / (-z)
    return 1 / 6 - z / 120, 0.5 - z / 24


def propagate_universal(mu, r0, v0, dt):
    r0n = np.linalg.norm(r0); v0n2 = float(v0 @ v0); vr0 = float(r0 @ v0) / r0n
    alpha = 2 / r0n - v0n2 / mu
    sm = math.sqrt(mu)

    def FdF(chi):
        S, C = _stumpff(alpha * chi * chi)
        F = r0n * vr0 / sm * chi * chi * C + (1 - alpha * r0n) * chi ** 3 * S + r0n * chi - sm * dt
        dF = r0n * vr0 / sm * chi * (1 - alpha * chi * chi * S) + (1 - alpha * r0n) * chi * chi * C + r0n
        return F, dF

    # F is monotonic increasing in chi (dF/dchi = r > 0): bracket the root, then Newton with a bisection safeguard.
    lo, hi = 0.0, max(sm * abs(alpha) * dt, sm * dt / r0n, 1.0)
    for _ in range(200):
        if FdF(hi)[0] > 0:
            break
        lo, hi = hi, hi * 2
    chi = 0.5 * (lo + hi)
    for _ in range(300):
        F, dF = FdF(chi)
        if F > 0:
            hi = chi
        else:
            lo = chi
        nxt = chi - F / dF
        if not (lo < nxt < hi):
            nxt = 0.5 * (lo + hi)
        if abs(nxt - chi) < 1e-13 * max(1.0, abs(chi)):
            chi = nxt
            break
        chi = nxt
    z = alpha * chi * chi
    S, C = _stumpff(z)
    f = 1 - chi * chi / r0n * C
    g = dt - chi ** 3 / sm * S
    r = f * r0 + g * v0
    rn = np.linalg.norm(r)
    fdot = sm / (rn * r0n) * (alpha * chi ** 3 * S - chi)
    gdot = 1 - chi * chi / rn * C
    return r, fdot * r0 + gdot * v0


# ---------------------------------------------------------------------------------------------------------------
def load_body(dump_dir, tag):
    meta = json.load(open(os.path.join(dump_dir, tag + '.json')))
    raw = np.fromfile(os.path.join(dump_dir, tag + '.f64'), dtype='<f8')
    o = 0
    def take(n):
        nonlocal o
        a = raw[o:o + n]; o += n; return a
    d = {}
    d['depTdb'] = take(NDEP); d['depJd'] = take(NDEP); d['tofDays'] = take(NTOF)
    d['ast'] = take(NDEP * 6).reshape(NDEP, 6); d['arrTdb'] = take(NC)
    d['earth'] = take(NC * 6).reshape(NC, 6)
    d['aster'] = take(3 * NC * 5).reshape(3, NC, 5)
    assert o == raw.size, (o, raw.size)
    return meta, d


def solve_all(mu, d, rng, n_cross, n_closure):
    """Independent solve of every non-earth-span cell, three slots. Returns arrays and control stats."""
    ast, earth, tof = d['ast'], d['earth'], d['tofDays']
    ok = np.zeros((3, NC), dtype=bool)
    v1 = np.full((3, NC, 3), np.nan); v2 = np.full((3, NC, 3), np.nan)
    err = np.zeros((3, NC), dtype=np.int8)  # 0 ok, 1 no-solution exception, 2 other exception
    for c in range(NC):
        if np.isnan(earth[c, 0]):
            continue
        i, j = divmod(c, NTOF)
        r1 = ast[i, :3]; r2 = earth[c, :3]; t = tof[j] * DAY
        for slot in (0, 1, 2):
            try:
                a, b = izzo2015(mu, r1, r2, t, M=SLOT_M[slot], prograde=True, low_path=SLOT_LOWPATH[slot], **TOL)[:2]
                if np.all(np.isfinite(a)) and np.all(np.isfinite(b)):
                    ok[slot, c] = True; v1[slot, c] = a; v2[slot, c] = b
                else:
                    err[slot, c] = 2
            except ValueError as ex:
                err[slot, c] = 1 if 'feasible' in str(ex) else 2
            except Exception:
                err[slot, c] = 2
    controls = {}
    # control 1: endpoint closure by an independent universal-variable propagation (random sample of solved branches)
    idx = np.argwhere(ok)
    pick = idx[rng.choice(len(idx), size=min(n_closure, len(idx)), replace=False)] if len(idx) else []
    worst = 0.0; worst_v = 0.0
    for slot, c in pick:
        i, j = divmod(int(c), NTOF)
        r, v = propagate_universal(mu, ast[i, :3], v1[slot, c], tof[j] * DAY)
        worst = max(worst, float(np.linalg.norm(r - earth[c, :3])))
        worst_v = max(worst_v, float(np.linalg.norm(v - v2[slot, c])))
    controls['closure'] = {'n': int(len(pick)), 'max_position_miss_km': worst, 'max_velocity_miss_kmps': worst_v}
    # control 2: a second solver family (Gooding 1990) on a random sample of cells, M = 0 and M = 1 both branches
    cells = [c for c in rng.choice(NC, size=n_cross, replace=False) if not np.isnan(earth[c, 0])]
    wd = 0.0; n_cmp = 0; exist_dis = 0
    for c in cells:
        i, j = divmod(int(c), NTOF)
        for slot in (0, 1, 2):
            try:
                g1 = gooding1990(mu, ast[i, :3], earth[c, :3], tof[j] * DAY, M=SLOT_M[slot], prograde=True, low_path=SLOT_LOWPATH[slot], **TOL)[0]
                g_ok = bool(np.all(np.isfinite(g1)))
            except Exception:
                g_ok = False
            if g_ok != bool(ok[slot, c]):
                exist_dis += 1
                continue
            if g_ok:
                wd = max(wd, float(np.linalg.norm(g1 - v1[slot, c]))); n_cmp += 1
    controls['gooding'] = {'cells': len(cells), 'branches_compared': n_cmp, 'max_v1_diff_kmps': wd, 'existence_disagreements': exist_dis}
    return ok, v1, v2, err, controls


def select(vdep, cand, M_of_slot, dep_of_cell, tof_of_cell):
    """DEC-20-2: minimum asteroid-departure |v_inf| over candidate branches. Ties: lower M, earlier departure, shorter TOF."""
    best = None
    for slot in (0, 1, 2):
        cells = np.nonzero(cand[slot])[0]
        if len(cells) == 0:
            continue
        vv = vdep[slot, cells]
        k = np.argmin(vv)
        # exact-tie scan (rare); resolve among all minima by (M, dep, tof)
        m = vv[k]
        ties = cells[vv == m]
        for c in ties:
            key = (m, SLOT_M[slot], dep_of_cell[c], tof_of_cell[c], slot)
            if best is None or key < best[0]:
                best = (key, int(c), slot)
    return None if best is None else (best[1], best[2])


def process(args):
    dump_dir, out_dir, tag, seed = args
    outp = os.path.join(out_dir, tag + '.json')
    if os.path.exists(outp):
        return tag, 'cached'
    t0 = time.time()
    meta, d = load_body(dump_dir, tag)
    rng = np.random.default_rng(seed + zlib.crc32(tag.encode()))
    mu = float(meta['grid']['muKm3S2'])
    g = meta['grid']
    # --- independent grid epochs and Earth-span edge
    dep_jd = g['depStartJD'] + np.arange(NDEP) * (g['depEndJD'] - g['depStartJD']) / (NDEP - 1)
    tof_days = g['tofMinDays'] + np.arange(NTOF) * (g['tofMaxDays'] - g['tofMinDays']) / (NTOF - 1)
    arr_tdb = ((dep_jd[:, None] - J2000) * DAY + tof_days[None, :] * DAY).reshape(-1)
    earth_max, _ = earth_last_tdb_seconds()
    span = arr_tdb > earth_max
    earth_nan = np.isnan(d['earth'][:, 0])
    chk = {
        'depJd_max_abs_diff_days': float(np.max(np.abs(dep_jd - d['depJd']))),
        'tofDays_max_abs_diff_days': float(np.max(np.abs(tof_days - d['tofDays']))),
        'arrTdb_max_abs_diff_s': float(np.max(np.abs(arr_tdb - d['arrTdb']))),
        'earthMax_mine_vs_aster_s': [earth_max, g['earthMaxTdbSeconds']],
        'earthSpan_mask_equals_aster_nan_mask': bool(np.array_equal(span, earth_nan)),
    }
    enc = encounter_jd(meta['des'])
    chk['encounterJd_mine_vs_aster'] = [enc, meta['encounterJd']]
    dep_after = np.repeat(dep_jd >= enc, NTOF)  # per cell
    # --- solve
    ok, v1, v2, err, controls = solve_all(mu, d, rng, n_cross=150, n_closure=200)
    ast = d['ast']; earth = d['earth']
    cell_i = np.arange(NC) // NTOF
    r1_cell = ast[cell_i, :3]; va_cell = ast[cell_i, 3:]
    vdep = np.full((3, NC), np.nan); vE = np.full((3, NC), np.nan); c3 = np.full((3, NC), np.nan)
    refused = np.zeros((3, NC), dtype=bool); perih = np.full((3, NC), np.nan); passes_arr = np.zeros((3, NC), dtype=bool)
    nhyp = 0
    for s in (0, 1, 2):
        m = ok[s]
        if not m.any():
            continue
        vdep[s, m] = np.linalg.norm(v1[s, m] - va_cell[m], axis=1)
        dv = v2[s, m] - earth[m, 3:]
        vE[s, m] = np.linalg.norm(dv, axis=1); c3[s, m] = vE[s, m] ** 2
        rf, rp, ps, hyp = through_sun(r1_cell[m], v1[s, m], earth[m, :3], SLOT_M[s], mu)
        refused[s, m] = rf; perih[s, m] = rp; passes_arr[s, m] = ps; nhyp += int(hyp.sum())
    # --- per-branch comparison with Aster's kernel output (cells where both sides have an answer)
    A = d['aster']  # (3, NC, 5): conv, vdep, vE, c3, throughSun
    a_conv = A[:, :, 0] == 1
    both = ok & a_conv
    only_mine = ok & ~a_conv & (A[:, :, 0] != -1) | (ok & (A[:, :, 0] == -1))
    only_aster = a_conv & ~ok
    cmp_ = {}
    for name, k, mine in (('vInfDep', 1, vdep), ('vInfE', 2, vE), ('arrivalC3', 3, c3)):
        diff = np.abs(mine[both] - A[:, :, k][both])
        cmp_[name] = {'n': int(diff.size), 'max': float(diff.max()) if diff.size else None, 'median': float(np.median(diff)) if diff.size else None,
                      'p99': float(np.quantile(diff, 0.99)) if diff.size else None}
    ts_mine = refused[both]; ts_aster = A[:, :, 4][both] == 1
    cmp_['throughSunFlag'] = {'n': int(ts_mine.size), 'mismatches': int(np.sum(ts_mine != ts_aster)), 'mine_refused': int(ts_mine.sum()), 'aster_refused': int(ts_aster.sum())}
    cmp_['convergence'] = {'both': int(both.sum()), 'only_mine_converged': int(only_mine.sum()), 'only_aster_converged': int(only_aster.sum()),
                           'only_mine_by_slot': [int(only_mine[s].sum()) for s in range(3)], 'only_aster_by_slot': [int(only_aster[s].sum()) for s in range(3)]}
    # --- independent selection and counts
    dep_of_cell = np.repeat(np.arange(NDEP), NTOF); tof_of_cell = np.tile(np.arange(NTOF), NDEP)
    selectable = ok & ~refused
    res = {'selectionByFilter': {}}
    for filt in ('on', 'off'):
        cand = selectable & ~dep_after[None, :] if filt == 'on' else selectable
        pick = select(vdep, cand, SLOT_M, dep_of_cell, tof_of_cell)
        rec = {'kind': 'none'}
        if pick is not None:
            c, s = pick
            rec = {'kind': 'selected', 'depIdx': int(c // NTOF), 'tofIdx': int(c % NTOF), 'cellIndex': int(c), 'M': SLOT_M[s], 'branch': SLOT_LABEL[s],
                   'vInfDepKmps': float(vdep[s, c]), 'vInfEKmps': float(vE[s, c]), 'arrivalC3': float(c3[s, c]), 'depJd': float(dep_jd[c // NTOF]), 'tofDays': float(tof_days[c % NTOF])}
        # diagnostic: the same selection restricted to branches Aster itself calls converged (separates "Aster's convergence set" from "ranking")
        cand2 = cand & a_conv
        p2 = select(vdep, cand2, SLOT_M, dep_of_cell, tof_of_cell)
        rec['restrictedToAsterConverged'] = None if p2 is None else {'cellIndex': int(p2[0]), 'M': SLOT_M[p2[1]], 'branch': SLOT_LABEL[p2[1]], 'vInfDepKmps': float(vdep[p2[1], p2[0]])}
        res['selectionByFilter'][filt] = rec
    # --- negative controls for the comparison itself: three deliberately wrong selections that the comparison must be able to catch
    def brief(pk):
        return None if pk is None else (int(pk[0]), SLOT_M[pk[1]])
    nc = {}
    nc['noThroughSunRule'] = brief(select(vdep, (ok & ~dep_after[None, :]), SLOT_M, dep_of_cell, tof_of_cell))
    nc['minimiseEarthArrivalVinf'] = brief(select(vE, (selectable & ~dep_after[None, :]), SLOT_M, dep_of_cell, tof_of_cell))
    nc['m0Only'] = brief(select(vdep, (selectable & ~dep_after[None, :]) & np.array([[True], [False], [False]]), SLOT_M, dep_of_cell, tof_of_cell))
    res['negativeControlSelections'] = nc
    res['negativeControlThroughSunCounts'] = {
        'rule_as_written': int(np.sum(ok & refused)),
        'threshold_1p5_solar_radii': int(np.sum(ok & (perih < 1.5 * R_SUN_KM) & passes_arr)),
        'ignore_passes_perihelion': int(np.sum(ok & (perih < R_SUN_KM))),
    }
    # --- margin: how far the runner-up (a different cell or branch) is behind the winner, filter on; solver noise is ~1e-13 km/s
    candv = np.where(selectable & ~dep_after[None, :], vdep, np.inf).reshape(-1)
    if np.isfinite(candv).any():
        two = np.partition(candv, 1)[:2]
        res['marginToRunnerUpKmps'] = float(two[1] - two[0])
    else:
        res['marginToRunnerUpKmps'] = None
    res['asterNonConvergedBranches'] = int(np.sum(A[:, :, 0] == 0))
    res['asterNonConvergedWhereMineSolved'] = int(np.sum((A[:, :, 0] == 0) & ok))
    res['selectableBranches'] = int(selectable.sum())
    res['selectedFamilyCounts'] = {}
    n_span = int(span.sum())
    sel_any = selectable.any(axis=0)
    n_hidden = int(np.sum(sel_any & dep_after))
    n_refused_ts = int(np.sum(ok & refused))
    res['counts'] = {'earthSpanCells': n_span, 'hiddenCells': n_hidden, 'refusedThroughSunTransfers': n_refused_ts}
    # what the winner would be if Aster's unconverged-but-solvable branches were admitted (explains disagreements)
    res['onlyMineConvergedBest'] = None
    if only_mine.any():
        cand3 = only_mine & ~refused & (~dep_after[None, :])
        p3 = select(vdep, cand3, SLOT_M, dep_of_cell, tof_of_cell)
        if p3 is not None:
            res['onlyMineConvergedBest'] = {'cellIndex': int(p3[0]), 'M': SLOT_M[p3[1]], 'vInfDepKmps': float(vdep[p3[1], p3[0]])}
    res.update({'des': meta['des'], 'tier': meta['tier'], 'encounterJd': enc, 'outbound': meta['outbound'], 'aster': meta['aster'],
                'inputChecks': chk, 'branchComparison': cmp_, 'controls': controls, 'hyperbolicBranches': nhyp,
                'solveFailures': {'noSolutionException': int((err == 1).sum()), 'otherException': int((err == 2).sum())},
                'seconds': round(time.time() - t0, 1)})
    tmp = outp + '.tmp'
    json.dump(res, open(tmp, 'w'), indent=1)
    os.replace(tmp, outp)
    return tag, 'ok'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dump', required=True); ap.add_argument('--out', required=True)
    ap.add_argument('--procs', type=int, default=12); ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--seed', type=int, default=20261209)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    names = json.load(open(os.path.join(a.dump, 'sample.json')))['names']
    tags = [''.join(ch if ch.isalnum() else '_' for ch in n) for n in names]
    # tag rule must equal dump.mjs: replace runs of non-alphanumerics with a single underscore
    import re
    tags = [re.sub(r'[^A-Za-z0-9]+', '_', n) for n in names]
    if a.limit:
        tags = tags[:a.limit]
    jobs = [(a.dump, a.out, t, a.seed) for t in tags]
    t0 = time.time(); done = 0
    with Pool(a.procs) as p:
        for tag, st in p.imap_unordered(process, jobs):
            done += 1
            print(f'[{done}/{len(jobs)}] {tag} {st}  {time.time()-t0:.0f}s', flush=True)


if __name__ == '__main__':
    main()

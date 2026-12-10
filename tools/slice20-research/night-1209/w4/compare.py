#!/usr/bin/env python
"""W4 aggregate: per-body comparison table, agreement statistics, Wilson and Clopper-Pearson 95% intervals.
Reads the per-body JSON that rederive.py wrote. Usage: python compare.py --results DIR --out DIR"""
import argparse, csv, glob, json, os, math
import numpy as np
from scipy.stats import beta

TOL_V = 1e-6  # km/s: numeric agreement of v-inf and C3 (km^2/s^2) values at the selected cell

def wilson(k, n, z=1.959964):
    p = k / n; d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d; h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return max(0.0, c - h), min(1.0, c + h)

def cp(k, n, a=0.05):
    lo = 0.0 if k == 0 else beta.ppf(a / 2, k, n - k + 1)
    hi = 1.0 if k == n else beta.ppf(1 - a / 2, k + 1, n - k)
    return float(lo), float(hi)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--results', required=True); ap.add_argument('--out', required=True)
    a = ap.parse_args()
    rows = [json.load(open(f)) for f in sorted(glob.glob(os.path.join(a.results, '*.json')))]
    rows.sort(key=lambda r: r['des'])
    out = {'n_bodies': len(rows)}
    table = []
    for r in rows:
        row = {'des': r['des'], 'outboundArrivalJd': r['outbound']['arrivalJd'], 'outboundM': r['outbound']['M']}
        for filt, akey in (('on', 'filterOn'), ('off', 'filterOff')):
            mine = r['selectionByFilter'][filt]; ast = r['aster'][akey]
            same_cell = mine['kind'] == 'selected' and ast['kind'] == 'selected' and mine['cellIndex'] == ast['cellIndex']
            full = mine['kind'] == ast['kind'] == 'selected' and same_cell and mine['M'] == ast['M'] and mine['branch'] == ast['branch']
            both_none = mine['kind'] == 'none' and ast['kind'] != 'selected'
            row[f'{filt}_asterKind'] = ast['kind']; row[f'{filt}_mineKind'] = mine['kind']
            row[f'{filt}_agree'] = bool(full or both_none)
            row[f'{filt}_sameCell'] = bool(same_cell)
            if mine['kind'] == 'selected' and ast['kind'] == 'selected':
                row[f'{filt}_asterCell'] = f"{ast['depIdx']},{ast['tofIdx']}"; row[f'{filt}_mineCell'] = f"{mine['depIdx']},{mine['tofIdx']}"
                row[f'{filt}_asterM'] = ast['M']; row[f'{filt}_mineM'] = mine['M']
                row[f'{filt}_asterBranch'] = ast['branch']; row[f'{filt}_mineBranch'] = mine['branch']
                row[f'{filt}_asterVdep'] = ast['vInfDepKmps']; row[f'{filt}_mineVdep'] = mine['vInfDepKmps']
                row[f'{filt}_asterVE'] = ast['vInfEKmps']; row[f'{filt}_mineVE'] = mine['vInfEKmps']
                row[f'{filt}_asterC3'] = ast['arrivalC3']; row[f'{filt}_mineC3'] = mine['arrivalC3']
                row[f'{filt}_dVdep'] = abs(ast['vInfDepKmps'] - mine['vInfDepKmps'])
                row[f'{filt}_dVE'] = abs(ast['vInfEKmps'] - mine['vInfEKmps'])
                row[f'{filt}_dC3'] = abs(ast['arrivalC3'] - mine['arrivalC3'])
        ac, mc = r['aster']['counts'], r['counts']
        row.update({'asterEarthSpanCells': ac['earthSpanCells'], 'mineEarthSpanCells': mc['earthSpanCells'],
                    'asterHiddenCells': ac['hiddenCells'], 'mineHiddenCells': mc['hiddenCells'],
                    'asterRefusedThroughSun': ac['refusedThroughSunTransfers'], 'mineRefusedThroughSun': mc['refusedThroughSunTransfers']})
        row['countsAgree'] = all(row[k] == row[k2] for k, k2 in (('asterEarthSpanCells', 'mineEarthSpanCells'), ('asterHiddenCells', 'mineHiddenCells'), ('asterRefusedThroughSun', 'mineRefusedThroughSun')))
        bc = r['branchComparison']
        row['branchesCompared'] = bc['vInfDep']['n']; row['maxDVdepAllBranches'] = bc['vInfDep']['max']; row['maxDC3AllBranches'] = bc['arrivalC3']['max']
        row['throughSunFlagMismatches'] = bc['throughSunFlag']['mismatches']
        row['onlyMineConverged'] = bc['convergence']['only_mine_converged']; row['onlyAsterConverged'] = bc['convergence']['only_aster_converged']
        row['closureMaxPosMissKm'] = r['controls']['closure']['max_position_miss_km']; row['goodingMaxV1Diff'] = r['controls']['gooding']['max_v1_diff_kmps']
        row['goodingExistDis'] = r['controls']['gooding']['existence_disagreements']
        ic = r['inputChecks']
        row['inputChecksOk'] = bool(ic['earthSpan_mask_equals_aster_nan_mask'] and ic['depJd_max_abs_diff_days'] < 1e-9 and ic['arrTdb_max_abs_diff_s'] < 1e-3 and ic['earthMax_mine_vs_aster_s'][0] == ic['earthMax_mine_vs_aster_s'][1] and ic['encounterJd_mine_vs_aster'][0] == ic['encounterJd_mine_vs_aster'][1])
        row['hyperbolicBranches'] = r['hyperbolicBranches']
        table.append(row)
    keys = sorted({k for t in table for k in t}, key=lambda k: (k != 'des', k))
    with open(os.path.join(a.out, 'comparison_table.csv'), 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=keys); w.writeheader(); [w.writerow(t) for t in table]
    n = len(table)
    st = {}
    for filt in ('on', 'off'):
        k = sum(t[f'{filt}_agree'] for t in table); lo, hi = wilson(k, n); clo, chi = cp(k, n)
        sel = [t for t in table if f'{filt}_dVdep' in t and t[f'{filt}_sameCell']]
        def dist(key):
            v = np.array([t[key] for t in sel]); return {'n': int(v.size), 'max': float(v.max()) if v.size else None, 'median': float(np.median(v)) if v.size else None}
        st[f'filter_{filt}'] = {'selection_agree': k, 'n': n, 'rate': k / n, 'wilson95': [lo, hi], 'clopper_pearson95': [clo, chi],
                               'dVdep': dist(f'{filt}_dVdep'), 'dVE': dist(f'{filt}_dVE'), 'dC3': dist(f'{filt}_dC3'),
                               'disagreements': [t['des'] for t in table if not t[f'{filt}_agree']]}
    k = sum(t['countsAgree'] for t in table); lo, hi = wilson(k, n); clo, chi = cp(k, n)
    st['counts'] = {'all_three_agree': k, 'n': n, 'rate': k / n, 'wilson95': [lo, hi], 'clopper_pearson95': [clo, chi],
                    'earthSpan_agree': sum(t['asterEarthSpanCells'] == t['mineEarthSpanCells'] for t in table),
                    'hidden_agree': sum(t['asterHiddenCells'] == t['mineHiddenCells'] for t in table),
                    'throughSun_agree': sum(t['asterRefusedThroughSun'] == t['mineRefusedThroughSun'] for t in table),
                    'disagreements': [t['des'] for t in table if not t['countsAgree']],
                    'totals': {'asterEarthSpan': sum(t['asterEarthSpanCells'] for t in table), 'asterHidden': sum(t['asterHiddenCells'] for t in table), 'asterThroughSun': sum(t['asterRefusedThroughSun'] for t in table)}}
    st['branches'] = {'compared_total': int(sum(t['branchesCompared'] for t in table)), 'max_dVdep': max(t['maxDVdepAllBranches'] for t in table), 'max_dC3': max(t['maxDC3AllBranches'] for t in table),
                      'median_of_per_body_max_dVdep': float(np.median([t['maxDVdepAllBranches'] for t in table])),
                      'throughSunFlagMismatches': int(sum(t['throughSunFlagMismatches'] for t in table)),
                      'only_mine_converged_total': int(sum(t['onlyMineConverged'] for t in table)), 'only_aster_converged_total': int(sum(t['onlyAsterConverged'] for t in table)),
                      'bodies_with_only_mine': [t['des'] for t in table if t['onlyMineConverged']], 'bodies_with_only_aster': [t['des'] for t in table if t['onlyAsterConverged']]}
    st['controls'] = {'closure_max_pos_miss_km': max(t['closureMaxPosMissKm'] for t in table), 'gooding_max_v1_diff': max(t['goodingMaxV1Diff'] for t in table),
                      'gooding_existence_disagreements': int(sum(t['goodingExistDis'] for t in table)), 'inputChecks_all_ok': all(t['inputChecksOk'] for t in table),
                      'hyperbolic_branches': int(sum(t['hyperbolicBranches'] for t in table))}
    st['outbound'] = {'M0': sum(t['outboundM'] == 0 for t in table), 'M1': sum(t['outboundM'] == 1 for t in table)}
    # kinds, margins, negative controls
    kinds = {}
    for r in rows:
        kk = f"aster:{r['aster']['filterOn']['kind']}|mine:{r['selectionByFilter']['on']['kind']}"; kinds[kk] = kinds.get(kk, 0) + 1
    st['filter_on_kinds'] = kinds
    st['selected_M_filter_off'] = {'M0': sum(r['selectionByFilter']['off'].get('M') == 0 for r in rows), 'M1': sum(r['selectionByFilter']['off'].get('M') == 1 for r in rows)}
    marg = [r['marginToRunnerUpKmps'] for r in rows if r['marginToRunnerUpKmps'] is not None]
    st['margin_to_runner_up_kmps_filter_on'] = {'n': len(marg), 'min': min(marg), 'median': float(np.median(marg))}
    # negative controls: the comparison must be able to fail
    neg = {}
    for name in ('noThroughSunRule', 'minimiseEarthArrivalVinf', 'm0Only'):
        differs = 0; comparable = 0
        for r in rows:
            ar = r['aster']['filterOn']; v = r['negativeControlSelections'][name]
            if ar['kind'] != 'selected': continue
            comparable += 1
            if v is None or v[0] != ar['cellIndex'] or v[1] != ar['M']: differs += 1
        neg[name] = {'comparable_bodies': comparable, 'selection_differs_from_asters': differs}
    cnt = {'rule_as_written_matches_aster_counts': 0, 'threshold_1p5_matches': 0, 'ignore_passes_matches': 0}
    for r in rows:
        c = r['negativeControlThroughSunCounts']; t = r['aster']['counts']['refusedThroughSunTransfers']
        cnt['rule_as_written_matches_aster_counts'] += c['rule_as_written'] == t
        cnt['threshold_1p5_matches'] += c['threshold_1p5_solar_radii'] == t
        cnt['ignore_passes_matches'] += c['ignore_passes_perihelion'] == t
    neg['throughSunCountRuleVariants_bodies_matching_aster_of_100'] = cnt
    st['negative_controls'] = neg
    st['aster_nonconverged_branches_total'] = int(sum(r['asterNonConvergedBranches'] for r in rows))
    st['solver_no_solution_exceptions_total'] = int(sum(r['solveFailures']['noSolutionException'] for r in rows))
    st['solver_other_exceptions_total'] = int(sum(r['solveFailures']['otherException'] for r in rows))
    st['closure_max_velocity_miss_kmps'] = max(r['controls']['closure']['max_velocity_miss_kmps'] for r in rows)
    st['closure_branches_checked'] = int(sum(r['controls']['closure']['n'] for r in rows))
    st['gooding_branches_compared'] = int(sum(r['controls']['gooding']['branches_compared'] for r in rows))
    json.dump(st, open(os.path.join(a.out, 'comparison_stats.json'), 'w'), indent=1)
    print(json.dumps(st, indent=1))

if __name__ == '__main__':
    main()

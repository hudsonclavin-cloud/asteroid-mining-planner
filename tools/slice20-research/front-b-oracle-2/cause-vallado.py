#!/usr/bin/env python3
import json
import hashlib
import math
import os
import platform
import subprocess
import sys

import numpy as np
from astropy import units as u
from poliastro.iod import vallado

KM3_S2 = u.km ** 3 / u.s ** 2


def norm(value):
    return float(np.linalg.norm(np.asarray(value, dtype=float)))


def provenance():
    with open(__file__, 'rb') as handle:
        harness_sha256 = hashlib.sha256(handle.read()).hexdigest()
    commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
    return {
        'commit': commit,
        'host': os.environ.get('COMPUTERNAME', platform.node()),
        'node': 'v26.7.0',
        'python': platform.python_version(),
        'poliastro': '0.17.0',
        'numpy': np.__version__,
        'harnessSha256': harness_sha256,
    }


def main():
    cells_path, oracle_path, output_path = sys.argv[1:4]
    with open(cells_path, 'r', encoding='utf-8') as handle:
        cells = json.load(handle)
    with open(oracle_path, 'r', encoding='utf-8') as handle:
        oracle = json.load(handle)
    candidates = []
    for index, rec in enumerate(cells['cells']):
        if rec['M'] != 0 or rec['status'] in ('refused_earth', 'asteroid_propagation_refused'):
            continue
        aster = next((branch for branch in rec.get('asterBranches', []) if branch['branch'] == 'single'), None)
        tight = oracle['results'][index].get('vallado_tight')
        if aster and aster.get('converged') and (not tight or not tight.get('ok')):
            candidates.append((index, rec, aster))

    converged = 0
    within = 0
    differences = []
    for index, rec, aster in candidates:
        r1 = np.asarray(rec['r1'], dtype=float) * u.km
        r2 = np.asarray(rec['r2'], dtype=float) * u.km
        tof = float(rec['tofDays']) * 86400.0 * u.s
        short_way = bool(np.cross(rec['r1'], rec['r2'])[2] > 0.0)
        try:
            v1, v2 = vallado.lambert(
                cells['muSunKm3S2'] * KM3_S2,
                r1,
                r2,
                tof,
                M=0,
                prograde=short_way,
                numiter=1000,
                rtol=1e-12,
            )
            converged += 1
            v1_km_s = np.asarray(v1.to_value(u.km / u.s), dtype=float)
            v2_km_s = np.asarray(v2.to_value(u.km / u.s), dtype=float)
            dv1 = norm(v1_km_s - np.asarray(aster['v1'], dtype=float))
            dv2 = norm(v2_km_s - np.asarray(aster['v2'], dtype=float))
            dv_inf = norm((v2_km_s - np.asarray(rec['vEarth'], dtype=float)) - (np.asarray(aster['v2'], dtype=float) - np.asarray(rec['vEarth'], dtype=float)))
            differences.append({'id': rec['id'], 'dv1KmS': dv1, 'dv2KmS': dv2, 'dvInfArrKmS': dv_inf})
            if max(dv1, dv2) <= 1e-9:
                within += 1
        except Exception as error:
            differences.append({'id': rec['id'], 'error': f'{type(error).__name__}: {error}'})

    max_diff = max((row.get('dvInfArrKmS', 0.0) for row in differences), default=0.0)
    result = {
        'schema': 'aster-s20-front-b-oracle-2-vallado-cause/1',
        'provenance': provenance(),
        'settings': {'numiter': 1000, 'rtol': 1e-12},
        'population': len(candidates),
        'converged': converged,
        'withinAster1e-9KmS': within,
        'notConverged': len(candidates) - converged,
        'maxDvInfArrKmS': max_diff,
        'differences': differences,
    }
    with open(output_path, 'w', encoding='utf-8', newline='\n') as handle:
        json.dump(result, handle, indent=2)
        handle.write('\n')
    print(json.dumps({key: result[key] for key in ('population', 'converged', 'withinAster1e-9KmS', 'notConverged', 'maxDvInfArrKmS')}))


if __name__ == '__main__':
    main()

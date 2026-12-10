"""W4 control: the independent universal-variable propagator used for endpoint closure reproduces Curtis Example 5.2
(book v1 propagated 3600 s must land on r2 to within the book's rounding), and a perturbed v1 must NOT."""
import json, sys
import numpy as np
from rederive import propagate_universal
MU = 398600.0
R1 = np.array([5000.0, 10000.0, 2100.0]); R2 = np.array([-14600.0, 2500.0, 7000.0])
V1 = np.array([-5.9925, 1.9254, 3.2456]); V2 = np.array([-3.3125, -4.1966, -0.38529])
r, v = propagate_universal(MU, R1, V1, 3600.0)
miss = float(np.linalg.norm(r - R2)); vmiss = float(np.linalg.norm(v - V2))
r2, _ = propagate_universal(MU, R1, V1 + np.array([1e-2, 0, 0]), 3600.0)
neg = float(np.linalg.norm(r2 - R2))
# multi-revolution case: a circular-ish heliocentric orbit propagated 3 periods must return to its start
MUS = 132712440018.0; a = 2.0e8
T = 2 * np.pi * np.sqrt(a ** 3 / MUS)
rc, vc = propagate_universal(MUS, np.array([a, 0, 0.0]), np.array([0, np.sqrt(MUS / a), 0.0]), 3 * T)
mr = float(np.linalg.norm(rc - np.array([a, 0, 0.0])))
out = {'curtis_position_miss_km': miss, 'curtis_velocity_miss_kmps': vmiss, 'negative_control_miss_km': neg, 'three_period_return_miss_km': mr,
       'pass': miss < 1.0 and vmiss < 1e-3 and neg > 10.0 and mr < 1e-2}
print(json.dumps(out, indent=1)); json.dump(out, open('control_closure.json', 'w'), indent=1)
sys.exit(0 if out['pass'] else 3)

"""W4 control: lamberthub reproduces Curtis Example 5.2 to within 1e-4 km/s (dispatch item 2). STOP if not."""
import json, sys
import numpy as np
import lamberthub
from lamberthub import izzo2015, gooding1990, vallado2013

MU = 398600.0
R1 = np.array([5000.0, 10000.0, 2100.0])
R2 = np.array([-14600.0, 2500.0, 7000.0])
DT = 3600.0
V1_BOOK = np.array([-5.9925, 1.9254, 3.2456])
V2_BOOK = np.array([-3.3125, -4.1966, -0.38529])
TOL = 1e-4

out = {"lamberthub": getattr(lamberthub, "__version__", None), "numpy": np.__version__, "python": sys.version.split()[0], "tol_kmps": TOL, "solvers": {}}
ok_all = True
for name, fn in (("izzo2015", izzo2015), ("gooding1990", gooding1990), ("vallado2013", vallado2013)):
    res = fn(MU, R1, R2, DT, M=0, prograde=True, atol=1e-12, rtol=1e-12) if name != "vallado2013" else fn(MU, R1, R2, DT, M=0, prograde=True)
    v1, v2 = res[0], res[1]
    d1 = float(np.max(np.abs(v1 - V1_BOOK))); d2 = float(np.max(np.abs(v2 - V2_BOOK)))
    ok = d1 <= TOL and d2 <= TOL
    out["solvers"][name] = {"v1": v1.tolist(), "v2": v2.tolist(), "max_abs_diff_v1": d1, "max_abs_diff_v2": d2, "pass": ok}
    if name == "izzo2015":
        ok_all = ok_all and ok
out["pass_primary_izzo2015"] = ok_all
# negative control: a retrograde solve must NOT match the book
_r = izzo2015(MU, R1, R2, DT, M=0, prograde=False, atol=1e-12, rtol=1e-12); v1r, v2r = _r[0], _r[1]
out["negative_control_retrograde_max_abs_diff_v1"] = float(np.max(np.abs(v1r - V1_BOOK)))
out["negative_control_pass"] = out["negative_control_retrograde_max_abs_diff_v1"] > 1e-2
print(json.dumps(out, indent=1))
json.dump(out, open("control_curtis.json", "w"), indent=1)
sys.exit(0 if ok_all and out["negative_control_pass"] else 3)

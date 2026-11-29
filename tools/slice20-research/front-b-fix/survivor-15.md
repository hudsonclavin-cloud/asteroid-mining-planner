# Burn survivors 11 and 15 — 2026-11-29

Survivor 11 is an equivalent duplicate-designation guard. The guard remains in production; no additional test is added.

Survivor 15's bit-exact `hyp2f1b` pin was removed. Relative tolerances of `1e-13`, `1e-14`, and `1e-15` all let the guard-removal mutant survive; the mutant first failed at `1e-16` for `x = 0.25`. That difference is below physical significance at `1e-16`.

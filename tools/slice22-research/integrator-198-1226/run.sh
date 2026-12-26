#!/bin/sh
# run.sh <clean clone with node_modules> <scratch folder outside it>   No network. Needs Node, a C compiler, Python 3 with NumPy and SciPy.
set -e
REPO=$(cd "$1" && pwd); mkdir -p "$2"; S=$(cd "$2" && pwd); H="$REPO/tools/slice22-research/integrator-198-1226"
node "$REPO/tools/slice21-research/xmas-1225/WS2/scripts/compile-product.mjs" "$REPO" "$S/product" core/propagators/keplerian.ts core/constants/physical.ts core/constants/bodies.ts core/units.ts
node "$H/ladder198.mjs" "$REPO" "$S/product" "$S/burn.tsv"
cd "$S"; python3 "$H/prep.py" "$REPO" > prep.log; cc -O3 -o independent "$H/independent.c" -lm
for m in 0 1 2 3; do ./independent $m 1e-13 0 1 > independent-$m.tsv; done; ./independent 1 1e-12 0 1 > independent-1-loose.tsv
python3 "$H/summarize.py" "$S" > counts-and-misses.txt; cat counts-and-misses.txt

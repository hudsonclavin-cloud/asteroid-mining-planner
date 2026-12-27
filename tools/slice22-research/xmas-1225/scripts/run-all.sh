#!/bin/sh
# run-all.sh <repository clone with node_modules, clean> <run clone root> <folder for the compiled product, outside both> [earth J2]
# WS6 in one command, from the committed scripts: constants, control, tolerance study, ladder, tables, sensitivities,
# residual split, the Apophis diagnostic, nearest approaches, and the run from the catalog's stored state. Writes into this folder's parent (the WS6 folder). Sends no network request.
set -e
HERE=$(cd "$(dirname "$0")" && pwd); WS6=$(dirname "$HERE"); REPO=$1; RUN=$2; BUILD=$3
J2=${4:-$(sed -n 's/.*J2 (IERS 2010) *= *\([0-9.]*\).*/\1/p' "$WS6/inputs/horizons-headers/earth.txt")}
node "$RUN/tools/slice21-research/xmas-1225/WS2/scripts/compile-product.mjs" "$REPO" "$BUILD" core/propagators/keplerian.ts core/constants/physical.ts core/constants/bodies.ts core/units.ts
node "$HERE/constants.mjs" --repo "$REPO" --product "$BUILD" --ws6 "$WS6" > "$WS6/constants.tsv"
node "$HERE/control-two-body.mjs" --repo "$REPO" --product "$BUILD" --out "$WS6/control" > "$WS6/control/control-two-body.log" 2>&1 || { echo "CONTROL DOES NOT PASS"; cat "$WS6/control/control-two-body.log"; exit 1; }
node "$HERE/tolerance-study.mjs" --repo "$REPO" --product "$BUILD" --out "$WS6/tolerance" > "$WS6/tolerance/tolerance-study.log" 2>&1
node "$HERE/ladder.mjs" --repo "$REPO" --product "$BUILD" --run "$RUN" --out "$WS6/ladder" > "$WS6/ladder/ladder.log" 2>&1
node "$HERE/tables.mjs" --repo "$REPO" --out "$WS6/ladder" > "$WS6/ladder/tables.log" 2>&1
node "$HERE/sensitivity.mjs" --repo "$REPO" --product "$BUILD" --run "$RUN" --out "$WS6/sensitivity" --earth-j2 "$J2" > "$WS6/sensitivity/sensitivity.log" 2>&1
node "$HERE/residual-rtn.mjs" --repo "$REPO" --product "$BUILD" --run "$RUN" --out "$WS6/sensitivity" --bodies "99942,433,2010 KD,12P,3D,323P,2025 KP4,2012 UE34,2025 HH" --gm-sun de440 --name residual-rtn-de440.tsv
node "$HERE/nongrav-fit.mjs" --repo "$REPO" --product "$BUILD" --run "$RUN" --out "$WS6/sensitivity" --earth-j2 "$J2" > "$WS6/sensitivity/nongrav-fit.log" 2>&1
node "$HERE/nearest-planet.mjs" --repo "$REPO" --product "$BUILD" --run "$RUN" --out "$WS6/ladder"
mkdir -p "$WS6/catalog-anchor"
node "$HERE/from-catalog-anchor.mjs" --repo "$REPO" --product "$BUILD" --run "$RUN" --out "$WS6/catalog-anchor" > "$WS6/catalog-anchor/from-catalog-anchor.log" 2>&1
node "$HERE/from-catalog-anchor.mjs" --repo "$REPO" --product "$BUILD" --run "$RUN" --out "$WS6/catalog-anchor" --gm-sun de440 > "$WS6/catalog-anchor/from-catalog-anchor-sun-gm-de440.log" 2>&1
mkdir -p "$WS6/anchored-two-body"
node "$HERE/anchored-two-body.mjs" --repo "$REPO" --product "$BUILD" --out "$WS6/anchored-two-body" > /dev/null
echo "WS6 done: $(tail -1 "$WS6/control/control-two-body.log")"

#!/bin/sh
# layout-all.sh <store>   WS5: the flagged-row layout measurement on five builds, one after another.
#   base   the base commit 125cdc5, built in tw/ws1-main (no flag exists there: the control for "was it like this before")
#   tip    s21-catalog-interim d43c813, built in tw/ws5-layout
#   R11, R15, R17   the three layout mutants that survived the unit tests, each built from the tip with one change
# Each mutant is applied from the same spec the mutant run used, built with `npm run build`, measured, and undone.
# Needs XMAS_PW_DIR (Playwright outside the repository). Output: <store>/ws5work/out/layout/layout-<label>.json and .log
S="$1"; O="$S/ws5work/out/layout"; C="$S/tw/ws5-layout"; SPEC="$S/ws5work/out/mutants-catalog-interim.json"
export XMAS_LIB_SERVE="$S/run/tools/slice21-research/xmas-1225/WS1/scripts/lib-serve.mjs"
mkdir -p "$O"; : > "$O/status.txt"
measure() { # <docs dir> <label>
  node "$S/ws5work/scripts/layout-flag-rows.mjs" "$1" "$2" --out "$O/layout-$2.json" --steps 60 --widths 382,1150 > "$O/layout-$2.log" 2>&1
  echo "$(date -u +%FT%TZ) $2: exit $?" >> "$O/status.txt"
}
measure "$S/tw/ws1-main/docs" base
cd "$C" || exit 1
git checkout -q -- src docs && git clean -fdq docs
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "layout clone not clean" >> "$O/status.txt"; exit 1; }
npm run build > "$O/build-tip.log" 2>&1 || { echo "tip build failed" >> "$O/status.txt"; exit 1; }
measure "$C/docs" tip
for m in R11 R15 R17; do
  git checkout -q -- src docs && git clean -fdq docs
  node -e "
    const fs=require('fs'); const m=JSON.parse(fs.readFileSync('$SPEC','utf8')).mutants.find(x=>x.name.startsWith('$m'));
    const s=fs.readFileSync(m.file,'utf8'); if (s.split(m.find).length!==2) { console.error('not applied'); process.exit(1); }
    fs.writeFileSync(m.file, s.replace(m.find, m.replace)); console.log(m.name);
  " >> "$O/status.txt" 2>&1 || exit 1
  npm run build > "$O/build-$m.log" 2>&1 || { echo "$m build failed" >> "$O/status.txt"; exit 1; }
  measure "$C/docs" "$m"
done
git checkout -q -- src docs && git clean -fdq docs
echo "$(date -u +%FT%TZ) layout end; clone tracked changes: $(git status --porcelain --untracked-files=no | wc -l)" >> "$O/status.txt"

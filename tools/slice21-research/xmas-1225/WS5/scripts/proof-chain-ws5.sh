#!/bin/sh
# proof-chain-ws5.sh   (paths inside are this run's store)
# WS5: the full verify once on the unmutated tip of s21-catalog-interim, then the proposed-tests patch proved in the
# same fresh clone: git apply --check, apply, verify again. One run at a time, nothing else running on the machine.
S=/root/aster-xmas-1225-A; L=$S/logs; T=d43c81389d06f6cf418715d6342211eea9be6264
P=$S/ws5work/patches/ws5-01-catalog-interim-proposed-tests.patch
st() { echo "$(date -u +%FT%TZ) $*" >> $L/ws5-chain.status; }
: > $L/ws5-chain.status; st "chain start"
cd $S/tw && rm -rf ws5-proof && git clone -q --no-hardlinks $S/tw/ws5-catalog ws5-proof && cd ws5-proof && git checkout -q $T || { st "clone failed"; exit 1; }
ln -s ../ws3-mcp/node_modules node_modules; ln -s ../../ws3-mcp/mcp/node_modules mcp/node_modules
st "fresh clone ws5-proof at $(git rev-parse --short HEAD), tracked changes: $(git status --porcelain --untracked-files=no | wc -l)"
npm run verify > $L/ws5-proof-verify-before.log 2>&1; st "verify before (unmutated tip): exit $?"
git apply --check $P && st "apply --check ok" || { st "apply --check FAILED"; exit 1; }
git apply $P; st "applied: $(git status --porcelain --untracked-files=no | tr '\n' ';')"
npm run verify > $L/ws5-proof-verify-after.log 2>&1; st "verify after: exit $?"
st "chain end"

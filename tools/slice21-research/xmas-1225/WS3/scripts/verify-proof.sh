#!/usr/bin/env bash
# Proof of the WS3 patch set (rule 7.3): a fresh clone at 125cdc5; npm run verify BEFORE (the base count, in this clone);
# git apply --check and apply 0001..0003 in order; the tree is compared with the prototype head it was cut from;
# npm run verify AFTER. Runs alone on the machine (about 14 minutes per verify on 4 idle cores).
# usage: verify-proof.sh <store> <patch folder> <prototype clone>
set -u
S="$1"; R="$(cd "$2" && pwd)"; PROTO="$(cd "$3" && pwd)"; L=$S/logs/ws3-proof-verify
rm -rf $S/tw/ws3-proof
git clone -q --no-hardlinks $S/run $S/tw/ws3-proof && cd $S/tw/ws3-proof && git checkout -q 125cdc51395ac2b161da9423b30d9b26ec13ec4a
: > $L.summary
echo "clone: HEAD $(git rev-parse HEAD) dirty-lines $(git status --porcelain | wc -l) $(date -u +%FT%TZ) host $(hostname) node $(node -v) cores $(nproc)" >> $L.summary
npm ci --include=dev > /dev/null 2>&1; echo "npm ci exit $?" >> $L.summary
npm run verify > $L-before.log 2>&1; echo "before exit $? $(date -u +%FT%TZ)" >> $L.summary
grep -E "^(files|tests) " $L-before.log | tr '\n' ';' >> $L.summary; echo >> $L.summary
git status --porcelain | grep -v '^?? \.tmp-tests' | wc -l | sed 's/^/dirty-lines after the before run: /' >> $L.summary
for p in 0001 0002 0003; do
  f=$(ls $R/$p-*.patch); echo "sha256 $(sha256sum $f | cut -c1-64) $(basename $f)" >> $L.summary
  if git apply --check $f; then git apply $f && echo "check ok, applied $p" >> $L.summary; else echo "CHECK FAILED $p" >> $L.summary; fi
done
echo "after apply: dirty-lines $(git status --porcelain | wc -l)" >> $L.summary
same=yes
for f in $(git -C $PROTO diff --name-only 125cdc51395ac2b161da9423b30d9b26ec13ec4a HEAD -- src tests mcp tools); do
  git -C $PROTO show HEAD:$f | cmp -s - $f || { same=no; echo "DIFFERS from the prototype head: $f" >> $L.summary; }
done
echo "tree equals prototype head $(git -C $PROTO rev-parse --short=7 HEAD) on every file it changed: $same" >> $L.summary
npm run verify > $L-after.log 2>&1; echo "after exit $? $(date -u +%FT%TZ)" >> $L.summary
grep -E "^(files|tests) " $L-after.log | tr '\n' ';' >> $L.summary; echo >> $L.summary

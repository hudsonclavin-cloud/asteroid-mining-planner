#!/bin/bash
# usage: run-row.sh <row-id>   (expects $S/ws2/rows/<row>/{test.mjs,fix.patch[,mutant*.patch][,target.txt]})
# Replays in the throwaway clone at e574724:
#   1. baseline: the row's new test (expect FAIL)
#   2. + prototype fix: the new test (expect PASS), and the repo test(s) in target.txt (expect PASS)
#   3. + fix + each planted mutant in turn: the new test and target test(s) (expect FAIL = mutant killed)
source $HOME/s21-longrun-1219-store/env.sh
row=$1; D=$S/ws2/rows/$row; C=$S/ws2/clone; T=tests/ws2-${row,,}.test.mjs
cd $C && git checkout -q -- . && git clean -fdq && git checkout -q --detach e574724
TG=""; [ -f $D/target.txt ] && TG=$(cat $D/target.txt)
runit() { timeout 900 node --test --test-concurrency=1 --test-reporter=spec "$@" 2>&1 | grep -v '^\s*$' | tail -${TAILN:-60}; return ${PIPESTATUS[0]}; }
{
echo "## $row  (throwaway clone at $(git rev-parse --short HEAD), node $(node -v), $(date -u +%FT%TZ))"
cp $D/test.mjs $C/$T
echo; echo "### 1. baseline e574724: $T (expect FAIL)"; runit $T; a=$?; echo "exit=$a"
git apply --whitespace=nowarn $D/fix.patch || echo "FIX PATCH DID NOT APPLY"
echo; echo "### 2. with prototype fix: $T $TG (expect PASS)"; runit $T $TG; b=$?; echo "exit=$b"
ms=""
for m in $D/mutant*.patch; do
  [ -f "$m" ] || continue
  git apply --whitespace=nowarn $m || echo "MUTANT PATCH $(basename $m) DID NOT APPLY"
  echo; echo "### 3. fix + planted $(basename $m .patch): $T $TG (expect FAIL = mutant killed)"; runit $T $TG; c=$?; echo "exit=$c"; ms="$ms $(basename $m .patch)=$c"
  git apply -R --whitespace=nowarn $m
done
echo; echo "SUMMARY $row baseline_exit=$a fix_exit=$b mutants:${ms:- none}"
} > $D/run.txt 2>&1
git checkout -q -- . && git clean -fdq
grep SUMMARY $D/run.txt

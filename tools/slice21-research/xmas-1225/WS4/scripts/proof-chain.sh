#!/bin/sh
# WS4 proof chain: full verify runs, one after another, nothing else running. Writes $S/logs/ws4-chain.status.
S=/root/aster-xmas-1225-A; B=125cdc51395ac2b161da9423b30d9b26ec13ec4a; P=$S/ws4work/patches; L=$S/logs; ST=$L/ws4-chain.status
GZ=$S/run/tools/slice21-research/xmas-1225/WS4/data/lambert-screen-cache.regenerated.json.gz
say() { echo "$(date -u +%FT%TZ) $*" >> $ST; }
verify() { # clone, log name
  (cd "$1" && npm run verify > "$L/$2" 2>&1; echo "exit $?" >> "$L/$2"); say "verify $2: $(tail -1 "$L/$2")"
}
fresh() { # name
  rm -rf "$S/tw/$1"; git clone -q --no-hardlinks "$S/run" "$S/tw/$1" && (cd "$S/tw/$1" && git checkout -q "$B" && ln -s ../ws3-mcp/node_modules node_modules && ln -s ../../ws3-mcp/mcp/node_modules mcp/node_modules)
  say "fresh clone $1 at $(git -C "$S/tw/$1" rev-parse --short HEAD), tracked changes: $(git -C "$S/tw/$1" status --short --untracked-files=no | wc -l)"
}
: > $ST; say "chain start"
# 1. the refresh job's path on the rolled tree, as drafted
cd $S/tw/ws4-refresh && git checkout -- tests/v2-ephemeris-hud.test.mjs && say "rolled tree: branch $(git branch --show-current) at $(git rev-parse --short HEAD), tracked changes: $(git status --short --untracked-files=no | wc -l)"
verify $S/tw/ws4-refresh ws4-verify-rolled-tree.log
(cd $S/tw/ws4-refresh && node --test tests/v2-golden/launch-vehicles.golden.test.mjs > $L/ws4-golden-rolled-tree.log 2>&1; echo "exit $?" >> $L/ws4-golden-rolled-tree.log); say "golden rolled: $(tail -1 $L/ws4-golden-rolled-tree.log)"
# 2. patch set 01 (screen cache): before, apply, after
fresh ws4-proof-01
verify $S/tw/ws4-proof-01 ws4-proof-01-verify-before.log
cd $S/tw/ws4-proof-01 && (git apply --check $P/ws4-01-screen-cache-supported-window.patch && say "01 apply --check ok") && git apply $P/ws4-01-screen-cache-supported-window.patch && gunzip -c $GZ > tests/fixtures/v2/lambert-screen-cache.json && cp tests/fixtures/v2/lambert-screen-cache.json docs/lambert-screen-cache.json && say "01 applied, cache unpacked: $(git status --short | grep -v node_modules | tr '\n' ';')"
verify $S/tw/ws4-proof-01 ws4-proof-01-verify-after.log
# 3. patch set 02 (MCP 0.3.0)
fresh ws4-proof-02
cd $S/tw/ws4-proof-02 && (git apply --check $P/ws4-02-mcp-0.3.0-added-fields.patch && say "02 apply --check ok") && git apply $P/ws4-02-mcp-0.3.0-added-fields.patch && say "02 applied: $(git status --short | grep -v node_modules | tr '\n' ';')"
(cd $S/tw/ws4-proof-02 && npm --prefix mcp test > $L/ws4-proof-02-mcp-test.log 2>&1; echo "exit $?" >> $L/ws4-proof-02-mcp-test.log); say "02 mcp test: $(grep -E '^# (tests|pass|fail)' $L/ws4-proof-02-mcp-test.log | tr '\n' ' ') $(tail -1 $L/ws4-proof-02-mcp-test.log)"
verify $S/tw/ws4-proof-02 ws4-proof-02-verify-after.log
(cd $S/tw/ws4-proof-02 && npm --prefix mcp run eval > $L/ws4-proof-02-mcp-eval.log 2>&1; echo "exit $?" >> $L/ws4-proof-02-mcp-eval.log; node mcp/scripts/assert-eval-pass.mjs mcp/eval/slice15-eval-report.json --fresh >> $L/ws4-proof-02-mcp-eval.log 2>&1; echo "assert exit $?" >> $L/ws4-proof-02-mcp-eval.log; git diff -- mcp/eval > $L/ws4-proof-02-eval-files-diff.txt; git checkout -- mcp/eval); say "02 eval: $(tail -3 $L/ws4-proof-02-mcp-eval.log | tr '\n' ' ')"
# 4. patch set 03 (refresh job), then 04 on top (targeted)
fresh ws4-proof-03
cd $S/tw/ws4-proof-03 && (git apply --check $P/ws4-03-rolling-sky-refresh-job.patch && say "03 apply --check ok") && git apply $P/ws4-03-rolling-sky-refresh-job.patch && say "03 applied: $(git status --short | grep -v node_modules | wc -l) paths"
verify $S/tw/ws4-proof-03 ws4-proof-03-verify-after.log
cd $S/tw/ws4-proof-03 && (git apply --check $P/ws4-04-optional-hud-test-reads-the-window-from-the-data.patch && say "04 apply --check on top of 03 ok") && git apply $P/ws4-04-optional-hud-test-reads-the-window-from-the-data.patch && (node --test tests/v2-ephemeris-hud.test.mjs > $L/ws4-proof-04-hud-test.log 2>&1; echo "exit $?" >> $L/ws4-proof-04-hud-test.log); say "04 hud test: $(grep -E '^# (tests|pass|fail)' $L/ws4-proof-04-hud-test.log | tr '\n' ' ') $(tail -1 $L/ws4-proof-04-hud-test.log)"
say "chain end"

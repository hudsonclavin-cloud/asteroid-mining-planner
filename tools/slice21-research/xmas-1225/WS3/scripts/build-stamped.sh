#!/usr/bin/env bash
# build-stamped.sh <clone> <build log> [--mutated "<what was changed on purpose>"]
# npm run build in a throwaway clone, then a stamp beside docs/ (.xmas-build.json, untracked, never committed) that
# says which commit the build was made from. Refuses a clone with uncommitted changes under src/, tests/, mcp/ or
# package files, unless --mutated names the deliberate change (the known-bad builds); the stamp then says so.
set -u
clone="$(cd "$1" && pwd)"; log="$2"; mutated=""; [ "${3:-}" = "--mutated" ] && mutated="$4"
cd "$clone"
dirty=$(git status --porcelain -- src tests mcp package.json package-lock.json vite.config.ts | wc -l)
if [ "$dirty" -ne 0 ] && [ -z "$mutated" ]; then echo "REFUSED: $clone has $dirty uncommitted source lines"; exit 65; fi
npm run build > "$log" 2>&1; code=$?
[ $code -eq 0 ] || { echo "build failed ($code), see $log"; exit $code; }
docs_sha=$(find docs -type f | LC_ALL=C sort | xargs sha256sum | sha256sum | cut -c1-64)
cat > .xmas-build.json <<JSON
{"commit": "$(git rev-parse HEAD)", "commitShort": "$(git rev-parse --short=7 HEAD)", "branch": "$(git rev-parse --abbrev-ref HEAD)",
 "uncommittedSourceLines": $dirty, "deliberateChange": "$mutated",
 "builtAtUtc": "$(date -u +%FT%TZ)", "host": "$(hostname)", "node": "$(node -v)", "command": "npm run build", "log": "$log",
 "docsFiles": $(find docs -type f | wc -l), "docsSha256OfSortedFileHashes": "$docs_sha"}
JSON
echo "built $(git rev-parse --short=7 HEAD) dirty=$dirty ${mutated:+mutated: $mutated }docs=$docs_sha"

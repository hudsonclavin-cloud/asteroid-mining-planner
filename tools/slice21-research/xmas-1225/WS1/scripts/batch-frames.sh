#!/usr/bin/env bash
# batch-frames.sh <folder holding the throwaway clones> <output folder> <list file>
# Runs frames.mjs once per line of the list file, one after another (never in parallel: the numbers are timings).
# List line:  <clone name> <label> <mode> <viewport> <delay-replies ms> [extra frames.mjs arguments]
# Needs XMAS_PW_DIR (the folder of an installed Playwright, outside the repository).
set -u
here="$(cd "$(dirname "$0")" && pwd)"
tw="$1"; out="$2"; list="$3"
mkdir -p "$out"
while read -r clone label mode viewport delay extra; do
  [ -z "${clone:-}" ] && continue
  case "$clone" in \#*) continue;; esac
  name="$label-$mode-${viewport%%x*}-d$delay"
  echo "$(date -u +%FT%TZ) start $name" >> "$out/batch.log"
  # shellcheck disable=SC2086
  node "$here/frames.mjs" --clone "$tw/$clone" --label "$label" --mode "$mode" --viewport "$viewport" --delay-replies "$delay" --seconds "${XMAS_SECONDS:-60}" --out "$out/$name.json" $extra >> "$out/batch.log" 2>&1
  echo "$(date -u +%FT%TZ) done  $name exit $?" >> "$out/batch.log"
done < "$list"
echo "$(date -u +%FT%TZ) batch finished" >> "$out/batch.log"

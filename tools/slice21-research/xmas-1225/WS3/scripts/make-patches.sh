#!/usr/bin/env bash
# make-patches.sh <prototype clone> <out folder> <scratch clone path>
# Writes the WS3 patch set from the prototype clone's COMMITTED history (base 125cdc5 .. head), as three patches that
# apply in order to 125cdc5 and end at exactly the prototype's tree:
#   0001  the range rules, the one-at-a-time client and the superseded pair   (final content of four files)
#   0002  the control on the page                                             (page, page tests, view without the LOCK-9 line)
#   0003  the LOCK-9 line under the lowest C3                                 (the view's LOCK-9 hunks, its test)
# The prototype has later fixes on top of the LOCK-9 commit, so "the view without the LOCK-9 line" is made in a scratch
# clone: the head's view with the LOCK-9 commit's own diff applied in reverse. Nothing is committed anywhere; only the
# three patch files leave. Each file's first line names the base SHA.
set -eu
proto="$(cd "$1" && pwd)"; out="$2"; scratch="$3"; mkdir -p "$out"; out="$(cd "$out" && pwd)"
B=125cdc51395ac2b161da9423b30d9b26ec13ec4a; C2=231cf71; C3=f5ee656
HEADSHA=$(git -C "$proto" rev-parse HEAD)
VIEW=src/v2/porkchop/porkchop-view.ts
rm -rf "$scratch"; git clone -q --no-hardlinks "$proto" "$scratch"; cd "$scratch"; git checkout -q "$HEADSHA"
{
  echo "# base $B (origin/main, 2026-12-25). Apply first. WS3 date range, part 1: the rules (src/v2/porkchop/departure-range.ts: URL contract, bounds from the loaded data's coverage, five refusals, 60-day minimum), one compute at a time (serial-client.ts) and a pair that stops when superseded (dual-m-compute.ts). No page changes. From prototype head $HEADSHA (throwaway clone, never merged)."
  git diff $B $HEADSHA -- src/v2/porkchop/departure-range.ts src/v2/porkchop/serial-client.ts src/v2/porkchop/dual-m-compute.ts tests/v2-departure-range.test.mjs
} > "$out/0001-departure-range-rules.patch"
# The view without the LOCK-9 line: head, minus the LOCK-9 commit's diff.
git diff $C2 $C3 -- $VIEW | git apply -R
{
  echo "# base $B (origin/main, 2026-12-25). Apply after 0001. WS3 date range, part 2: the control on the porkchop page (from/to in the URL, two date inputs and Reset, five refusals, superseding compute, results tagged with the request they answer, pinned cell cleared with a reason, tour on the default range). Every new user-facing string is a [[COPY-WS3-nn]] token. From prototype head $HEADSHA."
  git diff $B $HEADSHA -- src/v2/app/porkchop/main.ts tests/v2-porkchop-date-range.test.mjs
  git diff $B -- $VIEW
} > "$out/0002-departure-range-control.patch"
git add -- $VIEW                       # index = the view without the LOCK-9 line
git show $HEADSHA:$VIEW > $VIEW        # work tree = the head's view
{
  echo "# base $B (origin/main, 2026-12-25). Apply after 0002. LOCK-9 (R-3) on the porkchop page: one line under the lowest C3 that states the departure step and half a step of the grid on screen, as token [[COPY-LOCK9-01]] with live numbers. From prototype head $HEADSHA (commit $C3)."
  git diff -- $VIEW
  git diff $B $HEADSHA -- tests/v2-lowest-c3-accuracy.test.mjs
} > "$out/0003-lowest-c3-half-step.patch"
git reset -q -- $VIEW
test -z "$(git status --porcelain -- src tests)" || { echo "scratch clone not back at the head"; exit 65; }
echo "prototype head $HEADSHA"
for f in "$out"/000*.patch; do echo "$(sha256sum "$f" | cut -c1-64)  $(wc -c < "$f") bytes  $(grep -c '^diff --git' "$f") files  $(basename "$f")"; done

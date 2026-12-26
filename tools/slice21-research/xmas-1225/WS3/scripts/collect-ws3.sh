#!/usr/bin/env bash
# collect-ws3.sh <store> <run clone>
# Assembles tools/slice21-research/xmas-1225/WS3 from the stream's work folder (<store>/ws3work). It copies; it
# changes nothing but (a) the lib-serve import path of the scripts, which differs between the work folder and the
# run folder, and (b) gzip -n -9 on the large raw readings. Evidence files are copied byte for byte.
set -eu
S="$1"; RUN="$2"; W=$S/ws3work; O=$W/out; D=$RUN/tools/slice21-research/xmas-1225/WS3
rm -rf "$D"; mkdir -p "$D"/{scripts,patches,layout,data,history}
# scripts
for f in "$W"/scripts/*; do
  case "$(basename "$f")" in pick-bodies.mjs|explore.mjs) ;; esac
  sed "s#'../../WS1/scripts/lib-serve.mjs'#'../../WS1/scripts/lib-serve.mjs'#" "$f" > "$D/scripts/$(basename "$f")"
done
cp "$W"/sweep-plan.json "$W"/sweep-plan-2060.json "$D"/scripts/
chmod +x "$D"/scripts/*.sh
# patches
cp "$W"/patches/*.patch "$W"/patches/INDEX.tsv "$D"/patches/
# tables at the top level (the ones the report quotes)
cp "$O"/reader-inventory.tsv "$O"/reader-hits-by-name.tsv "$O"/reader-hits.tsv "$D"/
cp "$O"/truth-sweep-by-group.tsv "$O"/truth-sweep-2060-by-group.tsv "$D"/
cp "$O"/truth-sweep-by-label.tsv "$O"/truth-sweep-checks.tsv "$O"/truth-sweep-control-by-label.tsv "$O"/truth-sweep-curve-recheck.tsv "$D"/
cp "$O"/truth-sweep-2060-by-label.tsv "$O"/truth-sweep-2060-checks.tsv "$O"/truth-sweep-2060-control-by-label.tsv "$O"/truth-sweep-2060-curve-recheck.tsv "$D"/
cp "$O"/cost-by-range.tsv "$O"/supersede.tsv "$O"/bounds-demo.tsv "$O"/copy-tokens.tsv "$O"/mutants-ws3.tsv "$D"/
cp "$O"/default-page-seven-no-lock9.tsv "$O"/default-page-seven-no-lock9-added-lines.tsv "$O"/default-page-seven-prototype.tsv "$O"/default-page-seven-prototype-added-lines.tsv "$D"/
cp "$O"/default-page-15-bodies-no-lock9.tsv "$O"/default-page-15-bodies-no-lock9-added-lines.tsv "$O"/default-page-15-bodies-prototype.tsv "$O"/default-page-15-bodies-prototype-added-lines.tsv "$O"/default-page-15-bodies-base-again.tsv "$D"/
cp "$O"/default-page-15-bodies-2060.tsv "$O"/default-page-15-bodies-2060-added-lines.tsv "$O"/default-page-15-bodies-ws2-loader.tsv "$D"/
# layout: tables, run record, screenshots
cp "$O"/layout/* "$D"/layout/
# raw readings behind the tables
for f in sweep-expected.json sweep-read.json sweep-expected-2060.json sweep-read-2060.json truth-sweep-control-checks.tsv truth-sweep-2060-control-checks.tsv \
         default-pages-base.json default-pages-prototype.json default-pages-no-lock9.json default-pages-known-bad.json default-pages-base-again.json default-pages-2060.json default-pages-ws2-loader.json; do
  [ -f "$O/$f" ] && gzip -n -9 -c "$O/$f" > "$D/data/$f.gz"
done
cp "$O"/sweep-curve.json "$O"/sweep-curve-2060.json "$O"/supersede-prototype.json "$O"/supersede-known-bad-no-queue.json "$O"/supersede-known-bad-stale.json "$O"/supersede-known-bad-old-grid.json \
   "$O"/bounds-demo-2040.json "$O"/bounds-demo-2060.json "$O"/page-numbers-base.json "$O"/page-numbers-prototype.json "$O"/page-numbers-no-lock9.json "$O"/curve-probe-99942-D5-2060.png "$D"/data/
cp "$S"/logs/ws3-proof-verify.summary "$D"/data/proof-verify-summary.txt
cp "$S"/logs/ws3-proof-golden.txt "$D"/data/proof-golden.txt
cp "$O"/sweep-expected-again-compare.txt "$D"/data/
gzip -n -9 -c "$S"/logs/ws3-mutants.log > "$D"/data/mutants-run.log.gz
cp "$W"/REPORT.md "$D"/REPORT.md
for f in ws3-final ws1-main ws3-no-lock9 ws3-on-ws2 ws2-loader ws3-bad-noqueue ws3-bad-stale ws3-bad-oldgrid ws3-bad-default; do cp "$S/tw/$f/.xmas-build.json" "$D/data/build-stamp-$f.json"; done
# history: what came before the final build, and the records of things that failed first
cp "$W"/fail-first-*.txt "$W"/related-tests-result.txt "$W"/related-tests-result-*.txt "$D"/history/
for f in "$D"/history/*.txt; do [ "$(stat -c %s "$f")" -gt 200000 ] && gzip -n -9 "$f"; done || true
for r in first-reading-f5ee656 second-reading-1fcf376 third-reading-42c3caa; do
  for t in truth-sweep-by-label.tsv truth-sweep-control-by-label.tsv truth-sweep-curve-recheck.tsv; do [ -f "$O/$r-$t" ] && cp "$O/$r-$t" "$D"/history/; done
done
cp "$O"/mutants-ws3-first-run-f5ee656.tsv "$O"/second-reading-1fcf376-mutants-ws3.tsv "$O"/mutants-ws3-third-run-42c3caa-one-survivor.tsv "$D"/history/
cp "$O"/truth-sweep-curve-recheck-first-criterion.tsv "$O"/truth-sweep-known-bad-by-label.tsv "$O"/truth-sweep-known-bad-checks.tsv "$O"/curve-probe-469219-R3.png "$D"/history/
cp "$O"/supersede-prototype-1fcf376-previous-grid-for-one-frame.json "$O"/supersede-known-bad-stale-on-1fcf376.json "$O"/supersede-M22-alone-on-42c3caa-masked-by-the-request-token.json "$D"/history/
mkdir -p "$D"/history/supersede-first-detector "$D"/history/supersede-at-42c3caa
cp "$O"/supersede-first-detector/* "$D"/history/supersede-first-detector/
cp "$O"/supersede-at-42c3caa/* "$D"/history/supersede-at-42c3caa/
# no file name with a space, no file over 10 MB
if find "$D" -name '* *' | grep -q .; then echo "A FILE NAME HAS A SPACE"; find "$D" -name '* *'; exit 1; fi
big=$(find "$D" -type f -size +10000k | wc -l); [ "$big" -eq 0 ] || { echo "A FILE IS OVER 10 MB"; find "$D" -type f -size +10000k; exit 1; }
echo "WS3 folder: $(find "$D" -type f | wc -l) files, $(du -sb "$D" | cut -f1) bytes, largest $(find "$D" -type f -printf '%s %p\n' | sort -n | tail -1)"

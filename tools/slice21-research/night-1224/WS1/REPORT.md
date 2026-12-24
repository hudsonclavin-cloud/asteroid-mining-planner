# S21-NIGHT-A WS1: ten bodies to 2060, raw responses kept

Dispatch: `S21_NIGHT_A_JPL_PULLS_2026-12-24.md` (Reviewed by Nova: 2026-12-24), WS1.
Host: Windows 11 laptop `HUD`, Node v26.7.0 (`node -v`). Branch `research/s21-night-1224`, cut from origin/main `125cdc5`.
Pull window: 2026-12-24 08:08:47Z to 08:18:15Z (UTC, from the manifests).

## What was run

- `scripts/` holds copies of the five 1219 scripts (`fetcher.mjs`, `full-pull.mjs`, `full-check.mjs`, `measure-pull.mjs`, `measure-analyze.mjs`). Nothing under `longrun-1219/` was edited.
  - Changed in the copies: output locations (everything under this folder, or under `WS1_ROOT` for the control) and the raw-saving step (`raw/<id>.txt.gz`, sha256 of the bytes as received before parsing, deterministic gzip, read-back check). The manifest gains `sha256_gz` and `seconds` columns, so `ok` moves from column 8 to column 10.
  - Also changed, because the dispatch's request rules require it: the 1219 fetcher waited 60 s and retried once. This copy retries only on HTTP 429/503 or a network failure, with a doubling wait from 15 s capped at 5 min, and stops after five refusals in a row. No retry happened: all 142 requests succeeded on the first attempt.
  - Deterministic gzip: zlib level 9, mtime 0, no file name. Byte 9 (OS) is set to 3. This host's zlib writes 0x0a there, so the `.gz` bytes no longer depend on the host. Gzip output can still differ between zlib versions; the raw sha256 is the identity.
- New: `scripts/night-checks.mjs` holds the four checks and an integrity check, and writes the `.tsv` files below.
- Order run: `full-pull.mjs` (112 requests), `measure-pull.mjs` (30 requests, 1 h truth for 2027, 2043, 2059), `full-check.mjs`, `measure-analyze.mjs` (BUILD_CORE is `src/v2/core` compiled outside the repository with the flags of `tests/v2-core-hermite.test.mjs`), `night-checks.mjs`.

## Counts

| | requests | accepted on first attempt | raw bytes | gz bytes |
|---|---|---|---|---|
| full pull (`pull-manifest.tsv`) | 112 | 112 | 47,643,491 | |
| 1 h measurement pulls (`measure-manifest.tsv`) | 30 | 30 | 56,953,362 | |
| total | 142 | 142 | 104,596,853 | 29,923,402 |

The largest `.gz` is 854,845 bytes, well under the 10 MB limit. No response was refused, so `raw/failed/` is empty.

Stitched rows per body, 2026-01-01 to 2060-12-31 TDB (`counts.tsv`): Sun, Venus, Earth, Mars, Saturn, Uranus and Neptune have 12,784 at 1 d. Moon has 25,567 at 12 h. Mercury and Jupiter have 51,133 at 6 h. Every count equals the plan.

## The four checks

| check | file | result |
|---|---|---|
| 0. integrity: gunzip(`raw/*.gz`) hashes to the manifest sha256, and the `.gz` to `sha256_gz` | `integrity.tsv` | PASS, 142 of 142 |
| 1. row counts equal the plan; every year seam's duplicate row is identical | `counts.tsv`, `pull-checks.tsv` | PASS: 112 of 112 requests, 102 of 102 seams identical, 10 of 10 stitched series |
| 2. overlap with `src/v2/data/horizons-inner-solar-system-2026-2040.json`, value for value per body | `overlap.tsv`, `overlap-check.tsv` | PASS: 5,479 of 5,479 identical for each of the six bodies; the byte-identity rebuild reproduces sha256 `b278dd55…9c15` (7,214,102 bytes) |
| 3. held-out interpolation error at the ruled LR-R1 step, at most 0.5 km (1219 method) | `errors.tsv`, `interp.tsv` | PASS, 10 of 10. Worst: Moon 12 h at 0.3171 km, Uranus 1 d at 0.3771 km |
| 4. raw sha256 against the 1219 `pull-manifest.tsv` and `measure-manifest.tsv` for the same URL | `sha-vs-1219.tsv` | counted: 0 equal, 142 different, 0 without a 1219 row |

### Check 4 finding: no raw hash matched 1219, but the values did

- None of the 142 raw hashes equals its 1219 counterpart. All 142 byte counts do.
- [Measured] Every Horizons response carries its own generation time in the header, for example `Ephemeris / API_USER Thu Dec 24 00:11:33 2026 Pasadena, USA      / Horizons`. Two runs of the same request therefore cannot share a raw sha256.
- [Measured] Every table derived from the bodies is byte-identical to the committed 1219 table: `errors.tsv` (300 rows), `overlap.tsv`, `bytes.tsv`, and columns 1 to 8 of `pull-checks.tsv` (`diff` reports nothing for all four).
- [Inferred] The bodies differ only in their header timestamp. This cannot be proved here, because the 1219 raw bodies are lost.
- Consequence: a raw-hash comparison cannot detect a JPL data change between runs. A future comparison should hash the `$$SOE`…`$$EOE` block, which this run's raw files make possible from now on.

Held-out worst error, all three windows, at the ruled step (km; `interp.tsv`):

| body | step | worst |
|---|---|---|
| Sun | 1 d | 3.7e-6 |
| Mercury | 6 h | 0.0784 |
| Venus | 1 d | 0.1818 |
| Earth | 1 d | 0.0990 |
| Moon | 12 h | 0.3171 |
| Mars | 1 d | 0.0092 |
| Jupiter | 6 h | 0.0347 |
| Saturn | 1 d | 0.2258 |
| Uranus | 1 d | 0.3771 |
| Neptune | 1 d | 0.3229 |

## Control (step 4)

I made a throwaway copy of `raw/` and both manifests outside the repository (`$WS1_ROOT`). In it, I changed one digit of `full_earth_2026-2060_1d`: X of the 2027-Jan-01 record went from `-2.540615081997716E+07` to `-3.540615081997716E+07`. I re-gzipped the file and left the manifest unchanged. Then I re-ran `full-check.mjs`, `measure-analyze.mjs` and `night-checks.mjs` on the copy.

`night-checks.mjs` exited 1. Integrity FAIL (1 response). Overlap FAIL: Earth 5,478 identical and 1 differing, and the byte-identity rebuild fails. Counts and interpolation passed, as they should, because one value changed and no row did. Details are in `control.tsv`.

## Request seconds

Request seconds are timed from sending the request to the last byte, per request, from the manifests.

| set | n | p50 | p95 | max |
|---|---|---|---|---|
| all | 142 | 3.335 | 4.229 | 5.947 |
| full pull | 112 | 3.345 | 4.381 | 5.947 |
| 1 h pulls | 30 | 3.085 | 4.123 | 4.152 |

The total of request seconds is 403.1 s. The wall time is 9 min 28 s, including the 1.1 s minimum gap.

## Files

`raw/` holds 142 `.txt.gz` files. The manifests are `pull-manifest.tsv` and `measure-manifest.tsv`. The 1219-format outputs are `pull-checks.tsv`, `overlap.tsv`, `bytes.tsv`, `errors.tsv`, `steps.candidate.tsv`, `full-summary.json` and `measure-result.json`. This run's checks are `integrity.tsv`, `counts.tsv`, `overlap-check.tsv`, `interp.tsv`, `sha-vs-1219.tsv`, `checks.tsv` and `control.tsv`.

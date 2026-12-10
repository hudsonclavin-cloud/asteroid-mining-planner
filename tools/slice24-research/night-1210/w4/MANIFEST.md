# W4 MANIFEST: every network request

COPY-VERSION of the dispatch: S21-NIGHT-RESEARCH-2026-12-10-A. Worker: Sonnet, workstream W4. Base: `research/s21-night-1210` after W3's commit.
Plain User-Agent `Mozilla/5.0 (research-client)`, no account, no login, no terms accepted. Requests to any one host were at least 1 s apart
(the two CORS probes to celestrak.org were 1.1 s apart). Raw bodies are kept outside the repo in `C:\Users\hudso\s21-night-store\W4\`
(nothing over 10 MB; the active-group JSON is the only body over 1 MB, 7,127,417 bytes, and is not committed).

## Requests

Rows 2 to 29 are the 28 successful body fetches (bytes and sha256 are of the decoded body, computed with Node `crypto`). Row 1 is the one
failed request: a CelesTrak terms URL I guessed before I had read the site map; the site returned 404. Per CelesTrak's own policy a non-200 should
stop a machine client, so I stopped guessing and followed the site's links instead. Two further probes are listed below the table.

Time column: where the exact request start time was printed by my fetch helper it is given to the millisecond; rows marked "~" were
fetched in the same minute but my console output cut the timestamp, so only the minute (and a second-level estimate from the store file's
write time) is known. Status column: for rows 19 to 27 the helper's printed line was truncated before the status field; the status is 200 by
inference from the body (a real file of the expected type, not an error page); the body files are in the store if Nova wants to check.

| # | URL | UTC time | HTTP | bytes (decoded body) | sha256 | where kept |
|---|---|---|---|---:|---|---|
| 1 | https://celestrak.org/webmaster/ca-terms.php? (a URL I guessed; not on the site) | 2026-12-10T04:49:52.681Z | 404 | 1225 | ba7333f452f7219729408538847aa6668791d79517cbe7ac8604728b0f6bb797 | not kept |
| 2 | https://celestrak.org/ | 2026-12-10T04:49:54.379Z | 200 | 9444 | aa36eb601d4a4228abb32ea6b6e5c8032cdda6acd725794b9e632d7e830f6a91 | store (same folder; small, not committed) |
| 3 | https://celestrak.org/usage-policy.php | 2026-12-10T04:49:58.864Z | 200 | 16642 | 36bc0cb8e3d610e0f94bc68f65ae68c0c17d95bffc5d1dd6217f83c7c31605cb | store (same folder; small, not committed) |
| 4 | https://celestrak.org/NORAD/documentation/gp-data-formats.php | 2026-12-10T04:50:00.511Z | 200 | 40339 | 3c460d4517ba9d9eba6abb0ad0dd3e0ba0ec28b359276466416e836fd13fbd2c | store (same folder; small, not committed) |
| 5 | https://celestrak.org/webmaster.php | 2026-12-10T04:50:02.189Z | 200 | 20489 | badbdff4dadfe53093b6b3d6eabc64f7a5102b42c371daef85ff1cebdd50b579 | store (same folder; small, not committed) |
| 6 | https://celestrak.org/NORAD/documentation/ | 2026-12-10T04:50:04.064Z | 200 | 12168 | c222265049ca2fe2b57a5b47d77600b5dd1711b6223dcef41d3834b099861c59 | store (same folder; small, not committed) |
| 7 | https://celestrak.org/NORAD/elements/ | 2026-12-10T04:50:24.180Z | 200 | 25302 | 86ae4e8be9a60ed2041ac06666aff15b971136d07f186138cdeb73e705dac082 | store (same folder; small, not committed) |
| 8 | https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=json | 2026-12-10T04:50:32.330Z | 200 | 7127417 | db8d1f71fe4fd003e3e8aaa5be177f784235a3c5096e3c3b5cea74ec8c5ce8cb | store (`C:\Users\hudso\s21-night-store\W4\`, >1 MB) |
| 9 | https://www.space-track.org/ | 2026-12-10T04:51:08.992Z | 200 | 0 | e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 | store (same folder; small, not committed) |
| 10 | https://www.space-track.org/documentation | 2026-12-10T04:51:10.520Z | 200 | 186711 | 97b3e5b63fb3c18fb423a83f10e393aa421136e138f4899f33278ced12b157a2 | store (same folder; small, not committed) |
| 11 | https://celestrak.org/publications/AIAA/2006-6753/ | 2026-12-10T04:51:23.385Z | 200 | 9167 | 90d738c4fd1cd473ff6b23eb0b1281716241e0c0e3e71822ac87d029196ca427 | store (same folder; small, not committed) |
| 12 | https://celestrak.org/publications/AIAA/2006-6753/AIAA-2006-6753.zip | 2026-12-10T04:51:30.639Z | 200 | 1248284 | 3642043b706c76be87cf012db3f22e04da6b80498d00f515e51879e0ffadc115 | store (`C:\Users\hudso\s21-night-store\W4\`, >1 MB) |
| 13 | https://celestrak.org/publications/AIAA/2006-6753/AIAA-2006-6753-summary.pdf | 2026-12-10T04:51:33.245Z | 200 | 153517 | e6b5c36ef35252eaf24a67aca08389589ad1e75b84d3dd5f38aa97188d8ec57f | store (same folder; small, not committed) |
| 14 | https://celestrak.org/publications/AIAA/2006-6753/AIAA-2006-6753-Rev3.pdf | 2026-12-10T04:51:35.168Z | 200 | 667908 | 3720341442fcda0d22c51c1803700e0921b63872e85f9576772ba28d4ec1d07d | store (same folder; small, not committed) |
| 15 | https://celestrak.org/publications/AIAA/2006-6753/faq.php | 2026-12-10T04:51:37.579Z | 200 | 13054 | 76d4cf9a193aff36e5b1212c229aada8429c6e57487521182d49555d77e5b4bc | store (same folder; small, not committed) |
| 16 | https://celestrak.org/software/vallado-sw.php | 2026-12-10T04:52:05.240Z | 200 | 13922 | ab8d91ae5c9738e6fef86f0af9fb4da57cd908db2e121d34a8da2dd8e53e32ab | store (same folder; small, not committed) |
| 17 | https://api.github.com/repos/CelesTrak/fundamentals-of-astrodynamics | 2026-12-10T04:52:13.361Z | 200 | 7203 | 164fb28851c03b963debef71c2ecd9488960175b39eebb226a8eae2e9aa76926 | store (same folder; small, not committed) |
| 18 | https://api.github.com/repos/CelesTrak/fundamentals-of-astrodynamics/git/trees/main?recursive=1 | 2026-12-10T04:52:15.064Z | 200 | 505181 | 90bc4739c0856a7fdd9aa6a54ef5c18e5ce9724a020155bac826b21dd98ba1fa | store (same folder; small, not committed) |
| 19 | https://raw.githubusercontent.com/CelesTrak/fundamentals-of-astrodynamics/main/datalib/SGP4-VER.TLE | ~04:52:22 | 200 | 8897 | 034f655fb7afffac65edc8c4a8b1a50b28cfa3e0b588d23f8e5989e8994d4bcc | store (same folder; small, not committed) |
| 20 | https://raw.githubusercontent.com/CelesTrak/fundamentals-of-astrodynamics/main/README.md | 2026-12-10T04:52:23.366Z | 200 | 4800 | 86a39c4bcf4b0b59befce8c6b0ac94bf1ae5c641e8f2591e3fa0ee329ac1952f | store (same folder; small, not committed) |
| 21 | https://raw.githubusercontent.com/CelesTrak/fundamentals-of-astrodynamics/main/datalib/readme.txt | ~04:52:25 | 200 | 2314 | 316b82ba464e44aa35fbc09bb80afe440a13b4951ea3b230f7fefbbadcba8500 | store (same folder; small, not committed) |
| 22 | https://raw.githubusercontent.com/CelesTrak/fundamentals-of-astrodynamics/main/LICENSE | 2026-12-10T04:52:26.214Z | 200 | 34273 | 4158b34679799b163c35dc82da55cbc5c21ef47a45764faa7eb259b84ae368cd | store (same folder; small, not committed) |
| 23 | https://raw.githubusercontent.com/CelesTrak/fundamentals-of-astrodynamics/main/software/matlab/SGP4/tmatverDec2015.out | ~04:52:27 | 200 | 142730 | 77a0c3f1a07069852f692e875d58794ce3686523f9438a1df18cec5cf655b5a1 | store (same folder; small, not committed) |
| 24 | https://raw.githubusercontent.com/CelesTrak/fundamentals-of-astrodynamics/main/NOTICE | ~04:52:3x | 200 | 650 | 3b90f5a746be2899b444e3794e74cf13ffe6183ea32f52498ba16522e5ca56bd | store (same folder; small, not committed) |
| 25 | https://pypi.org/pypi/sgp4/json | ~04:52:3x | 200 | 810285 | b680ffe7240610dbda842470d01adced1fa09b9c2f355969760f090d7de040bd | store (same folder; small, not committed) |
| 26 | https://registry.npmjs.org/satellite.js/latest | ~04:52:3x | 200 | 5558 | e7a10c2cc8d3ef87413de5a4e762cb4b642c9edf7ae8e0eb1caf482e27659916 | store (same folder; small, not committed) |
| 27 | https://raw.githubusercontent.com/brandon-rhodes/python-sgp4/master/README.rst | ~04:52:4x | 200 | 33521 | 76180d6b4f42af310c8566b309c1dfc269361489f07f7334ad58ee53eea68e30 | store (same folder; small, not committed) |
| 28 | https://celestrak.org/NORAD/elements/gp-statistics.php | 2026-12-10T04:53:09.728Z | 200 | 15093 | b7cc780a13aa033607fa2fa02fdcc8208d26d69de051c211f9caf425b95bc553 | store (same folder; small, not committed) |
| 29 | https://celestrak.org/satcat/boxscore.php | 2026-12-10T04:53:11.507Z | 200 | 44537 | d015dcd91873b1b490a79cb79d3859ad22703c352f1a65a8e21bbeb6a253073e | store (same folder; small, not committed) |

### Probes whose body was not kept

| # | Request | UTC | HTTP | bytes | note |
|---|---|---|---:|---:|---|
| 30 | GET https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=json with header `Origin: https://example.com` | 2026-12-10T04:51:00.717Z | 200 | 423 | response header `access-control-allow-origin: *`; body was the ISS record (not hashed, not kept) |
| 31 | OPTIONS the same URL with `Origin` and `Access-Control-Request-Method: GET` | ~2026-12-10T04:51:02Z | 204 | 0 | `access-control-allow-methods: GET, HEAD`, `access-control-allow-origin: *` |

## Totals

31 requests in all (28 successful body fetches in rows 2 to 29, 1 failed guess in row 1, 2 CORS probes in rows 30 and 31). Failures: 1 (404 on a guessed URL).
Retries: none. No request was repeated. Only one download of the `GROUP=active` list was made (CelesTrak enforces one per update).
Derived files in the store (not requests): text renderings of the HTML pages (`*.txt`), the unzipped SGP4 archive (`C:\Users\hudso\s21-night-store\w4-zip\`), analysis scripts.

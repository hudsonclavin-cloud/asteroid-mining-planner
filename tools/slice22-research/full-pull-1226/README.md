# Full catalog pull: JPL positions for all 41,906 bodies

Written by Nova, 2026-12-26, on Hudson's go (ruling 2 of 2026-12-24, given 2026-12-26). Slice 22 pre-research: evidence, not product. Nothing on the site changes.

## Run it

    node tools/slice22-research/full-pull-1226/run.mjs

The same command starts it and resumes it. `--status` shows progress from a second window. `--verify` re-hashes every stored file. No `npm ci` is needed: plain Node, no packages.

## What it does

One JPL Horizons request per body: heliocentric ICRF state vectors, TDB, every 7 days from 2026-01-01 to 2060-12-27 (1,827 epochs). The request shape and the header checks are those of Night A (`../validation-1224/`), which measured 198 of 200 sampled bodies this way.

| Choice | Why |
|---|---|
| To 2060, not 2046 | Slice 21 extends the planets to 2060. A pull that stopped at 2046 would have to be repeated. The first 1,044 epochs are exactly Night A's. |
| Lowest cached C3 first | If the run stops early, the bodies people look at first are already done. |
| 0.25 s between requests (Night A: 1.1 s) | JPL's API terms ask for one request at a time and give no spacing. Night A's requests took 3.5 s on average and did not depend on the size of the answer, so the pause was the only part we control. |
| One request at a time | JPL's terms: "You agree to submit only one API request at a time (no simultaneous requests)." A second copy refuses to start. |

## Where the data goes

`aster-truth-full` in the home folder, outside the repository: about 5 GB in 41,906 files [estimate: 74 kB per body on Night A, scaled to 1,827 epochs].

- `batches/001` to `batches/084`: 500 bodies each. `<body>.txt.gz` is JPL's answer as received; `journal.tsv` has one line per body (time, sha256 of the raw and gzipped file, sha256 of the data block alone, JPL's solution id and date, element epoch, target name, note).
- `SEALED.json`: the checkpoint. Written when a batch is complete, its journal has been re-read from disk, and every file in it has been re-hashed.
- `control.json`: 433 Eros against the committed truth (`tests/fixtures/v2/nea-drift-truth-2026-2046.json`), checked before the first body.
- `run.log`, `sessions.jsonl` (each start: time, host, Node, commit), `order.json`, `COMPLETE.json` at the end.

The journals and seals go into git when the run is done. The raw answers do not.

## When something goes wrong

| Event | What happens |
|---|---|
| Crash, reboot, closed window, dead battery | Run the command again. At most one body is asked for twice. |
| No network, or a Wi-Fi sign-in page | It waits and tries again, up to 5 minutes apart, for as long as it takes. |
| JPL busy (HTTP 429 or 5xx) | It waits 1 minute, doubling up to 30. |
| HTTP 401 or 403, ten bad answers in a row, the control off, the disk nearly full | It stops and says why. |
| JPL has no path for a body (for example one that hit the Earth) | Recorded as failed with JPL's own sentence; the run goes on. |

Comets with several apparitions: Night A's rule first (the one record whose year is the catalog epoch's year), then the exact designation with the nearest year. The choice is in the journal note.

## Tested, and not tested

`selftest.mjs` runs everything against a fake JPL on this machine: 35 checks, all passing (Linux, Node v22.23.5). It includes the 198 real Night A answers, repeated hard kills, a torn journal line, a flipped bit, and a count of overlapping requests (never more than one). Four planted faults (no lock, torn lines kept, short answers accepted, a worker that outlives its parent) each fail it.

Not tested here, because this was written where JPL is unreachable: a real request with the 2060 end date, and the Windows stay-awake call. The first shows in the first minute of the run (the control). For the second, set sleep to Never while plugged in.

## Measuring the finished pull (added 2026-12-26)

    node tools/slice22-research/full-pull-1226/measure.mjs

Offline: it sends no request, and it only reads the store. It re-hashes and reads every answer, then measures how far each method ends up from JPL. Results go to `Downloads\s22-measure`: one small file per checkpoint, plus copies of the journals. The same command goes on where it stopped. Half the processor's threads by default (`--workers N`).

| Column | Meaning |
|---|---|
| `int20_km`, `int35_km` | Largest distance from JPL to 2045-12-28 and to 2060-12-27, integrating from JPL's first state (2026-01-01) with the planets, the Moon, 13 large asteroids, relativity and JPL's own push terms |
| `nopush20_km`, `nopush35_km` | The same without the push terms, for bodies that have them |
| `snap20_km` | Today's site: two-body motion from the catalog's stored state, to 2045 |
| `anchor91_20_km`, `anchor91_35_km` | Two-body motion restarted from JPL every 91 days |
| `stale_km` | Distance between the catalog's stored state and JPL's current orbit at the stored state's own date |
| `earth_km` and the others | Closest pass to each planet found while integrating |

`measure-lib.mjs` is a JavaScript port of `../integrator-198-1226/independent.c` with the large asteroids added. `rk853.json` holds the Dormand-Prince coefficients as SciPy prints them. Solar radiation pressure (`AMRAT`) uses 1361 W/m2 and full absorption; JPL's exact convention was not checked, so treat bodies with a nonzero `AMRAT` as unproven.

**Checked before use, on Night A's 198 bodies** (Linux, Node v22.23.5):

- Integrator: 197 of 198 under 1,000 km. Against the burn's integrator on the same bodies the largest distances differ by 0.17 km at the median. 67P, a comet: 0.9 km.
- Stale orbits: 2010 XB73 1.782e8 km, 2008 JW2 7.12e6 km, 2021 N1 1.81e6 km. Night A reported 1.79e8, 7.1e6 and 1.8e6 by its own route, one day away from the stored date.
- Restart every 91 days: 195 of 198 under 100,000 km, as Night A.
- One altered character in an answer: `hash_ok` false. A missing file and a torn file: reported as errors, exit code 1. Stopping and starting again: only the missing checkpoint runs.
- Planted physics faults, bodies under 1,000 km (197 when right): push sign flipped 193, planets' pull on the Sun with the wrong sign 0, Moon misplaced 0, comet delay ignored 196.
- 2046 to 2060: a made-up 1,827-week answer with a 5 km error in its last week gives `int35_km` 5.000 on that date.

Not tested: Windows.

## The measured result (added 2026-12-27)

`results/` holds the output of `measure.mjs` on the full pull (HUD, 2026-12-26: 84 checkpoints, 41,906 bodies, 0 errors, 142 s) and
copies of the pull's journals, with the sha256 of every raw answer. The raw answers (about 5 GB) stay on the laptop.
`summarize.py` writes `results/stale-orbits.tsv` (1,141 stored orbits off by 1,000 km or more; 477 by 100,000; 75 by 10 million)
and `results/misses-over-1000km.tsv` (42 bodies the integrator misses by 1,000 km or more to 2045; 4 by 100,000).

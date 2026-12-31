#!/usr/bin/env node
// Regenerate the four rolling sky-data files for a new window (S21-R6, S21-R7, LOCK-12).
//
//   node tools/build/refresh-rolling-sky.mjs [--today YYYY-MM-DD] [--keep-intermediates]
//
// The window is 151 days inclusive (S21-R7) and starts the day before --today (default: today, UTC).
// What it does, in order, and it stops at the first failure with the tracked files untouched:
//   1. refuses a tree with uncommitted changes to tracked files;
//   2. runs the four Horizons fetchers one after another, each limited (--only=) to the series the rolling files
//      are built from; every request goes through tools/build/horizons-fetch.mjs (one at a time, back-off,
//      application User-Agent);
//   3. builds the four files into a temporary folder with the existing builders;
//   4. checks every series: same bodies as the committed file, first and last sample on the window's dates,
//      even spacing, the expected number of samples;
//   5. copies the four files into src/v2/data/ and rewrites tools/slice21-research/sky-roll/provenance.json
//      (tests/v2-rolling-provenance.test.mjs holds the two together);
//   6. removes the fetched intermediates.
// It does not run the tests, commit, push or open a pull request: the workflow that calls it does the first two
// in its own steps, and a person merges.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { horizonsUserAgent } from './horizons-fetch.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const WINDOW_DAYS_INCLUSIVE = 151;
const DAY_MS = 86_400_000;
const UNIX_EPOCH_JD = 2_440_587.5;
const PROVENANCE_PATH = 'tools/slice21-research/sky-roll/provenance.json';

/** The series each rolling file is built from: fetcher, its flag, the files it must write, the builder. */
export const ROLLING_FILES = [
  {
    out: 'src/v2/data/horizons-inner-system-rolling.json',
    builder: 'tools/slice2-research/build-fixture.mjs',
    dataDir: 'tools/slice2-research/data',
    fetches: [{ fetcher: 'tools/slice2-research/fetch-horizons.mjs', flags: [], only: ['daily-sun.json', 'daily-mercury.json', 'daily-venus.json', 'daily-earth.json', 'daily-moon.json', 'daily-mars.json'] }],
  },
  {
    out: 'src/v2/data/horizons-jupiter-system-rolling.json',
    builder: 'tools/slice3-research/build-jupiter-system-fixture.mjs',
    dataDir: 'tools/slice3-research/data',
    fetches: [
      { fetcher: 'tools/slice3-research/fetch-horizons.mjs', flags: [], only: ['daily-jupiter.json', '3h-europa.json', '6h-ganymede.json', '12h-callisto.json'] },
      { fetcher: 'tools/slice3-research/fetch-horizons.mjs', flags: ['--io-extension'], only: ['1h-io.json'] },
    ],
  },
  {
    out: 'src/v2/data/horizons-mars-system-rolling.json',
    builder: 'tools/slice6-research/build-mars-system-fixture.mjs',
    dataDir: 'tools/slice6-research/data',
    fetches: [{ fetcher: 'tools/slice6-research/fetch-horizons.mjs', flags: [], only: ['mars-1d.json', 'phobos-30m.json', 'deimos-1h.json'] }],
  },
  {
    out: 'src/v2/data/horizons-saturn-system-rolling.json',
    builder: 'tools/slice4-research/build-saturn-system-fixture.mjs',
    dataDir: 'tools/slice4-research/data',
    fetches: [
      { fetcher: 'tools/slice4-research/fetch-horizons.mjs', flags: [], only: ['daily-saturn.json', '12h-titan.json', '3h-rhea.json', 'daily-iapetus.json', '3h-dione.json'] },
      { fetcher: 'tools/slice4-research/fetch-horizons.mjs', flags: ['--tethys-extension'], only: ['1h-tethys.json'] },
      { fetcher: 'tools/slice4-research/fetch-horizons.mjs', flags: ['--mimas-extension'], only: ['1h-mimas.json'] },
      { fetcher: 'tools/slice4-research/fetch-horizons.mjs', flags: ['--enceladus-extension'], only: ['1h-enceladus.json'] },
    ],
  },
];

const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);
const jdOfDate = (date) => Date.parse(`${date}T00:00:00Z`) / DAY_MS + UNIX_EPOCH_JD;
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** The window for a run on `today` (YYYY-MM-DD, UTC): it starts the day before and is 151 days inclusive. */
export function windowFor(today) {
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today) || !Number.isFinite(todayMs) || isoDate(todayMs) !== today) {
    throw new Error(`--today must be a real date as YYYY-MM-DD, got ${today}`);
  }
  const startDate = isoDate(todayMs - DAY_MS);
  const endDate = isoDate(todayMs - DAY_MS + (WINDOW_DAYS_INCLUSIVE - 1) * DAY_MS);
  return { startDate, endDate, startJd: jdOfDate(startDate), endJd: jdOfDate(endDate), timeScale: 'TDB', daysInclusive: WINDOW_DAYS_INCLUSIVE };
}

/** Problems with one built file against the window and the file it replaces; an empty list means it is good. */
export function checkRollingFile(built, previous, window) {
  const problems = [];
  const names = Object.keys(built.targets ?? {});
  const previousNames = Object.keys(previous.targets ?? {});
  if (names.join(',') !== previousNames.join(',')) {
    problems.push(`bodies are ${names.join(',') || '(none)'}, the committed file has ${previousNames.join(',')}`);
  }
  for (const key of ['source', 'frame', 'timeScale']) {
    if (built[key] !== previous[key]) {
      problems.push(`${key} is ${JSON.stringify(built[key])}, the committed file has ${JSON.stringify(previous[key])}`);
    }
  }
  for (const name of names) {
    const records = built.targets[name].records;
    if (!Array.isArray(records) || records.length < 2) {
      problems.push(`${name}: fewer than two samples`);
      continue;
    }
    const first = records[0][0];
    const last = records.at(-1)[0];
    if (first !== window.startJd) problems.push(`${name}: first sample JD ${first}, the window starts at ${window.startJd}`);
    if (last !== window.endJd) problems.push(`${name}: last sample JD ${last}, the window ends at ${window.endJd}`);
    const previousRecords = previous.targets?.[name]?.records;
    if (Array.isArray(previousRecords) && previousRecords.length !== records.length) {
      problems.push(`${name}: ${records.length} samples, the committed file has ${previousRecords.length}`);
    }
    const step = (last - first) / (records.length - 1);
    const uneven = records.findIndex((row, i) => i > 0 && Math.abs(row[0] - records[i - 1][0] - step) > 1e-6);
    if (uneven !== -1) problems.push(`${name}: uneven spacing at sample ${uneven}`);
    const bad = records.findIndex((row) => row.length !== 7 || row.some((value) => typeof value !== 'number' || !Number.isFinite(value)));
    if (bad !== -1) problems.push(`${name}: sample ${bad} is not seven finite numbers`);
  }
  return problems;
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28, ...options });
  return { status: result.status, out: `${result.stdout ?? ''}${result.stderr ?? ''}` };
}

function main() {
  const argv = process.argv.slice(2);
  const todayIndex = argv.indexOf('--today');
  const today = todayIndex === -1 ? isoDate(Date.now()) : argv[todayIndex + 1];
  const keepIntermediates = argv.includes('--keep-intermediates');
  const window = windowFor(today);
  const startedAt = new Date().toISOString();

  const dirty = run('git', ['status', '--porcelain', '--untracked-files=no']).out.trim();
  if (dirty !== '') {
    throw new Error(`Refusing to regenerate from a tree with uncommitted changes:\n${dirty}`);
  }
  const generatorCommit = run('git', ['rev-parse', 'HEAD']).out.trim();
  console.log(`window ${window.startDate} to ${window.endDate} TDB (${window.daysInclusive} days), commit ${generatorCommit.slice(0, 7)}, ${horizonsUserAgent()}`);

  const intermediateDirs = ROLLING_FILES.map((file) => path.join(repoRoot, file.dataDir, `${window.startDate}_${window.endDate}`));
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rolling-sky-'));
  let requests = 0;
  const fetchedAt = [];
  try {
    for (const file of ROLLING_FILES) {
      for (const fetch of file.fetches) {
        const args = [fetch.fetcher, window.startDate, window.endDate, ...fetch.flags, `--only=${fetch.only.join(',')}`];
        console.log(`node ${args.join(' ')}`);
        const result = run(process.execPath, args);
        if (result.status !== 0) {
          throw new Error(`${fetch.fetcher} ${fetch.flags.join(' ')} failed (exit ${result.status}):\n${result.out.slice(-2000)}`);
        }
        requests += (result.out.match(/^fetching /gm) ?? []).length;
      }
    }
    const built = [];
    ROLLING_FILES.forEach((file, index) => {
      const builtPath = path.join(tempDir, path.basename(file.out));
      const result = run(process.execPath, [file.builder, builtPath, intermediateDirs[index]]);
      if (result.status !== 0) {
        throw new Error(`${file.builder} failed (exit ${result.status}):\n${result.out.slice(-2000)}`);
      }
      const bytes = fs.readFileSync(builtPath);
      const problems = checkRollingFile(JSON.parse(bytes), JSON.parse(fs.readFileSync(path.join(repoRoot, file.out), 'utf8')), window);
      if (problems.length > 0) {
        throw new Error(`${file.out} failed its checks:\n  ${problems.join('\n  ')}`);
      }
      for (const name of file.fetches.flatMap((fetch) => fetch.only)) {
        fetchedAt.push(JSON.parse(fs.readFileSync(path.join(intermediateDirs[index], name), 'utf8')).fetchedAtUtc);
      }
      built.push({ file, bytes });
    });
    // Every file passed: only now do the tracked files change.
    for (const { file, bytes } of built) {
      fs.writeFileSync(path.join(repoRoot, file.out), bytes);
    }
    fetchedAt.sort();
    const provenance = {
      window,
      retrievedAtUtc: fetchedAt[0],
      retrievedAtUtcLast: fetchedAt.at(-1),
      host: { name: os.hostname(), platform: `${process.platform} ${process.arch}`, release: os.release() },
      node: process.version,
      generatorCommit,
      generator: 'tools/build/refresh-rolling-sky.mjs',
      userAgent: horizonsUserAgent(),
      horizonsRequests: requests,
      files: built.map(({ file, bytes }) => ({ path: file.out, bytes: bytes.length, sha256: sha256(bytes) })),
    };
    fs.writeFileSync(path.join(repoRoot, PROVENANCE_PATH), `${JSON.stringify(provenance, null, 2)}\n`);
    console.log(`wrote ${built.length} rolling files and ${PROVENANCE_PATH}; ${requests} Horizons requests; started ${startedAt}, ended ${new Date().toISOString()}`);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
    if (!keepIntermediates) {
      for (const dir of intermediateDirs) fs.rmSync(dir, { recursive: true, force: true });
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

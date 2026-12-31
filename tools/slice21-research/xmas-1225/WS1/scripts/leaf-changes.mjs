// node leaf-changes.mjs <clone> [--out file.json]
// WS1 step 3 (iii), Node route: how many bodies change leaf cell between two consecutive accepted replies, with the
// real catalog and the product's own partition and propagator.
//   LIVE: replies 0.2 s apart (the cadence Night B measured, 290 replies in 60 s) for 10 minutes of simulated time
//         from 2026-12-25 TDB, plus the same 10 minutes at 1 s spacing as a sensitivity check.
//   Scrub: one reply per jump of 30 min (one ArrowRight step), 1 h, 3 h, 6 h, 1 d, 7 d; 200 replies each.
// A reply "needs a rebuild" when at least one body's leaf key differs from the previous reply's.
import fs from 'node:fs';
import { loadClone, leafKeys, quantiles, T0_TDB_SECONDS } from './node-lib.mjs';

const argv = process.argv.slice(2);
const out = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : null;
const lib = await loadClone(argv[0], `xmas-ws1-leaf-${process.pid}`);

function run(label, stepSeconds, replies) {
  let previous = leafKeys(lib, lib.propagate(T0_TDB_SECONDS));
  const changes = [];
  const leafCounts = [previous.leafCount];
  for (let k = 1; k <= replies; k += 1) {
    const next = leafKeys(lib, lib.propagate(T0_TDB_SECONDS + k * stepSeconds));
    let changed = 0;
    for (let i = 0; i < next.keys.length; i += 1) if (next.keys[i] !== previous.keys[i]) changed += 1;
    changes.push(changed);
    leafCounts.push(next.leafCount);
    previous = next;
  }
  const withChange = changes.filter((c) => c > 0).length;
  const row = {
    label, stepSeconds, replies, simulatedSeconds: stepSeconds * replies,
    repliesNeedingRebuild: withChange, shareNeedingRebuild: withChange / replies,
    bodiesChangedPerReply: quantiles(changes), totalBodyChanges: changes.reduce((s, c) => s + c, 0),
    leafCountMin: Math.min(...leafCounts), leafCountMax: Math.max(...leafCounts),
    meanSecondsBetweenRebuilds: withChange ? (stepSeconds * replies) / withChange : null,
  };
  console.log(`${label.padEnd(22)} step ${String(stepSeconds).padStart(7)} s  replies ${replies}  need rebuild ${withChange} (${(100 * row.shareNeedingRebuild).toFixed(1)}%)  bodies changed per reply p50 ${row.bodiesChangedPerReply.p50} p95 ${row.bodiesChangedPerReply.p95} max ${row.bodiesChangedPerReply.max}  leaf cells ${row.leafCountMin}-${row.leafCountMax}`);
  return row;
}

// --sets picks which rows to compute (each row costs about 0.3 s per reply on the cloud host), e.g. --sets live02,scrub1800
const SETS = {
  live02: ['LIVE 0.2 s (10 min)', 0.2, 3000],
  live1: ['LIVE 1 s (10 min)', 1, 600],
  scrub1800: ['scrub 30 min', 1800, 200],
  scrub3600: ['scrub 1 h', 3600, 200],
  scrub10800: ['scrub 3 h', 10800, 200],
  scrub21600: ['scrub 6 h', 21600, 200],
  scrub86400: ['scrub 1 d', 86400, 200],
  scrub604800: ['scrub 7 d', 604800, 200],
};
const wanted = argv.includes('--sets') ? argv[argv.indexOf('--sets') + 1].split(',') : Object.keys(SETS);
const rows = wanted.map((name) => run(...SETS[name]));
if (out) fs.writeFileSync(out, JSON.stringify({ node: process.version, clone: lib.clone, bodies: lib.bodies.length, t0TdbSeconds: T0_TDB_SECONDS, rows }, null, 1));

// node make-tables.mjs <WS1/data folder> <WS1 folder>
// Writes the WS1 tables (.tsv) from the result files. Nothing is typed by hand: a number in a table is a number in
// a result file, rounded for reading (milliseconds to 0.1, seconds to 0.01).
import fs from 'node:fs';
import path from 'node:path';

const [dataDir, outDir] = process.argv.slice(2).map((p) => path.resolve(p));
const read = (rel) => JSON.parse(fs.readFileSync(path.join(dataDir, rel), 'utf8'));
const exists = (rel) => fs.existsSync(path.join(dataDir, rel));
const r1 = (v) => (typeof v === 'number' && Number.isFinite(v) ? (Math.round(v * 10) / 10).toFixed(1) : 'n/a');
const write = (name, header, rows) => {
  fs.writeFileSync(path.join(outDir, name), [header.join('\t'), ...rows.map((row) => row.join('\t'))].join('\n') + '\n');
  console.log(`${name}: ${rows.length} rows`);
};
const q = (name, route, source, s) => [name, route, s?.count ?? 'n/a', r1(s?.p50), r1(s?.p95), r1(s?.max), source];

// 1. Cost split of one accepted reply on the unfixed code.
{
  const rows = [];
  const browser = read('split-bad-diag-live.json');
  const pieces = browser.diag.replyPieces;
  const label = {
    updateMs: 'handler: updateVisibleState() in the message handler (whole)', copyMs: 'buffer copy into vectors', mapMs: 'per-body object map (positions in km)',
    partitionMs: 'partition (partitionSlice9HybridPositions)', removeMs: 'mesh removal', meshCreateMs: 'mesh creation (one InstancedMesh per leaf)',
    copyLastMs: 'copy into last positions', matrixLoopMs: 'matrix loop (cell visibility and instance matrices)', pointsLoopMs: 'far-field points update (per-body loop)',
    cellUpdateMs: 'cell renderer update (whole)', asteroidUpdateMs: 'AsteroidRenderer.update (whole)',
  };
  for (const [key, text] of Object.entries(label)) if (pieces[key]) rows.push(q(text, 'browser, performance.now in the page', 'split-bad-diag-live.json', pieces[key]));
  const after = browser.diag.framesAfterReply;
  if (after.updateMs) rows.push(q('first frame after the reply: updateVisibleState()', 'browser', 'split-bad-diag-live.json', after.updateMs));
  if (after.renderMs) rows.push(q('first frame after the reply: renderer.render (the upload would be here)', 'browser', 'split-bad-diag-live.json', after.renderMs));
  const node = read('node-cost-bad-diag-default.json');
  const nodePieces = { ...(node.pieces ?? node.summary?.pieces ?? {}), totalMs: node.unfixed.totalMs };
  const nodeLabel = { totalMs: 'copy + AsteroidRenderer.update (whole)', ...label, updateMs: 'AsteroidRenderer.update with a new revision (whole)' };
  for (const [key, text] of Object.entries(nodeLabel)) if (nodePieces[key]) rows.push(q(text, 'Node, no browser', 'node-cost-bad-diag-default.json', nodePieces[key]));
  rows.push(q('AsteroidRenderer.update with no new reply (idle)', 'Node, no browser', 'node-cost-bad-diag-default.json', node.idleUpdateMs));
  write('cost-split.tsv', ['piece', 'route', 'n', 'p50_ms', 'p95_ms', 'max_ms', 'source_file'], rows);
}

// 2. Decisive checks (i) and (ii).
{
  const rows = [];
  const normal = read('split-bad-diag-live.json'); const bump = read('check-i-bump-only.json'); const skip = read('check-ii-skip-rebuild.json');
  rows.push(q('unfixed, normal reply: handler update', 'browser', 'split-bad-diag-live.json', normal.diag.replyPieces.updateMs));
  rows.push(q('check (i): revision bumped, positions unchanged: handler update', 'browser', 'check-i-bump-only.json', bump.diag.replyPieces.updateMs));
  rows.push(q('check (ii): new positions, rebuild skipped: handler update', 'browser', 'check-ii-skip-rebuild.json', skip.diag.replyPieces.updateMs));
  rows.push(['frame p50 / p95 ms: normal, check (i), check (ii)', 'browser', '', `${r1(normal.frames.p50)} / ${r1(bump.frames.p50)} / ${r1(skip.frames.p50)}`, `${r1(normal.frames.p95)} / ${r1(bump.frames.p95)} / ${r1(skip.frames.p95)}`, '', 'same three files']);
  const node = read('node-cost-bad-default.json');
  rows.push(q('unfixed, normal reply: copy + update', 'Node', 'node-cost-bad-default.json', node.unfixed.totalMs));
  rows.push(q('check (i): revision bumped, positions unchanged', 'Node', 'node-cost-bad-default.json', node.checkI_bumpOnlyMs));
  rows.push(q('check (ii): new positions, no revision bump (no rebuild)', 'Node', 'node-cost-bad-default.json', node.checkII_skipRebuildMs));
  rows.push(q('idle update, no reply (known-good control)', 'Node', 'node-cost-bad-default.json', node.idleUpdateMs));
  for (const name of ['p1', 'p123']) {
    if (!exists(`node-cost-${name}-default.json`)) continue;
    const proto = read(`node-cost-${name}-default.json`);
    rows.push(q(`prototype ${name}: one applied reply, copy + update`, 'Node', `node-cost-${name}-default.json`, proto.unfixed.totalMs));
    rows.push(q(`prototype ${name}: idle update, no reply`, 'Node', `node-cost-${name}-default.json`, proto.idleUpdateMs));
  }
  write('decisive-checks.tsv', ['case', 'route', 'n', 'p50_ms', 'p95_ms', 'max_ms', 'source_file'], rows);
}

// 3. Decisive check (iii): bodies that change leaf cell per reply.
{
  const rows = [];
  for (const file of ['leaf-changes-node-live02.json', 'leaf-changes-node-a.json', 'leaf-changes-node-b.json']) {
    if (!exists(file)) continue;
    for (const row of read(file).rows) {
      rows.push([row.label, 'Node, worker math restated, real catalog', row.stepSeconds, row.replies, row.repliesNeedingRebuild, (100 * row.shareNeedingRebuild).toFixed(1),
        row.bodiesChangedPerReply.p50, row.bodiesChangedPerReply.p95, row.bodiesChangedPerReply.max, row.leafCountMin, row.leafCountMax, file]);
    }
  }
  if (exists('scrub/bad-diag-scrub-1440-d0.json')) {
    const changes = read('scrub/bad-diag-scrub-1440-d0.json').diag.leafChangesPerReply.slice().sort((a, b) => a - b);
    const at = (p) => changes[Math.min(changes.length - 1, Math.floor(p * changes.length))];
    rows.push(['scrub in the page, a 30-minute key every 33 ms', 'browser, instrumented unfixed build', 'n/a', changes.length, changes.filter((v) => v > 0).length,
      (100 * changes.filter((v) => v > 0).length / changes.length).toFixed(1), at(0.5), at(0.95), changes[changes.length - 1], 'n/a', 'n/a', 'scrub/bad-diag-scrub-1440-d0.json']);
  }
  const live = read('split-bad-diag-live.json').diag.leafChangesPerReply.slice().sort((a, b) => a - b);
  rows.push(['LIVE in the page, 60 s', 'browser, instrumented unfixed build', 'n/a', live.length, live.filter((v) => v > 0).length, (100 * live.filter((v) => v > 0).length / live.length).toFixed(1),
    live[Math.floor(0.5 * live.length)], live[Math.floor(0.95 * live.length)], live[live.length - 1], 'n/a', 'n/a', 'split-bad-diag-live.json']);
  write('leaf-changes.tsv', ['case', 'route', 'step_s', 'replies', 'replies_needing_rebuild', 'share_percent', 'bodies_changed_p50', 'bodies_changed_p95', 'bodies_changed_max', 'leaf_cells_min', 'leaf_cells_max', 'source_file'], rows);
}

// 4. Correctness of each prototype against the unfixed code.
{
  const rows = [];
  for (const name of ['p1', 'p2', 'p13', 'p123', 'final-uir1']) {
    const file = `correctness-${name}.json`;
    if (!exists(file)) continue;
    const c = read(file);
    for (const [label, s] of [['control: unfixed against unfixed (must be clean)', c.good], ['control: check forced to "unchanged" (must be caught)', c.bad], ['control: never rebuilds after its first update (must be caught)', c.bad2], [`prototype ${name} against unfixed`, c.prototypeVsUnfixed]]) {
      if (!s) continue;
      rows.push([name, label, c.times, s.comparisons, s.drawnInstancesCompared, s.maxAbsDifference, s.statsMismatches, s.picksCompared, s.pickHits, s.pickMismatches, s.firstDifferingOffsetSeconds ?? 'none', file]);
    }
  }
  write('correctness.tsv', ['prototype', 'comparison', 'sampled_times', 'comparisons_time_x_camera', 'drawn_instances_compared', 'max_abs_difference', 'cell_or_visible_count_mismatches', 'pick_rays', 'pick_hits', 'pick_mismatches', 'first_differing_offset_s', 'source_file'], rows);
}

// 5. The numbers set against Nova's PROPOSED thresholds (no ruling). Candidate: the exact patch files on the UI-R1
//    reconstruction (final-uir1), controls from the same batch.
{
  const cand = read('final/final-uir1-live-1440-d0.json'); const cand300 = read('final/final-uir1-live-1440-d300.json');
  const candPaused = read('final/final-uir1-paused-1440-d0.json'); const mainPaused = read('final/main-r3-paused-1440-d0.json');
  const main300 = read('final/main-r3-live-1440-d300.json'); const bad = read('final/bad-r3-live-1440-d0.json');
  const mainLive = read('proto/main-r2-live-1440-d0.json');
  const diagLive = exists('split-p123-diag-live.json') ? read('split-p123-diag-live.json') : null;
  const diagPaused = exists('split-p123-diag-paused.json') ? read('split-p123-diag-paused.json') : null;
  const rows = [
    ['LIVE frame p50 equal to main\'s', 'candidate LIVE, natural reply cadence', r1(cand.frames.p50), 'main LIVE with replies 300 ms late (accepts 0 replies, the laptop state of main)', r1(main300.frames.p50), r1(cand.frames.p50 - main300.frames.p50), `candidate accepted ${cand.worker.accepted} replies; main accepted ${main300.worker.accepted}`],
    ['LIVE frame p50 equal to main\'s', 'candidate LIVE, natural reply cadence', r1(cand.frames.p50), 'main paused', r1(mainPaused.frames.p50), r1(cand.frames.p50 - mainPaused.frames.p50), ''],
    ['LIVE frame p50 equal to main\'s', 'candidate LIVE, natural reply cadence', r1(cand.frames.p50), 'candidate paused', r1(candPaused.frames.p50), r1(cand.frames.p50 - candPaused.frames.p50), ''],
    ['LIVE frame p50 equal to main\'s', 'candidate LIVE, replies 300 ms late', r1(cand300.frames.p50), 'main LIVE with replies 300 ms late', r1(main300.frames.p50), r1(cand300.frames.p50 - main300.frames.p50), `candidate accepted ${cand300.worker.accepted} replies`],
    ['LIVE frame p50 equal to main\'s', 'candidate LIVE, natural reply cadence', r1(cand.frames.p50), 'main LIVE, natural cadence on THIS host (main accepts every reply here and is itself slow; other batch)', r1(mainLive.frames.p50), r1(cand.frames.p50 - mainLive.frames.p50), `main accepted ${mainLive.worker.accepted} replies`],
    ['LIVE frame p95 at most twice main\'s p95', 'candidate LIVE, natural reply cadence', r1(cand.frames.p95), '2 x main LIVE with replies 300 ms late', r1(2 * main300.frames.p95), r1(cand.frames.p95 - 2 * main300.frames.p95), ''],
    ['LIVE frame p95 at most twice main\'s p95', 'candidate LIVE, replies 300 ms late', r1(cand300.frames.p95), '2 x main LIVE with replies 300 ms late', r1(2 * main300.frames.p95), r1(cand300.frames.p95 - 2 * main300.frames.p95), ''],
    ['script time to apply one reply at most 8 ms p95', 'candidate: message handler, p95', r1(cand.worker.handlerMs.p95), 'proposed limit', '8.0', r1(cand.worker.handlerMs.p95 - 8), `n = ${cand.worker.accepted}; p50 ${r1(cand.worker.handlerMs.p50)}`],
    ['script time to apply one reply at most 8 ms p95', 'unfixed: message handler, p95', r1(bad.worker.handlerMs.p95), 'proposed limit', '8.0', r1(bad.worker.handlerMs.p95 - 8), `n = ${bad.worker.accepted}; p50 ${r1(bad.worker.handlerMs.p50)} (known bad)`],
  ];
  if (diagLive && diagPaused) {
    const a = diagLive.diag.framesAfterReply.updateMs; const b = diagPaused.diag.framesNoReply.updateMs;
    rows.push(['script time to apply one reply at most 8 ms p95', 'P1+P2+P3 (instrumented): extra update time of the frame that applies a reply, p50 against paused p50', r1(a.p50 - b.p50), 'proposed limit, less the handler', '8.0', '', `frame update after a reply p50 ${r1(a.p50)} p95 ${r1(a.p95)} (n ${a.count}); paused p50 ${r1(b.p50)} p95 ${r1(b.p95)} (n ${b.count})`]);
  }
  write('thresholds.tsv', ['proposed_threshold', 'candidate_case', 'candidate_ms', 'reference_case', 'reference_ms', 'candidate_minus_reference_ms', 'note'], rows);
}

// 6. Memory: JS heap after a forced collection and WebGL buffers, start and end of each run that used --heap.
{
  const rows = [];
  const mb = (v) => (typeof v === 'number' ? (v / 1048576).toFixed(1) : 'n/a');
  const folders = ['memory', 'memory-instanced'].filter((f) => fs.existsSync(path.join(dataDir, f)));
  for (const folder of folders) {
    for (const file of fs.readdirSync(path.join(dataDir, folder)).filter((f) => f.endsWith('.json')).sort()) {
      const r = read(`${folder}/${file}`);
      if (!r.heapStart || !r.heapEnd) continue;
      const cells = r.diag?.framesAfterReply?.visibleCells ?? r.diag?.framesNoReply?.visibleCells;
      rows.push([`${folder}/${file}`, r.label, r.build?.commit?.slice(0, 7) ?? 'n/a', r.seconds, r.focusedRow ? 'focused' : 'default', r.worker?.accepted ?? 'n/a',
        mb(r.heapStart.usedJSHeapSize), mb(r.heapEnd.usedJSHeapSize), mb(r.heapEnd.usedJSHeapSize - r.heapStart.usedJSHeapSize),
        mb(r.heapStart.metrics?.JSHeapUsedSize), mb(r.heapEnd.metrics?.JSHeapUsedSize),
        r.heapStart.glBuffers.created, r.heapEnd.glBuffers.created, r.heapEnd.glBuffers.deleted, r.heapEnd.glBuffers.live,
        mb(r.heapStart.glBuffers.bufferDataBytes), mb(r.heapEnd.glBuffers.bufferDataBytes), cells ? `${cells.p50}` : 'n/a']);
    }
  }
  write('memory.tsv', ['file', 'label', 'build_commit', 'seconds', 'view', 'replies_accepted', 'heap_start_mb', 'heap_end_mb', 'heap_change_mb', 'cdp_heap_start_mb', 'cdp_heap_end_mb',
    'gl_buffers_created_start', 'gl_buffers_created_end', 'gl_buffers_deleted_end', 'gl_buffers_live_end', 'gl_bufferdata_start_mb', 'gl_bufferdata_end_mb', 'visible_cells_p50'], rows);
}

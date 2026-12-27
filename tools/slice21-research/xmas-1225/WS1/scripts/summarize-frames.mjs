// node summarize-frames.mjs <out.tsv> <frames json>...
// One row per frames.mjs result file; the file column is the path relative to the table's folder. Numbers are copied, never recomputed, except that milliseconds are rounded
// to 0.1 and seconds to 0.01.
import fs from 'node:fs';
import path from 'node:path';

const [outFile, ...files] = process.argv.slice(2);
const r1 = (v) => (typeof v === 'number' ? (Math.round(v * 10) / 10).toFixed(1) : 'n/a');
const r2 = (v) => (typeof v === 'number' ? (Math.round(v * 100) / 100).toFixed(2) : 'n/a');
const header = ['file', 'label', 'mode', 'viewport', 'reply_delay_ms', 'seconds', 'outcome', 'frames', 'frame_p50_ms', 'frame_p95_ms', 'frame_max_ms',
  'replies', 'replies_accepted', 'handler_p50_ms', 'handler_p95_ms', 'handler_max_ms', 'lag_p50_s', 'lag_max_s', 'longtask_total_ms',
  'heap_start_mb', 'heap_end_mb', 'gl_buffers_live_start', 'gl_buffers_live_end', 'build_commit', 'bundle', 'renderer', 'software_rendered'];
const rows = [header.join('\t')];
for (const file of files.sort()) {
  const r = JSON.parse(fs.readFileSync(file, 'utf8'));
  const heap = (h) => (h && typeof h.usedJSHeapSize === 'number' ? (h.usedJSHeapSize / 1048576).toFixed(1) : 'n/a');
  const live = (h) => (h && h.glBuffers ? String(h.glBuffers.live) : "n/a");
  rows.push([
    path.relative(path.dirname(path.resolve(outFile)), path.resolve(file)).split(path.sep).join('/'), r.label, r.mode, r.viewport, r.delayRepliesMs, r.seconds, r.outcome, r.frames?.count ?? 'n/a', r1(r.frames?.p50), r1(r.frames?.p95), r1(r.frames?.max),
    r.worker?.replies ?? 'n/a', r.worker?.accepted ?? 'n/a', r1(r.worker?.handlerMs?.p50), r1(r.worker?.handlerMs?.p95), r1(r.worker?.handlerMs?.max),
    r2(r.lagSeconds?.p50), r2(r.lagSeconds?.max), r1(r.longtasks?.totalMs), heap(r.heapStart), heap(r.heapEnd), live(r.heapStart), live(r.heapEnd),
    r.build?.commit?.slice(0, 7) ?? 'n/a', (r.build?.bundle ?? []).join(','), r.browser?.renderer ?? 'n/a', r.browser?.softwareRendered ?? 'n/a',
  ].join('\t'));
}
fs.writeFileSync(outFile, rows.join('\n') + '\n');
console.log(`${files.length} result files -> ${outFile}`);

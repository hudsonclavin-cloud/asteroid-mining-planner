// guarded.mjs: runs test work outside laptop-turns.mjs under the same QUIET / IDLE rule (dispatch step preamble).
// node guarded.mjs <signal dir> <jobs.json>     jobs.json: [{ "args": [node args], "log": "<file>" }], run in parallel.
// Order, as in laptop-turns.mjs: remove IDLE first, look for QUIET second. IDLE is written back also after a failure.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const [signal, jobsFile] = process.argv.slice(2);
const QUIET = path.join(signal, 'QUIET');
const IDLE = path.join(signal, 'IDLE');
const stamp = () => new Date().toISOString();
const idle = () => fs.writeFileSync(IDLE, `${stamp()} pid ${process.pid}\n`);
const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));

for (;;) {
  fs.rmSync(IDLE, { force: true });
  if (!fs.existsSync(QUIET)) break;
  idle();
  console.log(`${stamp()} waiting: a quiet turn is on`);
  await new Promise((ok) => setTimeout(ok, 15_000));
}
console.log(`${stamp()} start ${jobs.length} job(s)`);
let codes;
try {
  codes = await Promise.all(jobs.map((job) => new Promise((ok) => {
    const fd = fs.openSync(job.log, 'w');
    const child = spawn(process.execPath, job.args, { stdio: ['ignore', fd, fd] });
    child.on('close', (code) => { fs.closeSync(fd); ok(code); });
  })));
} finally {
  idle();
}
console.log(`${stamp()} done, exit codes ${codes.join(',')}`);
process.exit(codes.every((c) => c === 0) ? 0 : 1);

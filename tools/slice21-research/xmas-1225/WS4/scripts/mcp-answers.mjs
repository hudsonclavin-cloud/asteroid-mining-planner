// node mcp-answers.mjs <clone with mcp built> <out.json> [--extra extra-calls.json]
//
// WS4 step 2. Starts the clone's MCP server as the eval runner does (node mcp/dist/mcp/src/index.js, cwd = the
// clone) and saves, in full: the server's answer to initialize, its tool list (names, descriptions, schemas) and
// its answer to every eval pair of mcp/eval/slice15-eval-pairs.json, plus the extra calls of --extra (a JSON array of
// { id, name, arguments }). Nothing is graded here; diff-answers.mjs compares two such files.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [clone, outPath] = process.argv.slice(2);
const extraIndex = process.argv.indexOf('--extra');
const extra = extraIndex === -1 ? [] : JSON.parse(fs.readFileSync(process.argv[extraIndex + 1], 'utf8'));
if (!outPath) { console.error('usage: node mcp-answers.mjs <clone> <out.json> [--extra extra-calls.json]'); process.exit(2); }
const pairs = JSON.parse(fs.readFileSync(path.join(clone, 'mcp/eval/slice15-eval-pairs.json'), 'utf8')).pairs;
const calls = [...pairs.map((pair) => ({ id: `eval ${pair.id}`, name: pair.tool_call.name, arguments: pair.tool_call.arguments })), ...extra.map((call) => ({ ...call, id: `extra ${call.id}` }))];

const server = spawn(process.execPath, [path.join(clone, 'mcp/dist/mcp/src/index.js')], { cwd: clone, stdio: ['pipe', 'pipe', 'pipe'] });
let stderr = '';
server.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
const waiting = new Map();
let buffer = '';
server.stdout.on('data', (chunk) => {
  buffer += chunk.toString();
  for (;;) {
    const newline = buffer.indexOf('\n');
    if (newline === -1) break;
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    if (line === '') continue;
    const message = JSON.parse(line);
    if (message.id !== undefined && waiting.has(message.id)) { waiting.get(message.id)(message); waiting.delete(message.id); }
  }
});
let nextId = 0;
const request = (method, params) => new Promise((resolve, reject) => {
  const id = nextId++;
  const timer = setTimeout(() => reject(new Error(`${method} timed out`)), 120_000);
  waiting.set(id, (message) => { clearTimeout(timer); resolve(message); });
  server.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
});

const answers = {};
try {
  const init = await request('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'xmas-1225-ws4-answers', version: '1.0.0' } });
  server.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
  answers.initialize = init.result ?? { error: init.error };
  const list = await request('tools/list', {});
  answers['tools/list'] = list.result ?? { error: list.error };
  for (const call of calls) {
    const response = await request('tools/call', { name: call.name, arguments: call.arguments });
    answers[call.id] = { call: { name: call.name, arguments: call.arguments }, answer: response.result ?? { error: response.error } };
  }
} finally {
  server.kill();
}
const git = (...args) => execFileSync('git', ['-C', clone, ...args], { encoding: 'utf8' }).trim();
const run = { script: 'mcp-answers.mjs', clone, commit: git('rev-parse', 'HEAD'), dirtyTrackedFiles: git('status', '--porcelain', '--untracked-files=no').split('\n').filter(Boolean),
  host: os.hostname(), node: process.version, atUtc: new Date().toISOString(), calls: calls.length, serverStderrBytes: stderr.length };
fs.writeFileSync(outPath, `${JSON.stringify({ run, answers }, null, 1)}\n`);
console.log(`${Object.keys(answers).length} answers (${calls.length} tool calls) from ${run.commit.slice(0, 7)} -> ${outPath}`);

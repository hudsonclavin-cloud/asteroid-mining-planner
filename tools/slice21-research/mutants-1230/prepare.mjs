// prepare.mjs: step 3 (order file) and step 4 (the two control mutant files). Run from the worktree root.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';

const out = 'tools/slice21-research/mutants-1230';
const downloads = path.join(os.homedir(), 'Downloads');
const INPUT = 'S21_MUTANTS_REMAINING_2026-12-30.json';
const expected = {
  [INPUT]: '498122a33935878aca9edd051b8f2669868a482f73ac482ed369180dcbfd1f00',
  'laptop-turns.mjs': 'b5d1f06c95eb65e79a4e79e9279a2a08da7f079ca613d44af8273ffa5c2be1e4',
};
for (const [name, sha] of Object.entries(expected)) {
  const bytes = fs.readFileSync(path.join(downloads, name));
  const got = createHash('sha256').update(bytes).digest('hex');
  if (got !== sha) throw new Error(`${name}: sha256 ${got}`);
  fs.writeFileSync(path.join(out, name), bytes);
  console.log('copied', name, bytes.length, got);
}

const { mutants } = JSON.parse(fs.readFileSync(path.join(out, INPUT), 'utf8'));
const panel = 'src/v2/app/porkchop/return-leg-panel.ts';
const order = [...mutants.filter((m) => m.file === panel), ...mutants.filter((m) => m.file !== panel)].map((m) => m.id);
if (order.length !== 143 || new Set(order).size !== 143) throw new Error(`order: ${order.length} ids`);
fs.writeFileSync(path.join(out, 'order-1230.json'), `${JSON.stringify(order)}\n`);

// The runner's comparison, plus: the stored line must be the source line, and nothing may be cut at 200 characters.
const source = (file) => fs.readFileSync(file, 'utf8');
const check = (m) => {
  const text = source(m.file);
  const problems = [];
  if (text.slice(m.start, m.end).slice(0, 200) !== m.original) problems.push('source text does not match');
  const lines = text.split('\n');
  if (lines[m.line - 1]?.trim().slice(0, 240) !== m.originalLine) problems.push('stored line differs');
  if (text.slice(0, m.start).split('\n').length !== m.line) problems.push('start is not on the stored line');
  if (m.end - m.start !== m.original.length) problems.push(`original cut: span ${m.end - m.start}, stored ${m.original.length}`);
  if (m.replacement.length >= 200) problems.push('replacement may be cut at 200');
  return problems;
};
let bad = 0;
for (const m of mutants) { const p = check(m); if (p.length) { bad += 1; console.log(m.id, m.line, p.join('; ')); } }
console.log(`checked ${mutants.length} mutants, ${bad} with a problem`);

const old = JSON.parse(source('tools/slice21-research/mutants-1210/mutants-all.json')).mutants
  .find((m) => m.id === 'src/v2/porkchop/porkchop-view.ts#185');
console.log('control #185 at its stored place:', check(old).join('; ') || 'matches, line ' + old.line);
const write = (name, m) => {
  fs.writeFileSync(path.join(out, `control-${name}-mutants.json`), `${JSON.stringify({ mutants: [m] })}\n`);
  fs.writeFileSync(path.join(out, `control-${name}-order.json`), `${JSON.stringify([m.id])}\n`);
};
write('positive', old);
write('identity', { ...old, id: `${old.id}-identity`, replacement: old.original, mutatedLine: old.originalLine });

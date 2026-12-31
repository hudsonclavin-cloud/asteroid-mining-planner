// full-742.mjs: porkchop-view.ts#742 with its replacement rebuilt at full length (the runner's `enumerate` keeps only
// 200 characters). Same operator as the runner: swap two adjacent call arguments, keeping the text between them.
// Writes a one-mutant list and order file for a separate run; the 143-mutant run is not changed. Run from the worktree root.
import fs from 'node:fs';
import ts from 'typescript';

const out = 'tools/slice21-research/mutants-1230';
const m = JSON.parse(fs.readFileSync(`${out}/S21_MUTANTS_REMAINING_2026-12-30.json`, 'utf8')).mutants
  .find((x) => x.id === 'src/v2/porkchop/porkchop-view.ts#742');
const text = fs.readFileSync(m.file, 'utf8');
const sf = ts.createSourceFile(m.file, text, ts.ScriptTarget.ES2020, true);
const found = [];
const visit = (node) => {
  if (ts.isCallExpression(node)) {
    for (let i = 0; i + 1 < node.arguments.length; i += 1) {
      const [a, b] = [node.arguments[i], node.arguments[i + 1]];
      if (a.getStart(sf) === m.start && b.getEnd() === m.end) {
        found.push(`${b.getText(sf)}${text.slice(a.getEnd(), b.getStart(sf))}${a.getText(sf)}`);
      }
    }
  }
  ts.forEachChild(node, visit);
};
visit(sf);
if (found.length !== 1) throw new Error(`${found.length} matching argument pairs`);
const [replacement] = found;
if (!replacement.startsWith(m.replacement)) throw new Error('the stored 200 characters are not the start of the full text');
if (replacement.length !== m.end - m.start) throw new Error('length differs from the span');
const id = `${m.id}-full`;
fs.writeFileSync(`${out}/full-742-mutants.json`, `${JSON.stringify({ mutants: [{ ...m, id, replacement }] })}\n`);
fs.writeFileSync(`${out}/full-742-order.json`, `${JSON.stringify([id])}\n`);
console.log(id, 'span', m.end - m.start, 'replacement', replacement.length);

// node diff-answers.mjs <before.json> <after.json> <out.tsv> [--allow <regex of paths whose value may change>]...
//
// WS4 step 2: "added fields only". Walks two files written by mcp-answers.mjs and lists EVERY difference:
//   added     a path the after-answer has and the before-answer has not
//   removed   a path the before-answer has and the after-answer has not          (never allowed)
//   changed   the same path with another value                                    (allowed only where --allow matches)
// A text block that is the JSON of the structured answer (content[].text) is parsed and walked the same way, so an
// added field is not reported a second time as "the text changed".
// Exit 0: no removal and no change outside --allow. Exit 1 otherwise. Arrays are compared index by index.
import fs from 'node:fs';

const [beforePath, afterPath, outPath] = process.argv.slice(2);
const allow = process.argv.flatMap((arg, i) => (arg === '--allow' ? [new RegExp(process.argv[i + 1])] : []));
const before = JSON.parse(fs.readFileSync(beforePath, 'utf8'));
const after = JSON.parse(fs.readFileSync(afterPath, 'utf8'));
const rows = [];
const short = (value) => { const text = JSON.stringify(value); return text === undefined ? '' : text.length > 160 ? `${text.slice(0, 157)}...` : text; };
const parseIfJson = (value) => { if (typeof value !== 'string' || !/^\s*[\[{]/.test(value)) return value; try { return JSON.parse(value); } catch { return value; } };
function walk(pathText, a, b) {
  a = parseIfJson(a); b = parseIfJson(b);
  const isObject = (v) => v !== null && typeof v === 'object';
  if (isObject(a) && isObject(b) && Array.isArray(a) === Array.isArray(b)) {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const next = Array.isArray(a) ? `${pathText}[${key}]` : `${pathText}.${key}`;
      if (!(key in a)) rows.push([next, 'added', '', short(b[key])]);
      else if (!(key in b)) rows.push([next, 'removed', short(a[key]), '']);
      else walk(next, a[key], b[key]);
    }
    return;
  }
  if (JSON.stringify(a) !== JSON.stringify(b)) rows.push([pathText, 'changed', short(a), short(b)]);
}
const ids = new Set([...Object.keys(before.answers), ...Object.keys(after.answers)]);
const perAnswer = [];
for (const id of ids) {
  const start = rows.length;
  if (!(id in before.answers)) rows.push([id, 'added', '', '(whole answer)']);
  else if (!(id in after.answers)) rows.push([id, 'removed', '(whole answer)', '']);
  else walk(id, before.answers[id], after.answers[id]);
  const mine = rows.slice(start);
  perAnswer.push([id, mine.filter((r) => r[1] === 'added').length, mine.filter((r) => r[1] === 'removed').length, mine.filter((r) => r[1] === 'changed').length]);
}
const allowed = (row) => row[1] === 'added' || (row[1] === 'changed' && allow.some((re) => re.test(row[0])));
const verdictRows = rows.map((row) => [...row, allowed(row) ? (row[1] === 'added' ? 'added field' : 'allowed change') : 'NOT ALLOWED']);
fs.writeFileSync(outPath, ['path\tkind\tbefore\tafter\tverdict', ...verdictRows.map((r) => r.join('\t'))].join('\n') + '\n');
fs.writeFileSync(outPath.replace(/\.tsv$/, '-by-answer.tsv'), ['answer\tadded\tremoved\tchanged', ...perAnswer.map((r) => r.join('\t'))].join('\n') + '\n');
const bad = verdictRows.filter((r) => r[4] === 'NOT ALLOWED');
console.log(JSON.stringify({ before: before.run.commit.slice(0, 7), after: after.run.commit.slice(0, 7), answers: ids.size, added: rows.filter((r) => r[1] === 'added').length,
  removed: rows.filter((r) => r[1] === 'removed').length, changed: rows.filter((r) => r[1] === 'changed').length, allowedChanges: verdictRows.filter((r) => r[4] === 'allowed change').length, notAllowed: bad.length }));
for (const row of bad.slice(0, 12)) console.log('NOT ALLOWED', row.slice(0, 4).join(' | ').slice(0, 300));
process.exit(bad.length === 0 ? 0 : 1);

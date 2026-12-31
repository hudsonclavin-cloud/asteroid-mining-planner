// node default-page.mjs <base page-numbers.json> <prototype page-numbers.json> <out prefix>
//
// Step 4: is the default page the same page? Both inputs come from WS2/scripts/page-numbers.mjs (the visible text
// of each default page once it has stopped changing, and a sha256 of every 2D canvas, at a fixed clock).
// For each page this reports:
//   canvases        identical or not (the porkchop plot's pixels);
//   lines removed   lines of the base page's text that the prototype no longer shows (must be none);
//   lines added     lines the prototype shows that the base does not (must all be copy tokens of this stream);
//   numbers         every number in the text, as a multiset, after the added token lines are taken out: identical or not.
// Exit 0 only if every page settled in both, no line was removed, every added line is a token line, and the
// canvases and numbers are identical. Known-bad control: the same comparison against a third file, if given with
// --control <file>, must NOT pass (use a page-numbers file of a different range or build).
import fs from 'node:fs';
const argv = process.argv.slice(2);
const [baseFile, protoFile, prefix] = argv;
const controlFile = argv.includes('--control') ? argv[argv.indexOf('--control') + 1] : null;
const TOKEN = /\[\[COPY-(WS3|LOCK9)-\d+\]\]/;
const mask = (text) => text.replace(/[\d.,]+ ms of solver time/g, '<ms> ms of solver time');
const numbers = (text) => (text.match(/-?\d+(?:[.,]\d+)*/g) ?? []).sort();
function compare(a, b, label) {
  const rows = []; let ok = true; const added = [];
  for (const name of Object.keys(a.pages)) {
    const pa = a.pages[name]; const pb = b.pages[name];
    if (!pb || pa.outcome !== 'settled' || pb.outcome !== 'settled') { rows.push({ comparison: label, page: name, verdict: `unusable (${pa.outcome} / ${pb?.outcome ?? 'absent'})` }); ok = false; continue; }
    const la = mask(pa.text).split('\n'); const lb = mask(pb.text).split('\n');
    // Line multiset difference, order kept for the report.
    const count = (lines) => { const m = new Map(); for (const l of lines) m.set(l, (m.get(l) ?? 0) + 1); return m; };
    const ca = count(la); const cb = count(lb);
    const removed = []; const addedHere = [];
    for (const [line, n] of ca) { const d = n - (cb.get(line) ?? 0); for (let k = 0; k < d; k += 1) removed.push(line); }
    for (const [line, n] of cb) { const d = n - (ca.get(line) ?? 0); for (let k = 0; k < d; k += 1) addedHere.push(line); }
    const nonToken = addedHere.filter((line) => !TOKEN.test(line));
    const withoutTokens = lb.filter((line) => !TOKEN.test(line) || ca.has(line)).join('\n');
    const numbersSame = JSON.stringify(numbers(mask(pa.text))) === JSON.stringify(numbers(withoutTokens));
    const orderSame = lb.filter((line) => !addedHere.includes(line)).join('\n') === la.filter((line) => !removed.includes(line)).join('\n');
    const canvasSame = JSON.stringify(pa.canvasSha256) === JSON.stringify(pb.canvasSha256);
    const pass = removed.length === 0 && nonToken.length === 0 && numbersSame && canvasSame && orderSame;
    if (!pass) ok = false;
    rows.push({
      comparison: label, page: name, verdict: pass ? 'same' : 'DIFFERENT', text_lines_base: la.length, text_lines_prototype: lb.length,
      lines_removed: removed.length, lines_added: addedHere.length, added_lines_that_are_not_tokens: nonToken.length,
      numbers_in_base_text: numbers(mask(pa.text)).length, numbers_identical_after_token_lines: numbersSame, remaining_lines_in_same_order: orderSame,
      canvases: `${pa.canvasSha256.length} / ${pb.canvasSha256.length}`, canvases_identical: canvasSame,
      first_removed_or_non_token: (removed[0] ?? nonToken[0] ?? '').slice(0, 120),
    });
    for (const line of addedHere) added.push({ comparison: label, page: name, line });
  }
  return { rows, ok, added };
}
const tsv = (list) => { const cols = [...new Set(list.flatMap((r) => Object.keys(r)))]; return [cols.join('\t'), ...list.map((r) => cols.map((c) => String(r[c] ?? '').replace(/[\t\n]/g, ' ')).join('\t'))].join('\n') + '\n'; };
const base = JSON.parse(fs.readFileSync(baseFile, 'utf8')); const proto = JSON.parse(fs.readFileSync(protoFile, 'utf8'));
const main = compare(base, proto, 'base vs prototype');
let rows = main.rows; let controlOk = null;
if (controlFile) {
  const control = compare(base, JSON.parse(fs.readFileSync(controlFile, 'utf8')), 'KNOWN-BAD control: base vs a different page set');
  rows = rows.concat(control.rows); controlOk = !control.ok;
}
fs.writeFileSync(`${prefix}.tsv`, tsv(rows));
fs.writeFileSync(`${prefix}-added-lines.tsv`, tsv(main.added.length ? main.added : [{ comparison: 'base vs prototype', page: '', line: '(none)' }]));
for (const row of rows) console.log([row.comparison, row.page, row.verdict, `removed ${row.lines_removed}`, `added ${row.lines_added} (non-token ${row.added_lines_that_are_not_tokens})`, `numbers same ${row.numbers_identical_after_token_lines}`, `canvases same ${row.canvases_identical}`].join(' | '));
console.log(`default pages: ${main.ok ? 'PASS' : 'FAIL'}${controlFile ? `; known-bad control ${controlOk ? 'correctly fails' : 'DID NOT FAIL'}` : ''}`);
process.exitCode = main.ok && controlOk !== false ? 0 : 1;

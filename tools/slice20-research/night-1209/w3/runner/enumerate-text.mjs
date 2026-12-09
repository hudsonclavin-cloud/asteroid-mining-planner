// night-1209 W3: generalised copy of burn-1205 W5 enumerate-text.mjs: `--files a.ts,b.ts` (several files); module-scope text is
// attributed to function '*' (run against every importer) instead of 'PorkchopView'. Operator logic unchanged.
// burn-1205 W5 EXTENSION (beyond LR3's operator set, labelled as such): user-visible text mutants in
// src/v2/porkchop/porkchop-view.ts. LR3 never mutates strings, so a test gap in displayed copy, refusal
// messages or honesty labels is invisible to it. Operator 'text-blank': a string literal, template-literal
// text span or JSX text that contains a letter and is not an import path / CSS-ish token is replaced by an
// empty string (JSX text by nothing). Same mutant schema as mutate.mjs, so `mutate-win.mjs run` executes them.
// Usage: node enumerate-text.mjs --copy <throwaway copy> --out <mutants-text.json>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const argv = process.argv.slice(2);
const arg = (n) => argv[argv.indexOf(`--${n}`) + 1];
const copy = path.resolve(arg('copy'));
const ts = createRequire(path.join(copy, 'package.json'))('typescript');
let FILE, text, sf;

const prose = (s) => /[A-Za-z]{2,}/.test(s) && (/\s/.test(s.trim()) || /^[A-Z][a-z]/.test(s.trim()) || /[:→—·]/.test(s))
  && !/^(\.|\/|#|rgba?\(|px$)/.test(s.trim()) && !/^\s*[a-z-]+\s*:/.test(s) && !/;\s*[a-z-]+\s*:/.test(s) && !/^[a-z-]+(\s[a-z-]+)*$/.test(s.trim()) /* css classes / keys */;

function enclosingFunction(node) {
  for (let n = node.parent; n; n = n.parent) {
    if ((ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n)) && n.name) return { name: n.name.getText(), exported: !!(ts.getCombinedModifierFlags(n) & ts.ModifierFlags.Export) };
    if ((ts.isArrowFunction(n) || ts.isFunctionExpression(n)) && ts.isVariableDeclaration(n.parent)) return { name: n.parent.name.getText(), exported: false };
  }
  // module-level constants run on import and are displayed only through PorkchopView: attribute them to it
  // for test selection (recorded as scope 'module')
  return { name: '*', exported: true, scope: 'module' };
}
const mutants = [];
let k = 0;
function add(node, start, end, replacement) {
  const original = text.slice(start, end);
  const { name, exported, scope } = enclosingFunction(node);
  const { line, character } = sf.getLineAndCharacterOfPosition(start);
  const lineText = text.split('\n')[line];
  mutants.push({ id: `${FILE}#text${k++}`, file: FILE, function: name, exported, operator: 'text-blank', scope: scope ?? 'function', line: line + 1, column: character + 1,
    start, end, original: original.slice(0, 200), replacement, originalLine: lineText.trim(), mutatedLine: (lineText.slice(0, character) + replacement + lineText.slice(character + (end - start))).trim() });
}
function visit(node) {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    const p = node.parent;
    const isKey = ts.isPropertyAssignment(p) && p.name === node;
    const inCompare = ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(p.operatorToken.kind);
    const isJsxAttrNonText = ts.isJsxAttribute(p) && !/^(aria-label|title|alt|placeholder)$/.test(p.name.getText());
    if (!isKey && !inCompare && !isJsxAttrNonText && prose(node.text)) {
      const q = node.getText()[0];
      add(node, node.getStart(), node.getEnd(), `${q}${q}`);
    }
  } else if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
    if (prose(node.text)) {
      const s = node.getStart(), e = node.getEnd(), raw = node.getText();
      const open = ts.isTemplateHead(node) ? 1 : 1; // leading ` or }
      const close = ts.isTemplateTail(node) ? 1 : 2; // trailing ` or ${
      add(node, s + open, e - close, '');
    }
  } else if (node.kind === ts.SyntaxKind.JsxText) {
    if (prose(node.getText())) add(node, node.getStart(), node.getEnd(), '');
  }
  ts.forEachChild(node, visit);
}
for (const f of arg('files').split(',')) {
  FILE = f; k = 0;
  text = fs.readFileSync(path.join(copy, FILE), 'utf8');
  sf = ts.createSourceFile(FILE, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  visit(sf);
}
fs.writeFileSync(arg('out'), JSON.stringify({ mutants }) + '\n');
console.log(mutants.length, JSON.stringify(mutants.slice(0, 3).map((m) => [m.function, m.line, m.original.slice(0, 60)])));

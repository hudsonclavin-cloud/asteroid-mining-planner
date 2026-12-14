// S20 Front E2: the relabels of SLICE_20_FOUNDING.md \u00a79.24 item 2 that no existing page test
// reaches: RL-2's other bands, RL-3 (Compare's mass header), RL-5 (class names, Clear filters)
// and RL-6 (the validation scope line). RL-1, RL-2 (green) and RL-4 are asserted on the mounted
// planner in tests/v2-dla-render.test.mjs; RL-6 on the mounted card there too.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { before } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runTsc } from './helpers/run-tsc.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(repoRoot, '.tmp-tests', 'v2-relabels');
const srcRoot = path.join(repoRoot, 'src', 'v2');
const readJson = (...parts) => JSON.parse(fs.readFileSync(path.join(repoRoot, ...parts), 'utf8'));

let compare;
let empty;
let panel;
let store;
let validation;
let previousFetch;

function textOf(value) {
  if (value === null || value === undefined || typeof value === 'boolean') return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(textOf).join('');
  return textOf(value.props?.children);
}

function buttonsIn(value, found = []) {
  if (Array.isArray(value)) {
    value.forEach((child) => buttonsIn(child, found));
  } else if (value !== null && typeof value === 'object' && value.props) {
    if (value.type === 'button') found.push(value);
    buttonsIn(value.props.children, found);
  }
  return found;
}

const load = (relativePath) => import(pathToFileURL(path.join(outDir, relativePath)).href);

async function settle() {
  for (let index = 0; index < 10; index += 1) await new Promise((resolve) => setTimeout(resolve, 2));
}

before(async () => {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const result = runTsc([
    '--pretty', 'false', '--outDir', outDir, '--rootDir', srcRoot,
    '--module', 'NodeNext', '--target', 'ES2020', '--moduleResolution', 'NodeNext', '--isolatedModules', 'true',
    path.join(srcRoot, 'app', 'compare', 'main.ts'),
    path.join(srcRoot, 'app', 'catalog-list', 'panel.ts'),
    path.join(srcRoot, 'app', 'porkchop', 'validation-card.ts'),
  ], { cwd: repoRoot, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);

  // compare/main.ts mounts itself on import; the mount is cut off, as the other compare tests do.
  const emittedPath = path.join(outDir, 'app', 'compare', 'main.js');
  const emitted = fs.readFileSync(emittedPath, 'utf8');
  const mountStart = emitted.lastIndexOf("const mount = document.getElementById('app');");
  assert.notEqual(mountStart, -1);
  fs.writeFileSync(emittedPath, `${emitted.slice(0, mountStart)}\nexport { compareTableHeaders };\n`);

  // The catalog panel loads the screen cache and the tier artifact when it is imported.
  const screenCache = readJson('tests', 'fixtures', 'v2', 'lambert-screen-cache.json');
  const tiers = readJson('tools', 'slice18-research', 'tier-sizing-per-body.json');
  previousFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    const body = url.includes('lambert-screen-cache') ? screenCache : url.includes('tier-sizing-per-body') ? tiers : null;
    if (body === null) throw new Error(`Unexpected fetch ${url}`);
    return { ok: true, status: 200, statusText: 'OK', json: async () => body };
  };
  compare = await load('app/compare/main.js');
  empty = await load('app/catalog-list/empty.js');
  panel = await load('app/catalog-list/panel.js');
  store = await load('app/ui-store/store.js');
  validation = await load('app/porkchop/validation-card.js');
  await settle();
  globalThis.fetch = previousFetch;
});

test('RL-3: Compare\'s mass column header', () => {
  const headers = compare.compareTableHeaders().map(textOf);
  assert.equal(headers.filter((header) => header === 'Reference mass at fixed \u0394V').length, 1, headers.join(' | '));
  assert.equal(headers.some((header) => header.startsWith('Delivered mass')), false, headers.join(' | '));
  assert.equal(headers.length, 10);
});

test('RL-5: the class filter shows names, and still filters by code', () => {
  store.setCatalog({ asteroids: {} });
  const buttons = buttonsIn(panel.renderPanel());
  const names = ['Aten', 'Apollo', 'Amor', 'Atira'];
  const codes = ['ATE', 'APO', 'AMO', 'IEO'];
  for (const [index, name] of names.entries()) {
    const button = buttons.find((candidate) => textOf(candidate) === name);
    assert.ok(button, `expected the ${name} filter`);
    button.props.onClick();
    assert.equal(store.filterClassSignal.value, codes[index]);
  }
  assert.ok(buttons.some((button) => textOf(button) === 'ALL'), 'ALL is not one of the four codes');
  for (const code of codes) {
    assert.equal(buttons.some((button) => textOf(button) === code), false, `${code} is still shown`);
  }
});

test('RL-5: an empty result offers Clear filters, which clears the class and the search', () => {
  store.setCatalog({ asteroids: {} });
  store.setFilterClass('APO');
  store.setSearch('no such body');
  const vnode = panel.renderPanel();
  assert.match(textOf(vnode), /No bodies match the current filters\./);
  const clear = buttonsIn(vnode).filter((button) => textOf(button) === 'Clear filters');
  assert.equal(clear.length, 1);
  clear[0].props.onClick();
  assert.equal(store.filterClassSignal.value, null);
  assert.equal(store.searchQuerySignal.value, '');
});

test('RL-5: no Clear filters while the catalog is loading or the tiers failed', () => {
  for (const reason of ['loading', 'tiers-not-loaded']) {
    assert.equal(buttonsIn(empty.renderEmpty(reason, () => {})).length, 0, reason);
  }
  assert.equal(buttonsIn(empty.renderEmpty('no-matches', () => {})).length, 1);
});

test('RL-6: both numbers are the committed artifact\'s, and a missing one drops the line', () => {
  const doc = readJson('src', 'v2', 'data', 'validation-provenance.json');
  const value = (id) => doc.rows.find((row) => row.id === id).value;
  const max = value('cost-oracle-strict').split('%')[0];
  const all = value('cost-oracle-observed').split('%')[0];
  assert.notEqual(max, all);
  assert.equal(
    validation.validationScopeLine(doc.rows),
    `${max}% maximum error on selected held-out interpolation segments (${all}% across the full held-out set)`,
  );
  const changed = doc.rows.map((row) => (row.id === 'cost-oracle-strict' ? { ...row, value: '9.99% max / 1% RMS' } : row));
  assert.match(validation.validationScopeLine(changed), /^9\.99% maximum error /);
  for (const id of ['cost-oracle-strict', 'cost-oracle-observed']) {
    assert.equal(validation.validationScopeLine(doc.rows.filter((row) => row.id !== id)), null);
    assert.equal(validation.validationScopeLine(doc.rows.map((row) => (row.id === id ? { ...row, value: 'n/a' } : row))), null);
  }
});

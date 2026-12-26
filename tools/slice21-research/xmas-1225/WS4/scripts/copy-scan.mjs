// XMAS_PW_DIR=<playwright folder> node copy-scan.mjs <built clone> <out dir> [--width 382]
//
// WS4 step 4, the page half of the copy inventory. Opens every built page (and the page states that need a body, a
// filter or a click) at a 382 px wide viewport, and lists every piece of user-visible text that matches one of the
// four groups this slice's rulings touch:
//   lowest     LOCK-9: a "lowest C3" (or minimum, floor) label
//   window     the departure-window wording (2040-12-31 against 2040-01-01)
//   lighttime  LOCK-15: the light-time line
//   tof        B4-F14: a time-of-flight range label
// For each hit: the state it was seen in, the element, where the text sits (own text, title, aria-label), the exact
// text, whether it is visible, the element's content width, font, how many lines the text takes and how many
// characters of this text fit on one line there. Outcomes are kept apart: a state that did not load is "state
// failed", a state with no hit is listed with 0 hits. Nothing is written into any page. Cloud widths come from the
// fonts of this machine: CLOUD-RELATIVE.
import fs from 'node:fs';
import path from 'node:path';
import { loadPlaywright, serveDocs } from '../../WS1/scripts/lib-serve.mjs';
import { runInfo } from '../../WS3/scripts/lib-run-info.mjs';

const clone = path.resolve(process.argv[2]);
const outDir = path.resolve(process.argv[3]);
const width = process.argv.includes('--width') ? Number(process.argv[process.argv.indexOf('--width') + 1]) : 382;
fs.mkdirSync(outDir, { recursive: true });

export const GROUPS = {
  lowest: '\\blowest\\b|\\bminimum\\b|\\bminima\\b|\\bmin C3\\b|\\bminC3\\b|LOW C3|own floor|\\bfloor of\\b',
  window: '2040|departure window|cached departures|grid ends|grid spans|departure span|departures through',
  lighttime: '\\blight[ -]time\\b',
  tof: 'TOF \\d+(\\.\\d+)?\\s?[\\u2013-]\\s?\\d+(\\.\\d+)? d|\\d+(\\.\\d+)?[\\u2013-]\\d+(\\.\\d+)? day flight times',
};
// Known-good and known-bad for the matcher itself, checked in the same run.
const CONTROL_GOOD = ['Lowest departure C3 in this grid', 'the porkchop grid ends 2040-01-01.', 'Light time: \u2014 (no selection)', 'TOF 182\u20131826 d.'];
const CONTROL_BAD = ['Highest departure C3 in this grid', 'Arrival v\u221e', 'Launch vehicle', 'TOF 392 d', 'best transfer (departure date and flight time) in no window'];

const STATES = [
  { id: 'home', url: '' },
  { id: 'v2-index', url: 'v2/' },
  { id: 'about', url: 'v2/about/' },
  { id: 'planner-default', url: 'v2/porkchop/', wait: 25000 },
  { id: 'planner-99942', url: 'v2/porkchop/?body=99942', wait: 25000 },
  { id: 'planner-99942-cell-pinned', url: 'v2/porkchop/?body=99942', wait: 25000, clickCanvas: true },
  { id: 'planner-101955-cell-pinned', url: 'v2/porkchop/?body=101955', wait: 25000, clickCanvas: true },
  { id: 'planner-433', url: 'v2/porkchop/?body=433', wait: 25000 },
  { id: 'compare-99942-101955', url: 'v2/compare/?bodies=99942,101955', wait: 45000 },
  { id: 'compare-99942-unsupported-shown', url: 'v2/compare/?bodies=99942&unsupported=show', wait: 45000 },
  { id: 'compare-empty', url: 'v2/compare/', wait: 15000 },
  { id: '3d-page', url: 'v2/solar-system/', wait: 20000 },
  { id: '3d-page-screen-limits-open', url: 'v2/solar-system/', wait: 20000, clickFirst: '[title="Click to view screen limitations"]' },
  { id: '3d-page-row-selected', url: 'v2/solar-system/', wait: 20000, clickText: 'low C3' },
  { id: 'inner-solar-system', url: 'v2/inner-solar-system/', wait: 12000 },
  { id: 'earth-moon', url: 'v2/earth-moon/', wait: 12000 },
  { id: 'legacy', url: 'legacy/', wait: 8000 },
];

const { chromium } = loadPlaywright();
const site = await serveDocs(path.join(clone, 'docs'));
const browser = await chromium.launch({ headless: true });
const hits = [];
const stateRows = [];
let info = null;
for (const state of STATES) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error).slice(0, 120)));
  let outcome = 'loaded';
  try {
    await page.clock.setFixedTime(new Date('2026-12-26T12:00:00Z'));
    const response = await page.goto(site.url + state.url, { waitUntil: 'load', timeout: 180000 });
    if (!response || response.status() !== 200) outcome = `state failed: HTTP ${response ? response.status() : 'no response'}`;
    await page.waitForTimeout(state.wait ?? 6000);
    if (state.clickCanvas) {
      const box = await page.locator('canvas').first().boundingBox();
      if (box) { await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(4000); } else outcome = 'state failed: no canvas to click';
    }
    if (state.clickFirst) {
      const target = page.locator(state.clickFirst).first();
      if (await target.count()) { await target.click({ timeout: 5000 }).catch(() => { outcome = 'loaded (the click failed)'; }); await page.waitForTimeout(3000); } else outcome = 'loaded (nothing to click)';
    }
    if (state.clickText) {
      const target = page.getByText(state.clickText, { exact: true }).first();
      if (await target.count()) { await target.click({ timeout: 5000 }).catch(() => { outcome = 'loaded (the click failed)'; }); await page.waitForTimeout(6000); } else outcome = 'loaded (nothing to click)';
    }
    // open every disclosure so that folded text is in the document
    await page.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; });
    await page.waitForTimeout(500);
    if (info === null) info = await runInfo({ buildDir: path.join(clone, 'docs'), browser, page, script: 'copy-scan.mjs' });
  } catch (error) {
    outcome = `state failed: ${String(error).slice(0, 100)}`;
  }
  let found = [];
  if (!outcome.startsWith('state failed')) {
    found = await page.evaluate(({ groups, controlGood, controlBad }) => {
      const res = Object.entries(groups).map(([name, source]) => [name, new RegExp(source, 'i')]);
      const groupsOf = (text) => res.filter(([, re]) => re.test(text)).map(([name]) => name);
      const control = { good: controlGood.map((t) => groupsOf(t).length > 0), bad: controlBad.map((t) => groupsOf(t).length > 0) };
      const describe = (el) => {
        const parts = [];
        for (let node = el; node && node !== document.body && parts.length < 4; node = node.parentElement) {
          const testid = node.getAttribute('data-testid');
          let part = node.tagName.toLowerCase();
          if (testid) part += `[data-testid="${testid}"]`; else if (node.id) part += `#${node.id}`;
          else if (typeof node.className === 'string' && node.className.trim()) part += `.${node.className.trim().split(/\s+/)[0]}`;
          parts.unshift(part);
          if (testid || node.id) break;
        }
        return parts.join(' > ');
      };
      const canvas = document.createElement('canvas').getContext('2d');
      const measure = (el, text) => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const contentWidth = el.clientWidth > 0
          ? el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
          : rect.width;
        canvas.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const letterSpacing = parseFloat(style.letterSpacing) || 0;
        const textPx = canvas.measureText(text).width + letterSpacing * text.length;
        const range = document.createRange(); range.selectNodeContents(el);
        const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0).map((r) => Math.round(r.top)));
        const visible = rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0;
        return {
          visible, contentWidth: Math.round(contentWidth * 10) / 10, fontPx: parseFloat(style.fontSize), fontFamily: style.fontFamily.split(',')[0].replace(/["']/g, ''),
          fontWeight: style.fontWeight, textTransform: style.textTransform, textPx: Math.round(textPx * 10) / 10, lines: tops.size,
          charsFit: textPx > 0 && contentWidth > 0 ? Math.floor(contentWidth / (textPx / text.length)) : null,
          overflow: el.scrollWidth > el.clientWidth + 1 || rect.right > window.innerWidth + 1,
        };
      };
      const out = [];
      const clean = (text) => text.replace(/\s+/g, ' ').trim();
      for (const el of document.body.querySelectorAll('*')) {
        if (['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)) continue;
        const own = clean([...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' '));
        if (own !== '' && groupsOf(own).length > 0) {
          // the sentence as a reader sees it: the element's whole text when it only wraps inline children
          const whole = clean(el.textContent);
          out.push({ where: 'text', groups: groupsOf(own), path: describe(el), text: whole.length <= 900 ? whole : own, ownText: own, ...measure(el, whole.length <= 900 ? whole : own) });
        }
        for (const attribute of ['title', 'aria-label', 'placeholder', 'alt', 'data-tooltip']) {
          const value = el.getAttribute(attribute);
          if (value && groupsOf(value).length > 0) out.push({ where: attribute, groups: groupsOf(value), path: describe(el), text: clean(value), ownText: clean(value), ...measure(el, clean(value)) });
        }
      }
      return { out, control, title: document.title, bodyChars: document.body.innerText.length };
    }, { groups: GROUPS, controlGood: CONTROL_GOOD, controlBad: CONTROL_BAD });
    if (found.control.good.includes(false) || found.control.bad.includes(true)) { console.error('CONTROL FAILED', JSON.stringify(found.control)); process.exit(1); }
    for (const hit of found.out) hits.push({ state: state.id, url: state.url, ...hit });
  }
  stateRows.push({ state: state.id, url: state.url, outcome, title: found.title ?? '', body_chars: found.bodyChars ?? '', hits: found.out ? found.out.length : '', page_errors: errors.length });
  console.log(`${state.id}: ${outcome}; ${found.out ? found.out.length : 0} hits; ${errors.length} page errors`);
  await context.close();
}
// The light-time line has more forms than one page state shows. Each form is produced here by the product's own
// function (compiled from the clone's source) and measured in the line's own font and width on the 3D page.
const variantRows = [];
{
  const { spawnSync } = await import('node:child_process');
  const { pathToFileURL } = await import('node:url');
  const os = await import('node:os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ws4-light-time-'));
  const tsc = spawnSync(process.execPath, [path.join(clone, 'node_modules/typescript/bin/tsc'), '--outDir', tmp, '--rootDir', path.join(clone, 'src/v2'), '--module', 'NodeNext', '--target', 'ES2020',
    '--moduleResolution', 'NodeNext', '--isolatedModules', 'true', path.join(clone, 'src/v2/app/solar-system/light-time.ts')], { encoding: 'utf8' });
  if (tsc.status !== 0) { console.error('tsc failed', tsc.stdout, tsc.stderr); process.exit(1); }
  const { buildLightTimeReadout } = await import(pathToFileURL(path.join(tmp, 'app/solar-system/light-time.js')).href);
  const AU = 149_597_870_700;
  const forms = [
    ['value, no tier (1 au)', buildLightTimeReadout(AU, null, 'ok')], ['value under a minute', buildLightTimeReadout(59.4 * 299_792_458, null, 'ok')],
    ['value, tier L1', buildLightTimeReadout(1.4 * AU, 'L1', 'ok')], ['value, tier L2', buildLightTimeReadout(1.4 * AU, 'L2', 'ok')], ['value, tier L2, far (30 au)', buildLightTimeReadout(30 * AU, 'L2', 'ok')],
    ['refusal: no selection', buildLightTimeReadout(null, null, 'no-selection')], ['refusal: PROP FAIL', buildLightTimeReadout(null, null, 'prop-fail')], ['refusal: L0', buildLightTimeReadout(AU, 'L0', 'ok')],
    ['refusal: non-finite distance', buildLightTimeReadout(Number.NaN, null, 'ok')], ['refusal: invalid distance', buildLightTimeReadout(-1, null, 'ok')],
  ].map(([form, readout]) => ({ form, text: readout.text }));
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2026-12-26T12:00:00Z'));
  await page.goto(`${site.url}v2/solar-system/`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForTimeout(15000);
  const measured = await page.evaluate((forms) => {
    const el = document.querySelector('[data-testid="light-time-readout-line"]');
    if (!el) return null;
    const style = getComputedStyle(el);
    const contentWidth = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const canvas = document.createElement('canvas').getContext('2d');
    canvas.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    return forms.map(({ form, text }) => { const px = canvas.measureText(text).width; return { form, text, chars: text.length, textPx: Math.round(px * 10) / 10, contentWidth: Math.round(contentWidth * 10) / 10,
      fontPx: parseFloat(style.fontSize), whiteSpace: style.whiteSpace, linesAbout: Math.ceil(px / contentWidth), charsFit: Math.floor(contentWidth / (px / text.length)) }; });
  }, forms);
  if (measured === null) console.log('light-time line: element absent on the 3D page'); else variantRows.push(...measured);
  await context.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
fs.writeFileSync(path.join(outDir, 'copy-light-time-forms.tsv'), ['form\tchars\ttext_px\tcontent_width_px_at_382\tfont_px\twhite_space\tlines_about\tchars_fit_one_line\ttext',
  ...variantRows.map((r) => [r.form, r.chars, r.textPx, r.contentWidth, r.fontPx, r.whiteSpace, r.linesAbout, r.charsFit, r.text].join('\t'))].join('\n') + '\n');
await browser.close();
await site.close();

// one row per (text, where, element), with the states it was seen in
const merged = new Map();
for (const hit of hits) {
  const key = `${hit.where}\u0001${hit.text}\u0001${hit.path}`;
  if (!merged.has(key)) merged.set(key, { ...hit, states: [hit.state], occurrences: 1 });
  else {
    const row = merged.get(key);
    if (!row.states.includes(hit.state)) row.states.push(hit.state);
    row.occurrences += 1;
    if (hit.visible && !row.visible) Object.assign(row, { ...hit, states: row.states, occurrences: row.occurrences });
  }
}
const rows = [...merged.values()].sort((a, b) => a.groups[0].localeCompare(b.groups[0]) || a.states[0].localeCompare(b.states[0]) || a.text.localeCompare(b.text));
fs.writeFileSync(path.join(outDir, 'copy-scan.json'), `${JSON.stringify({ info, width, groups: GROUPS, states: stateRows, rows, lightTimeForms: variantRows }, null, 1)}\n`);
const cols = ['groups', 'states', 'occurrences', 'where', 'visible', 'path', 'contentWidth', 'fontPx', 'fontFamily', 'fontWeight', 'textTransform', 'chars', 'textPx', 'lines', 'charsFit', 'overflow', 'text'];
fs.writeFileSync(path.join(outDir, 'copy-scan.tsv'), [cols.join('\t'), ...rows.map((r) => cols.map((c) => (c === 'groups' ? r.groups.join('+') : c === 'states' ? r.states.join(' ') : c === 'chars' ? r.text.length : String(r[c] ?? ''))).join('\t'))].join('\n') + '\n');
fs.writeFileSync(path.join(outDir, 'copy-scan-states.tsv'), ['state\turl\toutcome\ttitle\tbody_chars\thits\tpage_errors', ...stateRows.map((r) => Object.values(r).join('\t'))].join('\n') + '\n');
console.log(`control: matcher flags ${CONTROL_GOOD.length} of ${CONTROL_GOOD.length} known texts and 0 of ${CONTROL_BAD.length} unrelated texts; ${rows.length} distinct texts from ${hits.length} hits in ${stateRows.length} states`);

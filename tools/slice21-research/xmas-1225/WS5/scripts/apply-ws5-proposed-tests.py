#!/usr/bin/env python3
"""apply-ws5-proposed-tests.py <clone at s21-catalog-interim d43c813>

Appends the four tests the mutation survey proposes (one per surviving mutant) to the branch's own two test files.
Nothing existing is changed: both edits are appends at the end of the file. Run once; a second run refuses."""
import pathlib, sys
clone = pathlib.Path(sys.argv[1])

support = clone / 'tests' / 'v2-best-window-support.test.mjs'
s = support.read_text()
assert 'xmas-1225 WS5' not in s, 'already applied'
s += r"""
// xmas-1225 WS5 (mutation survey, 2026-12-26). Setting the TDB minus UTC offset to 0 changed no verdict on
// the 41,906 committed bodies, so no test above could see it. This one puts a flight's end 30 s either side
// of the encounter, where 69.184 s decides the answer, and asks the MCP's own function the same question.
test('the TDB minus UTC offset decides a flight that ends within a minute of the encounter, and the MCP agrees', () => {
  const tier = tiers['99942'];
  const minC3Date = '2028-01-01';
  const utcMidnightJd = Date.parse(`${minC3Date}T00:00:00Z`) / 86_400_000 + 2_440_587.5;
  const toEncounterDays = tier.encounter.jd - (utcMidnightJd + 69.184 / 86_400);
  const thirtySeconds = 30 / 86_400;
  for (const [minC3TofDays, refused] of [
    [toEncounterDays - thirtySeconds, false],
    // Without the offset this flight would end 39 s before the encounter and pass.
    [toEncounterDays + thirtySeconds, true],
  ]) {
    const screen = { minC3Date, minC3TofDays };
    assert.equal(site.isBestWindowNotCertified(tier, screen), refused, `site, flight of ${minC3TofDays} d`);
    const theirs = mcp.bestWindowEligibility(tier, screen);
    assert.equal(theirs !== null && !theirs.eligible, refused, `MCP, flight of ${minC3TofDays} d`);
  }
});
"""
support.write_text(s)

row = clone / 'src' / 'v2' / 'app' / 'catalog-list' / 'row.test.mjs'
s = row.read_text()
assert 'xmas-1225 WS5' not in s, 'already applied'
s += r"""
// xmas-1225 WS5 (mutation survey, 2026-12-26). Three layout rules of the S21-R2 flag that no test held.
// As with N2 above: a browser measures the real sizes, the rendered tree pins the rule.
const flagChipOf = (tree) => findNode(tree, (node) => node.type === 'span' && node.props.title !== undefined && textOfNode(node) === 'not certified');
const flagWrapperOf = (tree) => findNode(tree, (node) => node.type === 'span' && node.props.title === undefined && textOfNode(node) === 'not certified');
const secondLineOf = (tree) => findNode(tree, (node) => node.type === 'div' && node.props.style?.marginTop !== undefined);
const FLAGGED_ROWS = [['99942', 'ATE'], ['2000 SG344', 'ATE'], ['3552', 'AMO'], ['433', 'AMO']];

test('S21-R2 layout: a flagged row tightens its second line; a certified row keeps its 4px margin and sets no line height', async () => {
  const modules = await loadModules();
  for (const [designation, orbitClass] of FLAGGED_ROWS) {
    const tree = modules.renderRow(committedRow(modules, designation, orbitClass), 0);
    assert.ok(flagChipOf(tree), `${designation} is a flagged row`);
    const style = secondLineOf(tree).props.style;
    assert.ok(Number(style.lineHeight) > 0 && Number(style.lineHeight) <= 1.1, `${designation}: line height ${style.lineHeight}`);
    assert.ok(Number.parseFloat(style.marginTop) <= 2, `${designation}: top margin ${style.marginTop}`);
    assert.equal(style.fontSize, '11px', `${designation}: the text size is not what is tightened`);
  }
  const certified = modules.renderRow(committedRow(modules, '2020 FK3', 'APO'), 0);
  assert.equal(flagChipOf(certified), null);
  assert.equal(secondLineOf(certified).props.style.lineHeight, undefined);
  assert.equal(secondLineOf(certified).props.style.marginTop, '4px');
});

test('S21-R2 layout: the flag is the compact chip, smaller than the status chip a flagged row keeps', async () => {
  const modules = await loadModules();
  for (const [designation, orbitClass] of FLAGGED_ROWS) {
    const chip = flagChipOf(modules.renderRow(committedRow(modules, designation, orbitClass), 0));
    assert.equal(chip.props.style.fontSize, '9px', `${designation}: flag text size`);
    assert.equal(chip.props.style.padding, '1px 5px', `${designation}: flag padding`);
  }
  // A flagged row that keeps a status chip (HIGH C3): the flag is the smaller of the two.
  let compared = 0;
  for (const screen of modules.screens.values()) {
    if (screen.status !== 'high_departure_c3') continue;
    const tree = modules.renderRow(committedRow(modules, screen.designation, 'APO'), 0);
    const chip = flagChipOf(tree);
    if (chip === null) continue;
    const status = findNode(tree, (node) => node.type === 'span' && textOfNode(node) === 'high C3' && node.props.style?.fontSize !== undefined);
    assert.ok(status, `${screen.designation}: the HIGH C3 chip`);
    assert.ok(Number.parseFloat(chip.props.style.fontSize) < Number.parseFloat(status.props.style.fontSize), `${screen.designation}: flag smaller than the status chip`);
    compared += 1;
    if (compared === 5) break;
  }
  assert.equal(compared, 5, 'five flagged rows with a HIGH C3 chip were compared');
});

test('S21-R2 layout: the flag never breaks between its two words and keeps a gap before it', async () => {
  const modules = await loadModules();
  for (const [designation, orbitClass] of FLAGGED_ROWS) {
    const tree = modules.renderRow(committedRow(modules, designation, orbitClass), 0);
    const wrapper = flagWrapperOf(tree);
    assert.ok(wrapper, `${designation}: the flag has a wrapper of its own`);
    assert.equal(wrapper.props.style.whiteSpace, 'nowrap', `${designation}: the two words stay together`);
    assert.ok(Number.parseFloat(wrapper.props.style.marginLeft) > 0, `${designation}: a gap before the flag`);
    assert.equal(flagChipOf(wrapper), flagChipOf(tree), `${designation}: the wrapper holds the flag itself`);
  }
});
"""
row.write_text(s)
print('appended 1 test to', support.relative_to(clone), 'and 3 tests to', row.relative_to(clone))

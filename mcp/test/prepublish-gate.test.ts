// S20_MCP_CATALOG R2 (ultrareview #1, F2): `prepublishOnly` runs the eval before a publish, and
// the script's decision to restore the eval files is tested on fake report diffs.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// dist/mcp/test -> mcp/
const mcpFile = (relative: string): URL => new URL(`../../../${relative}`, import.meta.url);

interface Decision { restore: boolean; problems: string[] }
interface Gate {
  PUBLISH_STEPS: Array<{ id: string }>;
  EVAL_REPORT: string;
  EVAL_SUMMARY: string;
  decideEvalRestore(input: { reportBefore: string; reportAfter: string; summaryBefore: string; summaryAfter: string }): Decision;
}

async function loadGate(): Promise<Gate> {
  // A computed specifier: the script is plain .mjs and has no type declarations.
  return (await import(mcpFile('scripts/prepublish-gate.mjs').href)) as Gate;
}

test('R2: prepublishOnly runs the gate script, and the gate runs clean-tree, build, eval, assert, restore in that order', async () => {
  const pkg = JSON.parse(readFileSync(mcpFile('package.json'), 'utf8')) as { scripts: Record<string, string> };
  assert.equal(pkg.scripts.prepublishOnly, 'node scripts/prepublish-gate.mjs');
  const gate = await loadGate();
  assert.deepEqual(gate.PUBLISH_STEPS.map((step) => step.id), [
    'clean-tree',
    'build',
    'eval',
    'assert-eval-pass',
    'restore-eval-outputs'
  ]);
});

/** The committed eval files, and a copy of them as a fresh run would leave them. */
async function committed() {
  const gate = await loadGate();
  const reportBefore = readFileSync(mcpFile(gate.EVAL_REPORT), 'utf8');
  const summaryBefore = readFileSync(mcpFile(gate.EVAL_SUMMARY), 'utf8');
  return { gate, reportBefore, summaryBefore };
}

function restamp(report: string, summary: string): { reportAfter: string; summaryAfter: string } {
  const parsed = JSON.parse(report) as Record<string, unknown>;
  const generatedAt = '2030-01-01T00:00:00.000Z';
  const origin = 'f'.repeat(40);
  const reportAfter = `${JSON.stringify({ ...parsed, generatedAt, origin }, null, 2)}\n`;
  const summaryAfter = summary
    .replace(/^Generated: .*$/m, `Generated: ${generatedAt}  `)
    .replace(/^Origin: .*$/m, `Origin: ${origin}  `);
  return { reportAfter, summaryAfter };
}

test('R2: a report diff with only generatedAt and origin changed is restored', async () => {
  const { gate, reportBefore, summaryBefore } = await committed();
  const { reportAfter, summaryAfter } = restamp(reportBefore, summaryBefore);
  assert.notEqual(reportAfter, reportBefore, 'setup: the stamps did change');
  assert.notEqual(summaryAfter, summaryBefore, 'setup: the stamps did change');
  assert.deepEqual(gate.decideEvalRestore({ reportBefore, reportAfter, summaryBefore, summaryAfter }), { restore: true, problems: [] });
});

test('R2: a report diff with an answer changed fails the publish', async () => {
  const { gate, reportBefore, summaryBefore } = await committed();
  const stamped = restamp(reportBefore, summaryBefore);

  const changed = JSON.parse(stamped.reportAfter) as { pairs: Array<Record<string, unknown>>; passed: number; failed: number };
  changed.pairs[0]!.passed = false;
  changed.passed -= 1;
  changed.failed += 1;
  const answerChanged = gate.decideEvalRestore({
    reportBefore,
    reportAfter: `${JSON.stringify(changed, null, 2)}\n`,
    summaryBefore,
    summaryAfter: stamped.summaryAfter
  });
  assert.equal(answerChanged.restore, false);
  assert.ok(answerChanged.problems.some((problem) => problem.includes('pairs')), answerChanged.problems.join(' | '));

  // A pair's recorded reason is an answer too.
  const reasonChanged = JSON.parse(stamped.reportAfter) as { pairs: Array<{ reason: string }> };
  reasonChanged.pairs[0]!.reason = `${reasonChanged.pairs[0]!.reason} (changed)`;
  assert.equal(gate.decideEvalRestore({
    reportBefore,
    reportAfter: `${JSON.stringify(reasonChanged, null, 2)}\n`,
    summaryBefore,
    summaryAfter: stamped.summaryAfter
  }).restore, false);

  // A key the committed report does not have.
  const extraKey = { ...(JSON.parse(stamped.reportAfter) as object), extra: 1 };
  assert.equal(gate.decideEvalRestore({
    reportBefore,
    reportAfter: `${JSON.stringify(extraKey, null, 2)}\n`,
    summaryBefore,
    summaryAfter: stamped.summaryAfter
  }).restore, false);
});

test('R2: a summary diff beyond its Generated and Origin lines fails the publish', async () => {
  const { gate, reportBefore, summaryBefore } = await committed();
  const stamped = restamp(reportBefore, summaryBefore);
  const result = gate.decideEvalRestore({
    reportBefore,
    reportAfter: stamped.reportAfter,
    summaryBefore,
    summaryAfter: stamped.summaryAfter.replace(/^Result: .*$/m, 'Result: 9/10 PASS')
  });
  assert.equal(result.restore, false);
  assert.ok(result.problems.some((problem) => problem.includes('Generated: and Origin:')), result.problems.join(' | '));
});

test('R2: a report that is not JSON fails the publish', async () => {
  const { gate, reportBefore, summaryBefore } = await committed();
  const result = gate.decideEvalRestore({ reportBefore, reportAfter: '{ not json', summaryBefore, summaryAfter: summaryBefore });
  assert.equal(result.restore, false);
});

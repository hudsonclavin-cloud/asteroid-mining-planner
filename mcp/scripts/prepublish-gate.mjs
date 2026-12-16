// Publish gate (S20_MCP_CATALOG R2, ultrareview #1 F2). `prepublishOnly` runs this script.
//
// INV-031 requires the 10-pair MCP eval to pass before a publish; until now nothing enforced it at
// publish time. In order, this script:
//   1. clean-tree            fails when the worktree is dirty (check-publish-clean.mjs);
//   2. build                 builds and bakes provenance from that clean tree;
//   3. eval                  runs the eval, which rewrites the two eval output files;
//   4. assert-eval-pass      fails unless the fresh report says every pair passed;
//   5. restore-eval-outputs  restores the two eval output files when the ONLY change in them is
//                            `generatedAt` or `origin`; any other change fails the publish.
//
// Escape hatch: none, as in check-publish-clean.mjs. Run it with `npm publish` (it is wired to
// `prepublishOnly`) or `npm run prepublishOnly`.

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';

const mcpDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = resolve(mcpDir, '..');

export const EVAL_REPORT = 'eval/slice15-eval-report.json';
export const EVAL_SUMMARY = 'eval/slice15-eval-summary.md';

/** The keys of the report, and the lines of the summary, that every run is allowed to change. */
const RUN_STAMP_KEYS = ['generatedAt', 'origin'];
const RUN_STAMP_LINE = /^(Generated|Origin): /;

/**
 * Whether the eval's two output files may be restored: true only when the report differs from the
 * committed one in `generatedAt` and `origin` alone, and the summary in its `Generated:` and
 * `Origin:` lines alone. Pure: the caller passes the committed and the fresh text of both files.
 * @returns {{ restore: boolean, problems: string[] }}
 */
export function decideEvalRestore({ reportBefore, reportAfter, summaryBefore, summaryAfter }) {
  const problems = [];

  let before;
  let after;
  try {
    before = JSON.parse(reportBefore);
    after = JSON.parse(reportAfter);
  } catch (error) {
    return { restore: false, problems: [`${EVAL_REPORT} is not valid JSON: ${error.message}`] };
  }
  const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  if (!isObject(before) || !isObject(after)) {
    return { restore: false, problems: [`${EVAL_REPORT} is not a JSON object`] };
  }
  const withoutStamps = (report) => Object.fromEntries(Object.entries(report).filter(([key]) => !RUN_STAMP_KEYS.includes(key)));
  const reportBeforeRest = withoutStamps(before);
  const reportAfterRest = withoutStamps(after);
  if (!isDeepStrictEqual(reportBeforeRest, reportAfterRest)) {
    const keys = [...new Set([...Object.keys(reportBeforeRest), ...Object.keys(reportAfterRest)])]
      .filter((key) => !isDeepStrictEqual(reportBeforeRest[key], reportAfterRest[key]));
    problems.push(`${EVAL_REPORT} changed beyond ${RUN_STAMP_KEYS.join(' and ')}: ${keys.join(', ')}`);
  }

  const withoutStampLines = (text) => text.replace(/\r\n/g, '\n').split('\n').filter((line) => !RUN_STAMP_LINE.test(line)).join('\n');
  if (withoutStampLines(summaryBefore) !== withoutStampLines(summaryAfter)) {
    problems.push(`${EVAL_SUMMARY} changed beyond its Generated: and Origin: lines`);
  }

  return { restore: problems.length === 0, problems };
}

function run(command, args, cwd = mcpDir) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit' });
  if (result.error !== undefined) {
    throw result.error;
  }
  return result.status ?? 1;
}

/** `npm run <script>`, through the npm that is running this script (the .cmd shim is not spawnable on Windows). */
function runNpmScript(script) {
  const npmCli = process.env.npm_execpath;
  return npmCli === undefined
    ? run('npm', ['run', script], mcpDir)
    : run(process.execPath, [npmCli, 'run', script], mcpDir);
}

function gitShow(path) {
  const result = spawnSync('git', ['show', `HEAD:mcp/${path}`], { cwd: repoRoot, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (result.status !== 0) {
    throw new Error(`git show HEAD:mcp/${path} failed: ${result.stderr}`);
  }
  return result.stdout;
}

/** Steps 5: restore the two eval files, or fail the publish. The tree was clean before the eval ran, so HEAD is "before". */
function restoreEvalOutputs() {
  const decision = decideEvalRestore({
    reportBefore: gitShow(EVAL_REPORT),
    reportAfter: readFileSync(resolve(mcpDir, EVAL_REPORT), 'utf8'),
    summaryBefore: gitShow(EVAL_SUMMARY),
    summaryAfter: readFileSync(resolve(mcpDir, EVAL_SUMMARY), 'utf8')
  });
  if (!decision.restore) {
    for (const problem of decision.problems) {
      console.error(`PUBLISH BLOCKED: ${problem}`);
    }
    console.error('The eval output differs from the committed copy in more than its run stamp. Review it and commit it, then publish.');
    return 1;
  }
  return run('git', ['checkout', '--', `mcp/${EVAL_REPORT}`, `mcp/${EVAL_SUMMARY}`], repoRoot);
}

/** The steps, in the order they run. Each returns an exit status. */
export const PUBLISH_STEPS = [
  { id: 'clean-tree', run: () => run(process.execPath, ['scripts/check-publish-clean.mjs']) },
  { id: 'build', run: () => runNpmScript('build') },
  { id: 'eval', run: () => runNpmScript('eval') },
  { id: 'assert-eval-pass', run: () => run(process.execPath, ['scripts/assert-eval-pass.mjs', EVAL_REPORT, '--fresh']) },
  { id: 'restore-eval-outputs', run: restoreEvalOutputs }
];

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  for (const step of PUBLISH_STEPS) {
    console.log(`publish gate: ${step.id}`);
    const status = step.run();
    if (status !== 0) {
      console.error(`PUBLISH BLOCKED: step "${step.id}" failed (exit ${status}).`);
      process.exit(status);
    }
  }
  console.log('publish gate: all steps passed; eval files restored');
}

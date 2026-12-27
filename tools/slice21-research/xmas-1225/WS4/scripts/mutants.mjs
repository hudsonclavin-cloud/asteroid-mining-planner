// node mutants.mjs <throwaway clone with the patch set applied and committed> <spec.json> [--out file.tsv]
//
// For each mutant in the spec: replace one exact piece of text in one source file of the throwaway clone, run the
// named test files with `node --test`, record whether they failed (mutant killed) or passed (mutant survived), and
// restore the file with `git checkout -- <file>`. The clone must be clean before and is clean after.
// (WS4 copy of WS3/scripts/mutants.mjs. Two changes. A spec may name `restore`: tracked paths put back with
// `git checkout` after every mutant, because a mutant of the cache generator may overwrite the cache itself. And the
// clone is checked for ANY tracked change before and after, not only under src/ and tests/. A spec may also name
// `build` (a shell command run before every test run, for compiled tests such as the MCP's) and `testCwd` (the
// folder the test files are relative to). A mutant that does not BUILD is reported as such and is not a kill: it was
// stopped by the compiler, not by a test.)
// Controls in the same run: first the unmutated clone must PASS every test file named in the spec (known good);
// a mutant whose text is not found exactly once is reported as "not applied", never as killed.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [cloneArg, specArg] = process.argv.slice(2);
const outFile = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null;
const clone = path.resolve(cloneArg);
const spec = JSON.parse(fs.readFileSync(specArg, 'utf8'));
const git = (...args) => spawnSync('git', args, { cwd: clone, encoding: 'utf8' });
const runTests = (files) => {
  const started = Date.now();
  if (spec.build) {
    const built = spawnSync('sh', ['-c', spec.build], { cwd: clone, encoding: 'utf8', maxBuffer: 1 << 30 });
    if (built.status !== 0) return { status: 1, pass: NaN, fail: NaN, seconds: (Date.now() - started) / 1000, firstFailure: `BUILD FAILED: ${(built.stdout + built.stderr).split('\n').find((line) => /error/i.test(line)) ?? ''}`.slice(0, 200), buildFailed: true };
  }
  const child = spawnSync(process.execPath, ['--test', '--test-timeout=120000', ...files], { cwd: spec.testCwd ? path.join(clone, spec.testCwd) : clone, encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 30 });
  const text = `${child.stdout}\n${child.stderr}`;
  const count = (name) => Number((text.match(new RegExp(`^# ${name} (\\d+)`, 'm')) ?? [])[1] ?? NaN);
  return { status: child.status, pass: count('pass'), fail: count('fail'), seconds: (Date.now() - started) / 1000, firstFailure: (text.match(/^not ok .*$/m) ?? [''])[0] };
};

if (git('status', '--porcelain', '--untracked-files=no').stdout.trim() !== '') {
  console.error('The clone has uncommitted changes to tracked files. Commit or restore them first.');
  process.exit(65);
}
const head = git('rev-parse', 'HEAD').stdout.trim();
const allTests = [...new Set(spec.mutants.flatMap((m) => m.tests))];
const rows = [['mutant', 'rule', 'file', 'tests', 'outcome', 'tests_passed', 'tests_failed', 'first_failing_test', 'seconds'].join('\t')];
const baseline = runTests(allTests);
const baselineOk = baseline.status === 0 && baseline.fail === 0;
rows.push(['(none: unmutated clone)', 'known-good control', '', allTests.join(' '), baselineOk ? 'PASS (control ok)' : 'FAIL (control failed)', baseline.pass, baseline.fail, baseline.firstFailure, baseline.seconds.toFixed(1)].join('\t'));
console.log(`control: unmutated ${head.slice(0, 7)} -> ${baselineOk ? 'pass' : 'FAIL'} (${baseline.pass} passed, ${baseline.fail} failed)`);

let survived = 0; let notApplied = 0;
if (baselineOk) {
  for (const mutant of spec.mutants) {
    const file = path.join(clone, mutant.file);
    const source = fs.readFileSync(file, 'utf8');
    const occurrences = source.split(mutant.find).length - 1;
    if (occurrences !== 1) {
      notApplied += 1;
      rows.push([mutant.name, mutant.rule, mutant.file, mutant.tests.join(' '), `NOT APPLIED (text found ${occurrences} times)`, '', '', '', ''].join('\t'));
      console.log(`${mutant.name}: NOT APPLIED (text found ${occurrences} times)`);
      continue;
    }
    fs.writeFileSync(file, source.replace(mutant.find, mutant.replace));
    const result = runTests(mutant.tests);
    git('checkout', '--', mutant.file, ...(spec.restore ?? []));
    const killed = result.status !== 0 && !result.buildFailed;
    if (result.buildFailed) notApplied += 1;
    else if (!killed) survived += 1;
    const outcome = result.buildFailed ? 'DOES NOT BUILD (not a test kill)' : killed ? 'KILLED' : 'SURVIVED';
    rows.push([mutant.name, mutant.rule, mutant.file, mutant.tests.join(' '), outcome, result.pass, result.fail, result.firstFailure, result.seconds.toFixed(1)].join('\t'));
    console.log(`${mutant.name}: ${outcome} (${result.pass} passed, ${result.fail} failed) ${result.firstFailure}`);
  }
}
if (spec.build) spawnSync('sh', ['-c', spec.build], { cwd: clone, encoding: 'utf8', maxBuffer: 1 << 30 }); // leave the build matching the source
const clean = git('status', '--porcelain', '--untracked-files=no').stdout.trim() === '';
console.log(`clone clean after the run: ${clean}; mutants ${spec.mutants.length}, survived ${survived}, not applied ${notApplied}`);
if (outFile) fs.writeFileSync(outFile, rows.join('\n') + '\n');
process.exitCode = !baselineOk || !clean || survived > 0 || notApplied > 0 ? 2 : 0;

// node mutants.mjs <throwaway clone with the patch set applied and committed> <spec.json> [--out file.tsv]
//
// For each mutant in the spec: replace one exact piece of text in one source file of the throwaway clone, run the
// named test files with `node --test`, record whether they failed (mutant killed) or passed (mutant survived), and
// restore the file with `git checkout -- <file>`. The clone must be clean before and is clean after.
// (WS3 copy of WS1/scripts/mutants.mjs. One change: maxBuffer is raised to 1 GiB. The porkchop tests print one line
// per unsolved multi-revolution cell, more than the 1 MiB default holds, and the WS1 copy then read no summary and
// reported its control as failed.)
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
  const child = spawnSync(process.execPath, ['--test', '--test-timeout=120000', ...files], { cwd: clone, encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 30 });
  const text = `${child.stdout}\n${child.stderr}`;
  const count = (name) => Number((text.match(new RegExp(`^# ${name} (\\d+)`, 'm')) ?? [])[1] ?? NaN);
  return { status: child.status, pass: count('pass'), fail: count('fail'), seconds: (Date.now() - started) / 1000, firstFailure: (text.match(/^not ok .*$/m) ?? [''])[0] };
};

if (git('status', '--porcelain', '--', 'src', 'tests').stdout.trim() !== '') {
  console.error('The clone has uncommitted changes under src/ or tests/. Commit or restore them first.');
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
    git('checkout', '--', mutant.file);
    const killed = result.status !== 0;
    if (!killed) survived += 1;
    rows.push([mutant.name, mutant.rule, mutant.file, mutant.tests.join(' '), killed ? 'KILLED' : 'SURVIVED', result.pass, result.fail, result.firstFailure, result.seconds.toFixed(1)].join('\t'));
    console.log(`${mutant.name}: ${killed ? 'killed' : 'SURVIVED'} (${result.pass} passed, ${result.fail} failed) ${result.firstFailure}`);
  }
}
const clean = git('status', '--porcelain', '--', 'src', 'tests').stdout.trim() === '';
console.log(`clone clean after the run: ${clean}; mutants ${spec.mutants.length}, survived ${survived}, not applied ${notApplied}`);
if (outFile) fs.writeFileSync(outFile, rows.join('\n') + '\n');
process.exitCode = !baselineOk || !clean || survived > 0 || notApplied > 0 ? 2 : 0;

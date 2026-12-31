// node mutants.mjs <throwaway clone, clean> <spec.json> [--out file.tsv]
//
// WS5 copy of WS4/scripts/mutants.mjs (same method, three additions).
// For each mutant in the spec: replace one exact piece of text in one source file of the throwaway clone, run the
// spec's build step (a mutant the compiler refuses is reported as DOES NOT BUILD, not as a kill), run the named test
// files with `node --test`, record whether they failed (killed) or passed (survived), and restore the file with
// `git checkout`. The clone must be clean before and is clean after.
// Additions: (1) the table names EVERY failing test of a mutant, not only the first, and carries the mutant's kind
// and line from the spec; (2) a spec may list `proposedTests` (test titles): a mutant whose only failing tests are
// in that list is reported as "SURVIVED the branch's own tests; killed by the proposed test"; (3) the test process
// is stopped with SIGKILL after 300 s and reported as such (on 2026-12-26 one run of mutant B18 spun for 16
// minutes and ignored SIGTERM; it did not repeat).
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
  const child = spawnSync(process.execPath, ['--test', '--test-timeout=120000', ...files], { cwd: spec.testCwd ? path.join(clone, spec.testCwd) : clone, encoding: 'utf8', timeout: 300000, killSignal: 'SIGKILL', maxBuffer: 1 << 30 });
  const text = `${child.stdout}\n${child.stderr}`;
  const count = (name) => Number((text.match(new RegExp(`^# ${name} (\\d+)`, 'm')) ?? [])[1] ?? NaN);
  const failing = [...text.matchAll(/^not ok \d+ - (.*)$/gm)].map((m) => m[1].trim());
  return { status: child.status, stopped: child.signal === 'SIGKILL', pass: count('pass'), fail: count('fail'), seconds: (Date.now() - started) / 1000, firstFailure: failing[0] ?? '', failing };
};

if (git('status', '--porcelain', '--untracked-files=no').stdout.trim() !== '') {
  console.error('The clone has uncommitted changes to tracked files. Commit or restore them first.');
  process.exit(65);
}
const head = git('rev-parse', 'HEAD').stdout.trim();
const allTests = [...new Set(spec.mutants.flatMap((m) => m.tests))];
const proposed = new Set(spec.proposedTests ?? []);
const rows = [['mutant', 'kind', 'file', 'line', 'rule', 'outcome', 'tests_passed', 'tests_failed', 'failing_tests_of_the_branch', 'failing_proposed_tests', 'seconds'].join('\t')];
const baseline = runTests(allTests);
const baselineOk = baseline.status === 0 && baseline.fail === 0;
rows.push(['(none: unmutated clone)', 'known-good control', allTests.join(' '), '', 'every named test file passes', baselineOk ? 'PASS (control ok)' : 'FAIL (control failed)', baseline.pass, baseline.fail, baseline.failing.join(' | '), '', baseline.seconds.toFixed(1)].join('\t'));
console.log(`control: unmutated ${head.slice(0, 7)} -> ${baselineOk ? 'pass' : 'FAIL'} (${baseline.pass} passed, ${baseline.fail} failed)`);

let survived = 0; let notApplied = 0; let survivedOwn = 0;
if (baselineOk) {
  for (const mutant of spec.mutants) {
    const file = path.join(clone, mutant.file);
    const source = fs.readFileSync(file, 'utf8');
    const occurrences = source.split(mutant.find).length - 1;
    if (occurrences !== 1) {
      notApplied += 1;
      rows.push([mutant.name, mutant.kind ?? '', mutant.file, mutant.line ?? '', mutant.rule, `NOT APPLIED (text found ${occurrences} times)`, '', '', '', '', ''].join('\t'));
      console.log(`${mutant.name}: NOT APPLIED (text found ${occurrences} times)`);
      continue;
    }
    fs.writeFileSync(file, source.replace(mutant.find, mutant.replace));
    const result = runTests(mutant.tests);
    git('checkout', '--', mutant.file, ...(spec.restore ?? []));
    const failing = result.failing ?? [];
    const own = failing.filter((title) => !proposed.has(title));
    const fromProposed = failing.filter((title) => proposed.has(title));
    const killed = result.status !== 0 && !result.buildFailed;
    const killedByOwn = killed && (own.length > 0 || fromProposed.length === 0);
    if (result.buildFailed) notApplied += 1;
    else if (!killed) survived += 1;
    else if (!killedByOwn) survivedOwn += 1;
    const outcome = result.buildFailed ? 'DOES NOT BUILD (not a test kill)'
      : result.stopped ? 'STOPPED after 300 s (counted as killed; the run did not end)'
      : !killed ? 'SURVIVED'
      : killedByOwn ? 'KILLED' : "SURVIVED the branch's own tests; killed by the proposed test";
    rows.push([mutant.name, mutant.kind ?? '', mutant.file, mutant.line ?? '', mutant.rule, outcome, result.pass, result.fail, result.buildFailed ? result.firstFailure : own.join(' | '), fromProposed.join(' | '), result.seconds.toFixed(1)].join('\t'));
    console.log(`${mutant.name}: ${outcome} (${result.pass} passed, ${result.fail} failed) ${result.buildFailed ? result.firstFailure : failing.join(' | ').slice(0, 300)}`);
  }
}
if (spec.build) spawnSync('sh', ['-c', spec.build], { cwd: clone, encoding: 'utf8', maxBuffer: 1 << 30 }); // leave the build matching the source
const clean = git('status', '--porcelain', '--untracked-files=no').stdout.trim() === '';
console.log(`clone clean after the run: ${clean}; mutants ${spec.mutants.length}, survived every test ${survived}, survived the branch's own tests and killed by a proposed test ${survivedOwn}, not applied or not built ${notApplied}`);
if (outFile) fs.writeFileSync(outFile, rows.join('\n') + '\n');
process.exitCode = !baselineOk || !clean || survived > 0 || notApplied > 0 ? 2 : 0;

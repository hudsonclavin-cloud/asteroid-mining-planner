#!/usr/bin/env python3
"""python3 make-index.py <patch folder> <proof summary file> <prototype clone>

Writes <patch folder>/INDEX.tsv (rule 7.3). The sha256 of each patch file is computed here; the proof column quotes
the summary verify-proof.sh wrote (fresh clone, check, apply, verify before and after) and is refused if that summary
does not show all three patches checked and applied and the tree equal to the prototype head."""
import csv, hashlib, subprocess, sys, os, re

folder, summary_file, proto = sys.argv[1], sys.argv[2], sys.argv[3]
summary = open(summary_file).read()
BASE = '125cdc51395ac2b161da9423b30d9b26ec13ec4a'
for n in ('0001', '0002', '0003'):
    assert f'check ok, applied {n}' in summary, f'the proof summary does not show {n} applied'
assert re.search(r'tree equals prototype head \w+ on every file it changed: yes', summary), 'tree differs from the prototype head'
head = subprocess.run(['git', '-C', proto, 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
lines = [l for l in summary.splitlines() if l.strip()]
clone_line = next(l for l in lines if l.startswith('clone:'))
before = next(lines[i + 1] for i, l in enumerate(lines) if l.startswith('before exit'))
after = next(lines[i + 1] for i, l in enumerate(lines) if l.startswith('after exit'))
before_exit = next(l for l in lines if l.startswith('before exit')).split()[2]
after_exit = next(l for l in lines if l.startswith('after exit')).split()[2]
when = clone_line.split()[5]
assert re.fullmatch(r'\d{4}-\d\d-\d\dT[\d:]+Z', when), when
before, after = (re.sub(r'\s+', ' ', x.replace(';', '; ')).strip(' ;') for x in (before, after))
proof = (f'git apply --check then apply, in order, in tw/ws3-proof (fresh clone at base, {when}); npm run verify there before (exit {before_exit}: {before.strip(";")}) '
         f'and after all three (exit {after_exit}: {after.strip(";")}); the resulting tree equals prototype head {head[:7]} on every changed file')
ROWS = [
    ('0001-departure-range-rules.patch', '(none)', 'yes, with 0002',
     'src/v2/porkchop/departure-range.ts (new), src/v2/porkchop/serial-client.ts (new), src/v2/porkchop/dual-m-compute.ts',
     'tests/v2-departure-range.test.mjs (12 tests)',
     'The rules, with no page change: the URL contract (from, to), the bounds read from the loaded Earth data\'s coverage, the five refusals in a fixed order, the 60-day minimum, the grid for a range (same 200 x 100 cells, same time of flight); a client that runs one compute at a time and queues the next; a two-family compute that stops when it is no longer wanted.'),
    ('0002-departure-range-control.patch', '0001', 'yes, with 0001',
     'src/v2/app/porkchop/main.ts, src/v2/porkchop/porkchop-view.ts',
     'tests/v2-porkchop-date-range.test.mjs (13 tests)',
     'The control on the porkchop page: range as page state from the URL, two date inputs and Reset (labels are copy tokens), refusals beside the inputs or in the plot\'s place, every label from the range in effect, superseding compute, each result shown only while the request it answers is current, pinned cell kept if its date is inside the new range and cleared with a stated reason otherwise, tour on the default range only. The default URL hands the view the same grid object as today.'),
    ('0003-lowest-c3-half-step.patch', '0002', 'separately rulable (LOCK-9 on the porkchop page only)',
     'src/v2/porkchop/porkchop-view.ts',
     'tests/v2-lowest-c3-accuracy.test.mjs (1 test)',
     'LOCK-9 on the porkchop page: one line under the lowest C3 with the departure step and half a step of the grid on screen, as token [[COPY-LOCK9-01]] followed by the two live numbers. This is the only patch that changes what the default page shows besides the control itself.'),
]
with open(os.path.join(folder, 'INDEX.tsv'), 'w', newline='') as fh:
    w = csv.writer(fh, delimiter='\t', lineterminator='\n')
    w.writerow(['patch', 'base_sha', 'apply_after', 'recommended', 'product_files', 'test_files_added', 'existing_test_files_changed', 'protected_paths_touched', 'proved_with', 'sha256_of_patch_file', 'what'])
    for name, after_, rec, product, tests, what in ROWS:
        path = os.path.join(folder, name)
        first = open(path).readline()
        assert first.startswith(f'# base {BASE}'), f'{name}: first line does not name the base'
        sha = hashlib.sha256(open(path, 'rb').read()).hexdigest()
        assert sha in summary, f'{name}: the proof summary was made with a different file'
        w.writerow([name, BASE, after_, rec, product, tests, 'none', 'none', proof, sha, what])
print('wrote', os.path.join(folder, 'INDEX.tsv'))

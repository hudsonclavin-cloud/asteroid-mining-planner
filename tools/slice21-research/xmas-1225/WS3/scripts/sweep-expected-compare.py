#!/usr/bin/env python3
"""python3 sweep-expected-compare.py <expected.json> <expected-again.json> <out.txt>

Two runs of sweep-recompute.mjs on the same plan: are the expected values the same? Compares every page value by
value after dropping the recorded milliseconds (keys ms, computeMs, elapsedMs), and writes a short record with the
sha256 of both value sets. Exits 1 when they differ."""
import hashlib, json, sys

def strip(o):
    if isinstance(o, dict): return {k: strip(v) for k, v in o.items() if k not in ('ms', 'computeMs', 'elapsedMs')}
    if isinstance(o, list): return [strip(x) for x in o]
    return o

a, b = (json.load(open(p)) for p in sys.argv[1:3])
pa, pb = strip(a['pages']), strip(b['pages'])
digest = lambda pages: hashlib.sha256(json.dumps(pages, sort_keys=True).encode()).hexdigest()
same = pa == pb
lines = [
    'two runs of sweep-recompute.mjs on the same plan, compared value by value (recorded milliseconds dropped)',
    f'first : {sys.argv[1].split("/")[-1]} commit {a.get("commit")} host {a.get("host")} at {a.get("generatedAtUtc")} node {a.get("node")} pages {len(pa)} sha256 of values {digest(pa)}',
    f'second: {sys.argv[2].split("/")[-1]} commit {b.get("commit")} host {b.get("host")} at {b.get("generatedAtUtc")} node {b.get("node")} pages {len(pb)} sha256 of values {digest(pb)}',
    f'pages differing: {sum(1 for x, y in zip(pa, pb) if x != y) + abs(len(pa) - len(pb))}',
    f'identical: {"yes" if same else "NO"}',
    'The first file is the one the sweep used; it was written before the script recorded its commit. The second was written after, from the same clone.',
]
open(sys.argv[3], 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines))
sys.exit(0 if same else 1)

# WS5: a Slice-2-shaped fixture whose Earth target runs 2026-01-01..2060-12-31 (WS1's pull);
# the other five targets are today's 2026-2040 fixture, unchanged (the worker reads Earth only).
import json, re, sys, hashlib
repo, raw, out = sys.argv[1:4]
fx = json.load(open(f'{repo}/src/v2/data/horizons-inner-solar-system-2026-2040.json'))
res = json.load(open(raw))['result']
body = res[res.index('$$SOE') + 5:res.index('$$EOE')]
num = r'([-+]?\d\.\d+E[-+]\d+)'
pat = re.compile(r'(\d+\.\d+) = A\.D\.[^\n]*\n\s*X =\s*' + num + r'\s*Y =\s*' + num + r'\s*Z =\s*' + num +
                 r'\s*\n\s*VX=\s*' + num + r'\s*VY=\s*' + num + r'\s*VZ=\s*' + num)
recs = [[float(m.group(i)) for i in range(1, 8)] for m in pat.finditer(body)]
old = fx['targets']['earth']['records']
same = sum(1 for a, b in zip(old, recs) if a == b)
print(f'parsed {len(recs)} rows, first {recs[0][0]}, last {recs[-1][0]}; 2026-2040 rows identical to fixture: {same}/{len(old)}')
if same != len(old):
    sys.exit('mismatch with today\'s fixture rows')
fx['targets']['earth'] = dict(fx['targets']['earth'], records=recs)
s = json.dumps(fx, separators=(',', ':'))
open(out, 'w').write(s)
print('wrote', out, len(s), hashlib.sha256(s.encode()).hexdigest())

# usage: python3 mk.py spec.json   -> writes rows/<row>/fix.patch and mutant-<name>.patch from find/replace edits in the clone
import json, subprocess, sys, os
S=os.environ['S']; C=S+'/ws2/clone'
spec=json.load(open(sys.argv[1])); row=spec['row']; D=S+'/ws2/rows/'+row
os.makedirs(D, exist_ok=True)
def sh(*a): return subprocess.run(a, cwd=C, check=True, capture_output=True, text=True).stdout
sh('git','reset','-q','--hard','e574724'); sh('git','clean','-fdq')
def edit(edits):
    for f,old,new in edits:
        p=os.path.join(C,f)
        if old is None:  # append
            s=open(p).read() if os.path.exists(p) else ''
            open(p,'w').write(s+new); continue
        s=open(p).read()
        n=s.count(old)
        if n!=1: raise SystemExit(f'{row}: anchor found {n} times in {f}: {old[:60]!r}')
        open(p,'w').write(s.replace(old,new))
edit(spec['fix'])
for cmd in spec.get('fix_cmds',[]): subprocess.run(cmd, cwd=C, shell=True, check=True)
open(D+'/fix.patch','w').write(sh('git','diff'))
sh('git','add','-A')
for name,edits in spec.get('mutants',{}).items():
    edit(edits)
    open(D+f'/mutant-{name}.patch','w').write(sh('git','diff'))
    sh('git','checkout','-q','--','.')
sh('git','reset','-q','--hard','e574724'); sh('git','clean','-fdq')
print(row,'patches:',sorted(x for x in os.listdir(D) if x.endswith('.patch')))

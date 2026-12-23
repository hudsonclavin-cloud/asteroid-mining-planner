# keep dv-scope-per-body.json untouched when its records are unchanged (only generatedAtUtc would move)
import json, subprocess
p='tools/slice18-research/dv-scope-per-body.json'
new=json.load(open(p)); old=json.loads(subprocess.run(['git','show','e574724:'+p],capture_output=True,text=True,check=True).stdout)
a={k:v for k,v in new.items() if k!='generatedAtUtc'}; b={k:v for k,v in old.items() if k!='generatedAtUtc'}
same = a==b
open('/root/s21-longrun-1219-store/ws2/c2f01-perbody.txt','w').write(f'per-body identical apart from generatedAtUtc: {same}\n')
if same: subprocess.run(['git','checkout','--',p],check=True)

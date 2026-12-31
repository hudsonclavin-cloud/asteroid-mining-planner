import gzip,json,re,glob,sys,numpy as np
from scipy.integrate._ivp import dop853_coefficients as K
REPO=sys.argv[1].rstrip('/')+'/'
R=REPO+'tools/slice21-research/night-1224/WS1/raw/'; V=REPO+'tools/slice22-research/validation-1224/'
num=r'([-+]?\d+\.\d+(?:E[-+]?\d+)?)'
def parse(t):
    b=t.split('$$SOE')[1].split('$$EOE')[0]
    P=re.findall(r'(\d{7}\.\d+) = .*?\n\s*X\s*=\s*'+num+r'\s*Y\s*=\s*'+num+r'\s*Z\s*=\s*'+num+r'\s*\n\s*VX\s*=\s*'+num+r'\s*VY\s*=\s*'+num+r'\s*VZ\s*=\s*'+num,b)
    return np.array(P,float) if P else csvp(b)
def csvp(b):
    out=[]
    for l in b.strip().split('\n'):
        c=[x.strip() for x in l.split(',')]
        out.append([float(c[0])]+[float(x) for x in c[2:8]])
    return np.array(out)
rd=lambda f: json.loads(gzip.open(f,'rt').read())['result']
bodies=['mercury','venus','earth','moon','mars','jupiter','saturn','uranus','neptune']
for i,b in enumerate(bodies):
    a=np.vstack([parse(rd(f)) for f in sorted(glob.glob(R+f'full_{b}_*'))]); a=a[np.unique(a[:,0],return_index=True)[1]]
    a=a[a[:,0]<=2461041.5+7320]; st=np.diff(a[:,0]); assert st.max()-st.min()<1e-9,(b,st.min(),st.max()); assert a[0,0]==2461041.5
    h=rd(sorted(glob.glob(R+f'full_{b}_*'))[0]); cen=re.search(r'Center body name: (.*?)\s{2,}',h).group(1)
    print(b,len(a),'step',st[0],cen)
    np.concatenate([[len(a),st[0]],a[:,1:].ravel()]).tofile(f'p{i}.bin')
np.concatenate([K.A[:12,:12].ravel(),K.C[:12],K.B,K.E3,K.E5]).tofile('rk.bin')
q=[l.split('\t') for l in open(V+'queue.tsv').read().strip().split('\n')[1:]]; rows=[]; names=[]
for r in q:
    if r[2]!='done': continue
    t=rd(V+'raw/'+r[4].split(',')[-1].strip()+'.txt.gz'); a=parse(t); assert len(a)==1044 and a[0,0]==2461041.5
    h=t.split('$$SOE')[0]; m=re.search(r'A1=\s*(\S+)\s+A2=\s*(\S+)\s+A3=\s*(\S+)',h); A=[float(x) for x in m.groups()] if m else [0,0,0]
    com=1.0 if 'Comet non-grav' in h else 0.0; dt=re.search(r'DT=\s*(-?[\d.]+)',h); am=re.search(r'AMRAT=\s*([\d.E+-]+)',h)
    names.append((r[0],r[1],*A,com,float(dt.group(1)) if dt and com else 0.0,float(am.group(1)) if am else 0.0)); rows.append(np.concatenate([names[-1][2:8],a[:,1:].ravel()]))
np.array(rows).tofile('b.bin'); open('names.tsv','w').write('\n'.join('\t'.join(map(str,n)) for n in names)+'\n')
print(len(rows),'bodies; with a non-gravitational term:',sum(any(n[2:5]) for n in names),'comet model:',sum(n[5] for n in names),'AMRAT:',sum(n[7]!=0 for n in names))

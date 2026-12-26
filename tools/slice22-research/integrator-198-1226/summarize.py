# summarize.py <folder with burn.tsv, independent-*.tsv, names.tsv>   prints counts-and-misses.txt
import csv,statistics as st,sys
d=sys.argv[1].rstrip('/')+'/'
T=(1e5,1e4,1e3,100,10); cnt=lambda v:' / '.join(str(sum(x<t for x in v)) for t in T)
b=list(csv.DictReader(open(d+'burn.tsv'),delimiter='\t')); assert len(b)==198
print('Bodies of 198 whose largest distance from JPL over 2026-2045 stays under 1e5 / 1e4 / 1e3 / 100 / 10 km, and the median largest distance\n')
print('The burn\'s integrator (xmas-1225 WS6)')
for k,n in [('sun_km','Sun only'),('r3_km','+ planets, Moon, relativity'),('r4_km','+ 13 large asteroids'),('r4_de440_km','+ DE440 Sun GM'),('r4_de440_push_km','+ JPL push term, asteroids'),('known_bad_km','known-bad: Sun GM +1e-6')]:
    v=[float(r[k]) for r in b]; print(f'  {n:32s}{cnt(v):32s}{st.median(v):.4g} km')
g=[abs(float(r['r4_second_integrator_km'])-float(r['r4_km']))/float(r['r4_km']) for r in b if r['r4_second_integrator_km']]
print(f'  second integrator, {len(g)} bodies: largest difference {max(g):.2%} of the error')
nm=[l.rstrip('\n').split('\t') for l in open(d+'names.tsv') if not l.startswith('designation\t')]; ind={}
print('\nIndependent integrator (independent.c; no large asteroids)')
for m,n in [('0','no push term'),('1','JPL push term'),('2','known-bad: indirect term sign'),('3','known-bad: no relativity'),('1-loose','JPL push term, tolerance x10')]:
    r=[l.split('\t') for l in open(f'{d}independent-{m}.tsv')]; assert len(r)==198 and [int(x[0]) for x in r]==list(range(198)); ind[m]=r; v=[float(x[1]) for x in r]; print(f'  {n:32s}{cnt(v):32s}{st.median(v):.4g} km')
print('\nEvery body above 1,000 km in the burn\'s fullest force model without the push, and every body with a push term')
print('designation\tburn no push\tburn push\tindependent no push\tindependent push\tclosest Earth pass km')
for i,r in enumerate(b):
    push=any(float(x) for x in nm[i][2:5]); assert nm[i][0]==r['designation']
    if push or float(r['r4_de440_km'])>=1000:
        print('\t'.join([r['designation'],r['r4_de440_km'],r['r4_de440_push_km'] if nm[i][5]=='0.0' else 'comet model not in the library',ind['0'][i][1],ind['1'][i][1],ind['1'][i][10]]))
ms=[float(r['r4_ms']) for r in b]; print(f'\nCost, 20 years, one core of this host: mean {sum(ms)/len(ms):.1f} ms per body, {sum(ms)/len(ms)*41906/6e4:.0f} minutes for 41,906 bodies')

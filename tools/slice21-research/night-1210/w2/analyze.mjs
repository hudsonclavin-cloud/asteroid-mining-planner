import fs from 'node:fs';
const S='C:/Users/hudso/s21-night-store/W2/';
const neo=JSON.parse(fs.readFileSync(S+'neo_all.json','utf8'));
const com=JSON.parse(fs.readFileSync(S+'comets_all.json','utf8'));
const cat=JSON.parse(fs.readFileSync('C:/Users/hudso/aster-night-1210/tests/fixtures/v2/nea-catalog-slice9.json','utf8'));
const F=neo.fields;
const rows=(d)=>d.data.map(r=>Object.fromEntries(F.map((k,i)=>[k,r[i]])));
const N=rows(neo), C=rows(com);
const COEF=['A1','A2','A3','DT','S0'], SIG=['A1_sigma','A2_sigma','A3_sigma','DT_sigma','S0_sigma'];
const cnt=(R)=>{const o={rows:R.length}; for(const k of [...COEF,...SIG]) o[k]=R.filter(r=>r[k]!=null).length; o.anyA=R.filter(r=>['A1','A2','A3'].some(k=>r[k]!=null)).length; o.anyAorDT=R.filter(r=>['A1','A2','A3','DT'].some(k=>r[k]!=null)).length; o.anyCoef=R.filter(r=>COEF.some(k=>r[k]!=null)).length; return o;};
const out={};
out.neoAll=cnt(N);
out.neoAsteroids=cnt(N.filter(r=>r.kind[0]==='a'));
out.neoComets=cnt(N.filter(r=>r.kind[0]==='c'));
out.cometsAll=cnt(C);
out.cometsNumbered=cnt(C.filter(r=>r.kind==='cn'));
out.cometsUnnumbered=cnt(C.filter(r=>r.kind==='cu'));
out.cometsNeoFlagY=cnt(C.filter(r=>r.neo==='Y'));
// combos among asteroids
const combo=(R)=>{const m={}; for(const r of R){const k=['A1','A2','A3','DT','S0'].filter(x=>r[x]!=null).join('+')||'none'; m[k]=(m[k]||0)+1;} return m;};
out.comboNeoAst=combo(N.filter(r=>r.kind[0]==='a'));
out.comboNeoCom=combo(N.filter(r=>r.kind[0]==='c'));
out.comboAllComets=combo(C);
// catalog join
const ast=Object.values(cat.asteroids);
const bySpk=new Map(N.map(r=>[String(r.spkid),r]));
const bySpkC=new Map(C.map(r=>[String(r.spkid),r]));
let missing=0, dupSpk=0; const seen=new Set(); const joined=[];
for(const a of ast){ const k=String(a.spkId); if(seen.has(k)) dupSpk++; seen.add(k);
  const r=bySpk.get(k)||bySpkC.get(k); if(!r){missing++; continue;} joined.push({a,r}); }
out.catalog={bodies:ast.length, uniqueSpk:seen.size, dupSpk, notFoundInSbdbPull:missing, joined:joined.length};
const hasAny=joined.filter(({r})=>COEF.some(k=>r[k]!=null));
out.catalog.withAnyCoef=hasAny.length;
out.catalog.withA1A2orA3=joined.filter(({r})=>['A1','A2','A3'].some(k=>r[k]!=null)).length;
out.catalog.withDTonly=hasAny.filter(({r})=>!['A1','A2','A3'].some(k=>r[k]!=null)).length;
out.catalog.comboAll=combo(joined.map(j=>j.r));
// per orbit class
const classes={};
for(const {a,r} of joined){ const c=a.orbitClass||a.class; const o=classes[c]||(classes[c]={bodies:0,anyCoef:0,A1:0,A2:0,A3:0,DT:0,S0:0}); o.bodies++; if(COEF.some(k=>r[k]!=null)) o.anyCoef++; for(const k of COEF) if(r[k]!=null) o[k]++; }
out.catalog.perOrbitClass=classes;
// class mismatch between catalog class and sbdb class
out.catalog.classMismatch=joined.filter(({a,r})=>(a.orbitClass||a.class)!==r.class).length;
// catalog class vs 'class' field names
out.catalog.sampleKeys=Object.keys(ast[0]);
// NEO set not in catalog
const catSet=seen; const notInCat=N.filter(r=>!catSet.has(String(r.spkid)));
out.neoNotInCatalog={count:notInCat.length, byClass:Object.entries(notInCat.reduce((m,r)=>(m[r.class]=(m[r.class]||0)+1,m),{})), withCoef:notInCat.filter(r=>COEF.some(k=>r[k]!=null)).length};
// kind among catalog
out.catalog.kindCounts=joined.reduce((m,{r})=>(m[r.kind]=(m[r.kind]||0)+1,m),{});
// catalog bodies with spk in comet pull but not neo pull
out.catalog.matchedOnlyInCometPull=joined.filter(({a})=>!bySpk.has(String(a.spkId))).length;
// numeric validity
const bad=[]; for(const R of [N,C]) for(const r of R) for(const k of [...COEF,...SIG]) if(r[k]!=null && !Number.isFinite(Number(r[k]))) bad.push([r.spkid,k,r[k]]);
out.nonNumeric=bad.slice(0,10);
// duplicates in pulls
out.dupSpkInNeoPull=N.length-new Set(N.map(r=>r.spkid)).size;
// NEO pull vs comet pull overlap
out.neoCometOverlap=N.filter(r=>bySpkC.has(String(r.spkid))).length;
fs.writeFileSync('analysis.json',JSON.stringify(out,null,1));
// CSV
const csvRows=[['designation','spkId','name','class','kind','A1','A2','A3','DT','S0','A1_sigma','A2_sigma','A3_sigma','DT_sigma','S0_sigma']];
const q=(s)=>{s=s==null?'':String(s); return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
hasAny.sort((x,y)=>x.a.spkId-y.a.spkId);
for(const {a,r} of hasAny) csvRows.push([a.designation,a.spkId,a.name,a.orbitClass||a.class,r.kind,...COEF.map(k=>r[k]),...SIG.map(k=>r[k])]);
fs.writeFileSync('nongrav-catalog.csv',csvRows.map(r=>r.map(q).join(',')).join('\n')+'\n');
console.log(JSON.stringify(out,null,1));

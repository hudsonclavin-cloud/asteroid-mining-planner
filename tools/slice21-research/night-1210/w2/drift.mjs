import fs from 'node:fs';
const S='C:/Users/hudso/s21-night-store/W2/';
const neo=JSON.parse(fs.readFileSync(S+'neo_all.json','utf8'));
const cat=JSON.parse(fs.readFileSync('C:/Users/hudso/aster-night-1210/tests/fixtures/v2/nea-catalog-slice9.json','utf8'));
const F=neo.fields; const N=neo.data.map(r=>Object.fromEntries(F.map((k,i)=>[k,r[i]])));
const bySpk=new Map(N.map(r=>[String(r.spkid),r])); const byPdes=new Map(N.map(r=>[r.pdes,r]));
const ast=Object.values(cat.asteroids);
const nf=ast.filter(a=>!bySpk.has(String(a.spkId)));
console.log(nf.slice(0,8).map(a=>[a.designation,a.spkId,a.name,a.class,a.orbitClass].join('|')));
console.log('found by pdes:', nf.filter(a=>byPdes.has(a.designation)).length);
const mm=ast.filter(a=>bySpk.has(String(a.spkId)) && (a.orbitClass||a.class)!==bySpk.get(String(a.spkId)).class);
const m={}; for(const a of mm){const k=(a.class)+'/'+(a.orbitClass)+' -> '+bySpk.get(String(a.spkId)).class; m[k]=(m[k]||0)+1;}
console.log(m);
const m2={}; for(const a of ast){ if(a.class!==a.orbitClass){const k=a.class+'/'+a.orbitClass; m2[k]=(m2[k]||0)+1;}} console.log('class!=orbitClass',m2);
console.log(cat.closeApproachWindow, JSON.stringify(cat.propagation).slice(0,200));
console.log(JSON.stringify(Object.values(cat.asteroids).slice(0,1)[0].anchorSource));
console.log([...new Set(ast.map(a=>a.anchorSource))]);

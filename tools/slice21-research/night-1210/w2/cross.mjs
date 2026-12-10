import fs from 'node:fs';
const S='C:/Users/hudso/s21-night-store/W2/';
const rd=(f)=>{const j=JSON.parse(fs.readFileSync(S+f,'utf8')); return j.data.map(r=>Object.fromEntries(j.fields.map((k,i)=>[k,r[i]])));};
const N=rd('neo_all.json'), C=rd('comets_all.json'), A=rd('any_coef_all_kinds.json');
const COEF=['A1','A2','A3','DT','S0'];
const has=r=>COEF.some(k=>r[k]!=null);
const aSet=new Set(A.map(r=>String(r.spkid)));
const nSet=new Set(N.filter(has).map(r=>String(r.spkid)));
const cSet=new Set(C.filter(has).map(r=>String(r.spkid)));
const uni=new Set([...nSet,...cSet]);
console.log('cdata pull',A.length,'neo-with',nSet.size,'comet-with',cSet.size,'union',uni.size);
console.log('in cdata not in union',[...aSet].filter(x=>!uni.has(x)).length,[...aSet].filter(x=>!uni.has(x)).map(x=>A.find(r=>String(r.spkid)===x)).map(r=>[r.spkid,r.full_name,r.kind,r.class,r.neo,r.A1,r.A2,r.A3].join('|')));
console.log('in union not in cdata',[...uni].filter(x=>!aSet.has(x)).length);
// value agreement
const am=new Map(A.map(r=>[String(r.spkid),r])); let diff=0;
for(const r of [...N,...C]) if(has(r)){const o=am.get(String(r.spkid)); if(!o||COEF.concat(COEF.map(k=>k+'_sigma')).some(k=>r[k]!==o[k])) diff++;}
console.log('value diffs between pulls',diff);
// 76 catalog bodies not in neo pull
const cat=JSON.parse(fs.readFileSync('C:/Users/hudso/aster-night-1210/tests/fixtures/v2/nea-catalog-slice9.json','utf8'));
const ast=Object.values(cat.asteroids); const nAll=new Set(N.map(r=>String(r.spkid)));
const nf=ast.filter(a=>!nAll.has(String(a.spkId)));
console.log('not in neo pull',nf.length,'of which have coef in cdata pull',nf.filter(a=>aSet.has(String(a.spkId))).length);
console.log(nf.map(a=>a.designation+'/'+a.spkId).join(' '));

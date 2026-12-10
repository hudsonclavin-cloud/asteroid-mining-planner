import fs from 'node:fs';
const D='C:/Users/hudso/s21-night-store/W2/scan/';
const ids=fs.readFileSync('nongrav-catalog.csv','utf8').trim().split('\n').slice(1).map(l=>l.split(',')[1]);
const csv=fs.readFileSync('nongrav-catalog.csv','utf8').trim().split('\n').slice(1).map(l=>l.split(','));
const kindOf=new Map(csv.map(c=>[c[1],c[c.length-11]]));
const res={fetched:0,missing:[],modelSig:{},nameSets:{},mismatch:[],soln:{},orbitSource:{}};
const COEF=['A1','A2','A3','DT','S0'];
const q=new Map(); // value lookup from csv: columns end: A1,A2,A3,DT,S0, sigmas(5)
for(const c of csv){ const n=c.length; q.set(c[1],{A1:c[n-10],A2:c[n-9],A3:c[n-8],DT:c[n-7],S0:c[n-6],A1_sigma:c[n-5],A2_sigma:c[n-4],A3_sigma:c[n-3],DT_sigma:c[n-2],S0_sigma:c[n-1],kind:c[n-11]}); }
const num=(a,b)=> (a===''||a==null)?(b===''||b==null||b===null):(Number(a)===Number(b));
const rows=[['spkId','kind','orbit_id','soln_date','EST_names','SET_constants','nongrav_model_signature']];
for(const id of ids){
  const f=D+id+'.json'; if(!fs.existsSync(f)){res.missing.push(id);continue;}
  res.fetched++;
  const j=JSON.parse(fs.readFileSync(f,'utf8')); const mp=j.orbit.model_pars||[];
  const est=mp.filter(p=>p.kind==='EST'), set=mp.filter(p=>p.kind==='SET');
  const estN=est.map(p=>p.name).join('+'); const setS=set.map(p=>p.name+'='+p.value).join(';');
  const sig=(q.get(id).kind.startsWith('c')?'comet':'asteroid')+' | EST '+estN+' | SET '+(setS||'(none)');
  res.modelSig[sig]=(res.modelSig[sig]||0)+1;
  for(const p of est) res.nameSets[p.name]=(res.nameSets[p.name]||0)+1;
  // compare
  const e=q.get(id); const bad=[];
  for(const k of COEF){ const p=mp.find(x=>x.name===k&&x.kind==='EST'); const sv=p?p.value:null; const ss=p?p.sigma:null;
    if(!num(e[k],sv)||!num(e[k+'_sigma'],ss)) bad.push(`${k}: csv=${e[k]}/${e[k+'_sigma']} single=${sv}/${ss}`);}
  // EST names outside COEF
  const extra=est.filter(p=>!COEF.includes(p.name)).map(p=>p.name);
  if(bad.length||extra.length) res.mismatch.push({id,bad,extra});
  res.soln[(j.orbit.soln_date||'').slice(0,4)]=(res.soln[(j.orbit.soln_date||'').slice(0,4)]||0)+1;
  rows.push([id,e.kind,j.orbit.orbit_id,j.orbit.soln_date,estN,setS,sig]);
}
fs.writeFileSync('scan-model-pars.csv',rows.map(r=>r.map(s=>/[",]/.test(String(s))?'"'+String(s).replace(/"/g,'""')+'"':s).join(',')).join('\n')+'\n');
fs.writeFileSync('scan-analysis.json',JSON.stringify(res,null,1));
console.log(JSON.stringify(res,null,1));

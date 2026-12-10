import fs from 'node:fs';
const S='C:/Users/hudso/s21-night-store/W2/';
const neo=JSON.parse(fs.readFileSync(S+'neo_all.json','utf8')); const com=JSON.parse(fs.readFileSync(S+'comets_all.json','utf8'));
const rows=[...neo.data,...com.data]; const F=neo.fields; const COEF=['A1','A2','A3','DT','S0'];
const out=[];
for(const id of [99942,101955,3200,4179,1000012,1000004]){
  const spk=id>=1000000?id:20000000+id;
  const q=rows.find(r=>r[0]===spk); const o=Object.fromEntries(F.map((k,i)=>[k,q[i]]));
  const j=JSON.parse(fs.readFileSync(S+'single_'+id+'.json','utf8'));
  const mp=Object.fromEntries(j.orbit.model_pars.map(p=>[p.name,p]));
  const res={id,name:j.object.fullname.trim(),orbit_id:j.orbit.orbit_id,soln_date:j.orbit.soln_date,fields:{}};
  let mism=0;
  for(const k of COEF){ const qv=o[k], sv=mp[k]&&mp[k].kind==='EST'?mp[k].value:null; const qs=o[k+'_sigma'], ss=mp[k]&&mp[k].kind==='EST'?mp[k].sigma:null;
    const same=(qv===sv)&&(qs===ss); if(!same) mism++; res.fields[k]={query:qv,single:sv,qsig:qs,ssig:ss,same}; }
  res.mismatches=mism; res.otherModelPars=j.orbit.model_pars.filter(p=>!COEF.includes(p.name)).map(p=>`${p.name}=${p.value}(${p.kind})`);
  out.push(res);
}
fs.writeFileSync('compare6.json',JSON.stringify(out,null,1));
for(const r of out) console.log(r.id,r.name,'mismatches',r.mismatches,'|',r.otherModelPars.join(' '));

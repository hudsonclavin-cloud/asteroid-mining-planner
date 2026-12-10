import fs from 'node:fs';
const S='C:/Users/hudso/s21-night-store/W2/';
const rd=(f)=>{const j=JSON.parse(fs.readFileSync(S+f,'utf8')); return j.data.map(r=>Object.fromEntries(j.fields.map((k,i)=>[k,r[i]])));};
const all=[...rd('neo_all.json'),...rd('comets_all.json')];
const by=new Map(); for(const r of all) by.set(r.pdes,r);
const ids=['433','99942','105140','163693','1979 XB','2017 UR52','2025 VP','2022 BG4','2014 PP69','2021 CG6','2010 KD','2019 SE9','2024 BB8','2025 KP4','2012 UE34','2025 HH','2026 BX8','12P','3D','323P'];
const lines=['| body | class | A1 | A2 | A3 | DT |','|---|---|---|---|---|---|'];
let n=0;
for(const id of ids){const r=by.get(id); if(!r){lines.push(`| ${id} | not in pulls | | | | |`);continue;} const f=v=>v==null?'-':Number(v).toExponential(3); if(['A1','A2','A3','DT'].some(k=>r[k]!=null)) n++; lines.push(`| ${id} | ${r.class} | ${f(r.A1)} | ${f(r.A2)} | ${f(r.A3)} | ${r.DT==null?'-':Number(r.DT).toFixed(2)} |`);}
console.log(lines.join('\n')); console.log('with any',n);
const cat=JSON.parse(fs.readFileSync('C:/Users/hudso/aster-night-1210/tests/fixtures/v2/nea-catalog-slice9.json','utf8'));
const cur=Object.values(cat.asteroids).filter(a=>a.isCuratedNea); console.log('curated',cur.length, cur.map(a=>a.designation+':'+(by.get(String(a.designation))&&['A1','A2','A3'].some(k=>by.get(String(a.designation))[k]!=null)?'coef':'-')).join(' '));
const tiers={}; const all2=Object.values(cat.asteroids); const coefSet=new Set(fs.readFileSync('nongrav-catalog.csv','utf8').trim().split('\n').slice(1).map(l=>l.split(',')[1]));
for(const a of all2){ if(coefSet.has(String(a.spkId))){tiers[a.inv014Tier]=(tiers[a.inv014Tier]||0)+1;} } console.log(tiers);

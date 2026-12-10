import fs from 'node:fs'; import crypto from 'node:crypto';
const STORE='C:/Users/hudso/s21-night-store/W2/scan/'; fs.mkdirSync(STORE,{recursive:true});
const ids=fs.readFileSync('nongrav-catalog.csv','utf8').trim().split('\n').slice(1).map(l=>l.split(',')).map(c=>{ // spkId is column index: handle quoted names -> spkId is col 1 always before name
  return c[1];});
const MAN='scan-manifest.tsv';
const done=new Set(fs.existsSync(MAN)?fs.readFileSync(MAN,'utf8').trim().split('\n').map(l=>l.split('\t')[0]):[]);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0, n=0;
for(const id of ids){
  if(done.has(id)) continue;
  const url=`https://ssd-api.jpl.nasa.gov/sbdb.api?spk=${id}&full-prec=1`;
  let ok=false;
  for(let a=0;a<3&&!ok;a++){
    try{
      const t=new Date().toISOString();
      const r=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0 (research)'}});
      const buf=Buffer.from(await r.arrayBuffer());
      if(r.status===200){
        fs.writeFileSync(STORE+id+'.json',buf);
        fs.appendFileSync(MAN,[id,url,t,r.status,buf.length,crypto.createHash('sha256').update(buf).digest('hex')].join('\t')+'\n'); ok=true;
      } else { fs.appendFileSync('scan-failures.tsv',[id,url,t,r.status,buf.length].join('\t')+'\n'); await sleep(500*2**a); }
    }catch(e){ fs.appendFileSync('scan-failures.tsv',[id,url,new Date().toISOString(),'ERR',String(e)].join('\t')+'\n'); await sleep(500*2**a); }
    await sleep(1100);
  }
  if(!ok) fails++;
  if(++n%50===0) fs.appendFileSync('LOG.md',`- ${new Date().toISOString()} scan progress ${n}/${ids.length-done.size}, failures ${fails}\n`);
}
fs.appendFileSync('LOG.md',`- ${new Date().toISOString()} scan complete, failed ids ${fails}\n`);

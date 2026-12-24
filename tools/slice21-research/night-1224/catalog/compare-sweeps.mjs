// node compare-sweeps.mjs <before-rows.json> <after-rows.json>: which rows got worse, per width.
import fs from 'node:fs';
const [a,b]=process.argv.slice(2).map(f=>JSON.parse(fs.readFileSync(f)));
for(const w in b){const worse=Object.entries(b[w]).filter(([k,r])=>(r.over>a[w][k].over)||r.outside>a[w][k].outside||r.splitWord>a[w][k].splitWord);
const better=Object.entries(b[w]).filter(([k,r])=>a[w][k].over>0&&!(r.over>0));
const unfl=Object.entries(b[w]).filter(([k,r])=>!r.flag&&JSON.stringify(r)!==JSON.stringify(a[w][k]));
console.log(w,'worse',worse.length,'newly not fitting',worse.filter(([k,r])=>a[w][k].fits&&!r.fits).length,'now fits',better.length,'unflagged rows that differ',unfl.length,'split',Object.values(b[w]).filter(r=>r.splitWord).length,'vs',Object.values(a[w]).filter(r=>r.splitWord).length);
console.log(worse.slice(0,12).map(([k,r])=>[k,a[w][k].over,r.over,r.outside,r.splitWord,r.high].join(' | ')).join('\n'))}

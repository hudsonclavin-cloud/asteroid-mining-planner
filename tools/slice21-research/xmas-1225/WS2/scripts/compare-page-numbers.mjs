// node compare-page-numbers.mjs <a.json> <b.json> [--label text]   Exit 0 when every page settled in both and says the same.
import fs from 'node:fs';
const [aFile, bFile] = process.argv.slice(2);
const label = process.argv.includes('--label') ? process.argv[process.argv.indexOf('--label') + 1] : `${aFile} vs ${bFile}`;
const a = JSON.parse(fs.readFileSync(aFile, 'utf8')); const b = JSON.parse(fs.readFileSync(bFile, 'utf8'));
let same = 0; let different = 0; let unusable = 0; const rows = [];
for (const name of Object.keys(a.pages)) {
  const pa = a.pages[name]; const pb = b.pages[name];
  if (!pb) { rows.push([label, name, 'absent in second', '', '', '', '']); unusable += 1; continue; }
  if (pa.outcome !== 'settled' || pb.outcome !== 'settled') { rows.push([label, name, `not settled (${pa.outcome} / ${pb.outcome})`, '', '', '', '']); unusable += 1; continue; }
  // The Compare page prints how long its solver ran; that is a stopwatch reading, not a product number.
  const mask = (text) => text.replace(/[\d.,]+ ms of solver time/g, '<ms> ms of solver time');
  pa.text = mask(pa.text); pb.text = mask(pb.text);
  const textSame = pa.text === pb.text; const canvasSame = JSON.stringify(pa.canvasSha256) === JSON.stringify(pb.canvasSha256);
  let firstDifference = '';
  if (!textSame) {
    const la = pa.text.split('\n'); const lb = pb.text.split('\n');
    const i = la.findIndex((line, k) => line !== lb[k]);
    firstDifference = `line ${i + 1}: "${(la[i] ?? '').slice(0, 70)}" / "${(lb[i] ?? '').slice(0, 70)}"`;
  }
  if (textSame && canvasSame) same += 1; else different += 1;
  rows.push([label, name, textSame && canvasSame ? 'same' : 'DIFFERENT', pa.textLength, pa.numbersInText, textSame ? 'same' : 'different', canvasSame ? `same (${pa.canvasSha256.length} hashed)` : 'different', firstDifference]);
}
for (const row of rows) console.log(row.join('\t'));
console.error(`${label}: ${same} same, ${different} different, ${unusable} unusable`);
process.exitCode = different === 0 && unusable === 0 ? 0 : 1;

// node compile-product.mjs <clone with node_modules> <out folder outside the repository> <entry.ts>...
// Compiles product TypeScript from <clone>/src/v2 with the flags the repository's own tests use
// (tests/v2-core-hermite.test.mjs), so that research scripts IMPORT the product's code instead of restating it.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const [cloneArg, outArg, ...entries] = process.argv.slice(2);
const clone = path.resolve(cloneArg); const out = path.resolve(outArg);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const result = spawnSync(process.execPath, [path.join(clone, 'node_modules', 'typescript', 'bin', 'tsc'),
  '--pretty', 'false', '--outDir', out, '--rootDir', path.join(clone, 'src', 'v2'), '--module', 'NodeNext', '--target', 'ES2020',
  '--moduleResolution', 'NodeNext', '--isolatedModules', 'true', '--skipLibCheck', 'true',
  ...entries.map((e) => path.join(clone, 'src', 'v2', e))], { cwd: clone, encoding: 'utf8' });
if (result.status !== 0) { console.error(result.stdout || result.stderr); process.exit(1); }
fs.writeFileSync(path.join(out, 'package.json'), '{"type":"module"}\n');
const head = spawnSync('git', ['-C', clone, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
const dirty = spawnSync('git', ['-C', clone, 'status', '--porcelain', '--', 'src'], { encoding: 'utf8' }).stdout.trim();
fs.writeFileSync(path.join(out, 'COMPILED-FROM.json'), JSON.stringify({ clone, commit: head, srcDirty: dirty !== '', entries, node: process.version }, null, 1));
console.log(`compiled ${entries.length} entr${entries.length === 1 ? 'y' : 'ies'} from ${head.slice(0, 7)}${dirty ? ' (src DIRTY)' : ''} into ${out}`);

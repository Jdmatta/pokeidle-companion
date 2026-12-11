import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const exePath = path.resolve('release', 'PokeIdle-Companion.exe');
if (!fs.existsSync(exePath)) {
  console.error(`Executable not found: ${exePath}`);
  process.exit(1);
}

const hash = crypto.createHash('sha256');
const buf = fs.readFileSync(exePath);
hash.update(buf);
const digest = hash.digest('hex');

const outPath = `${exePath}.sha256`;
fs.writeFileSync(outPath, `${digest}  PokeIdle-Companion.exe\n`, 'utf8');
console.log(`Generated ${outPath}: ${digest}`);

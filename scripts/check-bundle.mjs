// dist 전체 용량이 1MB 이하인지 검사하고 파일별 원본·gzip 크기를 출력한다
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const LIMIT = 1024 * 1024;

const walk = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
let total = 0;
let totalGzip = 0;
for (const file of walk(dist)) {
  const buf = readFileSync(file);
  const gz = gzipSync(buf).length;
  total += buf.length;
  totalGzip += gz;
  console.log(`${relative(dist, file).padEnd(44)} ${(buf.length / 1024).toFixed(1).padStart(8)} KB  gzip ${(gz / 1024).toFixed(1).padStart(7)} KB`);
}
console.log(`total ${(total / 1024).toFixed(1)} KB (gzip ${(totalGzip / 1024).toFixed(1)} KB), limit ${LIMIT / 1024} KB`);
if (total > LIMIT) {
  console.error('check-bundle: dist exceeds 1MB');
  process.exit(1);
}

// 소스·스펙에 쓰인 글자만 남긴 Pretendard 서브셋(woff2)을 만들고, --check면 빠진 글자가 없는지만 검사한다
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = process.env.PRETENDARD_SRC ?? resolve(root, '../cursor_myhome/floorplan-3d-tour/myhome/fonts/PretendardVariable.woff2');
const out = join(root, 'public/fonts/pretendard-subset.woff2');
const charsFile = join(root, 'scripts/font-chars.txt');
const LIMIT = 150 * 1024;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = [...walk(join(root, 'src')).filter((p) => /\.(ts|json|css)$/.test(p)), join(root, 'index.html')];
const chars = new Set();
for (let c = 0x20; c <= 0x7e; c++) chars.add(String.fromCharCode(c));
for (const ch of '²×·↗↓←→—…’“”①②③') chars.add(ch);
for (const f of files) for (const ch of readFileSync(f, 'utf8')) if (ch.codePointAt(0) > 0x7e && !/\s/.test(ch)) chars.add(ch);
const text = [...chars].sort().join('');

if (process.argv.includes('--check')) {
  if (!existsSync(out) || !existsSync(charsFile)) {
    console.error('font: subset missing, run node scripts/subset-font.mjs');
    process.exit(1);
  }
  const have = new Set(readFileSync(charsFile, 'utf8'));
  const missing = [...chars].filter((c) => !have.has(c));
  const size = statSync(out).size;
  if (missing.length) console.error(`font: ${missing.length} chars missing from subset: ${missing.join('')}`);
  if (size > LIMIT) console.error(`font: subset ${(size / 1024).toFixed(1)}KB > ${LIMIT / 1024}KB`);
  if (missing.length || size > LIMIT) process.exit(1);
  console.log(`font: OK ${(size / 1024).toFixed(1)}KB, ${have.size} chars`);
  process.exit(0);
}

if (!existsSync(source)) {
  console.error(`font: source not found ${source} (set PRETENDARD_SRC)`);
  process.exit(1);
}
mkdirSync(dirname(out), { recursive: true });
const textFile = join(root, 'qa/.font-text.txt');
mkdirSync(dirname(textFile), { recursive: true });
writeFileSync(textFile, text, 'utf8');
execFileSync('python', ['-m', 'fontTools.subset', source, `--text-file=${textFile}`, '--flavor=woff2', `--output-file=${out}`, '--layout-features=kern,liga', '--no-hinting', '--desubroutinize'], { stdio: 'inherit' });
writeFileSync(charsFile, text, 'utf8');
console.log(`font: ${out} ${(statSync(out).size / 1024).toFixed(1)}KB, ${chars.size} chars`);

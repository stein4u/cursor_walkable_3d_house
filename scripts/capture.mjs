// 개발 서버를 띄우고 설치된 Chrome으로 스톱별 × 화면 크기별 스크린샷을 qa/screenshots에 저장
// 사용법: npm run capture [-- --stop 03] [-- --size 1440]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'qa/screenshots');
const PORT = 5179;
const SIZES = [
  { name: '1440', width: 1440, height: 900 },
  { name: '768', width: 768, height: 1024 },
  { name: '390', width: 390, height: 844 },
];

const arg = (flag) => {
  const i = process.argv.indexOf(flag);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const stopFilter = arg('--stop');
const sizeFilter = arg('--size');
const chromePath = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--strictPort'], {
  cwd: root,
  stdio: ['ignore', 'pipe', 'inherit'],
});
await new Promise((ok, fail) => {
  server.stdout.on('data', (d) => d.toString().includes('Local') && ok());
  server.on('exit', () => fail(new Error('vite exited')));
});

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({
  executablePath: chromePath,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const report = [];
try {
  for (const size of SIZES.filter((s) => !sizeFilter || s.name === sizeFilter)) {
    const page = await browser.newPage({ viewport: { width: size.width, height: size.height } });
    page.on('pageerror', (e) => console.error(`[page] ${e.message}`));
    await page.goto(`http://localhost:${PORT}/?capture&q=high`);
    await page.waitForFunction(() => window.__tour && window.__tour.frames() > 0);
    const shots = await page.evaluate(() => window.__tour.shots());
    for (const [name, p] of shots.filter(([n]) => !stopFilter || n.startsWith(`stop${stopFilter}`))) {
      await page.evaluate((v) => window.__tour.setProgress(v), p);
      await page.waitForTimeout(400);
      const file = resolve(outDir, `${name}-${size.name}.png`);
      await page.screenshot({ path: file });
      const calls = await page.evaluate(() => window.__tour.calls());
      report.push({ name, size: size.name, p, calls });
      console.log(`${name}-${size.name}.png  p=${p.toFixed(3)}  calls=${calls}`);
    }
    await page.close();
  }
  writeFileSync(resolve(root, 'qa/report.json'), JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  server.kill();
}

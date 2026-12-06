// 개발 서버를 띄우고 설치된 Chrome으로 스톱별 × 화면 크기별 스크린샷을 qa/screenshots에 저장
// 사용법: npm run capture [-- --stop stop03] [-- --size 1440] [-- --time night] [-- --q low]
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
  // 실사 클립 시작 프레임용(LTX 720p 출력 비율). --size 1280 으로만 찍는다
  { name: '1280', width: 1280, height: 720, explicit: true },
];

const arg = (flag) => {
  const i = process.argv.indexOf(flag);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const stopFilter = arg('--stop');
const sizeFilter = arg('--size');
const time = arg('--time');
const quality = arg('--q') ?? 'high';
const MAX_CALLS = 120;
const errors = [];
const chromePath = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--strictPort', '--bypass-lock'], {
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
  for (const size of SIZES.filter((s) => (sizeFilter ? s.name === sizeFilter : !s.explicit))) {
    const page = await browser.newPage({ viewport: { width: size.width, height: size.height } });
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(`[page] ${e.message}`);
    });
    page.on('console', (m) => {
      if (m.type() !== 'error' && m.type() !== 'warning') return;
      if (m.type() === 'error') errors.push(m.text());
      console.error(`[console.${m.type()}] ${m.text().slice(0, 400)}`);
    });
    await page.goto(`http://localhost:${PORT}/?capture&q=${quality}${time ? `&t=${time}` : ''}${process.env.CAPTURE_QUERY ?? ''}`);
    await page.waitForFunction(() => window.__tour && window.__tour.frames() > 0, null, { timeout: 120000 });
    await page.evaluate(() => document.fonts.ready);
    const shots = await page.evaluate(() => window.__tour.shots());
    for (const [name, p] of shots.filter(([n]) => !stopFilter || n.startsWith(stopFilter))) {
      const f0 = await page.evaluate(() => window.__tour.frames());
      await page.evaluate((v) => window.__tour.setProgress(v), p);
      await page.waitForFunction((f) => window.__tour.frames() > f, f0, { timeout: 60000 });
      await page.waitForTimeout(500);
      const file = resolve(outDir, `${name}-${size.name}${time ? `-${time}` : ''}.png`);
      await page.screenshot({ path: file });
      const calls = await page.evaluate(() => window.__tour.calls());
      report.push({ name, size: size.name, p, calls, time: time ?? 'default' });
      console.log(`${name}-${size.name}.png  p=${p.toFixed(3)}  calls=${calls}`);
      if (calls > MAX_CALLS) errors.push(`${name}-${size.name}: ${calls} draw calls > ${MAX_CALLS}`);
    }
    await page.close();
  }
  writeFileSync(resolve(root, 'qa/report.json'), JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  server.kill();
}
if (errors.length) {
  console.error(`capture: ${errors.length} error(s)`);
  process.exit(1);
}

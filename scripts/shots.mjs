// Scripted playthrough screenshots at desktop 1280 and phone 390 (CLAUDE.md: look at these before merging).
// Usage: npm run build && npm run shots [-- --scale 2]   -> shots/*.png
import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const scale = Number(process.argv[process.argv.indexOf('--scale') + 1]) || 1;
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
const URL = 'http://127.0.0.1:4173/standin/';

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const runs = [
  ['desktop', { viewport: { width: 1280, height: 720 }, deviceScaleFactor: scale }],
  ['phone', { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, deviceScaleFactor: scale }],
  ['phone-landscape', { ...devices['Pixel 7'], viewport: { width: 844, height: 390 }, deviceScaleFactor: scale }],
];
try {
  for (const [name, opts] of runs) {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    page.on('console', (m) => m.type() === 'error' && console.log(`[${name}] console:`, m.text()));
    await page.goto(URL);
    await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 });
    await page.screenshot({ path: `shots/${name}-1-opening.png` });
    await page.click('#begin');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `shots/${name}-2-start.png` });
    await page.evaluate(() => { window.__standin.place(1.2, 0.1, 0); window.__standin.lookAtThing('photo'); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `shots/${name}-3-fridge.png` });
    await page.evaluate(() => window.__standin.inspect('photo'));
    await page.waitForTimeout(400);
    await page.screenshot({ path: `shots/${name}-4-photo.png` });
    await page.click('#insp-close');
    await page.evaluate(() => { window.__standin.place(1.3, 1.1, 1.75); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `shots/${name}-5-table.png` });
    await page.evaluate(() => window.__standin.inspect('card'));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `shots/${name}-6-card.png` });
    await ctx.close();
    console.log(`shots: ${name} done`);
  }
} finally {
  await browser.close();
  server.kill();
}

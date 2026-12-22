// Scripted playthrough screenshots at desktop 1280 and phone 390 (CLAUDE.md: look at these before merging).
// Usage: npm run build && npm run shots [-- --scale 2] [-- --only doll]   -> shots/*.png
import { dollShots } from './shots-doll.mjs';
import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';

const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';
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
const S = (page) => (fn, arg) => page.evaluate(fn, arg);
try {
  for (const [name, opts] of only === 'doll' ? [] : runs) {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    const ev = S(page);
    let n = 0;
    const shot = async (label, wait = 400) => {
      await page.waitForTimeout(wait);
      await page.screenshot({ path: `shots/${name}-${++n}-${label}.png` });
    };
    page.on('console', (m) => m.type() === 'error' && console.log(`[${name}] console:`, m.text()));
    await page.goto(URL);
    await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 });
    await shot('opening', 0);
    await page.click('#begin');
    await shot('start', 800);
    // A tap on nothing still answers.
    if (opts.isMobile) {
      await page.touchscreen.tap(opts.viewport.width * 0.7, opts.viewport.height * 0.25);
      await shot('tap-nothing', 120);
      // Standing points: tap a circle across the kitchen, and catch the trip as it starts (ring) and halfway.
      await ev(() => { window.__standin.place(-1.3, 0.8, -Math.PI / 2 + 0.3); window.__standin.step(0.05); });
      const p = await ev(() => window.__standin.floorScreenPos(0.9, 1.2));
      await page.evaluate(({ x, y }) => {
        const c = document.getElementById('scene');
        const t = new Touch({ identifier: 9, target: c, clientX: x, clientY: y });
        c.dispatchEvent(new TouchEvent('touchstart', { touches: [t], changedTouches: [t], bubbles: true, cancelable: true }));
        c.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t], bubbles: true, cancelable: true }));
      }, p);
      await shot('walk-tap', 60);
      await ev(() => window.__standin.step(1.0));
      await shot('walk-halfway', 60);
      await ev(() => { for (let i = 0; i < 80 && window.__standin.player.onRoute; i++) window.__standin.step(0.1); window.__standin.step(0.6); });
      await shot('walk-arrived', 200);
    }
    // The fridge from a normal distance: the photo, glinting.
    await ev(() => { window.__standin.place(0.7, 0.2, 0); window.__standin.lookAtThing('photo'); });
    await shot('fridge');
    await ev(() => window.__standin.inspect('photo'));
    await shot('photo');
    await page.click('#insp-close');
    // Turn to the calendar (opposite wall): the photo changes behind you.
    await ev(() => { window.__standin.place(-0.9, 1.1, 0); window.__standin.lookAtThing('calendar'); });
    await shot('calendar-wall', 1600);
    await ev(() => window.__standin.inspect('calendar'));
    await shot('calendar');
    await page.click('#insp-close');
    // Val arrives at the fence.
    await ev(() => { window.__standin.playTime = 30; window.__standin.valArrives(); window.__standin.step(0.2); window.__standin.place(0.1, 0.4, 0); window.__standin.lookAtThing('window'); });
    await shot('val-at-fence', 900);
    await ev(() => window.__standin.inspect('window'));
    await page.click('#talk-next');
    await shot('val-talk');
    await page.locator('#talk-choices button').first().click();
    await shot('val-reply', 300);
    for (let i = 0; i < 3; i++) await page.click('#talk-next');
    // Back to the fridge at normal distance: the change should be visible without a caption.
    await ev(() => { window.__standin.place(0.7, 0.2, 0); window.__standin.lookAtThing('photo'); });
    await shot('fridge-changed', 600);
    await ev(() => window.__standin.inspect('list'));
    await shot('list');
    await page.click('#insp-close');
    await page.click('#goal');
    await shot('notes');
    await page.click('#insp-close');
    // The card opens the hall door; the hall from the kitchen.
    await ev(() => window.__standin.inspect('card'));
    await shot('card');
    await page.click('#insp-close');
    await ev(() => { window.__standin.step(1); window.__standin.place(-0.6, 0.85, Math.PI / 2); });
    await shot('hall-door-open', 500);
    // Through the doorway by its name: the ring first, then arriving framed down the hall.
    await page.locator('.exit:not([hidden])').first().click();
    await shot('hall-going', 60);
    await ev(() => { for (let i = 0; i < 80 && window.__standin.player.onRoute; i++) window.__standin.step(0.1); window.__standin.step(0.6); });
    await shot('hall-arrived', 300);
    // The rest of the day, opened with ?beat=N.
    const beat = async (n, label, setup) => {
      await page.goto(`${URL}?beat=${n}`);
      await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 });
      await page.click('#begin');
      await shot(`beat${n}-card`, 300);
      await page.click('#card-go');
      await ev(setup);
      await shot(label, 700);
    };
    await beat(2, 'midday-back-step', () => {});
    await ev(() => { window.__standin.place(4.6, -3.2, 0); window.__standin.lookAtThing('tomatoes'); });
    await shot('midday-tomatoes', 500);
    await ev(() => { window.__standin.place(-3.0, 4.6, 0); window.__standin.lookAtThing('phone'); });
    await shot('hall-phone', 500);
    await beat(3, 'evening-front-door', () => { window.__standin.place(-2.86, 3.4, Math.PI); });
    await ev(() => window.__standin.inspect('frontdoor'));
    await shot('evening-flyscreen', 400);
    await page.click('#talk-next');
    await page.locator('#talk-choices button').first().click();
    await page.click('#talk-next');
    await ev(() => { window.__standin.place(-3.6, 6.4, 0); window.__standin.lookAtThing('dad'); });
    await shot('evening-dad-step', 600);
    await beat(4, 'night-kitchen', () => {});
    await ctx.close();
    console.log(`shots: ${name} done`);
  }
  const doll = [['doll-desktop', runs[0][1]], ['doll-phone', runs[1][1]]];
  await Promise.all(doll.map(([name, opts]) => dollShots(browser, URL, name, opts)));
  console.log('shots: dollhouse done');
  // One contact sheet per viewport, so a quick check is one image (open full-size shots only where needed).
  const sharp = (await import('sharp')).default;
  for (const [name] of [...runs, ...doll]) {
    const re = new RegExp(`^${name}-(\\d+)-.*\\.png$`);
    const files = readdirSync('shots').filter((f) => re.test(f)).sort((a, b) => Number(a.match(re)[1]) - Number(b.match(re)[1]));
    if (!files.length) continue;
    const w = name.endsWith('phone') ? 156 : 320;
    const metas = await Promise.all(files.map((f) => sharp(`shots/${f}`).resize({ width: w }).png().toBuffer({ resolveWithObject: true })));
    const cols = name.endsWith('phone') ? 8 : 5;
    const h = Math.max(...metas.map((m) => m.info.height));
    const sheet = sharp({ create: { width: cols * w, height: Math.ceil(files.length / cols) * h, channels: 3, background: '#222' } });
    await sheet.composite(metas.map((m, i) => ({ input: m.data, left: (i % cols) * w, top: Math.floor(i / cols) * h }))).png().toFile(`shots/sheet-${name}.png`);
    console.log(`shots: sheet-${name}.png (${files.length} shots)`);
  }
} finally {
  await browser.close();
  server.kill();
}

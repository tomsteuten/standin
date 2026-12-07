// Scripted playthrough screenshots at desktop 1280 and phone 390 (CLAUDE.md: look at these before merging).
// Usage: npm run build && npm run shots [-- --scale 2] [-- --only desktop]   -> shots/*.png
import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const arg = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : undefined);
const scale = Number(arg('--scale')) || 1;
const only = arg('--only');
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 1500));
const URL = 'http://127.0.0.1:4173/standin/';

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const runs = [
  ['desktop', { viewport: { width: 1280, height: 720 }, deviceScaleFactor: scale }],
  ['phone', { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, deviceScaleFactor: scale }],
  ['phone-landscape', { ...devices['Pixel 7'], viewport: { width: 844, height: 390 }, deviceScaleFactor: scale }],
].filter(([n]) => !only || n === only);

const h = (page, fn, arg) => page.evaluate(fn, arg);
const stand = (page, [x, z, id]) => h(page, ([x, z, id]) => { window.__standin.place(x, z, 0); window.__standin.lookAtThing(id); }, [x, z, id]);
const view = (page, [x, z, yaw]) => h(page, ([x, z, yaw]) => window.__standin.place(x, z, yaw), [x, z, yaw]);
const hideHints = (page) => h(page, () => { for (const id of ['toast', 'rotate-hint']) document.getElementById(id).hidden = true; });

try {
  for (const [name, opts] of runs) {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    page.on('console', (m) => m.type() === 'error' && console.log(`[${name}] console:`, m.text()));
    let n = 0;
    const shot = async (label, wait = 400) => {
      await page.waitForTimeout(wait);
      await page.screenshot({ path: `shots/${name}-${String(++n).padStart(2, '0')}-${label}.png` });
      if (process.env.SHOTS_LOG) console.log(name, n, label);
    };
    const go = async (query) => {
      await page.goto(URL + query);
      await page.evaluate(() => localStorage.clear());
      await page.goto(URL + query);
      await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 });
    };

    // Morning
    await go('');
    await shot('opening', 0);
    await page.click('#begin');
    await shot('start', 800);
    await hideHints(page);
    await stand(page, [1.2, 0.1, 'photo']);
    await shot('fridge');
    await page.evaluate(() => { void window.__standin.inspect('photo'); });
    await shot('photo');
    await page.click('#insp-close');
    await view(page, [1.3, 1.1, 1.75]);
    await shot('table');
    await page.evaluate(() => { void window.__standin.inspect('card'); });
    await shot('card', 300);
    await page.click('#insp-close');
    await view(page, [0.4, 0.4, 1.45]);
    await shot('hall-door-open', 1200);
    await view(page, [-2.9, 4.6, 0]);
    await shot('hall');
    await view(page, [-1.5, -3.1, -1.45]);
    await shot('back-yard');
    // Val, over the fence (?beat=1 with the card read: call her by hook)
    await page.evaluate(() => { const s = window.__standin.state; s.flags.valCalled = true; });
    await page.evaluate(() => { void window.__standin.inspect('card'); });
    await page.click('#insp-close');
    await stand(page, [7.0, -3.0, 'val']);
    await shot('val');
    await page.evaluate(() => { void window.__standin.inspect('val'); });
    await shot('val-talk');

    // Midday
    await go('?beat=2');
    await page.click('#begin');
    await shot('midday-card', 500);
    await page.click('#card-go');
    await hideHints(page);
    await stand(page, [-0.8, -3.5, 'gutter']);
    await shot('gutter');
    await stand(page, [-3.0, 3.67, 'phone']);
    await shot('hall-table');
    await page.evaluate(() => { void window.__standin.inspect('letter'); });
    await shot('letter', 300);
    await page.click('#insp-close');
    await view(page, [-5.8, 3.6, 0.9]);
    await shot('lounge');

    // Evening
    await go('?beat=3');
    await page.click('#begin');
    await page.click('#card-go', { timeout: 5000 });
    await hideHints(page);
    await stand(page, [-2.86, 4.1, 'frontdoor']);
    await page.evaluate(() => { void window.__standin.inspect('frontdoor'); });
    await shot('flyscreen-talk', 900);
    while (await page.locator('#talk').evaluate((d) => d.open)) {
      if (await page.locator('#talk-choices button').count()) await page.locator('#talk-choices button').first().click();
      else await page.click('#talk-next');
      await page.waitForTimeout(50);
    }
    await view(page, [-4.1, 5.75, Math.PI - 0.35]);
    await shot('verandah-dad', 900);
    await view(page, [-5.0, -1.6, 1.9]);
    await shot('bedroom');

    // Night, and your own front gate
    await go('?beat=4');
    await page.click('#begin');
    await page.click('#card-go', { timeout: 5000 });
    await hideHints(page);
    await shot('night-kitchen');
    await page.evaluate(() => {
      const s = window.__standin.state;
      Object.assign(s, { beat: 5, ending: 'home', endStep: 1, beatShown: true });
      localStorage.setItem('standin.save.v2', JSON.stringify({ ...s, started: true, pos: [200, 6.3], yaw: 0 }));
    });
    await page.goto(URL);
    await page.waitForSelector('body[data-ready="1"]');
    await page.click('#begin');
    await hideHints(page);
    await shot('own-gate', 800);
    await page.evaluate(() => { void window.__standin.inspect('owndoor'); });
    await shot('home-card', 500);
    await ctx.close();
    console.log(`shots: ${name} done (${n})`);
  }
} finally {
  await browser.close();
  process.kill(-server.pid);
}

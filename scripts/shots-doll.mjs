// The dollhouse's half of `npm run shots`: every side of both rooms, every closer look, and the story to its end.
export async function dollShots(browser, url, name, opts) {
  const page = await (await browser.newContext(opts)).newPage();
  page.on('console', (m) => m.type() === 'error' && console.log(`[${name}] console:`, m.text()));
  page.on('pageerror', (e) => console.log(`[${name}] error:`, String(e)));
  await page.goto(`${url}?dollhouse`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 });
  let n = 0;
  const shot = async (label) => {
    await page.waitForTimeout(150);
    await page.screenshot({ path: `shots/${name}-${++n}-${label}.png` });
  };
  const step = (s) => page.evaluate((s) => window.__doll.step(s), s);
  const face = (yaw) => page.evaluate((y) => window.__doll.face(y), yaw);
  const look = async (id, label = id) => {
    await page.evaluate((id) => document.querySelector(`[data-thing=${id}]`).click(), id);
    await step(1.5);
    await shot(label);
    await page.click('#look-back');
    await step(1.5);
  };
  await shot('opening');
  await page.click('#begin');
  await step(3);
  await shot('home');
  for (const [label, yaw] of [['from-west', -0.75], ['from-north', 3.6], ['from-north-east', 2.4]]) {
    await face(yaw);
    await step(1);
    await shot(label);
  }
  await face(0.41);
  for (const id of ['card', 'mug', 'calendar', 'list', 'photo']) await look(id);
  await step(3);
  await shot('val-calls');
  await page.evaluate(() => document.querySelector('[data-thing=val]').click());
  await step(2);
  await shot('val');
  await page.click('#talk-next');
  await shot('val-asks');
  await page.click('#talk-choices button >> nth=0');
  await page.click('#talk-next');
  await page.click('#talk-next');
  await step(2.5);
  await shot('spot-the-bag');
  await look('bag');
  await shot('goal');
  await look('photo', 'photo-changed');
  await shot('evening-card');
  await page.waitForFunction(() => window.__doll.nextRoom);
  await page.click('#card-go');
  await step(3);
  await shot('verandah');
  for (const [label, yaw] of [['v-from-east', 0.6], ['v-from-north', 3.5], ['v-from-north-east', 2.6]]) {
    await face(yaw);
    await step(1);
    await shot(label);
  }
  await face(-0.36);
  await look('gate');
  await step(4);
  await shot('dad-calls');
  await page.evaluate(() => document.querySelector('[data-thing=dad]').click());
  await step(2);
  await shot('dad');
  await page.click('#talk-next');
  await page.click('#talk-next');
  await shot('dad-asks');
  await page.click('#talk-choices button >> nth=2');
  await page.click('#talk-next');
  await step(2);
  await look('letter');
  await shot('tell-dad');
  await page.click('#ask');
  await step(2);
  await page.click('#talk-choices button >> nth=2');
  await page.click('#talk-next');
  await step(1);
  await shot('dad-looks-away');
  await page.click('#talk-next');
  await page.click('#talk-next');
  await step(2.5);
  await shot('spot-the-gate');
  await look('gate_open');
  await page.click('#ask');
  await step(2);
  await shot('gates-open');
  await page.click('#talk-choices button >> nth=0');
  for (let i = 0; i < 3; i++) await page.click('#talk-next');
  await shot('dinner');
  await page.click('#card-go');
  await shot('end');
}

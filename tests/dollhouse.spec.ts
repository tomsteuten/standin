// The dollhouse kitchen test (?dollhouse): turn the room, look closer, answer Val, catch the change. No walking.
import { expect, test, type Page } from '@playwright/test';

type Doll = {
  mode: string; phase: string; close: string | null; answer: number; bag: boolean; moving: boolean;
  view: { yaw: number; pitch: number; dist: number };
  screenPos(id: string): { x: number; y: number };
  pick(x: number, y: number): string | null;
  isDown(side: string): boolean;
  face(yaw: number): void;
  step(s: number): void;
};
const D = <T, A = undefined>(page: Page, fn: (d: Doll, a: A) => T, a?: A) =>
  page.evaluate(([src, a]) => (new Function('d', 'a', `return (${src})(d, a)`))((window as unknown as { __doll: Doll }).__doll, a) as T, [fn.toString(), a] as const);
const step = (page: Page, s: number) => D(page, (d, s) => d.step(s), s);
const PHASE = (page: Page) => D(page, (d) => d.phase);

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('./?dollhouse');
  await page.waitForSelector('body[data-ready="1"]', { timeout: 45_000 });
  return errors;
}
async function begin(page: Page) {
  await page.click('#begin');
  await step(page, 3);
}
/** Tap (or click) a thing where it is on the screen. */
async function tapThing(page: Page, id: string, isMobile: boolean) {
  const p = await D(page, (d, id) => d.screenPos(id), id);
  if (isMobile) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}
/** Tap a thing, arrive, read it, step back. */
async function look(page: Page, id: string, isMobile: boolean, words: string) {
  await tapThing(page, id, isMobile);
  expect(await D(page, (d) => d.close)).toBe(id);
  await step(page, 1.2);
  await expect(page.locator('#look')).toContainText(words);
  await page.locator('#look-back').click();
  await expect(page.locator('#look')).toBeHidden();
  await step(page, 1.4);
}
async function valCalls(page: Page) {
  await step(page, 14);
  expect(await PHASE(page)).toBe('calling');
  await expect(page.locator('#caption')).toContainText('Morning, Sparrow!');
}

test('opens straight into the room, with no errors, and leaves the main game’s save alone', async ({ page }) => {
  await page.goto('./');
  await page.waitForSelector('body[data-ready="1"]', { timeout: 45_000 });
  await page.evaluate(() => localStorage.setItem('standin.save.v3', 'not mine'));
  const errors = await open(page);
  await expect(page.locator('#opening')).toContainText('dollhouse test');
  await begin(page);
  await expect(page.locator('#toast')).toContainText('to turn the room');
  expect(await D(page, (d) => d.mode)).toBe('room');
  await page.reload(); // it keeps nothing, so a reload is a fresh start
  await page.waitForSelector('body[data-ready="1"]', { timeout: 45_000 });
  await expect(page.locator('#opening')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('standin.save.v3'))).toBe('not mine');
  expect(errors).toEqual([]);
});

test('dragging turns the room, and the walls in the way sink', async ({ page, isMobile }) => {
  await open(page);
  await begin(page);
  const yaw = await D(page, (d) => d.view.yaw);
  expect(await D(page, (d) => [d.isDown('s'), d.isDown('n')])).toEqual([true, false]);
  const w = page.viewportSize()!.width;
  if (isMobile) {
    // A real one-finger touch drag (Playwright has no touch drag of its own).
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: w * 0.8, y: 500 }] });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: w * (0.8 - 0.07 * i), y: 500 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.mouse.move(w * 0.7, 500);
    await page.mouse.down();
    await page.mouse.move(w * 0.4, 500, { steps: 8 });
    await page.mouse.up();
  }
  expect(await D(page, (d) => d.view.yaw)).toBeGreaterThan(yaw + 0.6);
  expect(await D(page, (d) => d.close)).toBeNull(); // a drag is never a tap
  // From the north, the window wall is out of the way and the calendar's wall is up.
  await D(page, (d) => d.face(Math.PI));
  expect(await D(page, (d) => [d.isDown('s'), d.isDown('n')])).toEqual([false, true]);
  // Something on a sunken wall can't be tapped by accident.
  await D(page, (d) => d.face(0.4));
  const cal = await D(page, (d) => d.screenPos('calendar'));
  expect(await D(page, (d, p) => d.pick(p.x, p.y), cal)).not.toBe('calendar');
});

test('two fingers zoom', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only (the wheel zooms on a desktop)');
  await open(page);
  await begin(page);
  const dist = await D(page, (d) => d.view.dist);
  const cdp = await page.context().newCDPSession(page);
  const two = (g: number) => [{ x: 195 - g, y: 420, id: 1 }, { x: 195 + g, y: 420, id: 2 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: two(40) });
  for (const g of [55, 70, 85]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: two(g) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  expect(await D(page, (d) => d.view.dist)).toBeLessThan(dist * 0.7);
  expect(await D(page, (d) => d.close)).toBeNull();
});

test('every tap gets an answer: a closer look, or a line where you tapped', async ({ page, isMobile }) => {
  await open(page);
  await begin(page);
  await tapThing(page, 'kettle', isMobile);
  await expect(page.locator('#bubble')).toContainText('Still warm.');
  await look(page, 'mug', isMobile, 'SPARROW');
  await look(page, 'photo', isMobile, 'shut');
  // Nothing there: a ripple, and nothing opens.
  if (isMobile) await page.touchscreen.tap(195, 780);
  else await page.mouse.click(60, 660);
  expect(await D(page, (d) => d.mode)).toBe('room');
});

test('the whole test: Val asks, you go and look, and something changes behind you', async ({ page, isMobile }) => {
  const errors = await open(page);
  await begin(page);
  await valCalls(page);
  await tapThing(page, 'val', isMobile);
  expect(await D(page, (d) => d.mode)).toBe('talk');
  await step(page, 1.8);
  await page.locator('#talk-next').click();
  // You don't know yet, so the right answer isn't on offer. Go and look.
  await expect(page.locator('#talk-choices')).not.toContainText('Six');
  await page.locator('#talk-choices button', { hasText: 'Let me check' }).click();
  await page.locator('#talk-next').click();
  await step(page, 1.8);
  await expect(page.locator('#ask')).toContainText('what time is Dad coming?');
  expect(await D(page, (d) => d.bag)).toBe(false);
  // The calendar is on the wall behind you.
  await D(page, (d) => d.face(Math.PI));
  await look(page, 'calendar', isMobile, 'Today’s circled twice');
  await expect(page.locator('#ask')).toContainText('Tell Val');
  await page.locator('#ask').click();
  await step(page, 1.8);
  await page.locator('#talk-choices button', { hasText: 'Six' }).click();
  await expect(page.locator('#talk-say')).toContainText('chuffed to bits');
  await page.locator('#talk-next').click();
  await page.locator('#talk-next').click();
  await step(page, 1.8);
  // The bag is there when you turn round. Nobody says so.
  expect(await D(page, (d) => [d.bag, d.phase])).toEqual([true, 'spot']);
  await expect(page.locator('#caption')).toBeHidden();
  await look(page, 'bag', isMobile, 'It wasn’t here a minute ago');
  await expect(page.locator('#ask')).toContainText('Where have you seen that bag before?');
  await look(page, 'photo', isMobile, 'The gate’s open now');
  await expect(page.locator('#card')).toContainText('End of the test');
  await page.locator('#card-go').click();
  await expect(page.locator('#opening')).toBeVisible(); // Play again
  expect(errors).toEqual([]);
});

test('bluffing works, she covers for you, and hints only come if you’re stuck', async ({ page, isMobile }) => {
  await open(page);
  await begin(page);
  await valCalls(page);
  await tapThing(page, 'val', isMobile);
  await step(page, 1.8);
  await page.locator('#talk-next').click();
  await page.locator('#talk-choices button').first().click();
  await expect(page.locator('#talk-say')).toContainText('Six, love.');
  await page.locator('#talk-next').click();
  await page.locator('#talk-next').click();
  await step(page, 12);
  await expect(page.locator('#caption')).toBeHidden();
  await step(page, 6);
  await expect(page.locator('#caption')).toContainText('wasn’t here before');
  // The photo first, then the bag, works too.
  await look(page, 'photo', isMobile, 'Gone where?');
  await look(page, 'bag', isMobile, 'packed');
  await expect(page.locator('#card')).toContainText('End of the test');
});

test('it plays by keyboard, with reduced motion', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.locator('#begin').focus();
  await page.keyboard.press('Enter');
  await step(page, 0.2);
  expect(await D(page, (d) => d.moving)).toBe(false); // cuts, not glides
  const yaw = await D(page, (d) => d.view.yaw);
  await page.keyboard.press('ArrowLeft');
  expect(await D(page, (d) => d.view.yaw)).toBeGreaterThan(yaw);
  // Tab reaches the things in the room; focus shows its name; a thing on a sunken wall turns the room to face it.
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => (document.activeElement as HTMLElement).dataset.thing === 'calendar')) break;
  }
  await expect(page.locator('[data-thing=calendar]')).toBeFocused();
  await step(page, 0.2);
  expect(await D(page, (d) => d.isDown('s'))).toBe(false);
  await page.keyboard.press('Enter');
  await expect(page.locator('#look-back')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#look')).toBeHidden();
  expect(await D(page, (d) => d.mode)).toBe('room');
});

test('words are big enough and buttons are easy to hit', async ({ page, isMobile }) => {
  await open(page);
  await begin(page);
  await tapThing(page, 'photo', isMobile);
  await step(page, 1.2);
  const size = await page.locator('#look p').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  expect(size).toBeGreaterThanOrEqual(16);
  const b = (await page.locator('#look-back').boundingBox())!;
  expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
  // The words never cover the thing you're looking at.
  const p = await D(page, (d) => d.screenPos('photo'));
  expect(p.y).toBeLessThan((await page.locator('#look').boundingBox())!.y);
});

// Fixes from the first phone playtest (docs/playtests.md): calm look, taps that answer, changes the player catches first.
import { expect, test, type Page } from '@playwright/test';
import { begin, faceThing, open, P, S, SPOT, turn, use } from './helpers';

/** A one-finger drag on the canvas, from (x0, y0) by (dx, dy) client pixels. */
async function drag(page: Page, x0: number, y0: number, dx: number, dy: number, steps = 12) {
  await page.evaluate(([x0, y0, dx, dy, steps]) => {
    const c = document.getElementById('scene')!;
    const touch = (x: number, y: number) => new Touch({ identifier: 7, target: c, clientX: x, clientY: y });
    const fire = (type: string, x: number, y: number) => {
      const t = touch(x, y);
      c.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true }));
    };
    fire('touchstart', x0, y0);
    for (let i = 1; i <= steps; i++) fire('touchmove', x0 + (dx * i) / steps, y0 + (dy * i) / steps);
    fire('touchend', x0 + dx, y0 + dy);
  }, [x0, y0, dx, dy, steps]);
}

/** Change the photo while it's behind you (the card read, the photo seen once). */
async function changePhoto(page: Page) {
  await use(page, 'card');
  await page.locator('#insp-close').click();
  await faceThing(page, ...SPOT.photo, 'photo');
  await expect.poll(async () => (await S(page)).seen.photo).toBe(true);
  await turn(page, Math.PI);
  await expect.poll(async () => (await S(page)).changed.photo, { timeout: 5000 }).toBe(true);
}

test('a change is the player\'s to catch: a glance notices it silently, the words come only if they keep looking', async ({ page }) => {
  await open(page);
  await begin(page);
  await changePhoto(page);
  await page.locator('#caption').evaluate((e) => (e.hidden = true)); // the hall door's caption
  // A glance: noticed, but nothing is said.
  await faceThing(page, ...SPOT.photo, 'photo');
  await expect.poll(async () => (await S(page)).noticed.photo, { timeout: 3000 }).toBe(true);
  await turn(page, Math.PI);
  await page.waitForTimeout(3500);
  await expect(page.locator('#caption')).not.toHaveText('The photo on the fridge has changed.');
  // Still looking a while later: the plain-words fallback.
  await faceThing(page, ...SPOT.photo, 'photo');
  await expect(page.locator('#caption')).toHaveText('The photo on the fridge has changed.', { timeout: 8000 });
});

test('looking closely at a changed thing tells it in the card, without a caption on top', async ({ page }) => {
  await open(page);
  await begin(page);
  await changePhoto(page);
  await page.evaluate(() => { void window.__standin.inspect('photo'); });
  await expect(page.locator('#inspect')).toContainText('The gate is open now');
  expect((await S(page)).noticed.photo).toBe(true);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(3500);
  await expect(page.locator('#caption')).not.toHaveText('The photo on the fridge has changed.');
});

test('phone: look is calm and never reaches the ceiling or floor; a stick rests bottom left', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone test');
  await open(page);
  await begin(page);
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Drag on the left to walk/);
  await expect(page.locator('#stick')).toHaveClass(/rest/);
  const a = await P(page);
  // A 100 px sideways drag on the look side turns less than 20 degrees.
  await drag(page, 300, 400, 100, 0);
  const b = await P(page);
  expect(Math.abs(b.yaw - a.yaw)).toBeLessThan(0.35);
  expect(Math.abs(b.yaw - a.yaw)).toBeGreaterThan(0.1);
  // A long drag up or down stops well short of straight up or down.
  await drag(page, 300, 200, 0, 600);
  expect((await P(page)).pitch).toBeLessThanOrEqual(0.51);
  await drag(page, 300, 800, 0, -700);
  expect((await P(page)).pitch).toBeGreaterThanOrEqual(-0.81);
});

test('phone: a tap on nothing answers with a ring that fades', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone test');
  await open(page);
  await begin(page);
  await page.evaluate(() => window.__standin.place(0, 0, Math.PI)); // facing a bare wall, nothing to look at closely
  await page.waitForTimeout(200);
  const box = (await page.locator('#scene').boundingBox())!;
  await page.touchscreen.tap(box.width * 0.7, box.height / 2);
  await expect(page.locator('.ripple')).toHaveCount(1);
  await expect(page.locator('#inspect')).toBeHidden();
  await expect(page.locator('.ripple')).toHaveCount(0, { timeout: 2000 });
});

test('desktop: the scene is labelled with the keys', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await open(page);
  await begin(page);
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', /W A S D/);
});

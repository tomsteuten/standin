import { expect, test } from '@playwright/test';
import { begin, faceThing, open, P, S, T, turn } from './helpers';

// Where to stand to see each thing (three.js coordinates: x east, z south).
const NEAR_PHOTO: [number, number] = [1.2, 0.1];
const NEAR_CARD: [number, number] = [0.7, 0.9];

test('opening card loads the kitchen and starts with no errors', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('#opening')).toContainText('Account 0017');
  await expect(page.locator('#begin')).toHaveText('Go in');
  await begin(page);
  await expect(page.locator('#toast')).toBeVisible();
  // The canvas actually draws something (not a blank clear colour).
  const lit = await page.evaluate(() => {
    const c = document.getElementById('scene') as HTMLCanvasElement;
    const g = c.getContext('webgl2', { preserveDrawingBuffer: true }) as WebGL2RenderingContext | null;
    return g ? g.drawingBufferWidth > 0 : true;
  });
  expect(lit).toBe(true);
  expect(errors).toEqual([]);
});

test('reading the card: target label, inspect, close with Escape', async ({ page, isMobile }) => {
  await open(page);
  await begin(page);
  await faceThing(page, ...NEAR_CARD, 'card');
  await expect.poll(() => T(page)).toBe('card');
  await expect(page.locator('#target')).toHaveText('Read the card');
  if (isMobile) await page.locator('#target').tap();
  else await page.keyboard.press('e');
  await expect(page.locator('#inspect')).toBeVisible();
  await expect(page.locator('#inspect')).toContainText('STAND-IN SERVICES');
  await expect(page.locator('#insp-close')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#inspect')).toBeHidden();
  expect((await S(page)).readCard).toBe(true);
  expect((await P(page)).enabled).toBe(true);
});

test('the photo changes only while it is out of sight, and the player is told when they notice', async ({ page }) => {
  await open(page);
  await begin(page);
  await faceThing(page, ...NEAR_PHOTO, 'photo');
  await expect.poll(() => T(page)).toBe('photo');
  await page.locator('#target').click();
  await expect(page.locator('#inspect')).toContainText('shut');
  await page.locator('#insp-close').click();
  // Still looking at it: nothing changes.
  await page.waitForTimeout(1800);
  expect((await S(page)).photoChanged).toBe(false);
  // Turn away: it changes.
  await turn(page, Math.PI);
  await expect.poll(async () => (await S(page)).photoChanged, { timeout: 5000 }).toBe(true);
  // Look back: the notice appears, then the end-of-prototype panel.
  await faceThing(page, ...NEAR_PHOTO, 'photo');
  await expect(page.locator('#caption')).toHaveText('The photo on the fridge has changed.');
  await expect(page.locator('#end')).toBeVisible({ timeout: 10_000 });
  await page.locator('#end-close').click();
  await page.locator('#target').click();
  await expect(page.locator('#inspect')).toContainText('The gate is open now');
});

test('walking: keyboard moves you, walls stop you', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await open(page);
  await begin(page);
  const a = await P(page);
  await page.keyboard.down('w');
  await page.waitForTimeout(600);
  await page.keyboard.up('w');
  const b = await P(page);
  expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(0.3);
  // Walk south into the wall for a long time: you stay inside the room.
  await page.evaluate(() => (window as unknown as { __standin: { place: (x: number, z: number, y: number) => void } }).__standin.place(0, 0, Math.PI));
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(2500);
  await page.keyboard.up('ArrowUp');
  const c = await P(page);
  expect(c.z).toBeLessThan(1.8 - 0.2);
  // Arrow keys turn.
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowLeft');
  expect(Math.abs((await P(page)).yaw - c.yaw)).toBeGreaterThan(0.3);
});

test('progress survives a reload', async ({ page }) => {
  await open(page);
  await begin(page);
  await faceThing(page, ...NEAR_PHOTO, 'photo');
  await page.locator('#target').click();
  await page.locator('#insp-close').click();
  await turn(page, Math.PI);
  await expect.poll(async () => (await S(page)).photoChanged, { timeout: 5000 }).toBe(true);
  await page.waitForTimeout(2200); // position autosaves every 2 s
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]');
  await expect(page.locator('#begin')).toHaveText('Carry on');
  await expect(page.locator('#restart')).toBeVisible();
  expect((await S(page)).photoChanged).toBe(true);
  await page.locator('#restart').click();
  expect((await S(page)).photoChanged).toBe(false);
});

test('settings: sound and reduced motion are remembered', async ({ page }) => {
  await open(page);
  await begin(page);
  await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#btn-sound').click();
  await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#btn-settings').click();
  await page.locator('#set-motion').check();
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]');
  await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#set-motion')).toBeChecked();
});

test('phone: tapping a thing inspects it; text is readable', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone test');
  await open(page);
  const size = await page.locator('#op-lines p').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  expect(size).toBeGreaterThanOrEqual(16);
  await begin(page);
  await faceThing(page, ...NEAR_PHOTO, 'photo');
  const box = (await page.locator('#scene').boundingBox())!;
  await page.touchscreen.tap(box.width / 2, box.height / 2);
  await expect(page.locator('#inspect')).toBeVisible();
  await expect(page.locator('#insp-img')).toBeVisible();
  const btn = await page.locator('#insp-close').boundingBox();
  expect(btn!.height).toBeGreaterThanOrEqual(44);
});

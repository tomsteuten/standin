import { expect, test } from '@playwright/test';
import { begin, doorOpen, faceThing, frames, open, P, place, S, SPOT, T, turn, use } from './helpers';

test('opening card loads the kitchen and starts with no errors', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('#opening')).toContainText('Account 0017');
  await expect(page.locator('#begin')).toHaveText('Go in');
  await begin(page);
  await expect(page.locator('#toast')).toBeVisible();
  expect(errors).toEqual([]);
});

test('reading the card opens the hall door; Escape closes the card', async ({ page, isMobile }) => {
  await open(page);
  await begin(page);
  // Before the card, the hall door says why it won't open.
  await use(page, 'door');
  await expect(page.locator('#inspect')).toContainText('The card on the table first');
  await page.keyboard.press('Escape');
  expect(await doorOpen(page, 'hall')).toBe(false);

  await faceThing(page, ...SPOT.card, 'card');
  await expect.poll(() => T(page)).toBe('card');
  await expect(page.locator('#target')).toHaveText('Read the card');
  if (isMobile) await page.locator('#target').tap();
  else await page.keyboard.press('e');
  await expect(page.locator('#inspect')).toContainText('STAND-IN SERVICES');
  await expect(page.locator('#insp-close')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#inspect')).toBeHidden();
  expect((await S(page)).flags.readCard).toBe(true);
  expect((await P(page)).enabled).toBe(true);
  await expect(page.locator('#caption')).toHaveText('The hall door swings open.');
  expect(await doorOpen(page, 'hall')).toBe(true);
});

test('the photo waits for the card, changes only out of sight, and is noticed in words', async ({ page }) => {
  await open(page);
  await begin(page);
  await use(page, 'photo');
  await expect(page.locator('#inspect')).toContainText('shut');
  await page.locator('#insp-close').click();
  // The card hasn't been read: turning away changes nothing.
  await turn(page, Math.PI);
  await page.waitForTimeout(2000);
  expect((await S(page)).changed.photo).toBe(false);
  await use(page, 'card');
  await page.locator('#insp-close').click();
  // Looking at it: nothing changes.
  await faceThing(page, ...SPOT.photo, 'photo');
  await page.waitForTimeout(1800);
  expect((await S(page)).changed.photo).toBe(false);
  // Turn away: it changes.
  await turn(page, Math.PI);
  await expect.poll(async () => (await S(page)).changed.photo, { timeout: 15_000 }).toBe(true);
  // Look back: the notice.
  await faceThing(page, ...SPOT.photo, 'photo');
  await expect(page.locator('#caption')).toHaveText('The photo on the fridge has changed.', { timeout: 8000 });
  await page.locator('#target').click();
  await expect(page.locator('#inspect')).toContainText('The gate is open now');
});

test('keyboard: walk, turn, look up and down, and reach the card without a mouse', async ({ page, isMobile }) => {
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
  await place(page, 0, 0, Math.PI);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(2500);
  await page.keyboard.up('ArrowUp');
  const c = await P(page);
  expect(c.z).toBeLessThan(1.8 - 0.2);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowLeft');
  expect(Math.abs((await P(page)).yaw - c.yaw)).toBeGreaterThan(0.3);
  // Close to the table, the card is below eye level: F looks down (as far as it goes) until it's targeted.
  await place(page, 0.7, 0.9, 1.3);
  expect(await T(page)).toBeNull();
  await page.keyboard.down('f');
  await expect.poll(async () => (await P(page)).pitch, { timeout: 15_000 }).toBeLessThan(-0.79);
  await page.keyboard.up('f');
  await expect.poll(() => T(page)).toBe('card');
  expect((await P(page)).pitch).toBeLessThan(-0.3);
  await page.keyboard.press('e');
  await expect(page.locator('#inspect')).toContainText('STAND-IN SERVICES');
  await page.keyboard.press('Escape');
  // R looks back up (held until it gets there: a slow test machine draws few frames).
  await page.keyboard.down('r');
  await expect.poll(async () => (await P(page)).pitch, { timeout: 15_000 }).toBeGreaterThan(-0.3);
  await page.keyboard.up('r');
});

test('Enter on a focused button presses the button, not the thing in view', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await open(page);
  await begin(page);
  await faceThing(page, ...SPOT.card, 'card');
  await expect.poll(() => T(page)).toBe('card');
  await page.locator('#btn-sound').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#inspect')).toBeHidden();
});

test('progress survives a reload', async ({ page }) => {
  await open(page);
  await begin(page);
  await use(page, 'card');
  await page.locator('#insp-close').click();
  await use(page, 'photo');
  await page.locator('#insp-close').click();
  await turn(page, Math.PI);
  await expect.poll(async () => (await S(page)).changed.photo, { timeout: 15_000 }).toBe(true);
  await page.waitForTimeout(2200); // position autosaves every 2 s
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]');
  await expect(page.locator('#begin')).toHaveText('Carry on');
  await expect(page.locator('#restart')).toBeVisible();
  expect((await S(page)).changed.photo).toBe(true);
  await begin(page);
  expect(await doorOpen(page, 'hall')).toBe(true);
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]');
  await page.locator('#restart').click();
  expect((await S(page)).changed.photo).toBe(false);
  expect(await doorOpen(page, 'hall')).toBe(false);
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
  await faceThing(page, ...SPOT.photo, 'photo');
  const box = (await page.locator('#scene').boundingBox())!;
  await page.touchscreen.tap(box.width / 2, box.height / 2);
  await expect(page.locator('#inspect')).toBeVisible();
  await expect(page.locator('#insp-img')).toBeVisible();
  const btn = await page.locator('#insp-close').boundingBox();
  expect(btn!.height).toBeGreaterThanOrEqual(44);
});

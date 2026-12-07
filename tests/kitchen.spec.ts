import { expect, test } from '@playwright/test';
import { begin, faceThing, FRIDGE_VIEW, H, NEAR_CARD, NEAR_PHOTO, open, P, playing, S, step, T, talk, turn, valArrives } from './helpers';

test('opening card loads the kitchen and starts with no errors', async ({ page, isMobile }) => {
  const errors = await open(page);
  await expect(page.locator('#opening')).toContainText('Account 0017');
  await expect(page.locator('#opening')).toContainText('Learn a few things about them before anyone needs you.');
  await expect(page.locator('#begin')).toHaveText('Go in');
  await begin(page);
  await expect(page.locator('#toast')).toBeVisible();
  // Instructions and the canvas's name match the device: no WASD on a phone.
  const label = await page.locator('#scene').getAttribute('aria-label');
  if (isMobile) {
    expect(label).not.toContain('W A S D');
    await expect(page.locator('#toast')).toContainText('Tap where you want to go');
    expect(label).toContain('Tap the floor');
    await expect(page.locator('#stick')).toBeHidden(); // the stick is an option in settings now
  } else {
    expect(label).toContain('W A S D');
    await expect(page.locator('#toast')).toContainText('WASD');
  }
  // The goal is on screen from the start.
  await expect(page.locator('#goal')).toContainText('About them');
  await expect(page.locator('#goal-count')).toHaveText('0/4');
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
  expect((await S(page)).flags.readCard).toBe(true);
  await expect.poll(() => P(page).then((p) => p.enabled)).toBe(true);
});

test('the photo changes only while out of sight; looking closely is how you notice, with no caption', async ({ page }) => {
  await open(page);
  await begin(page);
  await faceThing(page, ...NEAR_PHOTO, 'photo');
  await expect.poll(() => T(page)).toBe('photo');
  await page.locator('#target').click();
  await expect(page.locator('#inspect')).toContainText('shut');
  await page.locator('#insp-close').click();
  // Still looking at it: nothing changes.
  await step(page, 1.8);
  expect((await S(page)).changed.photo).toBe(false);
  // Turn away: it changes.
  await turn(page, Math.PI);
  await step(page, 1.5);
  expect((await S(page)).changed.photo).toBe(true);
  // Look back from a normal distance: no announcement. The player catches it by looking closely.
  await faceThing(page, ...FRIDGE_VIEW, 'photo');
  await step(page, 1.5);
  await expect(page.locator('#caption')).toBeHidden();
  expect((await S(page)).noticed.photo).toBe(false);
  await expect.poll(() => T(page)).toBe('photo');
  await page.locator('#target').click();
  await expect(page.locator('#inspect')).toContainText('The gate is open now');
  expect((await S(page)).noticed.photo).toBe(true);
  await page.locator('#insp-close').click();
  await expect(page.locator('#caption')).toBeHidden();
});

test('the caption is only a late fallback, after looking straight at the changed photo for a while', async ({ page }) => {
  await open(page);
  await begin(page);
  await H(page, (h) => h.inspect('photo'));
  await page.locator('#insp-close').click();
  await turn(page, Math.PI);
  await step(page, 1.5);
  expect((await S(page)).changed.photo).toBe(true);
  await faceThing(page, ...FRIDGE_VIEW, 'photo');
  await step(page, 4);
  await expect(page.locator('#caption')).toBeHidden();
  await step(page, 3.5);
  await expect(page.locator('#caption')).toHaveText('The photo on the fridge has changed.');
  expect((await S(page)).noticed.photo).toBe(true);
});

test('midday waits for Val, the morning\'s finds and the photo, then a calm moment', async ({ page }) => {
  await open(page);
  await begin(page);
  for (const id of ['mug', 'calendar', 'list', 'photo']) {
    await H(page, (h, i) => { void h.inspect(i); }, id);
    await page.locator('#insp-close').click();
    await playing(page);
  }
  await turn(page, Math.PI);
  await step(page, 1.5);
  expect((await S(page)).changed.photo).toBe(true);
  await H(page, (h) => { void h.inspect('photo'); });
  await page.locator('#insp-close').click();
  // Caught, but Val hasn't been yet: still morning.
  await H(page, (h) => h.place(0, 0.5, Math.PI)); // facing the bare south-east wall
  await step(page, 4.5);
  await expect(page.locator('#card')).toBeHidden();
  await valArrives(page);
  await H(page, (h) => { void h.inspect('window'); });
  await talk(page, [0]);
  // Not while something is under the crosshair.
  await H(page, (h) => { h.place(1.2, 0.1, 0); h.lookAtThing('photo'); });
  await playing(page);
  await step(page, 20); // Val walks off along the fence
  await expect(page.locator('#card')).toBeHidden();
  await H(page, (h) => h.place(0, 0.5, Math.PI));
  await step(page, 4.5);
  await expect(page.locator('#card')).toBeVisible();
  await expect(page.locator('#card-title')).toHaveText('12.30 pm');
  await page.locator('#card-go').click();
  expect((await S(page)).beat).toBe(2);
  await expect(page.locator('#goal')).toBeHidden(); // the morning's goal goes with the morning
});

test('walking: keyboard moves you, walls stop you', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await open(page);
  await begin(page);
  const a = await P(page);
  await page.keyboard.down('w');
  await step(page, 0.6);
  await page.keyboard.up('w');
  const b = await P(page);
  expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(0.3);
  // Walk south into the wall for a long time: you stay inside the room.
  await H(page, (h) => h.place(0, 0, Math.PI));
  await page.keyboard.down('ArrowUp');
  await step(page, 2.5);
  await page.keyboard.up('ArrowUp');
  const c = await P(page);
  expect(c.z).toBeLessThan(1.8 - 0.2);
  // Arrow keys turn.
  await page.keyboard.down('ArrowLeft');
  await step(page, 0.4);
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
  await step(page, 1.5);
  expect((await S(page)).changed.photo).toBe(true);
  await step(page, 2.2); // position autosaves every 2 s
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]');
  await expect(page.locator('#begin')).toHaveText('Carry on');
  await expect(page.locator('#restart')).toBeVisible();
  const s = await S(page);
  expect(s.changed.photo).toBe(true);
  expect(s.finds).toEqual(['photo']);
  await page.locator('#begin').click();
  await expect(page.locator('#goal-count')).toHaveText('1/4');
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]');
  await page.locator('#restart').click();
  expect((await S(page)).changed.photo).toBe(false);
  await expect(page.locator('#goal-count')).toHaveText('0/4');
});

test('an old or broken save starts fresh', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    localStorage.setItem('standin.save.v1', JSON.stringify({ v: 1, started: true }));
    localStorage.setItem('standin.save.v2', JSON.stringify({ v: 2, started: true, finds: ['nope'] }));
  });
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]');
  await expect(page.locator('#begin')).toHaveText('Go in');
  expect(await page.evaluate(() => localStorage.getItem('standin.save.v1'))).toBeNull();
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

test('phone: tapping a thing inspects it; text is readable; buttons are big enough', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone test');
  await open(page);
  const size = await page.locator('#op-lines p').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  expect(size).toBeGreaterThanOrEqual(16);
  await begin(page);
  for (const id of ['#goal', '#btn-level', '#btn-sound', '#btn-settings']) {
    const b = (await page.locator(id).boundingBox())!;
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(b.width).toBeGreaterThanOrEqual(44);
  }
  await faceThing(page, ...NEAR_PHOTO, 'photo');
  const box = (await page.locator('#scene').boundingBox())!;
  await page.touchscreen.tap(box.width / 2, box.height / 2);
  await expect(page.locator('#inspect')).toBeVisible();
  await expect(page.locator('#insp-img')).toBeVisible();
  const btn = await page.locator('#insp-close').boundingBox();
  expect(btn!.height).toBeGreaterThanOrEqual(44);
});

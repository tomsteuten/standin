// Phase 2: the first three minutes. Calm controls, a goal from the story, taps that always answer,
// and Val over the fence in the first minute.
import { expect, test } from '@playwright/test';
import {
  AT_WINDOW, begin, faceThing, H, NEAR_CALENDAR, NEAR_LIST, NEAR_MUG, NEAR_PHOTO, open, P, S, step, T, touchDrag, valArrives,
} from './helpers';

test('finding things about them fills the goal and the list of what you know', async ({ page, isMobile }) => {
  await open(page);
  await begin(page);
  const finds: [string, [number, number], string, string][] = [
    ['mug', NEAR_MUG, 'Look at the mug', 'SPARROW'],
    ['calendar', NEAR_CALENDAR, 'Read the calendar', 'Dad. 6. The good plates.'],
    ['list', NEAR_LIST, 'Read the list', 'STAMPS'],
    ['photo', NEAR_PHOTO, 'Look at the photo', 'shut'],
  ];
  for (const [i, [id, at, label, text]] of finds.entries()) {
    await faceThing(page, ...at, id);
    await expect.poll(() => T(page)).toBe(id);
    await expect(page.locator('#target')).toHaveText(label);
    // Things worth a closer look glint when you're near and haven't looked yet.
    expect(await H(page, (h) => h.glints)).toContain(id);
    if (isMobile) await page.locator('#target').tap();
    else await page.keyboard.press('e');
    await expect(page.locator('#inspect')).toContainText(text);
    await expect(page.locator('#insp-note')).toContainText('Noted:');
    await page.keyboard.press('Escape');
    await expect(page.locator('#goal-count')).toHaveText(`${i + 1}/4`);
    await expect.poll(() => P(page).then((p) => p.enabled)).toBe(true);
    await step(page, 0.05);
    expect(await H(page, (h) => h.glints)).not.toContain(id);
  }
  await expect(page.locator('#toast')).toHaveText('That’s enough to get by. Probably.');
  // Looking again doesn't count twice, and says nothing new.
  await H(page, (h) => h.inspect('mug'));
  await expect(page.locator('#insp-note')).toBeHidden();
  await page.keyboard.press('Escape');
  expect((await S(page)).finds).toEqual(['mug', 'calendar', 'list', 'photo']);
  // The goal opens the list, with the keyboard too.
  await page.locator('#goal').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#inspect')).toContainText('What you know about them');
  await expect(page.locator('#inspect li')).toHaveCount(4);
  await expect(page.locator('#inspect')).toContainText('Someone calls them Sparrow.');
  await page.keyboard.press('Escape');
  // Survives a reload.
  await page.waitForTimeout(200);
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]');
  await page.locator('#begin').click();
  await expect(page.locator('#goal-count')).toHaveText('4/4');
});

test('Val arrives within the first minute and calls until you come to the window', async ({ page }) => {
  await open(page);
  await begin(page);
  // Before she arrives, the window is just a window.
  await faceThing(page, ...AT_WINDOW, 'window');
  expect(await T(page)).toBeNull();
  expect(await H(page, (h) => h.val)).toBe('away');
  // Within a minute of play, she arrives even if you haven't found anything.
  await H(page, (h) => { h.playTime = 41; h.step(0.1); });
  expect(await H(page, (h) => h.val)).toBe('arriving');
  await step(page, 6);
  expect(await H(page, (h) => h.val)).toBe('waiting');
  await expect(page.locator('#caption')).toHaveText('Val, next door: “Morning, Sparrow!”');
  await expect.poll(() => T(page)).toBe('window');
  await expect(page.locator('#target')).toHaveText('Talk to Val');
  expect(await H(page, (h) => h.glints)).toContain('window');
});

test('Val arrives sooner once you start looking around', async ({ page }) => {
  await open(page);
  await begin(page);
  await H(page, (h) => { h.inspect('mug'); });
  await page.keyboard.press('Escape');
  await expect.poll(() => P(page).then((p) => p.enabled)).toBe(true);
  await H(page, (h) => { h.playTime = 15; h.step(0.1); });
  expect(await H(page, (h) => h.val)).toBe('arriving');
});

test('talking to Val with the keyboard: one question, answered from the calendar; remembered', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await open(page);
  await begin(page);
  await valArrives(page);
  await faceThing(page, ...AT_WINDOW, 'window');
  await expect.poll(() => T(page)).toBe('window');
  await page.keyboard.press('e');
  await expect(page.locator('#talk')).toBeVisible();
  await expect(page.locator('#talk')).toContainText('What time’s he due?');
  await expect(page.locator('#talk-choices button')).toHaveCount(3);
  await expect(page.locator('#talk-choices button').first()).toBeFocused();
  await page.keyboard.press('Enter'); // "Six. I'm getting the good plates out."
  await expect(page.locator('#talk')).toContainText('The good plates! He’ll be chuffed to bits.');
  await expect(page.locator('#talk')).toContainText('mind that gutter');
  await expect(page.locator('#talk-choices button')).toHaveText(['See you, Val']);
  await expect(page.locator('#talk-choices button')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#talk')).toBeHidden();
  expect((await S(page)).valAnswer).toBe('right');
  await expect.poll(() => P(page).then((p) => p.enabled)).toBe(true);
  await step(page, 0.1);
  expect(await H(page, (h) => h.val)).toBe('leaving');
  expect(await T(page)).toBeNull(); // the window is a window again
  // She doesn't come back after a reload.
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]');
  await page.locator('#begin').click();
  expect(await H(page, (h) => h.val)).toBe('gone');
  expect((await S(page)).valAnswer).toBe('right');
});

test('phone: tap the window to talk to Val; a wrong answer is covered kindly', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone test');
  await open(page);
  await begin(page);
  await valArrives(page);
  await faceThing(page, ...AT_WINDOW, 'window');
  const at = (await H(page, (h) => h.screenPos('window')))!;
  await page.touchscreen.tap(at.x, at.y);
  await expect(page.locator('#talk')).toBeVisible();
  // The panel sits low, so Val's hat in the window stays in view above it.
  const talk = (await page.locator('#talk').boundingBox())!;
  expect(talk.y).toBeGreaterThan(at.y);
  for (const b of await page.locator('#talk-choices button').all()) {
    expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await page.locator('#talk-choices button', { hasText: 'Seven' }).tap();
  await expect(page.locator('#talk')).toContainText('It’s on your calendar. I watched you write it.');
  await expect(page.locator('#talk')).toContainText('far away this morning');
  await page.locator('#talk-choices button').tap();
  expect((await S(page)).valAnswer).toBe('wrong');
});

test('stepping away from Val: she waits and calls again', async ({ page }) => {
  await open(page);
  await begin(page);
  await valArrives(page);
  await H(page, (h) => h.inspect('window'));
  await expect(page.locator('#talk')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#talk')).toBeHidden();
  await expect.poll(() => H(page, (h) => h.val)).toBe('waiting');
  expect((await S(page)).valAnswer).toBeNull();
  await expect.poll(() => P(page).then((p) => p.enabled)).toBe(true);
  await step(page, 17);
  await expect(page.locator('#caption')).toContainText('Sparrow');
});

test('every tap answers: a ripple on nothing, "a bit closer" when too far', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone test');
  await open(page);
  await begin(page);
  // Nothing there (the ceiling area): a ripple, and no panel.
  await page.touchscreen.tap(300, 200);
  await expect(page.locator('.ripple')).toHaveCount(1);
  await expect(page.locator('#inspect')).toBeHidden();
  // The calendar from across the room, with the stick (no tap to walk): too far to read.
  await H(page, (h) => { (h as unknown as { settings: { walk: string } }).settings.walk = 'stick'; });
  await faceThing(page, 1.2, -0.6, 'calendar');
  const at = (await H(page, (h) => h.screenPos('calendar')))!;
  await page.waitForTimeout(700);
  await page.touchscreen.tap(at.x, at.y);
  await expect(page.locator('.ripple span')).toHaveText('A bit closer');
  await expect(page.locator('#inspect')).toBeHidden();
});

test('desktop: a click on nothing ripples; E on nothing ripples', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop test');
  await open(page);
  await begin(page);
  await H(page, (h) => h.place(0, 0.5, Math.PI));
  await page.keyboard.press('e');
  await expect(page.locator('.ripple')).toHaveCount(1);
  await expect(page.locator('#inspect')).toBeHidden();
});

test('phone: calm look; the view never ends up at the ceiling or floor', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone test');
  await open(page);
  await begin(page);
  const vw = 390, vh = 844;
  // A big drag on the right: turns, gently.
  const a = await P(page);
  await touchDrag(page, [300, 400], [150, 400]);
  const b = await P(page);
  const turned = b.yaw - a.yaw;
  expect(turned).toBeGreaterThan(0.25); // ~150 px
  expect(turned).toBeLessThan(0.6); // was ~0.8 rad before phase 2
  expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(0.01); // looking doesn't walk
  // Full-height drags up and down stay within a house-sized range.
  await touchDrag(page, [300, 150], [300, vh - 50]);
  expect((await P(page)).pitch).toBeLessThanOrEqual(0.51);
  await touchDrag(page, [300, vh - 50], [300, 50]);
  await touchDrag(page, [300, vh - 50], [300, 50]);
  const low = (await P(page)).pitch;
  expect(low).toBeGreaterThanOrEqual(-0.69);
  // The Level button brings it back.
  await page.locator('#btn-level').tap();
  await step(page, 1);
  await expect.poll(async () => Math.abs((await P(page)).pitch + 0.05)).toBeLessThan(0.02);
  // In stick mode, a drag that starts in the lower left walks, and stays a walk even if it wanders right.
  await H(page, (h) => { (h as unknown as { settings: { walk: string } }).settings.walk = 'stick'; });
  const c = await P(page);
  await touchDrag(page, [90, vh - 170], [90, vh - 260], { holdMs: 700 });
  const d = await P(page);
  expect(Math.hypot(d.x - c.x, d.z - c.z)).toBeGreaterThan(0.3);
  expect(Math.abs(d.yaw - c.yaw)).toBeLessThan(0.01);
  void vw;
});

test('walking eases the view back towards level', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await open(page);
  await begin(page);
  await H(page, (h) => { h.place(0, 1.0, 0); h.lookAtThing('card'); });
  const before = (await P(page)).pitch;
  expect(before).toBeLessThan(-0.4);
  await page.keyboard.down('ArrowDown');
  await step(page, 1.5);
  await page.keyboard.up('ArrowDown');
  expect((await P(page)).pitch).toBeGreaterThan(before + 0.2);
});

test('desktop: mouse drag look is clamped too', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop test');
  await open(page);
  await begin(page);
  await page.mouse.move(640, 100);
  await page.mouse.down();
  await page.mouse.move(640, 700, { steps: 20 });
  await page.mouse.up();
  const p = (await P(page)).pitch;
  expect(p).toBeLessThanOrEqual(0.51);
  expect(p).toBeGreaterThanOrEqual(-0.69);
  await page.locator('#btn-level').click();
  await step(page, 1);
  await expect.poll(async () => Math.abs((await P(page)).pitch + 0.05)).toBeLessThan(0.02);
});

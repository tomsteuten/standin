// v0.5: standing points. You move only by a clear choice (a thing that glints, a place to stand in this room,
// or a doorway), and every other tap answers where you tapped. Regressions from the owner's Android playtest
// of v0.4: a tap on the kitchen window walked them out the back door.
import { expect, test, type Page } from '@playwright/test';
import { begin, carryOn, H, open, P, playing, step, tapFloor, touchDrag, touchTap, walkUntilArrived } from './helpers';

type Hooks = { room: string | null; exits: string[]; spot(id: string): { x: number; z: number; yaw: number; pitch: number } };
const room = (page: Page) => page.evaluate(() => (window as unknown as { __standin: Hooks }).__standin.room);
const exits = (page: Page) => page.evaluate(() => (window as unknown as { __standin: Hooks }).__standin.exits);
const spotOf = (page: Page, id: string) => page.evaluate((id) => (window as unknown as { __standin: Hooks }).__standin.spot(id), id);

/** Tap a point with touch events and read the player in the same moment (no frames run in between). */
const tapAndRead = (page: Page, x: number, y: number, thenStep = 0) => page.evaluate(({ x, y, thenStep }) => {
  const c = document.getElementById('scene')!;
  const t = new Touch({ identifier: 21, target: c, clientX: x, clientY: y });
  c.dispatchEvent(new TouchEvent('touchstart', { touches: [t], changedTouches: [t], bubbles: true, cancelable: true }));
  c.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t], bubbles: true, cancelable: true }));
  const h = (window as unknown as { __standin: { player: { x: number; z: number; yaw: number }; ring: boolean; step(s: number): void } }).__standin;
  if (thenStep) h.step(thenStep);
  return { ...h.player, ring: h.ring };
}, { x, y, thenStep });

/** Read the card (which opens the hall door) and let the door swing. */
async function openHall(page: Page) {
  await H(page, (h) => { void h.inspect('card'); });
  await page.locator('#insp-close').click();
  await playing(page);
  await step(page, 1);
}

test.describe('phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'touch controls');

  test('the kitchen window answers in place: no trip outside, whatever part of it you tap', async ({ page }) => {
    await open(page, { query: '?beat=2' });
    await begin(page);
    await carryOn(page, '12.30 pm');
    await playing(page);
    for (const [x, z] of [[0.9, 1.2], [0.2, -0.75]] as [number, number][]) {
      await H(page, (h, a) => { h.place(a[0], a[1], 0); h.lookAtThing('window'); h.step(0.05); }, [x, z] as [number, number]);
      const w = (await H(page, (h) => h.screenPos('window')))!;
      // The panes high and low, left and right (the lawn, Val's fence and her house are all behind the glass).
      for (const [dx, dy] of [[-40, -40], [40, -40], [-40, 30], [40, 30], [0, 0], [-60, 0]]) {
        await page.evaluate(() => document.querySelectorAll('.ripple').forEach((r) => r.remove()));
        await touchTap(page, w.x + dx, w.y + dy);
        await expect(page.locator('.ripple')).toHaveCount(1); // seen where you tapped
        expect((await P(page)).onRoute).toBe(false);
        await step(page, 1);
        const p = await P(page);
        expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.01);
        expect(await room(page)).toBe('kitchen');
      }
    }
    // The bench under it, and the wall beside it, answer in place too.
    await H(page, (h) => { h.place(0.9, 1.2, 0); h.lookAtThing('window'); h.step(0.05); });
    const w = (await H(page, (h) => h.screenPos('window')))!;
    for (const [x, y] of [[w.x, w.y + 150], [w.x + 150, w.y - 40]]) {
      await touchTap(page, x, y);
      expect((await P(page)).onRoute).toBe(false);
    }
  });

  test('when Val is calling, a tap on the window is the conversation, from anywhere in the kitchen', async ({ page }) => {
    await open(page);
    await begin(page);
    await H(page, (h) => { h.playTime = 45; h.valArrives(); h.step(0.2); });
    await expect.poll(() => H(page, (h) => h.val)).toBe('waiting');
    // From the door to the hall, too far to talk: you go to the window first, then she talks.
    const from = await spotOf(page, 'kitchen-door');
    await H(page, (h, a) => { h.place(a.x, a.z, 0); h.lookAtThing('window'); h.step(0.05); }, from);
    const w = (await H(page, (h) => h.screenPos('window')))!;
    await touchTap(page, w.x, w.y);
    await walkUntilArrived(page);
    await expect(page.locator('#talk')).toBeVisible();
    expect(await room(page)).toBe('kitchen');
  });

  test('an intentional trip through the open doorway: the name, then the ring, then the glide', async ({ page }) => {
    await open(page);
    await begin(page);
    // Before the card, the door is shut: no name on it, and a tap on it is its note, not a trip.
    await H(page, (h) => { h.place(-1.3, 0.8, Math.PI / 2); h.step(0.05); });
    expect(await exits(page)).toEqual([]);
    await openHall(page);
    await H(page, (h) => { h.place(-1.3, 0.8, Math.PI / 2); h.step(0.05); });
    const hall = page.getByRole('button', { name: 'Go to the hall' });
    await expect(hall).toBeVisible();
    const box = (await hall.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    // The destination shows before the camera moves (clicked and read in one go, so no frames run between).
    const now = await page.evaluate(() => {
      const before = { ...(window as unknown as { __standin: { player: { x: number; yaw: number } } }).__standin.player };
      (document.querySelector('.exit:not([hidden])') as HTMLButtonElement).click();
      const h = (window as unknown as { __standin: { player: { x: number; yaw: number }; ring: boolean; step(s: number): void } }).__standin;
      h.step(0.1);
      return { before, after: { ...h.player }, ring: h.ring };
    });
    expect(now.ring).toBe(true);
    expect(now.after.x).toBe(now.before.x);
    expect(now.after.yaw).toBe(now.before.yaw);
    await expect(hall).toHaveClass(/going/);
    await walkUntilArrived(page);
    let p = await P(page);
    const hn = await spotOf(page, 'hall-n');
    expect(await room(page)).toBe('hall');
    expect(Math.hypot(p.x - hn.x, p.z - hn.z)).toBeLessThan(0.15);
    await step(page, 0.6);
    p = await P(page);
    expect(Math.abs(Math.atan2(Math.sin(p.yaw - hn.yaw), Math.cos(p.yaw - hn.yaw)))).toBeLessThan(0.05); // framed down the hall
    // Back again by tapping the kitchen you can see through the doorway (not its name).
    await H(page, (h) => { h.place(-2.85, 0.4, -Math.PI / 2); h.step(0.05); });
    await tapFloor(page, -0.8, 0.8);
    await walkUntilArrived(page);
    expect(await room(page)).toBe('kitchen');
    // The trip survives a reload: you're still in the kitchen.
    await step(page, 2.5);
    await page.reload();
    await page.waitForSelector('body[data-ready="1"]');
    expect(await room(page)).toBe('kitchen');
  });

  test('a drag during the trip keeps your view on arrival', async ({ page }) => {
    await open(page);
    await begin(page);
    await openHall(page);
    await H(page, (h) => { h.place(-1.3, 0.8, Math.PI / 2); h.step(0.05); });
    await page.getByRole('button', { name: 'Go to the hall' }).tap();
    await step(page, 0.6); // under way
    await touchDrag(page, [200, 420], [120, 380], { steps: 3 });
    const chosen = await P(page);
    expect(chosen.onRoute).toBe(true);
    expect(chosen.steering).toBe(false);
    await walkUntilArrived(page);
    const p = await P(page);
    expect(await room(page)).toBe('hall');
    expect(p.yaw).toBeCloseTo(chosen.yaw, 5);
    expect(p.pitch).toBeCloseTo(chosen.pitch, 5);
  });

  test('approaching a distant glint: its name where you tapped, the ring, then it opens and you face it', async ({ page }) => {
    await open(page);
    await begin(page);
    const from = await spotOf(page, 'kitchen-door');
    await H(page, (h, a) => { h.place(a.x, a.z, 0); h.lookAtThing('photo'); h.step(0.05); }, from);
    expect(await H(page, (h) => h.glints)).toContain('photo');
    const at = (await H(page, (h) => h.screenPos('photo')))!;
    await touchTap(page, at.x, at.y);
    await expect(page.locator('.ripple span')).toHaveText('Look at the photo');
    expect(await H(page, (h) => h.ring)).toBe(true);
    await expect(page.locator('#inspect')).toBeHidden();
    await walkUntilArrived(page);
    await expect(page.locator('#inspect')).toBeVisible();
    await expect(page.locator('#insp-title')).toContainText('photo');
    await page.locator('#insp-close').click();
    await playing(page);
    expect(await H(page, (h) => h.target)).toBe('photo'); // you arrived facing it
  });

  test('a circle on the floor: another place to stand in this room; the floor elsewhere answers in place', async ({ page }) => {
    await open(page);
    await begin(page);
    const win = await spotOf(page, 'kitchen-window');
    await H(page, (h) => { h.place(0.9, 1.2, 0.3); h.step(0.05); });
    await tapFloor(page, win.x + 0.3, win.z + 0.2);
    await walkUntilArrived(page);
    let p = await P(page);
    expect(Math.hypot(p.x - win.x, p.z - win.z)).toBeLessThan(0.15);
    // Reduced motion: the same trip is a cut, not a glide.
    await H(page, (h) => { (h.settings as { reducedMotion: boolean }).reducedMotion = true; h.place(0.9, 1.2, 0.3); h.step(0.05); });
    const spotted = (await H(page, (h, a) => h.floorScreenPos(a[0], a[1]), [win.x, win.z] as [number, number]))!;
    const first = await tapAndRead(page, spotted.x, spotted.y, 0.15);
    expect(first.x).toBe(0.9); // the ring shows first
    expect(first.ring).toBe(true);
    await H(page, (h) => h.step(0.2));
    p = await P(page);
    expect(Math.hypot(p.x - win.x, p.z - win.z)).toBeLessThan(0.15);
    expect(p.onRoute).toBe(false);
  });
});

test.describe('desktop', () => {
  test.skip(({ isMobile }) => !!isMobile, 'keyboard');

  test('keyboard: Tab to a doorway name and press Enter to go through', async ({ page }) => {
    await open(page);
    await begin(page);
    await openHall(page);
    await H(page, (h) => { h.place(-1.3, 0.8, Math.PI / 2); h.step(0.05); });
    const hall = page.getByRole('button', { name: 'Go to the hall' });
    await expect(hall).toBeVisible();
    await hall.focus();
    await page.keyboard.press('Enter');
    await walkUntilArrived(page);
    expect(await room(page)).toBe('hall');
    // The way back shows once you turn round.
    await H(page, (h) => { h.place(-2.85, 0.4, -Math.PI / 2); h.step(0.05); });
    expect(await exits(page)).toContain('kitchen');
  });
});

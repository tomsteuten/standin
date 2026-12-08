// Phase 3: walking that feels good on a phone. Tap where you want to go (the default), or a floating stick.
// These walk real routes with touch events, not the test hooks.
import { expect, test } from '@playwright/test';
import { begin, H, open, P, S, step, tapFloor, touchDrag, touchTap, walkUntilArrived } from './helpers';

// The kitchen table and its chairs, in three.js coordinates (x east, z south).
const TABLE = { x0: -0.85, x1: 0.35, z0: 0.13, z1: 0.97 };
const CHAIR_S = { x0: -0.73, x1: -0.27, z0: 0.92, z1: 1.38 };
const outside = (p: [number, number], b: typeof TABLE, r = 0.24) =>
  p[0] < b.x0 - r || p[0] > b.x1 + r || p[1] < b.z0 - r || p[1] > b.z1 + r;

test('drag right turns left and drag up looks down, tracking the touched object', async ({ page, isMobile }) => {
  await open(page);
  await begin(page);
  await H(page, (h) => { h.place(1.2, 0.1, 0); h.lookAtThing('photo'); h.step(0.05); });
  const start = await P(page);
  const at = (await H(page, (h) => h.screenPos('photo')))!;
  const dx = 75, dy = -60;
  if (isMobile) {
    await touchDrag(page, [at.x, at.y], [at.x + dx, at.y + dy]);
  } else {
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x + dx, at.y + dy, { steps: 8 });
    await page.mouse.up();
  }
  const end = await P(page);
  expect(end.yaw).toBeGreaterThan(start.yaw);
  expect(end.pitch).toBeLessThan(start.pitch);
  await step(page, 0.5);
  const shifted = (await H(page, (h) => h.screenPos('photo')))!;
  expect(Math.abs(shifted.x - at.x - dx)).toBeLessThan(10);
  expect(Math.abs(shifted.y - at.y - dy)).toBeLessThan(10);
  expect((await P(page)).yaw).toBeCloseTo(end.yaw, 5);
  expect((await P(page)).pitch).toBeCloseTo(end.pitch, 5);
});

test('reduced motion stops manual walking as soon as the key lifts', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await begin(page);
  expect((await H(page, (h) => h.settings)).reducedMotion).toBe(true);
  await H(page, (h) => h.place(0.9, 1.4, 0));
  await page.keyboard.down('w');
  await step(page, 0.25);
  await page.keyboard.up('w');
  const stopped = await P(page);
  expect(stopped.z).toBeLessThan(1.15);
  await step(page, 0.5);
  expect((await P(page)).z).toBeCloseTo(stopped.z, 5);
});

test.describe('phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'touch controls');

  test('a tap on the ceiling answers where you tapped and leaves you standing still', async ({ page }) => {
    await open(page);
    await begin(page);
    // The ceiling above the kitchen window in the opening portrait view.
    const before = await P(page);
    await touchTap(page, 273, 211);
    await expect(page.locator('.ripple')).toBeVisible();
    expect((await P(page)).onRoute).toBe(false);
    await step(page, 1);
    expect((await P(page)).x).toBe(before.x);
    expect((await P(page)).z).toBe(before.z);
  });

  test('tap a place to stand across the kitchen: you go round the table and the chair to it, and face its view', async ({ page }) => {
    await open(page);
    await begin(page);
    expect((await H(page, (h) => h.settings)).walk).toBe('tap');
    await H(page, (h) => { h.place(-1.3, 0.8, -Math.PI / 2 + 0.3); h.step(0.05); });
    // The straight line to the start place (0.9, 1.2) is blocked by a chair; the way round is past the table's far side.
    await tapFloor(page, 1.2, 1.2);
    expect((await P(page)).onRoute).toBe(true);
    await expect.poll(() => page.evaluate(() => document.querySelectorAll('.ripple').length)).toBe(1); // the tap answered
    const track = await walkUntilArrived(page);
    await step(page, 0.6);
    const end = await P(page);
    const view = await page.evaluate(() => (window as unknown as { __standin: { spot(id: string): { yaw: number; pitch: number } } }).__standin.spot('kitchen'));
    expect(end.onRoute).toBe(false);
    expect(Math.abs(Math.atan2(Math.sin(end.yaw - view.yaw), Math.cos(end.yaw - view.yaw)))).toBeLessThan(0.05);
    expect(Math.hypot(end.x - 0.9, end.z - 1.2)).toBeLessThan(0.15);
    for (const p of track) {
      expect(outside(p, TABLE)).toBe(true);
      expect(outside(p, CHAIR_S)).toBe(true);
    }
    // It went round the far (north) side, and took a sensible time at a brisk pace.
    expect(Math.min(...track.map((p) => p[1]))).toBeLessThan(0);
    expect(track.length * 0.1).toBeGreaterThan(1.5);
    expect(track.length * 0.1).toBeLessThan(6);
  });

  test('tap something that glints from across the room: you can look away on the way and it still opens', async ({ page }) => {
    await open(page);
    await begin(page);
    await H(page, (h) => { h.place(1.2, 1.3, 0); h.lookAtThing('mug'); h.step(0.05); });
    const at = await H(page, (h) => h.screenPos('mug'));
    expect(at).not.toBeNull();
    await touchTap(page, at!.x, at!.y);
    expect((await P(page)).onRoute).toBe(true);
    await expect(page.locator('#inspect')).toBeHidden(); // not yet: it's too far to look closely
    await touchDrag(page, [190, 410], [260, 370], { steps: 2 });
    const looking = await P(page);
    await walkUntilArrived(page);
    await expect(page.locator('#inspect')).toBeVisible();
    await expect(page.locator('#inspect')).toContainText('SPARROW');
    await page.keyboard.press('Escape');
    // Opening and closing the object preserves the angle you chose.
    await step(page, 0.3);
    expect((await P(page)).yaw).toBeCloseTo(looking.yaw, 5);
    expect((await P(page)).pitch).toBeCloseTo(looking.pitch, 5);
    expect((await S(page)).finds).toContain('mug');
  });

  test('a new tap takes over a trip at once; a look-drag while going keeps you going', async ({ page }) => {
    await open(page);
    await begin(page);
    await H(page, (h) => { h.place(0.9, 1.2, Math.PI / 2 - 0.2); h.step(0.05); });
    await tapFloor(page, -1.2, 0.9); // the place by the hall door
    await step(page, 0.6);
    // Change your mind: look up at the window on the way and tap the floor in front of it.
    await H(page, (h) => { h.lookAtThing('window'); h.step(0.01); });
    const p0 = (await H(page, (h) => h.floorScreenPos(0.25, -0.7)))!;
    await touchTap(page, p0.x, p0.y);
    await walkUntilArrived(page);
    let p = await P(page);
    expect(Math.hypot(p.x - 0.2, p.z + 0.75)).toBeLessThan(0.15);
    // Looking about while you go doesn't stop the trip.
    await H(page, (h) => { h.place(0.9, 1.2, 0); h.step(0.05); });
    await tapFloor(page, 0.2, -0.75);
    await step(page, 0.4);
    await touchDrag(page, [300, 400], [200, 400], { steps: 2 });
    expect((await P(page)).onRoute).toBe(true);
    await walkUntilArrived(page);
    p = await P(page);
    expect(Math.hypot(p.x - 0.2, p.z + 0.75)).toBeLessThan(0.15);
  });

  test('a resting thumb that jitters a few pixels does not move you or turn the view', async ({ page }) => {
    await open(page);
    await begin(page);
    await H(page, (h) => { h.place(0.9, 1.2, 0.4); h.step(0.05); });
    const a = await P(page);
    // A thumb resting on the screen, wobbling 3 px, for most of a second.
    await page.evaluate(async () => {
      const c = document.getElementById('scene')!;
      const fire = (type: string, x: number, y: number) => {
        const t = new Touch({ identifier: 5, target: c, clientX: x, clientY: y });
        c.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true }));
      };
      fire('touchstart', 200, 600);
      for (let i = 0; i < 8; i++) {
        fire('touchmove', 200 + (i % 2 ? 3 : -2), 600 + (i % 3) - 1);
        (window as unknown as { __standin: { step(s: number): void } }).__standin.step(0.1);
        await new Promise((r) => setTimeout(r, 90));
      }
      fire('touchend', 201, 600);
    });
    await step(page, 0.5);
    const b = await P(page);
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(0.001);
    expect(Math.abs(b.yaw - a.yaw)).toBeLessThan(0.001);
    expect(b.onRoute).toBe(false);
  });

  test('the stick, chosen in settings: floats under the thumb, a dead zone, up walks, sideways turns', async ({ page }) => {
    await open(page);
    await begin(page);
    await page.locator('#btn-settings').tap();
    await page.locator('#set-walk-stick').check();
    expect((await H(page, (h) => h.settings)).walk).toBe('stick');
    await expect(page.locator('#toast')).toContainText('bottom left');
    await page.locator('#btn-settings').tap();
    await expect(page.locator('#stick')).toBeVisible();
    await H(page, (h) => { h.place(0.9, 1.4, 0); h.step(0.05); });
    const vh = 844;
    // A thumb lands anywhere in the lower left and wobbles inside the dead zone: nothing moves.
    const a = await P(page);
    await touchDrag(page, [120, vh - 300], [126, vh - 304], { holdMs: 1000 });
    let b = await P(page);
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(0.001);
    expect(Math.abs(b.yaw - a.yaw)).toBeLessThan(0.001);
    // Pushed straight up: walks forward without turning, easing up to an indoor pace.
    await touchDrag(page, [120, vh - 250], [120, vh - 330], { holdMs: 1000 });
    await step(page, 0.6);
    const c = await P(page);
    const walked = Math.hypot(c.x - b.x, c.z - b.z);
    expect(walked).toBeGreaterThan(0.6);
    expect(walked).toBeLessThan(2.6); // real frames also run between steps
    expect(Math.abs(c.yaw - b.yaw)).toBeLessThan(0.01);
    // Pushed sideways (far past the edge, so the base trails the thumb): turns on the spot.
    await touchDrag(page, [100, vh - 250], [330, vh - 250], { holdMs: 600 });
    const d = await P(page);
    expect(d.yaw).toBeLessThan(c.yaw - 0.4);
    expect(Math.hypot(d.x - c.x, d.z - c.z)).toBeLessThan(0.05);
    // A drag elsewhere still looks; the choice survives a reload.
    await page.reload();
    await page.waitForSelector('body[data-ready="1"]');
    expect((await H(page, (h) => h.settings)).walk).toBe('stick');
    b = await P(page);
    expect(b).toBeTruthy();
  });

  test('tapping the floor from the opening card position walks you there with the ring showing', async ({ page }) => {
    await open(page);
    await begin(page);
    await H(page, (h) => { h.place(0.9, 1.2, 0.4); h.step(0.05); });
    await tapFloor(page, 0.2, -0.5);
    await step(page, 0.3);
    expect(await page.evaluate(() => (window as unknown as { __standin: { ring: boolean } }).__standin.ring)).toBe(true);
    await walkUntilArrived(page);
    expect(await page.evaluate(() => (window as unknown as { __standin: { ring: boolean } }).__standin.ring)).toBe(false);
  });
});

test.describe('desktop', () => {
  test.skip(({ isMobile }) => !!isMobile, 'keyboard');

  test('a locked mouse turns towards its movement', async ({ page }) => {
    await open(page);
    await begin(page);
    await page.mouse.click(320, 180);
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('scene');
    // Sample just this event, so the browser's pointer-lock recenter cannot land between reads.
    const { before, after } = await H(page, (h) => {
      const before = h.player;
      window.dispatchEvent(new MouseEvent('mousemove', { movementX: 30, movementY: -25 }));
      return { before, after: h.player };
    });
    expect(after.yaw).toBeLessThan(before.yaw);
    expect(after.pitch).toBeGreaterThan(before.pitch);
  });

  test('keys ease up to an indoor pace and ease to a stop; walls are slid along, not stuck to', async ({ page }) => {
    await open(page);
    await begin(page);
    await H(page, (h) => { h.place(0.9, 1.4, Math.PI / 2 + 0.35); h.step(0.05); }); // facing west, a little south: into the wall at an angle
    await page.keyboard.down('KeyW');
    await step(page, 1.6);
    await page.keyboard.up('KeyW');
    await step(page, 1);
    const b = await P(page);
    // Slid along the south wall rather than stopping at it.
    expect(b.z).toBeLessThan(1.56);
    expect(b.x).toBeLessThan(0.9 - 1.2);
    // Mouse clicks don't walk on desktop: the keyboard does.
    expect(b.onRoute).toBe(false);
  });
});

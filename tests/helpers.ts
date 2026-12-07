import { expect, type Page } from '@playwright/test';

export type Hook = {
  state: {
    started: boolean; beat: number; beatShown: boolean; flags: Record<string, boolean>; finds: string[];
    seen: Record<string, boolean>; changed: Record<string, boolean>; noticed: Record<string, boolean>;
    answers: Record<string, number>; gutter: boolean; tomatoes: boolean; letter: string; ending: string; endStep: number;
  };
  player: { x: number; z: number; yaw: number; pitch: number; enabled: boolean; onRoute: boolean };
  settings: { walk: 'tap' | 'stick'; reducedMotion: boolean; sound: boolean };
  floorScreenPos(x: number, z: number): { x: number; y: number } | null;
  walkable(x: number, z: number): boolean;
  target: string | null;
  val: string;
  glints: string[];
  playTime: number;
  valArrives(): void;
  screenPos(id: string): { x: number; y: number } | null;
  lookAtThing(id: string): boolean;
  place(x: number, z: number, yaw: number): void;
  turn(rad: number): void;
  inspect(id: string): Promise<void>;
  doorOpen(id: string): boolean;
  step(seconds: number): void;
};

// Where to stand to see each thing (three.js coordinates: x east, z south).
export const NEAR_PHOTO: [number, number] = [1.2, 0.1];
export const FRIDGE_VIEW: [number, number] = [0.7, 0.2]; // a normal few steps back
export const NEAR_CARD: [number, number] = [0.7, 0.9];
export const NEAR_MUG: [number, number] = [-0.9, -0.5];
export const NEAR_CALENDAR: [number, number] = [-1.2, 0.6];
export const NEAR_LIST: [number, number] = [1.4, -0.1];
export const AT_WINDOW: [number, number] = [0.1, 0.4];

export async function open(page: Page, { fresh = true, query = '' } = {}) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('./' + query);
  if (fresh) {
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  }
  await page.waitForSelector('body[data-ready="1"]', { timeout: 45_000 });
  return errors;
}

export async function begin(page: Page) {
  await page.click('#begin');
  await expect(page.locator('#btn-sound')).toBeVisible();
}

/** Run a function against the game's test hooks. */
export const H = <T, A = undefined>(page: Page, fn: (h: Hook, arg: A) => T, arg?: A) =>
  page.evaluate(([src, a]) => {
    const f = new Function('h', 'a', `return (${src})(h, a)`) as (h: unknown, a: unknown) => T;
    return f((window as unknown as { __standin: Hook }).__standin, a);
  }, [fn.toString(), arg] as const);

/** Stand somewhere and face a thing (avoids flaky mouse-look in tests). */
export async function faceThing(page: Page, x: number, z: number, id: string) {
  await page.evaluate(([x, z, id]) => {
    const h = (window as unknown as { __standin: Hook }).__standin;
    h.place(x as number, z as number, 0);
    h.lookAtThing(id as string);
    h.step(0.05);
  }, [x, z, id] as const);
}

/** Wait until play has resumed (a dialog's close event arrives asynchronously). */
export const playing = (page: Page) => expect.poll(() => P(page).then((p) => p.enabled)).toBe(true);

/** Advance game time without waiting for frames. */
export async function step(page: Page, seconds: number) {
  await playing(page);
  await H(page, (h, s) => h.step(s), seconds);
}

/** Bring Val to the fence without waiting for her walk. */
export async function valArrives(page: Page) {
  await H(page, (h) => { h.playTime = 45; h.valArrives(); h.step(0.2); });
  await expect.poll(() => H(page, (h) => h.val)).toBe('waiting');
}

export const S = (page: Page) => page.evaluate(() => (window as unknown as { __standin: Hook }).__standin.state);
export const P = (page: Page) => page.evaluate(() => (window as unknown as { __standin: Hook }).__standin.player);
export const T = (page: Page) => page.evaluate(() => (window as unknown as { __standin: Hook }).__standin.target);
export async function turn(page: Page, rad: number) {
  await playing(page);
  await page.evaluate((r) => { const h = (window as unknown as { __standin: Hook }).__standin; h.turn(r); h.step(0.05); }, rad);
}

/** A one-finger touch drag on the canvas (Playwright has no touch drag), optionally held at the end. */
export async function touchDrag(page: Page, from: [number, number], to: [number, number], { steps = 12, holdMs = 0, id = 7 } = {}) {
  await page.evaluate(async ({ from, to, steps, holdMs, id }) => {
    const c = document.getElementById('scene')!;
    const fire = (type: string, x: number, y: number) => {
      const t = new Touch({ identifier: id, target: c, clientX: x, clientY: y });
      c.dispatchEvent(new TouchEvent(type, {
        touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true,
      }));
    };
    fire('touchstart', from[0], from[1]);
    for (let i = 1; i <= steps; i++) {
      fire('touchmove', from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps);
      await new Promise((r) => requestAnimationFrame(r));
    }
    // Hold in game time, not wall time: CI draws only a few frames a second.
    if (holdMs) (window as unknown as { __standin: { step(s: number): void } }).__standin.step(holdMs / 1000);
    fire('touchend', to[0], to[1]);
  }, { from, to, steps, holdMs, id });
}

/** A quick one-finger tap on the canvas, with touch events (as a phone sends them). */
export async function touchTap(page: Page, x: number, y: number, id = 11) {
  await page.evaluate(({ x, y, id }) => {
    const c = document.getElementById('scene')!;
    const t = new Touch({ identifier: id, target: c, clientX: x, clientY: y });
    c.dispatchEvent(new TouchEvent('touchstart', { touches: [t], changedTouches: [t], bubbles: true, cancelable: true }));
    c.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t], bubbles: true, cancelable: true }));
  }, { x, y, id });
}

/** Tap a point on the floor (three.js x, z), as seen from where you stand. */
export async function tapFloor(page: Page, x: number, z: number) {
  const p = await H(page, (h, a) => h.floorScreenPos(a[0], a[1]), [x, z] as [number, number]);
  if (!p) throw new Error(`floor point ${x}, ${z} is behind you`);
  await touchTap(page, p.x, p.y);
}

/** Step game time until a tapped walk has finished. Returns where you were at each step. */
export async function walkUntilArrived(page: Page, maxSeconds = 12) {
  return H(page, (h, max) => {
    const track: [number, number][] = [];
    for (let t = 0; t < max && h.player.onRoute; t += 0.1) {
      h.step(0.1);
      track.push([h.player.x, h.player.z]);
    }
    return track;
  }, maxSeconds);
}

/** Where to stand to see each thing in the house (three.js coordinates: x east, z south). See docs/house.md. */
export const SPOT: Record<string, [number, number]> = {
  card: [0.7, 0.9],
  photo: [1.2, 0.1],
  list: [1.3, 0.1],
  mug: [-0.9, -0.4],
  calendar: [-1.1, 0.8],
  plates: [-1.3, -0.3],
  door: [-1.2, 0.8],
  phone: [-3.0, 3.67],
  letter: [-3.0, 4.2],
  frontdoor: [-2.86, 4.1],
  couch: [-5.6, 3.2],
  loungephoto: [-6.2, 3.4],
  lamp: [-5.0, -1.6],
  radio: [-3.5, -2.8],
  gutter: [-0.8, -3.5],
  tomatoes: [5.6, -4.0],
  dad: [-4.6, 5.9],
  gate: [-2.8, 8.8],
  owndoor: [200, -1.5],
};

/** Stand by a thing (by teleport), check it's the target, and open it with the on-screen label. */
export async function use(page: Page, id: string) {
  await playing(page);
  await faceThing(page, ...SPOT[id], id);
  await expect.poll(() => T(page)).toBe(id);
  await page.locator('#target').click();
}

/** Play a conversation through, picking these answers in order (by number key, or by clicking). */
export async function talk(page: Page, picks: number[], { keys = false } = {}) {
  const dlg = page.locator('#talk');
  await expect(dlg).toBeVisible();
  let i = 0;
  for (let guard = 0; guard < 40; guard++) {
    if (!(await dlg.evaluate((d: HTMLDialogElement) => d.open))) return;
    const choices = page.locator('#talk-choices button');
    if (await choices.count()) {
      const n = picks[i++] ?? 0;
      if (keys) await page.keyboard.press(String(n + 1));
      else await choices.nth(n).click();
    } else if (await page.locator('#talk-next').isVisible()) {
      if (keys) await page.keyboard.press('Enter');
      else await page.locator('#talk-next').click();
    }
    await page.waitForTimeout(40);
  }
  throw new Error('conversation did not end');
}

/** Close a time card, checking its title. */
export async function carryOn(page: Page, title?: string | RegExp) {
  await expect(page.locator('#card')).toBeVisible();
  if (title) await expect(page.locator('#card-title')).toHaveText(title);
  await page.locator('#card-go').click();
}

/** Press a job's button on the inspect card, then Back. */
export async function job(page: Page, label: string) {
  await page.locator('#insp-actions button', { hasText: label }).click();
  await page.locator('#insp-close').click();
  await expect(page.locator('#inspect')).toBeHidden();
}

export async function place(page: Page, x: number, z: number, yaw: number) {
  await H(page, (h, a) => { h.place(a[0], a[1], a[2]); h.step(0.05); }, [x, z, yaw] as [number, number, number]);
}

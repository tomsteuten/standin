import { expect, type Page } from '@playwright/test';

export type Hook = {
  state: Record<string, unknown> & {
    beat: number; started: boolean; beatShown: boolean; letter: string; ending: string; endStep: number;
    gutter: boolean; tomatoes: boolean;
    flags: Record<string, boolean>; seen: Record<string, boolean>; changed: Record<string, boolean>;
    noticed: Record<string, boolean>; answers: Record<string, number>;
  };
  player: { x: number; z: number; yaw: number; pitch: number; enabled: boolean };
  target: string | null;
  lookAtThing(id: string): boolean;
  place(x: number, z: number, yaw: number): void;
  turn(rad: number): void;
  inspect(id: string): Promise<void>;
  doorOpen(id: string): boolean;
};

/** Where to stand to see each thing (three.js coordinates: x east, z south). See docs/house.md. */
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
  tomatoes: [6.6, -5.7],
  val: [7.0, -3.0],
  dad: [-4.6, 5.9],
  gate: [-2.8, 8.8],
  owndoor: [200, -1.5],
};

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

/** Stand somewhere and face a thing (avoids flaky mouse-look in tests). */
export async function faceThing(page: Page, x: number, z: number, id: string) {
  await page.evaluate(([x, z, id]) => {
    const h = (window as unknown as { __standin: Hook }).__standin;
    h.place(x as number, z as number, 0);
    h.lookAtThing(id as string);
  }, [x, z, id] as const);
  await frames(page);
}

/** Wait until the game has drawn at least one whole frame since now (targeting is worked out per frame). */
export const frames = (page: Page) =>
  page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));

/** Walk up to a thing (by teleport), check it's the target, and open it with the on-screen label. */
export async function use(page: Page, id: string) {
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

export const S = (page: Page) => page.evaluate(() => (window as unknown as { __standin: Hook }).__standin.state);
export const P = (page: Page) => page.evaluate(() => (window as unknown as { __standin: Hook }).__standin.player);
export const T = (page: Page) => page.evaluate(() => (window as unknown as { __standin: Hook }).__standin.target);
export const turn = async (page: Page, rad: number) => {
  await page.evaluate((r) => (window as unknown as { __standin: Hook }).__standin.turn(r), rad);
  await frames(page);
};
export const place = async (page: Page, x: number, z: number, yaw: number) => {
  await page.evaluate(([x, z, y]) => (window as unknown as { __standin: Hook }).__standin.place(x, z, y), [x, z, yaw] as const);
  await frames(page);
};
export const doorOpen = (page: Page, id: string) =>
  page.evaluate((d) => (window as unknown as { __standin: Hook }).__standin.doorOpen(d), id);

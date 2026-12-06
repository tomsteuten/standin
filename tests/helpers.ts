import { expect, type Page } from '@playwright/test';

export type Hook = {
  state: Record<string, unknown> & { photoChanged: boolean; noticedPhoto: boolean; sawPhoto: boolean; readCard: boolean };
  player: { x: number; z: number; yaw: number; enabled: boolean };
  target: string | null;
  lookAtThing(id: string): boolean;
  place(x: number, z: number, yaw: number): void;
  turn(rad: number): void;
};

export async function open(page: Page, { fresh = true } = {}) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('./');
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

export const hook = <T>(page: Page, fn: (h: Hook) => T) =>
  page.evaluate(fn as unknown as (arg: unknown) => T, undefined as unknown).catch(() => undefined) as Promise<T>;

/** Stand somewhere and face a thing (avoids flaky mouse-look in tests). */
export async function faceThing(page: Page, x: number, z: number, id: string) {
  await page.evaluate(([x, z, id]) => {
    const h = (window as unknown as { __standin: Hook }).__standin;
    h.place(x as number, z as number, 0);
    h.lookAtThing(id as string);
  }, [x, z, id] as const);
  await page.waitForTimeout(150);
}

export const S = (page: Page) => page.evaluate(() => (window as unknown as { __standin: Hook }).__standin.state);
export const P = (page: Page) => page.evaluate(() => (window as unknown as { __standin: Hook }).__standin.player);
export const T = (page: Page) => page.evaluate(() => (window as unknown as { __standin: Hook }).__standin.target);
export const turn = (page: Page, rad: number) =>
  page.evaluate((r) => (window as unknown as { __standin: Hook }).__standin.turn(r), rad);

import { expect, test, type Page } from '@playwright/test';
import { begin, carryOn, faceThing, job, open, place, S, SPOT, T, talk, turn, use } from './helpers';

/** Read the card and see the photo change (the morning's first steps). */
async function morning(page: Page) {
  await use(page, 'card');
  await page.locator('#insp-close').click();
  await use(page, 'photo');
  await page.locator('#insp-close').click();
  await turn(page, Math.PI);
  await expect.poll(async () => (await S(page)).changed.photo, { timeout: 15_000 }).toBe(true);
  await faceThing(page, ...SPOT.photo, 'photo');
  await expect(page.locator('#caption')).toHaveText('The photo on the fridge has changed.', { timeout: 8000 });
}

test('?beat=N opens each beat with its time card', async ({ page }) => {
  for (const [n, time] of [[2, '12.30 pm'], [3, '6.10 pm'], [4, '9.30 pm']] as const) {
    await open(page, { query: `?beat=${n}` });
    await expect(page.locator('#begin')).toHaveText('Go in');
    await begin(page);
    await carryOn(page, time);
    const s = await S(page);
    expect(s.beat).toBe(n);
    expect(s.beatShown).toBe(true);
  }
});

test('morning: Val calls over the fence, the test is answered by number key, and midday begins', async ({ page, isMobile }) => {
  await open(page);
  await begin(page);
  await morning(page);
  await expect(page.locator('#caption')).toContainText('Morning, Sparrow!', { timeout: 15_000 });
  // Out the back, at the side fence.
  await use(page, 'val');
  await expect(page.locator('#talk-who')).toHaveText('Val');
  await talk(page, [1], { keys: !isMobile }); // a wrong answer: Val covers for you
  await carryOn(page, '12.30 pm');
  const s = await S(page);
  expect(s.beat).toBe(2);
  expect(s.answers.val).toBe(1);
  expect(s.flags.valTalked).toBe(true);
  // Val has gone to the doctor's.
  await faceThing(page, ...SPOT.val, 'val');
  await expect.poll(() => T(page)).toBeNull();
});

test('midday: the jobs, the phone, Dad\'s call, and the couch; a reload keeps the ringing phone', async ({ page }) => {
  await open(page, { query: '?beat=2' });
  await begin(page);
  await carryOn(page, '12.30 pm');
  await use(page, 'gutter');
  await job(page, 'Clear it');
  await use(page, 'tomatoes');
  await job(page, 'Water them');
  await use(page, 'letter');
  await job(page, 'Take it, for Dad tonight');
  let s = await S(page);
  expect([s.gutter, s.tomatoes, s.letter]).toEqual([true, true, 'taken']);
  // A job done: the phone rings, in words as well as sound.
  await expect(page.locator('#caption')).toHaveText('The phone is ringing in the hall.', { timeout: 15_000 });
  expect((await S(page)).flags.phoneRinging).toBe(true);
  await page.goto('./'); // a plain reload (without ?beat=2, which would reopen the beat)
  await page.waitForSelector('body[data-ready="1"]');
  await begin(page);
  await expect(page.locator('#caption')).toHaveText('The phone is ringing in the hall.');
  await faceThing(page, ...SPOT.phone, 'phone');
  await expect(page.locator('#target')).toHaveText('Answer the phone');
  await page.locator('#target').click();
  await talk(page, [0]);
  s = await S(page);
  expect(s.flags.dadCalled).toBe(true);
  expect(s.answers.dad).toBe(0);
  await expect(page.locator('#caption')).toContainText('Dad’s coming at six');
  // The good plates, now that Dad's asked.
  await use(page, 'plates');
  await job(page, 'Get them down');
  expect((await S(page)).flags.platesOut).toBe(true);
  await use(page, 'couch');
  await page.locator('#insp-actions button', { hasText: 'Sit down till six' }).click();
  await carryOn(page, '6.10 pm');
  await expect(page.locator('#caption')).toHaveText('Someone’s knocking at the front door.');
  expect((await S(page)).beat).toBe(3);
});

test('evening: Dad at the flyscreen, then the step; the letter; dinner; night', async ({ page }) => {
  await open(page, { query: '?beat=3' });
  await begin(page);
  await carryOn(page, '6.10 pm');
  await use(page, 'letter');
  await job(page, 'Take it, for Dad tonight');
  // Before the knock is answered, the front door is "Answer the door".
  await faceThing(page, ...SPOT.frontdoor, 'frontdoor');
  await expect(page.locator('#target')).toHaveText('Answer the door');
  await page.locator('#target').click();
  await expect(page.locator('#talk-say')).toContainText('flyscreen');
  await talk(page, [1]);
  await expect(page.locator('#caption')).toHaveText('Dad’s sitting on the verandah step.');
  await use(page, 'dad');
  await talk(page, [0, 0]); // the gate; then give him the letter
  const s = await S(page);
  expect(s.letter).toBe('given');
  expect(s.flags.verandahDone).toBe(true);
  await expect(page.locator('#card-title')).toHaveText('Dinner');
  await expect(page.locator('#card')).toContainText('Night, Possum.');
  await carryOn(page, 'Dinner');
  await carryOn(page, '9.30 pm');
  expect((await S(page)).beat).toBe(4);
});

test('night: the traveller rings; "Come home" ends at your own front gate', async ({ page }) => {
  await open(page, { query: '?beat=4' });
  await begin(page);
  await carryOn(page, '9.30 pm');
  await expect(page.locator('#caption')).toHaveText('The phone is ringing in the hall.', { timeout: 12_000 });
  await use(page, 'phone');
  await expect(page.locator('#talk-who')).toHaveText('The traveller');
  await talk(page, [1, 0]);
  await expect(page.locator('#card-title')).toHaveText('A note on the table');
  await expect(page.locator('#card')).toContainText('The gutter’s still full');
  await expect(page.locator('#card')).toContainText('Your letter to Dad is still on the hall table.');
  await carryOn(page);
  await carryOn(page, 'Morning');
  await talk(page, [0]);
  let s = await S(page);
  expect([s.beat, s.ending, s.endStep]).toEqual([5, 'home', 1]);
  await expect(page.locator('#caption')).toContainText('Your own front gate');
  // A reload keeps you at your own gate.
  await page.waitForTimeout(2200);
  await page.goto('./');
  await page.waitForSelector('body[data-ready="1"]');
  await begin(page);
  await use(page, 'owndoor');
  await expect(page.locator('#card')).toContainText('You ring your dad.');
  await page.locator('#card-go').click();
  s = await S(page);
  expect([s.beat, s.ending, s.started]).toEqual([1, 'none', true]);
});

test('night: "Stay as long as you like" leaves the porch light on and lands on home', async ({ page }) => {
  await open(page, { query: '?beat=4' });
  await begin(page);
  await carryOn(page);
  await expect.poll(async () => (await S(page)).flags.phoneRinging, { timeout: 12_000 }).toBe(true);
  await use(page, 'phone');
  await talk(page, [0, 1]);
  await carryOn(page, 'A note on the table');
  await carryOn(page, 'The porch light');
  await expect(page.locator('#card')).toContainText('Whichever one of you is in there, ring me Sunday.');
  await carryOn(page, 'Next evening');
  await expect(page.locator('#card')).toContainText('So will you.');
  expect((await S(page)).ending).toBe('stay');
  await page.locator('#card-go').click();
  expect((await S(page)).beat).toBe(1);
});

test('the house settles: the mug, the lamp and the shelf photo change out of sight, through walls', async ({ page }) => {
  await open(page);
  await begin(page);
  await morning(page);
  await use(page, 'mug');
  await expect(page.locator('#inspect')).toContainText('SPARROW');
  await page.locator('#insp-close').click();
  await turn(page, Math.PI);
  await expect.poll(async () => (await S(page)).changed.mug, { timeout: 15_000 }).toBe(true);
  await faceThing(page, ...SPOT.mug, 'mug');
  await expect(page.locator('#caption')).toHaveText('The name on the mug has changed.', { timeout: 8000 });
  // Evening: look at the lamp, then stand in the hall facing it. The wall hides it, so it changes.
  await page.goto('./?beat=3');
  await page.waitForSelector('body[data-ready="1"]');
  await begin(page);
  await carryOn(page);
  await use(page, 'lamp');
  await expect(page.locator('#inspect')).toContainText('Off.');
  await page.locator('#insp-close').click();
  await place(page, -2.9, 0.5, Math.PI / 2); // in the hall, facing west, at the bedroom wall
  await expect.poll(async () => (await S(page)).changed.lamp, { timeout: 15_000 }).toBe(true);
  await faceThing(page, ...SPOT.lamp, 'lamp');
  await expect(page.locator('#caption')).toHaveText('The lamp’s on in the bedroom.', { timeout: 8000 });
  await use(page, 'loungephoto');
  await page.locator('#insp-close').click();
  await turn(page, Math.PI);
  await expect.poll(async () => (await S(page)).changed.loungephoto, { timeout: 15_000 }).toBe(true);
});

test('walls hide things: the phone can\'t be picked through the lounge wall', async ({ page }) => {
  await open(page, { query: '?beat=2' });
  await begin(page);
  await carryOn(page);
  // In the lounge, against the hall wall, facing the phone on the other side of it.
  await faceThing(page, -3.9, 3.67, 'phone');
  await page.waitForTimeout(200);
  expect(await T(page)).toBeNull();
  await faceThing(page, ...SPOT.phone, 'phone');
  await expect.poll(() => T(page)).toBe('phone');
});

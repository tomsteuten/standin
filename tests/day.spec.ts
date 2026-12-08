// Phase 3: the whole day in greybox (ported from PR #3 onto main's first minutes and controls).
import { expect, test } from '@playwright/test';
import {
  begin, carryOn, faceThing, H, job, open, P, place, playing, S, SPOT, step, T, talk, tapFloor, touchTap, turn, use,
  walkUntilArrived,
} from './helpers';

const doorOpen = (page: import('@playwright/test').Page, id: string) => H(page, (h, d) => h.doorOpen(d), id);

test('?beat=N opens each beat with its time card', async ({ page }) => {
  for (const [n, time] of [[2, '12.30 pm'], [3, '6.10 pm'], [4, '9.30 pm']] as const) {
    await open(page, { query: `?beat=${n}` });
    await expect(page.locator('#begin')).toHaveText('Go in');
    await begin(page);
    await carryOn(page, time);
    const s = await S(page);
    expect(s.beat).toBe(n);
    expect(s.beatShown).toBe(true);
    await expect(page.locator('#goal')).toBeHidden();
  }
});

test('reading the card opens the hall door; before that it says why not', async ({ page }) => {
  await open(page);
  await begin(page);
  await use(page, 'door');
  await expect(page.locator('#inspect')).toContainText('The card on the table first, please.');
  await page.locator('#insp-close').click();
  expect(await doorOpen(page, 'hall')).toBe(false);
  await use(page, 'card');
  await page.locator('#insp-close').click();
  await expect.poll(() => doorOpen(page, 'hall')).toBe(true);
  await expect(page.locator('#caption')).toHaveText('The hall door swings open.');
  // A reload keeps it open.
  await step(page, 2.2);
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]');
  expect(await doorOpen(page, 'hall')).toBe(true);
});

test('phone: tap to walk through the hall doorway, then tap the phone to walk up to it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch');
  await open(page);
  await begin(page);
  await H(page, (h) => { void h.inspect('card'); });
  await page.locator('#insp-close').click();
  await playing(page);
  await step(page, 1); // the door swings open
  // From the middle of the kitchen, facing the doorway (west), tap the hall floor beyond it: you go through.
  await place(page, -0.9, 0.8, Math.PI / 2);
  await tapFloor(page, -2.9, 0.85);
  await walkUntilArrived(page);
  let p = await P(page);
  expect(p.x).toBeLessThan(-2.4); // in the hall, at its north end
  expect(Math.hypot(p.x + 2.85, p.z - 0.1)).toBeLessThan(0.2);
  // Down the hall: the phone on the hall table, tapped from a few metres away.
  await H(page, (h) => { h.place(-2.9, 0.85, 0); h.lookAtThing('phone'); h.step(0.05); });
  const at = (await H(page, (h) => h.screenPos('phone')))!;
  await touchTap(page, at.x, at.y);
  await walkUntilArrived(page);
  await expect(page.locator('#inspect')).toContainText('DAD, and a number');
  p = await P(page);
  expect(p.z).toBeGreaterThan(2.5);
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
  await step(page, 0.2);
  await expect(page.locator('#caption')).toHaveText('The phone is ringing in the hall.');
  expect((await S(page)).flags.phoneRinging).toBe(true);
  await step(page, 2.2);
  await page.goto('./'); // a plain reload (without ?beat=2, which would reopen the beat)
  await page.waitForSelector('body[data-ready="1"]');
  await begin(page);
  await expect(page.locator('#caption')).toHaveText('The phone is ringing in the hall.');
  await faceThing(page, ...SPOT.phone, 'phone');
  await expect.poll(() => T(page)).toBe('phone');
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
  await expect.poll(() => T(page)).toBe('frontdoor');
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

test('night: the traveller rings; "Come home" ends at your own front gate', async ({ page, isMobile }) => {
  await open(page, { query: '?beat=4' });
  await begin(page);
  await carryOn(page, '9.30 pm');
  await step(page, 7);
  await expect(page.locator('#caption')).toHaveText('The phone is ringing in the hall.');
  await use(page, 'phone');
  await expect(page.locator('#talk-who')).toHaveText('The traveller');
  await talk(page, [1, 0], { keys: !isMobile });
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
  await step(page, 2.2);
  await page.goto('./');
  await page.waitForSelector('body[data-ready="1"]');
  await begin(page);
  await use(page, 'owndoor');
  await expect(page.locator('#card')).toContainText('You ring your dad.');
  await page.locator('#card-go').click();
  s = await S(page);
  expect([s.beat, s.ending, s.started]).toEqual([1, 'none', true]);
  await expect(page.locator('#goal-count')).toHaveText('0/4');
});

test('night: "Stay as long as you like" leaves the porch light on and lands on home', async ({ page }) => {
  await open(page, { query: '?beat=4' });
  await begin(page);
  await carryOn(page);
  await step(page, 7);
  expect((await S(page)).flags.phoneRinging).toBe(true);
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

test('the house settles: the mug, the lamp and the shelf photo change out of sight, even behind a wall', async ({ page }) => {
  await open(page, { query: '?beat=1' });
  await begin(page);
  // The mug changes once the photo's change has been caught.
  await use(page, 'photo');
  await page.locator('#insp-close').click();
  await turn(page, Math.PI);
  await step(page, 1.5);
  expect((await S(page)).changed.photo).toBe(true);
  await use(page, 'photo');
  await expect(page.locator('#inspect')).toContainText('The gate is open now');
  await page.locator('#insp-close').click();
  await use(page, 'mug');
  await expect(page.locator('#inspect')).toContainText('SPARROW');
  await page.locator('#insp-close').click();
  await turn(page, Math.PI);
  await step(page, 1.5);
  expect((await S(page)).changed.mug).toBe(true);
  // Looked at, unannounced: the words wait for someone who's stared for a while.
  await faceThing(page, ...SPOT.mug, 'mug');
  await step(page, 3);
  await expect(page.locator('#caption')).not.toHaveText('The name on the mug has changed.');
  await step(page, 5);
  await expect(page.locator('#caption')).toHaveText('The name on the mug has changed.');
  // Evening: see the lamp, then stand in the hall facing it. The wall hides it, so it changes.
  await page.goto('./?beat=3');
  await page.waitForSelector('body[data-ready="1"]');
  await begin(page);
  await carryOn(page);
  await use(page, 'lamp');
  await expect(page.locator('#inspect')).toContainText('Off.');
  await page.locator('#insp-close').click();
  await place(page, -2.9, 0.5, Math.PI / 2); // in the hall, facing west, at the bedroom wall
  await step(page, 1.5);
  expect((await S(page)).changed.lamp).toBe(true);
  await use(page, 'lamp');
  await expect(page.locator('#inspect')).toContainText('The lamp is on.');
  await page.locator('#insp-close').click();
  expect((await S(page)).noticed.lamp).toBe(true);
  await use(page, 'loungephoto');
  await page.locator('#insp-close').click();
  await turn(page, Math.PI);
  await step(page, 1.5);
  expect((await S(page)).changed.loungephoto).toBe(true);
});

test('walls hide things: the phone can\'t be picked through the lounge wall', async ({ page }) => {
  await open(page, { query: '?beat=2' });
  await begin(page);
  await carryOn(page);
  // In the lounge, against the hall wall, facing the phone on the other side of it.
  await faceThing(page, -3.9, 3.67, 'phone');
  await step(page, 0.1);
  expect(await T(page)).toBeNull();
  await faceThing(page, ...SPOT.phone, 'phone');
  await expect.poll(() => T(page)).toBe('phone');
});

test('an old save starts a fresh day; a damaged one too', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    localStorage.setItem('standin.save.v2', JSON.stringify({ v: 2, started: true }));
    localStorage.setItem('standin.save.v3', JSON.stringify({ v: 3, started: true, beat: 9 }));
  });
  await page.reload();
  await page.waitForSelector('body[data-ready="1"]');
  await expect(page.locator('#begin')).toHaveText('Go in');
  expect(await page.evaluate(() => localStorage.getItem('standin.save.v2'))).toBeNull();
  const s = await S(page);
  expect([s.beat, s.started]).toEqual([1, false]);
});

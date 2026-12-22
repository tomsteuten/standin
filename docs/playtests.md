# Playtests

Newest first. Keep each one short: who, what they did, what they understood, what we changed because of it.

## Next human playtest: what to watch for (written for v0.3.0, the whole day in first person)

Ask three friends to play on their own phones, in portrait, in silence, start to finish (about 15–20 minutes). Don't explain anything. Note where each one is at 1, 3, 5 and 10 minutes. Then ask them to **explain it in two sentences**. Watch for:

1. **Walking.** Do they tap the floor to walk without being told twice? Do they ever fight it (tap, tap, tap in a corner; walking somewhere they didn't mean)? Does anyone find the stick in settings, and prefer it? Do they ever get stuck on a doorway or behind the table?
2. **The first minute.** Do they read the ticket's "learn a few things about them" and look around? Do they tap the glints, and the count at the top left?
3. **Val.** Do they go to the window when she calls, and realise *they* are Sparrow? Which answer do they pick, and do they know it was on the calendar?
4. **The changes.** Which of the six do they catch *without* a caption (the photo, the mug, the list, the radio, the lamp, the shelf photo)? Which captions did they see (each one means a miss)?
5. **Midday.** Does the "12.30 pm" card arrive at a moment that feels natural, or does it cut something off? Do they find the back door, the gutter and the tomatoes? Do they answer the phone, and does Dad's question feel answerable?
6. **The couch.** Do they work out "sit down till six" on their own, or wait? (The hint comes after a minute.)
7. **Evening.** Do they find the front door when Dad knocks? Does the verandah scene land: do they say anything about Dad knowing?
8. **The ending.** Which do they choose, and why? Does "your own front gate" read as *their* life, and as home?
9. **The question.** In their two sentences, does "will anyone notice?" or "pretending to be someone" come up? Do they name Val and Dad? Do they mention the gate?
10. **Length and boredom.** Any stretch where they wander with nothing to do? Where did they nearly stop?

## 5. The owner, on a phone, v0.6.0 (December 2026)

**The dollhouse stays.** They asked for the next room straight away. Their detailed notes didn't come through with the message; add them here when they do.

**What we changed (v0.7.0):** the verandah at dusk with Dad, built the same way. What to watch for is at the end of "The dollhouse" in `docs/design.md`.

## 4. The owner, on a phone, v0.5.0 (December 2026)

**Movement is still broken.** "It's just so confusing trying to figure out where you can move to, and it feels a bit dull when you learn that you can just click on each item you're meant to, with the movement itself feeling pointless."

**What we took from it:** two problems, not one. The first-person view hides the room, so no set of controls will explain where you can go; and glints turn exploring into a list. v0.6 tests a dollhouse view of the kitchen with no walking and no glints (`docs/design.md`, "The dollhouse test").

## 3. The owner, Android phone, v0.4.0 (7 December 2026)

**Moving still feels bad.** One concrete case: they tapped the kitchen window to look there, the game picked the lawn behind the glass, and they walked outside.

**What we found:** every visible surface, even through a window, was a place to walk to, and the house and yards were one walk grid with no rooms. A tap on the lower pane hit Val's fence 3.2 m outside and routed about 10 m through the hall, the laundry and the back door; the upper pane hit her house and did nothing; the middle bar walked to the sink. Three phases had patched free movement on a portrait phone (calmer look, tap to walk, drag while walking); each fixed one complaint and opened another.

**What we changed (v0.5.0):** standing points. Drag to look; you move only by tapping something that glints, a soft circle on the floor (another place to stand in this room), or a room's name in a doorway (or the room you can see through it). Windows, walls and furniture answer in place. The ring and the name show before the camera moves; a drag during the trip keeps your view. Regression tests: `tests/standing.spec.ts`.

## 2. The owner, Android phone, v0.2.0 (7 December 2026)

A short verdict: **looking around is okay now; moving is difficult and irritating.** The phone controls overall were "terrible".

**What we took from it:** walking is the problem now, not looking. Phase 3 starts with movement (`docs/next.md`): tap-to-walk, a better stick, and tests that walk real routes with touch.

## 1. Muse, phone, v0.1.0 (7 December 2026)

A live seven-minute session on a phone, played as a bored, sceptical first-time player. They finished the slice.

**Scores:** landing 4/5 · kitchen 2/5 · the change 3/5 · overall 2/5. They wouldn't play again tomorrow or recommend it yet, but they'd mention the premise.

**Worked**
- Instant load. The opening card (Otherwhere, Account 0017, one button) grabbed them.
- "You very nearly are" and "Further than you'd think" were the only moments with tension. The photo-change idea is strong.
- Once seen close up, the change was clear: the gate is open, the bag is gone.

**Didn't**
- **Phone controls were the main reason they nearly quit.** Look sensitivity was far too high. Pitch was clamped only at ±72°, so a normal drag sent the view to the ceiling or floor. Drags across the centre mixed walking and looking. The canvas label still said "WASD" on a phone. They spent most of the session recovering the view.
- **No goal.** In the first minute it was just a pretty, empty room.
- **Most taps did nothing, with no feedback** (kettle, mug, window, sink, fruit, plant, fridge note). Only the card and the photo respond, and both are small or at the edge of the screen.
- **The change didn't land as intended.** A caption announced it before they noticed it themselves. The "End of prototype" panel interrupted their first tap on the photo. At normal fridge distance the photo is too small to see the change unaided.
- **No person, no event, no urgency.** They were ready to quit at 3–4 minutes, before the change happened.

**Comprehension:** they recalled the change correctly. They named no people, which is expected: there are none in the slice yet.

**What we took from it** (see `docs/next.md`): the next phase fixes the first three minutes on a phone before any new rooms are built. Calm controls, a reason to look around that comes from the story, things that matter looking like they matter, a change the player catches themselves, and a person in the first minute.

# Next: phase 3, walking that feels good on a phone, then the whole day in greybox

*Handover written 7 December 2026, after v0.2.0. Prompt to start: **"Do phase 3 and merge."***

## Where things stand

- **`main` is v0.2.0** (phase 2, "the first three minutes", PR #4): the baked kitchen, calm touch look, a Level button, "About them 0/4", glints, tap ripples, Val in the first minute, and a photo change you notice yourself. It's live. Its implementation notes are in this file's git history (`git log -p docs/next.md`).
- **PR #3 (`claude/modest-fermat-pnmgro`) is a parallel "phase 2"**, built at the same time by another session: **a greybox of the whole day.** It has every room in one flat-shaded `tools/blender/house.py`, doors, all four beats, Dad, the traveller's call, both endings, six unseen changes, `?beat=N`, your own front gate, a map (`docs/house.md`), and tests (`tests/day.spec.ts`). It conflicts with `main` in 15 files, because both built controls, Val and noticing differently. **Don't merge it.** Port from it (part 2).
- **The owner's verdict on v0.2.0, on their phone: looking is okay now; moving is "difficult and irritating".** That's the top priority (part 1).

## Part 1: walking (do this first)

The goal: on an Android phone, in portrait, getting from where you are to where you want to be is **easy, calm, one-handed if you like, and never fiddly**. Someone who doesn't play games should manage it without instructions beyond one line.

**What's wrong now** (`src/player.ts`, from reading the code): the stick's output is linear with no dead zone, so a resting thumb drifts. Sideways is as strong as forward, so you crab. The stick doesn't follow the thumb once it slides past the edge. Starts and stops are instant. The kitchen is small, so 1.6 m/s overshoots. And walking needs one thumb while looking needs the other.

**What good mobile games do** (research, December 2026):
- **Tap to walk** is the standard for slow, first-person exploration on touch: you tap where you want to go and walk there. The Talos Principle on iOS uses it, as do Street View-style prototypes. It plays one-handed in portrait. Its weakness is losing direct control, which matters in action games, not in a house walk.
- **When there is a stick, it's floating:** it appears where the thumb lands, within a generous zone, rather than at a fixed spot you have to find.
- **The stick has a small scaled radial dead zone** (rescale the remaining range so output still runs 0 to 1, rather than clipping) and a **response curve** (fine control near the centre, full speed at the edge). The exact numbers come from tuning, not from any standard.
- **Myst Mobile's default stick walks forward and back and turns**, rather than strafing, so one thumb is enough to explore.

**Suggested approach** (starting points; if something feels better on a phone, do that, and say why):
1. **Tap to walk as the main phone control.**
   - Tap the floor to walk there along a path around furniture and through doorways. A simple grid and A* over the floor plan, built from the `COL_` boxes, is plenty for a house. Show a small ring where you're going.
   - Tap something that glints from further away: walk up to it, stop within reach, and turn to face it. Opening it on that same tap or on a second tap is a judgement call: try both and keep the one that doesn't surprise.
   - Any look-drag, or a new tap, takes over at once. Arriving eases in.
   - Consider press-and-hold to keep walking forward, as a third way.
2. **A better stick, as an option** in settings ("Walk by: tapping / stick"):
   - It floats anywhere in the lower-left part of the screen, and the base trails the thumb past the edge.
   - Scaled radial dead zone, response curve, and gentle acceleration and deceleration.
   - Sideways either damped or turning rather than strafing: test both.
3. **Indoor pace and collisions:** probably about 1.2–1.4 m/s. Slide along walls and furniture without snagging, and ease through doorways.
4. **Keep what works:** touch look, the pitch limits, the Level button, glints and ripples. Update the one-line instructions and the canvas label for the new controls.
5. Optional: a very short vibration on arrival (Android only, `navigator.vibrate`), only if it feels good and respects reduced motion.

**Show that it works with touch, not just keys:**
- Tests that walk real routes with touch events: across the kitchen around the table, and through a doorway into the hall (or to the fridge if the house isn't ported yet).
- A resting thumb that jitters a few pixels doesn't move you.
- Phone screenshots of a walk.
- Note in the report anything the owner should feel for on the phone.

**If usage runs short,** stop after part 1, merge it (it's worth shipping on its own), and update this file for part 2.

## Part 2: port the whole day from PR #3 onto `main`

Start from `main`, and bring PR #3's **unique** work across: `tools/blender/house.py` and `docs/house.md`; the story flow (`src/story.ts`, `src/ui.ts`, `src/world/world.ts`); the day's wording (its `src/content.ts` and `docs/design.md`); `?beat=N`; the six changes; both endings; your own gate; and `tests/day.spec.ts`.

Where both branches built the same thing, keep `main`'s version unless PR #3's is clearly better, and say which you chose. That covers touch controls, Val's first-minute scene and test, finds and glints, how changes are noticed, and the kitchen model and bake. Val's morning test exists in both: make it one scene.

Practical notes:
- Check that `house.py`'s coordinates line up with `main`'s kitchen (both branches edited `kitchen.py`).
- The save format becomes v3.
- Tap to walk needs the house's floor plan for its paths, so make sure the walk grid covers every room.
- Reuse what you can from PR #3's tests (`tests/helpers.ts` there has `talk()`, `carryOn()`, `job()`), adapted to `main`'s hooks.

When the port is merged, **close PR #3** with a one-line comment pointing to the new PR, and leave its branch in place for reference.

## Done looks like

- Walking on a phone is easy (part 1), and the whole day is playable end to end in greybox on `main` (part 2): kitchen in baked colour, the rest grey, people as text, a hat and a silhouette.
- Playwright tests for the new behaviour in both projects (desktop and phone 390×844). Build and suite pass.
- `npm run shots` reviewed at desktop 1280 and phone 390.
- Version 0.3.0, merged.
- **A "what to watch for" list for a human playtest of the whole day** (three friends on their own phones, silent, then "explain it in two sentences"), added to the top of `docs/playtests.md`, replacing the v0.2.0 list.
- **No voice this phase.** People stay text with captions. The script will change after the whole-day playtest. Voice comes once it has settled; the owner records it separately, through Codex and ElevenLabs. If you touch the people's lines, keep `docs/asset-prompts.md` (or a `docs/voice-script.md`) in step: line, speaker, a short voice description and a target filename.

## Known fragile bits

- **Bakes take about 4 minutes.** Preview first: `blender -b -P tools/blender/kitchen.py -- --preview --view window|fridge|south`. Use `lib.unwrap(obj, margin=0.012)`.
- **GitHub doesn't run a PR's tests while the PR has merge conflicts.** If CI never starts, check for conflicts with `main` rather than waiting.
- **Touch in tests:** `touchDrag()` in `tests/helpers.ts` dispatches touch events; `H(page, fn)` runs a function against `window.__standin`. Swiftshader is slow: wait for drawn frames, not fixed delays (PR #3's `frames()` helper does this).
- **Save format:** if `State` changes, bump `SAVE_VERSION` and the storage key.

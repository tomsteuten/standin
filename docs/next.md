# Next: phase 3, the first three minutes (then a playtest)

*Handover updated 7 December 2026, after v0.2.0. Prompt to start: **"Do phase 3 and merge."***

## Where things stand

- v0.2.0 is the **whole day as a greybox**: the baked kitchen, plus every other room, the yard, the front and your own gate in flat shading (`tools/blender/house.py`). All four beats and both endings play end to end. People are text, with a sunhat for Val and a silhouette for Dad. `?beat=N` opens any beat. The full script is in `docs/design.md`.
- The owner asked for the greybox day in the same session that the first phone playtest (`docs/playtests.md`) was written up. So phase 2 became the greybox, and it took the playtest's cheapest fixes along:
  - touch look is about half as quick (0.003 rad/px);
  - pitch is held to 0.5 up and 0.8 down, and walking with the stick eases the view back to level;
  - the stick rests, faintly, bottom left;
  - a tap on nothing gives a fading ring;
  - the canvas label matches the device;
  - an unseen change is noticed silently at a glance. The caption only comes if the player keeps looking for 3 s, and looking closely at the thing tells it in the card instead.
- Val already arrives early: she calls about 4 s after the photo is noticed, or 40 s after the card.

## The goal (unchanged from the playtest)

A sceptical first-time player on an Android phone, in portrait, should:
1. never fight the camera (partly done; check it on a real phone);
2. know within a minute what they're doing there, and want to;
3. be able to tell what's worth tapping, and never feel a tap was ignored (the ring is done; glints aren't);
4. **catch the photo change themselves** (the caption now waits; the photo is still small);
5. meet a person in the first minute or two (Val, already; tune the timing).

## Still to do

- **A reason to look around, from the story.** The card or an arrival line says *learn a few things about them before anyone needs you*, with a quiet count. The mug, the calendar, the photo and the list all pay off later (Val's test, Dad's call). The wording goes in `docs/design.md` first.
- **Glints.** Things worth looking at closely glint softly when near and in view. Keep it still under reduced motion.
- **A bigger fridge photo.** Make the change readable in a phone screenshot at normal fridge distance. This needs `kitchen.py` and a re-bake (about 4 minutes; preview first with `-- --preview`).
- **A reset-view button**, if the real phone still loses the view.
- **Portrait field of view.** Check it, since it's narrow.
- **Then the human playtest of the whole day.** Three friends on their phones, silent, then "explain it in two sentences". Watch for:
  - the camera: do they stop fighting it within a minute?
  - do they find the card, and does the hall door opening read as "go on"?
  - do they catch the photo change before the caption?
  - do they answer Val from the mug (the nest), or guess?
  - do they find the phone when it rings (the sound is generated, and the caption repeats every 20 s)?
  - the evening: does "Night, Possum." land?
  - which ending do they pick, and why?
  - do they say "the house is changing" or "it's a bug"?

## Known fragile bits

- **Bakes take about 4 minutes.** Script and preview first (`blender -b -P tools/blender/kitchen.py -- --preview`), and bake once you're happy. `house.py` isn't baked; it runs in seconds.
- **The kitchen's hall-side wall** is baked with the old outside light, so it looks bluish-grey next to the greybox hall. Fix it when the house is baked (phase 4).
- **Blender textures:** set the colour space before writing pixels (see `lib.tonemap_save`). Swapped textures need `flipY = false`. `scripts/assets.mjs` keeps UVs on `SWAP_` meshes.
- **Touch in tests:** use `page.touchscreen.tap` and the `window.__standin` hooks. For drags, dispatch `TouchEvent`s on the canvas (see `drag()` in `tests/controls.spec.ts`).
- **Tests and `?beat=N`:** a reload of a `?beat=` URL reopens the beat by design. Reload with `page.goto('./')`.
- **Save format:** if `State` changes, bump `SAVE_VERSION` and the storage key (now `standin.save.v2`).

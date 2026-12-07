# Next: phase 2, the first three minutes

*Handover written 7 December 2026, after v0.1.0 and the first phone playtest (`docs/playtests.md`). Prompt to start: **"Do phase 2 and merge."***

## Where things stand

- v0.1.0 is live at https://tomsteuten.github.io/standin/. It's a baked kitchen, the fridge photo that changes while unseen, the Otherwhere card and the hall door. Tests pass at desktop and phone 390×844. The first load is 364 KB.
- The pipeline works end to end: `tools/blender/*.py` → bake (about 4 min for the kitchen, Blender 4.0 with no denoiser) → `npm run assets` → `public/`. `docs/img/phase1-*.png` shows the current look.
- The playtest said the premise and tone are right, and the first three minutes on a phone lose people. That's this phase.

## The goal

A sceptical first-time player on an Android phone, in portrait, should:
1. never fight the camera;
2. know within a minute what they're doing there, and want to;
3. be able to tell what's worth tapping, and never feel a tap was ignored;
4. **catch the photo change themselves**;
5. meet a person in the first minute or two, which raises the question the game is about: *will anyone notice?*

**No new rooms this phase.** The whole house becomes phase 3. Stay in the kitchen (and what you can see or hear from it). Change the kitchen script freely if it helps.

## Suggested approach

These are starting points from the playtest and from the previous session. If you find something better while playing it, do that, and say why in the report.

**Controls (the main quit reason)**
- Lower touch look sensitivity a lot (it's `0.0055` rad/px now; try about half), and clamp pitch much tighter (it's ±1.25 rad; something like ±0.6 feels right for a house). Consider easing pitch back towards level while walking.
- Make the zones obvious and stable: a visible resting stick bottom-left, look anywhere else, and a touch that starts in a zone stays in it.
- A small "reset view" button. Instructions and the canvas `aria-label` that match the device (no WASD on touch).
- Check the portrait field of view too: it's narrow, and landscape is much better.

**A reason to look around, from the story.** The playtest suggested a visible "0/3" goal. I'd frame it in the fiction, so it carries the question: for example, the Otherwhere card or a line on arrival says *learn three things about them before anyone needs you*, with a quiet count. Good candidates are things that pay off straight away:
- the **mug** with the traveller's nickname ("Sparrow");
- the **calendar** ("Dad. 6. The good plates.");
- the **fridge photo**;
- the **shopping list** in their handwriting.

Each must matter later (see `docs/design.md`).

**Taps never feel dead.** Things that matter can glint or highlight softly when nearby and in view. A tap on nothing gives a small touch ripple, so the game is clearly listening. Don't make every object interactive to fix this. If something is interactive, it carries story.

**The change, noticed, not announced**
- Make the photo bigger and put it where the player looks naturally. The change has to be readable from a normal distance on a phone.
- Keep the caption only as a late fallback, for a player who has looked at the photo for a while without noticing.
- Never let a panel pop up over something the player is about to tap. The end-of-slice panel should come after the player has seen the change, at a calm moment.

**A person in the first minute.** The strongest candidate is **Val**, next door. She calls "Morning, Sparrow!" over the side fence through the open window, a sunhat bobbing past behind the fence. She asks one small thing only the traveller would know, and you pick a reply from two or three, ideally answerable from the mug or calendar. This is beat 1's test from the design, arriving early. Other options are the phone ringing or a knock. Pick whichever makes the first minute feel alive and raises "will anyone notice?". Voice lines can be text with captions for now (owner can record later; write the lines into `docs/asset-prompts.md`).

## Done looks like

- A scripted phone playthrough (390×844) where the view never ends up at the ceiling or floor, every tap gives feedback, and the change is visible in a screenshot at normal fridge distance.
- Playwright tests for the new behaviour in both projects. The existing tests may be rewritten where the design changed.
- `npm run shots` reviewed at desktop 1280 and phone 390, with a few attached in the report.
- The version bumped to 0.2.0, then the PR merged.
- **A short "what to watch for" list for the next human playtest**, so the owner can ask three friends to play silently, then explain it in two sentences.

## Known fragile bits

- **Bakes take about 4 minutes.** Script and preview first (`blender -b -P tools/blender/kitchen.py -- --preview`), and bake once you're happy.
- **Blender textures:** set the colour space before writing pixels (see `lib.tonemap_save`). Swapped textures need `flipY = false`. `scripts/assets.mjs` keeps UVs on `SWAP_` meshes.
- **Touch in tests:** use `page.touchscreen.tap` and the `window.__standin` hooks; drags need `touchstart/move/end` dispatched on the canvas.
- **Save format:** if `State` changes, bump `SAVE_VERSION` and the storage key.

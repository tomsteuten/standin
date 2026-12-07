# Next: phase 4, playtest fixes and bake the house

*Handover written 7 December 2026, after v0.3.0. Prompt to start: **"Do phase 4 and merge."** Before starting, read the whole-day playtest at the top of `docs/playtests.md` (the owner runs it with three friends). If there's no playtest entry yet, ask the owner for one before changing the script.*

## Android controls under review

The `android-drag-and-walk` branch is the v0.4.0 phone preview. From the kitchen, drag the fridge photo right and up, then lift. Tap across the table, look sideways en route, and tap a distant glint. Check the same walk with reduced motion and try resting a thumb on the optional stick. Ask the owner how tracking, pace and arrival feel in portrait before merging. The rest of phase 4 is separate.

## Where things stand

- **`main` is v0.3.0** (phase 3): walking on a phone (PR #6, v0.2.1) and the whole day in greybox (this phase's second PR). The kitchen is baked; the rest of No. 17 is flat-shaded greybox from `tools/blender/house.py`. People are text with captions, a sunhat and a silhouette.
- **Walking** (`src/player.ts`, `src/nav.ts`): tap to walk is the phone default. The walk grid is 10 cm cells over `AREAS` in `src/main.ts` (the house and yards, and your own gate far to the east), built from the `COL_` boxes and rebuilt whenever a door opens or closes. Any new walkable place must sit inside an area, or tapping there does nothing. The stick (Settings → Walk by) floats in the lower left and turns rather than strafes.
- **The story** (`src/story.ts`): PR #3's day with main's first minutes in beat 1. Midday comes at a calm moment once Val has gone and you have the four finds and the photo, or two minutes after Val goes. Changes: a change waits until you've looked closely once (the lamp: seen), happens out of sight (walls count), is caught by looking closely again, glints again 20 s later, and gets a caption only after 7 s of staring.
- **The save is v3** (`standin.save.v3`). Old saves start fresh.
- **PR #3 is closed**, pointing to the port. Its branch stays for reference.

## Phase 4 (from the roadmap)

1. **Playtest fixes first.** Use what the three friends did, not this list.
2. **Bake the house.** Split `house.py` into baked rooms in the kitchen's style (hall, lounge, bedroom, laundry, yard, front), one atlas each, loaded behind the kitchen. Light by time of day: bake per time where it shows, otherwise tint in the browser (`World.setLight` already tints baked materials). Keep each room a few hundred KB.
3. **Settle the script**, then write `docs/voice-script.md`: line, speaker, a short voice description (see `docs/asset-prompts.md`) and a target filename. The owner records separately with ElevenLabs.

## Things to know

- **Val lives north now**, over a low (1.2 m) back fence 3.2 m from the kitchen window, so the window frames her hat. Her tomatoes are over the same fence. `docs/house.md` has the map.
- **The kitchen's painted outside** (sky, fence, trees) is still in `kitchen.py` for the bake's window light, but no longer exported; the real yard is drawn through the window. If the bake looks wrong through the window after re-baking, that's why.
- **The pitch limit** (phase 2's calm look) means a crosshair can't look steeply down at things on low tables in narrow places. The hall's phone and letter hit boxes reach up to chest height to cover it. Do the same for any new low thing.
- **Taps see through doors and people** (`addSurfaces` in `main.ts` skips `DOOR_` and `ACTOR_`), so tapping the hall beyond an open door walks you through it.
- **The night light** only tints the baked kitchen a little; it reads as late afternoon. Fix with the bake.
- **Talking can't be dismissed half-way** (PR #3's behaviour): Escape doesn't close a conversation. Main's phase 2 let you step away from Val; that went with the merge.

## Process and efficiency (do these in phase 4)

1. **Quieter tests.** Use a quiet Playwright reporter locally (`line` or `dot`: failures only), and while iterating run only the spec you're working on. Run the full suite once before merging. Test logs in the conversation are a large share of usage.
2. **One contact sheet per viewport.** `npm run shots` now also writes `shots/sheet-desktop.png`, `sheet-phone.png` and `sheet-phone-landscape.png`. Check those; open full-size shots only where something looks off.
3. **Don't wait on GitHub CI.** The local build and suite are the merge gate. A PR with merge conflicts never starts CI at all (an earlier review session stalled polling for it).
4. **Skip unchanged bakes.** Make `npm run blender` re-bake a room only when its script (or `lib.py`) has changed, for example by storing a hash next to its output in `assets/build/`.
5. **Version on the opening card**, e.g. "v0.4.0 · <short commit>", so the owner knows which build their phone has.
6. **Always the latest after one refresh.** GitHub Pages sends `Cache-Control: max-age=600`. Vite hashes JS and CSS, and a reload revalidates `index.html`, but files in `public/` (`models/*.glb`, `img/*.webp`) keep their names and can be served stale for up to 10 minutes after a deploy. Give them versioned URLs (import them through Vite, or append `?v=<build id>`). Optionally fetch a tiny `version.json` with `cache: 'no-store'` on load and reload once if it doesn't match the running build.
7. **Say when it's live.** In the final report, say when the "Deploy to GitHub Pages" run for the merge has finished, so the owner doesn't test an old build.

## Known fragile bits

- **Bakes take about 4 minutes.** Preview first: `blender -b -P tools/blender/kitchen.py -- --preview --view window|fridge|south`; `house.py -- --preview` renders an overview.
- **Touch in tests:** `touchTap()`, `tapFloor()` and `walkUntilArrived()` in `tests/helpers.ts` walk real routes; `touchDrag()` drags. `H(page, fn)` runs a function against `window.__standin`; `step(s)` advances game time without waiting for frames.
- **The `inspect` test hook doesn't wait** for the dialog to close (it would deadlock `page.evaluate`); close dialogs with their buttons.
- **Save format:** if `State` changes, bump `SAVE_VERSION` and the storage key.

# Next: phase 3, the whole house, whiteboxed

*Handover written 7 December 2026, after v0.2.0 (phase 2, "the first three minutes"). Prompt to start: **"Do phase 3 and merge."** Scope is in `docs/roadmap.md`.*

## Where things stand

- v0.2.0: the kitchen only, but the first three minutes now have a goal, a person and calm controls (`docs/design.md`, "The first minutes").
  - **Controls.** Touch look is about half as sensitive (0.0028 rad/px, vertical 0.7× that). Pitch is clamped to +0.5 / −0.68 rad and eases back to level while walking (not with reduced motion). A resting stick sits bottom left; a touch that starts in the lower-left zone walks, anything else looks, and a touch keeps its role until it lifts. A Level button (top right) resets pitch. Portrait gets up to 100° vertical FOV. Pointer-locked clicks inspect. Phones hide the crosshair dot (they tap things directly); the label pill still shows.
  - **Goal.** "About them 0/4" (top left) counts the finds: mug, calendar, list, photo. Tapping it lists what you know. Things glint (`src/glints.ts`) when near, in view and not yet looked at.
  - **Every tap answers:** inspect, "A bit closer" (hit beyond reach, within 9 m), or a ripple.
  - **Val** (`val` in `src/main.ts`): arrives after 40 s of play, or 14 s once you've found something or read the card. Her hat (`ACTOR_val` in the GLB) walks along the side fence (lowered to 1.12 m and 2 m from the window so the hat shows in the lower pane) and stops in the window's left pane; she calls three times, 16 s apart. `INT_window` is only active while she waits (reach 4.4 m). The talk panel sits low so her hat stays in view. `state.valAnswer` is `right | wrong | blank`.
  - **The photo** is 34 × 42 cm now, and the bag in it sits up on the verandah, big and red. No caption unless the player has looked straight at the changed photo for 7 s (`STARE_FALLBACK`); looking closely is how you notice. The photo glints again 20 s after it changes, if not yet noticed.
  - **End panel** appears only when Val is done and the photo noticed, after 3.5 s with nothing open, nothing targeted and no caption.
- Save format v2 (`standin.save.v2`): adds `finds` and `valAnswer`.
- First load: about 410 KB. Screenshots: `docs/img/phase2-*.png`.

## Bring into phase 3

- `loadRoom` now reads `ACTOR_*` (nodes the game moves, drawn in flat colour). Use it for Dad's silhouette later.
- Every room's `INT_*` boxes get glints for free. The glint sits 40% of the box height above its centre (override per id in `new Glints(..., offsets)`).
- **Bake margin:** use `lib.unwrap(obj, margin=0.012)` (the default 0.004 bled neighbouring colours into thin faces in the mipmaps).
- The hall door still says "Kitchen first, please." Phase 3 needs a reason in words to open it (finding a few things, or Val leaving, is a natural gate: "before anyone needs you" is over).
- Val's lines are text only. Prompts for voice are in `docs/asset-prompts.md`.

## Known fragile bits

- **Bakes take about 4 minutes.** `blender -b -P tools/blender/kitchen.py -- --preview --view window|fridge|south` renders a quick preview first.
- **Touch in tests:** `touchDrag()` in `tests/helpers.ts` dispatches touch events; `H(page, fn)` runs a function against `window.__standin`. Hooks: `playTime` (settable), `valArrives()`, `val`, `glints`, `screenPos(id)`.
- **Save format:** if `State` changes, bump `SAVE_VERSION` and the storage key.

# Next: is the dollhouse kitchen fun on a phone?

*Handover for v0.6.0. The owner's verdict on `?dollhouse` decides whether the project carries on.*

## Where things stand

- **https://tomsteuten.github.io/standin/?dollhouse** is a two-minute test: one room, Val's question, one change. The address without `?dollhouse` is still the first-person game (v0.5), unchanged.
- **Code**: `src/entry.ts` picks the game. `src/doll/`: `main.ts` (story, taps, HUD), `view.ts` (the orbit camera), `room.ts` (loading, sinking walls, the baked material), `content.ts` (wording). It shares `ui.ts`, `sound.ts` and the settings with the first-person game, and never touches its save.
- **Models**: `tools/blender/doll_kitchen.py` (the room, Val, the bag), `tools/blender/doll_photo.py` (the fridge photo), `tools/decals/make.py` (the calendar, list, card and mug lettering).

## If it's fun

Build the next room the same way: **the verandah at dusk, with Dad on the step**. Then the hall, lounge, bedroom and yard; port the day's script; retire `player.ts`, `nav.ts`, `places.ts`, `glints.ts` and their tests; and rewrite the first-person rules in `CLAUDE.md` and `docs/design.md`.

## If it isn't

Stop, and say so in `README.md`.

## Things to know

- **Iterate with `--quick`** (30 seconds) or `--preview se` (15 seconds): `blender -b -P tools/blender/doll_kitchen.py -- --quick`, then `npm run assets`. The full bake takes a few minutes. Always finish with the full one.
- **This Blender has no denoiser**, so `lib.bake_clean` bakes colour and light apart, smooths only the light, and multiplies them back.
- **Faces must point outwards** or they bake black (`lib.face_outwards`). Surfaces pressed against a wall get a plain light (`behind_walls`), because they show once the wall sinks.
- **Compression moves origins.** A part that turns needs a `pivot` property (Val's arm).
- **Download**: the dollhouse room is most of the 1.5 MB budget. Later rooms should load behind the first.

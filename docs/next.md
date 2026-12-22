# Next: night, and the ending

*Handover for v0.7.0. The dollhouse stays; the kitchen and the verandah are built. Next prompt: **Do phase 8 and merge.***

## Where things stand

- **https://tomsteuten.github.io/standin/?dollhouse** plays the morning in the kitchen, then the evening on the verandah, about five minutes in all. **`?dollhouse=verandah`** starts at dusk. The address without `?dollhouse` is still the first-person game (v0.5), unchanged.
- **The owner's notes from the phone (v0.6) didn't arrive**: the message said "My notes from the phone: …" and nothing else. Ask for them; nothing in v0.7 answers them.
- **Code** (`src/doll/`): `main.ts` (story, taps, HUD, changing rooms), `sets.ts` (each room's files, light, camera and person), `room.ts` (loading, sinking walls, the baked material), `view.ts` (the orbit camera), `content.ts` (wording). It shares `ui.ts`, `sound.ts` and the settings with the first-person game, and never touches its save.
- **Models**: `tools/blender/kit.py` (what every dollhouse room is built with), `doll_kitchen.py`, `doll_verandah.py`, `doll_photo.py` (the fridge photo), `tools/decals/make.py` (lettering).

## Phase 8

1. **Relight the kitchen for night**: the same model, a second bake (lamp on, window dark), so it is one more download of about 1 MB behind the verandah. Val's side of the fence is dark.
2. **The traveller rings** (script in `docs/design.md`, beat 4). Work out what sends the player looking, and one change to catch: the mug (SPARROW to POSSUM) is the obvious one, straight after "Night, Possum."
3. **Both endings**, and your own front gate as a small last model.

## Adding a room

1. Write its words in `docs/design.md` and `src/doll/content.ts`.
2. Model it in `tools/blender/doll_<room>.py` on top of `kit.py`; add a `Place` in `sets.ts`; load it behind the one before (`loadPlace`), and add its files to `LATER` in `scripts/budget.mjs`.
3. Add its story to `talkTo`, `stepBack` and `change` in `main.ts`. With a third room, consider moving each room's story into its own file.

## Things to know

- **Iterate with `--quick`** (30 seconds) or `--preview <view>` (15 seconds): `blender -b -P tools/blender/doll_verandah.py -- --quick`, then `npm run assets`. A full bake takes a few minutes. Always finish with the full one. `npm run assets` compresses everything in `assets/build/`, so clear out quick bakes of other rooms first.
- **`npm run shots -- --only doll`** photographs just the dollhouse.
- **This Blender has no denoiser**, so `lib.bake_clean` bakes colour and light apart, smooths only the light, and multiplies them back.
- **Faces must point outwards** or they bake black (`lib.face_outwards`). Surfaces pressed against a wall, and things that glow (a lit window, a bulb), get a plain light from the room's own fill function (`behind_walls`, `showing`).
- **Compression moves origins.** A part that turns needs a pivot (`kit.bake(..., pivots)`): Val's arm, Dad's head, the gate.
- **Download**: the first load is about 1.45 of the 1.5 MB allowed, so everything new must load behind the kitchen.

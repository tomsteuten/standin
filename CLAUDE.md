# CLAUDE.md

Standing instructions for Claude working in this repository. Read `docs/design.md` and `docs/roadmap.md` before starting any phase. If a session stopped part-way, `docs/next.md` says where.

## How to read these instructions

- **Hard rules** are constraints. Follow them exactly.
- **Design principles** describe how the game should feel. Use judgement, and say in the report where you made a trade-off. Don't write tests or counters to police them.
- **Report, don't silently cut.** If you remove, shorten or leave out anything a player would notice, list it in the final report with the reason.

## The project

Stand-In is a short (15–20 minute), first-person, cosy-uncanny story game in the browser. You are Otherwhere's account 0017, the you who walked out at seventeen, standing in for one day in the life of the you who went back inside. It is built with Three.js, TypeScript and Vite. Rooms are modelled and lit by Python scripts run in headless Blender, baked to textures and exported as GLB. There is no backend, and progress is saved in localStorage. It deploys to GitHub Pages at https://tomsteuten.github.io/standin/.

## How the owner works with you

- The owner drives work with one-line prompts such as **"Do phase N and merge."** That is authorisation to build, test, open a PR and **merge it into `main`** once build and tests pass. The merge deploys.
- The owner tests on an **Android phone**. Batch any real questions into **one** set at the start; otherwise decide, and list your choices in the report.
- Usage is limited: one phase per session, small preview renders while iterating, no parallel agents unless needed. If you're near the limit, stop at a clean point, push, and write `docs/next.md`.
- **Final report:** what's playable (in plain words); what was cut or changed, and why; test results; what to check on the phone; any image or voice prompts for the owner; the next phase's one-line prompt.

## Commands

```sh
npm ci --no-audit --no-fund
npm run dev        # http://127.0.0.1:5173/standin/
npm run build      # tsc, vite build, then the first-load budget check
npm test           # Playwright: desktop 1280x720 and phone 390x844 (needs `npm run build` first)
npm run shots      # screenshots of a scripted playthrough -> shots/ (needs a build)
npm run blender    # run every tools/blender/*.py, then `npm run assets`
npm run assets     # compress assets/build/ -> public/ (meshopt GLB, WebP)
```

Blender is the Ubuntu package (`apt-get install -y blender python3-numpy`, 4.0.x; the environment's setup script installs it). download.blender.org is blocked in the cloud container. The kitchen bake takes about 4 minutes on 4 CPUs. Playwright uses the preinstalled Chromium: never run `playwright install`.

## Code map

- `src/content.ts`: all player-facing wording.
- `src/state.ts`: the save format (`SAVE_VERSION`), `restore()` validation, settings.
- `src/main.ts`: boot (the kitchen first, the house in the background), the opening card, targeting, HUD, the loop, `?beat=N`, test hooks (`window.__standin`).
- `src/story.ts`: the day. What each thing does in each beat, the unseen changes and their gates, timed events (Val calling, the phone), beat cards, the endings.
- `src/ui.ts`: promise-based dialogs (look closely with job buttons, talk with numbered choices, full-screen cards) and the caption queue.
- `src/world/world.ts`: the loaded rooms together: light per time of day, doors, actors, lamps, props, line-of-sight blocking.
- `src/player.ts`: first-person movement, collision (circle vs boxes), keyboard, mouse, touch stick and look.
- `src/world/loadRoom.ts`: loads a room GLB and reads its naming conventions.
- `src/sound.ts`: generated room tone, phone ring and knock, started only after the first click.
- `tools/blender/lib.py`: shared Blender helpers (materials, boxes, booleans, bake, tonemap, export). `tools/blender/<room>.py`: one script per room or asset (`kitchen.py` baked; `house.py` the greybox of everything else, plus your own gate at x = 200).
- `scripts/`: `assets.mjs` (compression), `blender.mjs`, `budget.mjs`, `shots.mjs`.
- `tests/`: Playwright specs (`kitchen.spec.ts`, `day.spec.ts`); `helpers.ts` holds shared steps and `SPOT`, where to stand to face each thing.
- `docs/`: design (with the full script), roadmap, `house.md` (map), asset prompts, `img/` (Blender previews).

### Blender naming conventions (read by `loadRoom.ts`)

`BAKED_*` is baked, drawn unlit. `GREY_*` is flat greybox, lit in the browser. `COL_*` is an invisible collision box. `INT_<id>` is an invisible hit box for something you can look at closely. `SWAP_<id>` is a mesh whose picture the game swaps. `DOOR_<id>` swings about its origin (the hinge). `ACTOR_<id>` is a person stand-in, moved with its `INT_<id>`. `LAMP_<id>` glows when on. `PROP_<id>` can be hidden. `SPAWN` (or `SPAWN_<id>`) is an empty with a `yaw` property (degrees; 0 = north). Blender +Y (north) is three.js −Z.

## Hard rules

1. **Wording first.** Story and wording changes go in `docs/design.md` (and `src/content.ts`). Commit wording separately from implementation where it's practical.
2. **Save format.** Any change to `State` bumps `SAVE_VERSION` and the storage key, and `restore()` validates every field. Old saves start fresh.
3. **Tests.**
   - Every new player-visible behaviour gets a Playwright test, run in both projects (desktop and phone 390×844), with keyboard use and reload recovery where they apply.
   - Tests use the `window.__standin` hooks to stand and face things; don't drive mouse-look pixel by pixel.
   - Build and the full suite pass before merging.
   - **Before merging**, run `npm run shots` and look at the desktop 1280 and phone 390 screenshots.
4. **Assets are scripts.** Every model comes from a script in `tools/blender/`, with no hand-edited `.blend` files. Commit the compressed outputs in `public/`; `assets/build/` is regenerated and ignored. Re-run the bake when a room script changes.
5. **Budget.** The first load stays under **1.5 MB** (`scripts/budget.mjs` enforces it): code plus the first room. Later rooms load in the background. A room's GLB should stay around 300 KB, with one baked atlas of at most 2048 px, in WebP.
6. **Accessibility.** Keyboard play throughout; visible focus; captions for every voice line and every sound that carries meaning; reduced motion (no head-bob, no smoothing) follows `prefers-reduced-motion` and the setting; body text at least 16 px on a phone; tap targets at least 44 px.
7. **Privacy.** No network requests at runtime beyond the game's own files. Nothing the player does leaves the browser.
8. **Images and sound.** Raw images from the owner go in `assets/raw/` (`npm run assets` turns them into WebP in `public/img/`). Faces are AI-generated fictional people only. No real people or organisations. Sound loads only after the first click, and has an on/off button. Credit third-party assets in `CREDITS.md`.
9. **Commits, PRs and versions.** Clear messages. Raise `package.json` `version` (minor) for each prototype or phase. Never commit secrets. Never force-push `main`.
10. **Deploys.** Only `.github/workflows/pages.yml` deploys, on push to `main`. Pages' source must be **GitHub Actions**. Keep `vite.config.ts` `base: '/standin/'`. The cloud session can't dispatch workflows; merging deploys.

## Design principles

- **One question.** "Will anyone notice?" Every beat should feed it. If a scene doesn't, flag it.
- **Few names.** Three characters (the traveller, Val, Dad) and Otherwhere. Don't add people.
- **Everything you can look at closely matters.** If it doesn't, it isn't interactive.
- **Brisk.** No fetch quests, no locked doors without a reason given in words, no waiting.
- **Notice in plain words.** Every unseen change is acknowledged once, in a caption, when the player sees it.
- **Kind before strange.** Cosy-uncanny. No jump scares, no glitch effects, nothing that reads as a bug.
- **Home.** Staying must never read as leaving life or death. Every ending lands on home.
- **Concrete beats cosmic.** Never "timeline", "multiverse" or "parallel". 17 is the quiet signature; don't point at it.

## Playtest switches

`?beat=N` (1–4) opens that beat with a fresh day: 1 morning, 2 midday, 3 evening, 4 night. It replaces the save, and a plain reload (without the query) keeps going from there.

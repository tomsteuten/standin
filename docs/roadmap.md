# Roadmap

One phase per session. Each line is the prompt to start it. Every phase ends merged to `main` and deployed, with a `package.json` minor version bump (phase N → `0.N.0`).

This is a plan, not a contract. Playtests outrank it: if one shows a better order or a better fix, change the plan, update this file, and say why in the report. `docs/next.md` holds the detailed handover for the next phase.

| Phase | Prompt | Scope |
| --- | --- | --- |
| 1 ✅ | *Set up tooling and build the kitchen slice.* | Blender → GLB pipeline, the baked kitchen, the photo that changes while unseen, desktop and phone controls, tests, Pages deploy. |
| 2 | **Do phase 2 and merge.** | **The first three minutes** (added after the first phone playtest). Calm phone controls, a story reason to look around, visible feedback on taps, a photo change the player catches themselves, and a person (Val) in the first minute. No new rooms. Details: `docs/next.md`. |
| 3 | **Do phase 3 and merge.** | **The whole house, whiteboxed.** Hall, lounge, bedroom, laundry, back yard, front verandah and gate, each a Blender script with a morning bake. Rooms load one behind another; doors open. Collision everywhere. A 2D map of the house in `docs/house.md`. Bring the phase 2 interaction patterns (highlights, finds, a person talking) along. |
| 4 | **Do phase 4 and merge.** | **Beat 1 complete and time of day.** The rest of the morning's story objects and changes across the house, then the light moving through the day (a bake per time of day, or a cheaper trick if one looks as good). Beat 2: the gutter, the tomatoes, Dad's phone call. **Then a human playtest** (three friends, silent, then "explain it in two sentences"). |
| 5 | **Do phase 5 and merge.** | **Evening.** Dad at the flyscreen at dusk, the verandah, the unposted letter. Beat 3. |
| 6 | **Do phase 6 and merge.** | **Night and the endings.** The traveller's call, both endings, Dad's plain-words explanation, your own front gate (a small new scene), the final cards. The game is complete. |
| 7 | **Do phase 7 and merge.** | **Art and sound pass.** The owner's ChatGPT photos, calendar and posters; voice lines (ElevenLabs) with captions; CC0 ambience (magpies, a lawnmower, the fridge); a lighting polish. |
| 8 | **Do phase 8 and merge.** | **Playtest fixes and release.** Fixes from the last human playtest, a performance pass on a mid-range Android, an accessibility audit, credits, the release build (`1.0.0`). |

## Later (only if asked)

- A short "Otherwhere revisit" layer for players who finish twice.
- A second house or street.

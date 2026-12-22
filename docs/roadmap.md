# Roadmap

One phase per session. Each line is the prompt to start it. Every phase ends merged to `main` and deployed, with a `package.json` minor version bump (phase N → `0.N.0`).

This is a plan, not a contract. Playtests outrank it: if one shows a better order or a better fix, change the plan, update this file, and say why in the report. `docs/next.md` holds the detailed handover for the next phase.

**Paused at v0.6 for a decision.** The owner still found moving confusing and dull on v0.5, so phase 4 onwards waits for a verdict on the dollhouse kitchen (`?dollhouse`; see `docs/design.md`). If it's fun: rebuild the house as dollhouse rooms, starting with the verandah at dusk with Dad, then retire first person. If it isn't: stop.

| Phase | Prompt | Scope |
| --- | --- | --- |
| 1 ✅ | *Set up tooling and build the kitchen slice.* | Blender → GLB pipeline, the baked kitchen, the photo that changes while unseen, desktop and phone controls, tests, Pages deploy. |
| 2 ✅ | *Do phase 2 and merge.* | **The first three minutes** (added after the first phone playtest). Calm phone controls, a story reason to look around, visible feedback on taps, a photo change the player catches themselves, and a person (Val) in the first minute. No new rooms. Details: `docs/next.md`. |
| 3 ✅ | *Do phase 3 and merge.* | **Walking that feels good on a phone, then the whole day in greybox.** Tap to walk (with paths through doorways) and a better floating stick, after the owner found moving "difficult and irritating". Then port PR #3's whole-day greybox (house, four beats, Dad, both endings, six changes, `?beat=N`) onto `main`. Details: `docs/next.md`. **Then a human playtest of the whole day** (three friends, silent, then "explain it in two sentences"). |
| 4 | **Do phase 4 and merge.** | **Playtest fixes, and bake the house.** Fixes from the whole-day playtest. Split `house.py` into baked rooms in the kitchen's style; light through the day by baking per time of day, or tinting in the browser where that looks as good. Settle the script, including a voice script for the owner (recorded separately with ElevenLabs). |
| 5 | **Do phase 5 and merge.** | **People and the changes shown.** Val and Dad as simple figures rather than text and a hat; show the changes now told only in words (the mug, the list, the radio). |
| 6 | **Do phase 6 and merge.** | **Art and sound pass.** The owner's photos, calendar and posters; the recorded voice lines with captions; CC0 ambience (magpies, a lawnmower, the fridge, the radio); a lighting polish. |
| 7 | **Do phase 7 and merge.** | **Playtest fixes and release.** Fixes from the last human playtest, a performance pass on a mid-range Android, an accessibility audit, credits, the release build (`1.0.0`). |

## Later (only if asked)

- A short "Otherwhere revisit" layer for players who finish twice.
- A second house or street.

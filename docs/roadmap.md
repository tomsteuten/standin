# Roadmap

One phase per session. Each line is the prompt to start it. Every phase ends merged to `main` and deployed, with a `package.json` minor version bump (phase N → `0.N.0`).

This is a plan, not a contract. Playtests outrank it: if one shows a better order or a better fix, change the plan, update this file, and say why in the report. `docs/next.md` holds the detailed handover for the next phase.

| Phase | Prompt | Scope |
| --- | --- | --- |
| 1 ✅ | *Set up tooling and build the kitchen slice.* | Blender → GLB pipeline, the baked kitchen, the photo that changes while unseen, desktop and phone controls, tests, Pages deploy. |
| 2 ✅ | *Do phase 2 as a greybox of the whole day and merge.* | **The whole day, greyboxed.** Every room and the yard in one flat-shaded `house.py`; doors; collision; all four beats and both endings with text-only people (a hat for Val, a silhouette for Dad); six unseen changes; `?beat=N`; R/F to look up and down; your own gate. Map in `docs/house.md`. From the first phone playtest: calmer touch look, tighter pitch, a resting stick, a ring for taps on nothing, and change captions as a late fallback. |
| 3 | **Do phase 3 and merge.** | **The first three minutes**, the rest of the first playtest's list (`docs/next.md`): a story reason to look around, soft glints on things worth tapping, a fridge photo whose change reads at a normal distance on a phone, Val in the first minute. **Then a human playtest of the whole greybox day** (three friends, silent, then "explain it in two sentences"). |
| 4 | **Do phase 4 and merge.** | **Bake the house.** Split `house.py` into baked rooms (hall, lounge, bedroom, laundry, yard, front) in the kitchen's style. One bake per room, tinted per time of day in the browser (extra bakes only where a beat needs them, such as night windows). Fixes from the playtest. |
| 5 | **Do phase 5 and merge.** | **People.** Val and Dad as simple modelled figures rather than text and a hat, with idle movement; the stay ending's porch and next evening as scenes rather than cards, if the playtest wants them. Show the changes told only in words (the mug, the list, the radio). |
| 6 | **Do phase 6 and merge.** | **Art and sound pass.** The owner's photos, calendar and posters; voice lines with captions; CC0 ambience (magpies, a lawnmower, the fridge, the radio); a lighting polish. |
| 7 | **Do phase 7 and merge.** | **Playtest fixes and release.** Fixes from the last human playtest, a performance pass on a mid-range Android, an accessibility audit, credits, the release build (`1.0.0`). |

## Later (only if asked)

- A short "Otherwhere revisit" layer for players who finish twice.
- A second house or street.

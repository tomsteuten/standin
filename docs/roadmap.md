# Roadmap

One phase per session. Each line is the prompt to start it. Every phase ends merged to `main` and deployed, with a `package.json` minor version bump (phase N → `0.N.0`).

This is a plan, not a contract. Playtests outrank it: if one shows a better order or a better fix, change the plan, update this file, and say why in the report. `docs/next.md` holds the detailed handover for the next phase.

**The dollhouse stays (v0.7).** The owner tried the dollhouse kitchen on a phone and is keeping it, so the game is being rebuilt as rooms you turn in your hands (`docs/design.md`, "The dollhouse"). Phases are numbered by version from here. The old phases 4 to 7 (baking, people and polish for the first-person house) are dropped; what still matters in them is folded in below.

| Phase | Prompt | Scope |
| --- | --- | --- |
| 1 to 5 ✅ | | First person: the kitchen, the first three minutes, the whole day in greybox, standing points. Retired in phase 9. |
| 6 ✅ | | The dollhouse kitchen, on trial. |
| 7 ✅ | *I'm keeping the dollhouse. Build the verandah.* | The verandah at dusk with Dad, loaded behind the kitchen. The story runs on from one room to the next. |
| 8 | **Do phase 8 and merge.** | **Night, and the ending.** The kitchen again at 9.30 pm (a second bake of the same model), the traveller's call, both endings, and your own front gate. That makes a complete short story: morning, dusk, night. **Then a human playtest** (three friends, silent, "explain it in two sentences"). |
| 9 | **Do phase 9 and merge.** | **It becomes the game.** Saving between rooms, the dollhouse at the plain address, first person and its tests removed, and `CLAUDE.md` and `docs/design.md` rewritten to match. Fixes from the playtest. |
| 10 | **Do phase 10 and merge.** | **Midday, if the playtest wants more.** The back yard, hall, lounge and bedroom, as many as earn their place: Dad's call, the marks (gutter, letter, tomatoes), the lamp and the shelf photo. |
| 11 | **Do phase 11 and merge.** | **Voice, sound and release.** Recorded lines with captions, CC0 ambience, a performance pass on a mid-range Android, an accessibility audit, credits, `1.0.0`. |

## Later (only if asked)

- A short "Otherwhere revisit" layer for players who finish twice.
- A second house or street.

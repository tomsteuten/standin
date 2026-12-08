# Next: the owner tries standing points on the phone, then graphics

*Handover written 8 December 2026, after v0.5.0 (standing points). Real-device feedback is the acceptance check.*

## Where things stand

- **v0.5.0 replaces tap-to-walk with standing points** (`src/places.ts`, `tapAt` and `tapPlace` in `src/main.ts`, trips in `src/player.ts`). Rooms are rectangles; each has two or three places to stand (`SPOTS`, each with a view framed for portrait); doorways (`EXITS`) carry a room-name button shown over the doorway while you can see it. A tap moves you only to: something that glints (as before, now facing it on arrival), a place to stand in this room (floor taps within 1.6 m of one), or through an open doorway (its name, or a tap whose ray passes through the opening). Everything else ripples in place.
- **Trips**: the ring (and the name, for things) shows for 0.25 s, then a 1.9 m/s glide that faces the way you're going and turns to the destination's view over the last 1.4 m. Any drag (or a look hook) during the trip turns that off and the view you chose is kept. Reduced motion: a cut after the ring.
- **Desktop** is unchanged (WASD, pointer lock), plus the doorway names, which take Tab and Enter. The stick setting stays as an alternative on phones; the doorway names work with it too.
- **The opening card shows the build** (`v0.5.0 · <commit>`), so the owner knows which build the phone has.
- The save is unchanged (v3): position and yaw are still saved; the room is worked out from the position.

## If the owner's phone check is good: graphics

The owner wants **graphics improvements next**. Standing points make that cheaper: each room only needs to look good from its two or three places (`SPOTS`), in portrait. Suggested order:

1. **Bake the house** in the kitchen's style (roadmap phase 4, part 2): hall, lounge, bedroom, laundry, yard, front, one atlas each, loaded behind the kitchen. Spend detail on what the spots frame; preview renders from the spots' positions and look points.
2. **People as simple figures** (phase 5) only if the playtest says the hat and silhouette don't read.
3. Then the owner's images (photos, calendar, posters), sound, and the friends' playtest.

## If it still feels wrong

Ask which of these it is before changing code: the glide (speed, turning), finding the doorways (names only show when the doorway is on screen), the places themselves (move a spot or its look point in `SPOTS`), or taps on things. Each is a small change in `src/places.ts` or `src/player.ts`.

## Things to know

- **Adding a room or a doorway**: add its rectangles to `ROOMS`, its places to `SPOTS`, and the doorway once to `DOORWAYS` (both directions are made from it). A walkable place still has to sit inside one of `AREAS` in `main.ts` (the walk grid that trips follow).
- **Doors**: a doorway with `doors` shows its name only while those doors are open (the hall door after the card; the front door and flyscreen at dusk).
- **Taps see through doors and people** for the doorway test (`addSurfaces` skips `DOOR_` and `ACTOR_`); closed doors still block things behind them (the `pick` wall test uses colliders).
- **The pitch limit** still means low things in narrow places need tall hit boxes (the hall table's do).

## Process

- Quiet reporter while iterating (`--reporter=line`), one spec at a time; the full suite once before merging. `npm run shots` writes `shots/sheet-*.png`: check those first.
- The cloud session can't dispatch workflows; merging to `main` deploys to Pages. There is no separate preview route.
- Files in `public/` keep their names, so Pages can serve an old GLB for up to 10 minutes after a deploy (see the v0.4 handover's process list, items 4 and 6, still open).

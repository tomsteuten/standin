# Asset prompts for the owner

Paste a prompt into ChatGPT (images) or ElevenLabs (voices), then drop the file into `assets/raw/` with the exact filename. The next session runs `npm run assets`, which turns it into WebP in `public/img/`. A file in `assets/raw/` replaces the Blender placeholder of the same name.

## Images

Shared style suffix for every in-world photo: *1990s Australian family snapshot, 35mm film print, warm faded colour, soft grain, slight vignette, no people's faces visible, no readable text, no logos.*

### `photo_gate_stayed.png` (portrait 4:5, 1024×1280)

> A snapshot of the front of a modest single-storey cream weatherboard house in Australian suburbia, a red corrugated-iron roof, a front verandah with white posts and a teal front door. A white picket fence runs across the foreground with a small gate in the middle, **shut**. On the verandah step sits **one packed red canvas duffel bag**, as if someone set it down and went back inside. Morning light, a bit of lawn, a concrete path from the gate to the step. No people. 1990s Australian family snapshot, 35mm film print, warm faded colour, soft grain, slight vignette, no readable text, no logos.

### `photo_gate_left.png` (portrait 4:5, 1024×1280)

Use the same chat, straight after the first, so it matches:

> The exact same photo, same house, same framing and light, but **the gate stands wide open** and **the verandah step is empty**: no bag. Nothing else changes.

## Voices

### Val (phase 2 lines; text and captions in the game for now)

Voice prompt (ElevenLabs voice design): *A warm Australian woman in her seventies, a neighbour calling over a side fence on a sunny morning. Cheerful, a little nosy, broad but gentle suburban Australian accent, unhurried, fond. Recorded outdoors at a slight distance.*

Save each line as `assets/raw/val_<n>.mp3` (the next session wires them up with captions):

1. `val_1` "Morning, Sparrow!"
2. `val_2` "Sparrow? I can see you in there, love."
3. `val_3` "Yoo-hoo! Over the fence!"
4. `val_4` "There you are! You look like you slept in a hedge."
5. `val_5` "Is your dad still coming for his tea tonight? What time's he due?"
6. `val_6` "The good plates! He'll be chuffed to bits."
7. `val_7` "He's been on about tonight all week. Don't let him near the washing-up."
8. `val_8` "Six, love. It's on your calendar. I watched you write it."
9. `val_9` "...You sound a bit far away this morning. Did you sleep?"
10. `val_10` "Is he! Six o'clock, you goose. You've had it circled for a fortnight."
11. `val_11` "You all right, Sparrow? You don't sound like yourself."
12. `val_12` "Right. Doctor's at twelve. And mind that gutter, it's full again."

Dad's lines arrive in phase 4.

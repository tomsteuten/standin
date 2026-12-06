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

None needed yet. Val's and Dad's lines arrive in phase 3 and phase 4.

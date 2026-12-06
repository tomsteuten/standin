// All player-facing wording lives here. Story source: docs/design.md.

export const TITLE = 'Stand-In';

export const OPENING = {
  kicker: 'Otherwhere Travel Co. · Stand-In Services',
  account: 'Account 0017',
  lines: [
    'You and they were the same person until you were seventeen.',
    'That morning you both stood at the front gate of No. 17 with a packed bag. They went back inside. You didn’t.',
    'Today they are on holiday. You have paid for one day in their life.',
    'Nobody needs to know you’re not them.',
  ],
  begin: 'Go in',
  resume: 'Carry on',
  restart: 'Start again',
};

export type InspectId = 'card' | 'photo' | 'photo_changed' | 'door';

export const INSPECT: Record<InspectId, { title: string; body: string[]; image?: string; alt?: string }> = {
  card: {
    title: 'A card on the table',
    body: [
      'OTHERWHERE TRAVEL CO. · STAND-IN SERVICES',
      'Welcome to No. 17. The traveller will ring tonight.',
      'Keep to their day. If anyone asks, you are them. You very nearly are.',
      'The house may settle while it gets used to you. This is normal.',
      'Further than you’d think.',
    ],
  },
  photo: {
    title: 'A photo on the fridge',
    body: ['The front gate of No. 17, shut. A packed bag sits on the verandah step, waiting for someone who went back inside.'],
    image: 'img/photo_gate_stayed.webp',
    alt: 'A faded photo of a cream weatherboard house behind a picket fence. The gate is shut. A red bag sits on the verandah step.',
  },
  photo_changed: {
    title: 'The photo on the fridge',
    body: ['The same photo. The gate is open now, and the bag is gone.'],
    image: 'img/photo_gate_left.webp',
    alt: 'The same faded photo. The gate stands open and the verandah step is empty.',
  },
  door: {
    title: 'The hall door',
    body: ['It won’t open. A note is taped at eye height:', '“Kitchen first, please. — O.T. Co.”'],
  },
};

export const LABELS: Record<string, string> = {
  card: 'Read the card',
  photo: 'Look at the photo',
  door: 'Try the hall door',
};

/** Shown once, when the player sees the photo has changed. */
export const NOTICE_PHOTO = 'The photo on the fridge has changed.';

export const END_OF_SLICE = {
  title: 'End of prototype 1',
  body: 'That’s the kitchen. The rest of the house, the neighbour and the day come in later prototypes.',
};

export const HINTS = {
  desktop: 'Click to look around · WASD or arrow keys to walk · E to look closely',
  touch: 'Drag on the left to walk · drag on the right to look · tap things to look closely',
};

export const UI = {
  close: 'Back',
  sound: 'Sound',
  motion: 'Reduce motion',
  settings: 'Settings',
  loading: 'Opening the house…',
  loadFailed: 'The house wouldn’t open. Please reload the page.',
  landscape: 'Turn your phone sideways for a wider view.',
};

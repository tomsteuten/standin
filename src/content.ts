// All player-facing wording lives here. Story source: docs/design.md.

export const TITLE = 'Stand-In';

export const OPENING = {
  kicker: 'Otherwhere Travel Co. · Stand-In Services',
  account: 'Account 0017',
  lines: [
    'You and they were the same person until you were seventeen.',
    'That morning you both stood at the front gate of No. 17 with a packed bag. They went back inside. You didn’t.',
    'Today they are on holiday. You have paid for one day in their life.',
    'Learn a few things about them before anyone needs you.',
    'Nobody needs to know you’re not them.',
  ],
  begin: 'Go in',
  resume: 'Carry on',
  restart: 'Start again',
};

export type InspectId = 'card' | 'photo' | 'photo_changed' | 'door' | 'mug' | 'calendar' | 'list';

/** Things that tell you about the traveller. Each adds a line to what you know (the goal on screen). */
export const FINDS = ['mug', 'calendar', 'list', 'photo'] as const;
export type FindId = (typeof FINDS)[number];

export interface Inspectable {
  title: string;
  body: string[];
  image?: string;
  alt?: string;
  /** What you now know about them (added to the list the first time). */
  note?: string;
  /** Show the body as a handwritten list. */
  hand?: boolean;
}

export const INSPECT: Record<InspectId, Inspectable> = {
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
    body: ['The front gate of No. 17, shut. A packed bag sits on the verandah, waiting for someone who went back inside.'],
    note: 'They kept a photo of the morning they stayed.',
    image: 'img/photo_gate_stayed.webp',
    alt: 'A faded photo of a cream weatherboard house behind a picket fence. The gate is shut. A red bag sits on the verandah.',
  },
  photo_changed: {
    title: 'The photo on the fridge',
    body: ['The same photo. The gate is open now, and the bag is gone.'],
    image: 'img/photo_gate_left.webp',
    alt: 'The same faded photo. The gate stands open and the verandah is empty.',
  },
  mug: {
    title: 'A mug by the kettle',
    body: ['Blue, chipped at the rim. Painted on the side in careful capitals:', 'SPARROW', 'Somebody made this for them.'],
    note: 'Someone calls them Sparrow.',
  },
  calendar: {
    title: 'The calendar',
    body: ['A gum-tree calendar from the hardware shop. Most of the month is empty.', 'Today is circled twice, in their handwriting:', '“Dad. 6. The good plates.”'],
    note: 'Dad’s coming at six tonight. The good plates.',
  },
  list: {
    title: 'A list on the fridge',
    body: ['milk', 'bread', 'cream (Dad)', 'STAMPS, for the letter!!', 'water Val’s tomatoes'],
    hand: true,
    note: 'Their handwriting is rounder than yours.',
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
  mug: 'Look at the mug',
  calendar: 'Read the calendar',
  list: 'Read the list',
  window: 'Talk to Val',
};

/** The goal on screen, and the list of what you know. */
export const GOAL = {
  label: 'About them',
  title: 'What you know about them',
  empty: 'Nothing yet. Look around.',
  all: 'That’s enough to get by. Probably.',
  noted: 'Noted',
};

/** Val, next door, over the side fence. Text and captions for now; voice later (docs/asset-prompts.md). */
export const VAL = {
  name: 'Val, next door',
  /** Called through the open window while she waits at the fence (a caption each). */
  calls: ['Morning, Sparrow!', 'Sparrow? I can see you in there, love.', 'Yoo-hoo! Over the fence!'],
  greet: ['There you are! You look like you slept in a hedge.', 'Is your dad still coming for his tea tonight? What time’s he due?'],
  choices: [
    { id: 'right', text: 'Six. I’m getting the good plates out.' },
    { id: 'wrong', text: 'Seven, I think?' },
    { id: 'blank', text: 'Is he?' },
  ],
  replies: {
    right: ['The good plates! He’ll be chuffed to bits.', 'He’s been on about tonight all week. Don’t let him near the washing-up.'],
    wrong: ['Six, love. It’s on your calendar. I watched you write it.', '…You sound a bit far away this morning. Did you sleep?'],
    blank: ['Is he! Six o’clock, you goose. You’ve had it circled for a fortnight.', 'You all right, Sparrow? You don’t sound like yourself.'],
  },
  leave: 'Right. Doctor’s at twelve. And mind that gutter, it’s full again.',
  bye: 'See you, Val',
} as const;
export type ValAnswer = (typeof VAL.choices)[number]['id'];

/** Shown once, when the player sees the photo has changed. */
export const NOTICE_PHOTO = 'The photo on the fridge has changed.';

export const END_OF_SLICE = {
  title: 'End of prototype 2',
  body: 'That’s the first few minutes of the morning. The rest of the house, and the rest of the day, come in the next prototypes.',
};

export const HINTS = {
  desktop: 'Click to look around · WASD or arrow keys to walk · click or E to look closely',
  touch: 'Tap where you want to go · drag to look around · tap things that glint',
  stick: 'Thumb down at the bottom left to walk · drag anywhere else to look · tap things that glint',
};

/** The canvas's accessible name, matching the device. */
export const CANVAS_LABEL = {
  desktop: 'The kitchen at No. 17. Walk with W A S D or the arrow keys; press E to look closely at things.',
  touch: 'The kitchen at No. 17. Tap the floor to walk there, drag to look around, and tap things to look closely.',
  stick: 'The kitchen at No. 17. Put a thumb down at the bottom left and push to walk or turn, drag anywhere else to look, and tap things to look closely.',
};

export const UI = {
  close: 'Back',
  sound: 'Sound',
  motion: 'Reduce motion',
  settings: 'Settings',
  loading: 'Opening the house…',
  loadFailed: 'The house wouldn’t open. Please reload the page.',
  landscape: 'Turn your phone sideways for a wider view.',
  level: 'Level the view',
  closer: 'A bit closer',
  walkBy: 'Walk by',
  walkTap: 'Tapping where to go',
  walkStick: 'A stick (bottom left)',
};

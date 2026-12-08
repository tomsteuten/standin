// All player-facing wording lives here. Story source: docs/design.md ("The script").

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

export type ThingId =
  | 'card' | 'door' | 'photo' | 'calendar' | 'mug' | 'list' | 'plates' | 'window' | 'phone' | 'letter' | 'frontdoor'
  | 'couch' | 'loungephoto' | 'lamp' | 'radio' | 'gutter' | 'tomatoes' | 'gate' | 'val' | 'dad' | 'owndoor';

/** The unseen changes: the house getting used to you (docs/design.md). */
export type ChangeId = 'photo' | 'mug' | 'list' | 'radio' | 'lamp' | 'loungephoto';

/** Things that tell you about the traveller in the first minutes. Each adds a line to what you know. */
export const FINDS = ['mug', 'calendar', 'list', 'photo'] as const;
export type FindId = (typeof FINDS)[number];

export interface Card {
  title: string;
  body: string[];
  image?: string;
  alt?: string;
  /** What you now know about them (a find: added to the list the first time). */
  note?: string;
  /** Show the body as handwriting: theirs, or (once the house has settled) yours. */
  hand?: 'theirs' | 'yours';
}

/** What you see when you look closely. Keys are a thing's id, or `<id>_<variant>`. */
export const CARDS: Record<string, Card> = {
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
  door: {
    title: 'The hall door',
    body: ['It won’t open. A note is taped at eye height:', '“The card on the table first, please. O.T. Co.”'],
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
    body: [
      'Blue, chipped at the rim. Painted on the side in careful capitals:',
      'SPARROW',
      'Underneath, in marker: “For the one who put the nest back. V.”',
    ],
    note: 'Someone calls them Sparrow.',
  },
  mug_changed: {
    title: 'The mug by the kettle',
    body: ['The same blue mug. The capitals say something else now:', 'POSSUM', 'Dad’s name for you, before the gate.'],
  },
  calendar: {
    title: 'The calendar',
    body: ['A gum-tree calendar from the hardware shop. Most of the month is empty.', 'Today is circled twice, in their handwriting:', '“Dad. 6. The good plates.”'],
    note: 'Dad’s coming at six tonight. The good plates.',
  },
  list: {
    title: 'A list on the fridge',
    body: ['milk', 'bread', 'cream (Dad)', 'STAMPS, for the letter!!', 'water Val’s tomatoes'],
    hand: 'theirs',
    note: 'Their handwriting is rounder than yours.',
  },
  list_changed: {
    title: 'The list on the fridge',
    body: ['milk', 'bread', 'cream (Dad)', 'STAMPS, for the letter!!', 'water Val’s tomatoes', 'ring Dad?'],
    hand: 'yours',
  },
  plates: {
    title: 'The top cupboard',
    body: ['The good plates, with the blue rim, stacked up the back behind the camping ones.'],
  },
  plates_done: {
    title: 'The good plates',
    body: ['You get the good plates down and set two places.'],
  },
  phone: {
    title: 'The phone',
    body: ['A beige phone with a curly cord. There’s a sticker on the handset: DAD, and a number.'],
  },
  letter: {
    title: 'A letter on the hall table',
    body: ['Sealed and stamped, addressed to Dad in the traveller’s handwriting. The stamp is a few years old.'],
  },
  letter_taken: {
    title: 'The letter',
    body: ['You put it in your pocket. You’ll give it to Dad tonight.'],
  },
  letter_read: {
    title: 'The letter, opened',
    body: [
      'Dad,',
      'I never said thanks for that night at the gate. You didn’t say anything. You just put the kettle on, and left the porch light on till I came in.',
      'I think about it more than you’d guess. Sunday?',
      'S.',
    ],
  },
  frontdoor: {
    title: 'The front door',
    body: ['Deadlocked. On the key hook, in the traveller’s handwriting: Front key: Dad. Use the back.'],
  },
  frontdoor_night: {
    title: 'The front door',
    body: ['Deadlocked again. Dad locked it on his way out.'],
  },
  couch: {
    title: 'The couch',
    body: ['Saggy in the middle, in the shape of someone who sits here every night.'],
  },
  loungephoto: {
    title: 'A photo on the shelf',
    body: ['The traveller and Dad on the verandah step, squinting into the sun, a cricket bat across their knees.'],
  },
  loungephoto_changed: {
    title: 'The photo on the shelf',
    body: ['The same step. Dad’s on his own now, waving at whoever’s holding the camera.'],
  },
  lamp: {
    title: 'The lamp by the bed',
    body: ['Off. The room was yours at seventeen: same window, same crack in the ceiling. The posters are theirs.'],
  },
  lamp_changed: {
    title: 'The lamp by the bed',
    body: ['The lamp is on. You didn’t turn it on.'],
  },
  radio: {
    title: 'The radio on the shelf',
    body: ['Talkback, turned low. A man is ringing in about his lemon tree.'],
  },
  radio_changed: {
    title: 'The radio on the shelf',
    body: ['It’s playing a song you wore out at sixteen. Nobody touched the dial.'],
  },
  gutter: {
    title: 'The gutter over the back door',
    body: ['Packed with leaves. The ladder’s already leaning there.'],
  },
  gutter_done: {
    title: 'The gutter',
    body: ['You clear the gutter. In the far corner there’s a sparrows’ nest, empty for now. You leave it where it is.'],
  },
  tomatoes: {
    title: 'Val’s tomatoes',
    body: ['Staked and drooping, just over the back fence. The hose reaches.'],
  },
  tomatoes_done: {
    title: 'Val’s tomatoes',
    body: ['You give them a long drink over the fence.'],
  },
  gate: {
    title: 'The front gate',
    body: ['Shut. The same gate as the photo on the fridge, a few coats of paint later.'],
  },
};

/** The buttons on a card that do something (marks, and the couch). */
export const ACTIONS = {
  plates: 'Get them down',
  gutter: 'Clear it',
  tomatoes: 'Water them',
  letterTake: 'Take it, for Dad tonight',
  letterOpen: 'Open it',
  couch: 'Sit down till six',
};

/** The name under the crosshair. Some change with the day (see LABELS_WHEN). */
export const LABELS: Record<ThingId, string> = {
  card: 'Read the card',
  door: 'Try the hall door',
  photo: 'Look at the photo',
  calendar: 'Read the calendar',
  mug: 'Look at the mug',
  list: 'Read the list',
  plates: 'Look in the cupboard',
  window: 'Talk to Val',
  phone: 'Look at the phone',
  letter: 'Look at the letter',
  frontdoor: 'Try the front door',
  couch: 'Look at the couch',
  loungephoto: 'Look at the photo',
  lamp: 'Look at the lamp',
  radio: 'Listen to the radio',
  gutter: 'Look at the gutter',
  tomatoes: 'Look at Val’s tomatoes',
  gate: 'Look at the gate',
  val: 'Talk to Val',
  dad: 'Sit with Dad',
  owndoor: 'Go in',
};
export const LABELS_WHEN = {
  phoneRinging: 'Answer the phone',
  doorKnock: 'Answer the door',
};

/** The fallback, in plain words, for someone who has stood looking at a change without seeing it. */
export const NOTICES: Record<ChangeId, string> = {
  photo: 'The photo on the fridge has changed.',
  mug: 'The name on the mug has changed.',
  list: 'The list on the fridge is in your handwriting now.',
  radio: 'The radio’s playing something else now.',
  lamp: 'The lamp’s on in the bedroom.',
  loungephoto: 'The photo on the shelf has changed.',
};

/** Captions for things you hear, and plain-words nudges. */
export const CAPTIONS = {
  hallDoorOpens: 'The hall door swings open.',
  phoneRings: 'The phone is ringing in the hall.',
  dadComing: 'Dad’s coming at six. Until then, the afternoon’s yours.',
  sitHint: 'You could sit on the couch till six.',
  knock: 'Someone’s knocking at the front door.',
  dadOnStep: 'Dad’s sitting on the verandah step.',
  ownGate: 'Your own front gate. A harder street than theirs.',
};

/** The goal on screen in the morning, and the list of what you know. */
export const GOAL = {
  label: 'About them',
  title: 'What you know about them',
  empty: 'Nothing yet. Look around.',
  all: 'That’s enough to get by. Probably.',
  noted: 'Noted',
};

// ------------------------------------------------------------------ people (text only for now: each line is its caption)

export type Who = 'Val' | 'Dad' | 'The traveller' | '';
export interface Choice { text: string; reply: string }
export interface Step { who: Who; say: string; choices?: Choice[] }
export type Talk = Step[];

/** Val, next door, over the back fence, within the first minute. She calls until you come to the window. */
export const VAL = {
  name: 'Val, next door',
  calls: ['Morning, Sparrow!', 'Sparrow? I can see you in there, love.', 'Yoo-hoo! Over the fence!'],
};

export const TALKS = {
  val: [
    { who: 'Val', say: 'There you are! You look like you slept in a hedge.' },
    {
      who: 'Val',
      say: 'Is your dad still coming for his tea tonight? What time’s he due?',
      choices: [
        { text: 'Six. I’m getting the good plates out.', reply: 'The good plates! He’ll be chuffed to bits. He’s been on about tonight all week.' },
        { text: 'Seven, I think?', reply: 'Six, love. It’s on your calendar. I watched you write it. …You sound a bit far away this morning. Did you sleep?' },
        { text: 'Is he?', reply: 'Is he! Six o’clock, you goose. You’ve had it circled for a fortnight. You all right, Sparrow? You don’t sound like yourself.' },
      ],
    },
    { who: 'Val', say: 'Right. I’m at the doctor’s at half eleven. Would you give my tomatoes a drink while I’m out? The hose reaches over the fence.' },
    { who: 'Val', say: 'And mind that gutter, it’s full again. Ta, Sparrow. You’re a good one.' },
  ],
  dadCall: [
    { who: 'Dad', say: 'Sparrow? It’s Dad. Can’t stay long, I’m at the club.' },
    {
      who: 'Dad',
      say: 'You remember what you promised?',
      choices: [
        { text: 'Dinner at six. The good plates.', reply: 'Good. I’ll bring the pudding. Don’t let me leave it in the car.' },
        { text: 'To ring you on Sunday.', reply: 'Ha. That too, probably. No, dinner, love. Six o’clock. And the good plates. I’m not eating off the camping ones again.' },
        { text: 'To fix your gate.', reply: 'My gate’s fine. Dinner, love. Six o’clock. And the good plates. I’m not eating off the camping ones again.' },
      ],
    },
    { who: 'Dad', say: 'Righto. See you at six.' },
  ],
  flyscreen: [
    { who: '', say: 'Dad’s on the other side of the flyscreen, dark against the low sun.' },
    {
      who: 'Dad',
      say: 'There you are. I’ve got my key. I just thought I’d knock. Felt like a knocking sort of night.',
      choices: [
        { text: 'Come in, Dad.', reply: 'In a minute. Come and sit out the front with me first. Look at that sky.' },
        { text: 'Let’s sit out the front first.', reply: 'Just what I was going to say. Look at that sky.' },
      ],
    },
  ],
  verandah: [
    { who: 'Dad', say: 'Funny. I came up the path and thought, that’s the gate. I hadn’t thought about that gate in years.' },
    {
      who: 'Dad',
      say: 'You remember what I said to you that night? At the gate?',
      choices: [
        { text: 'Nothing. You put the kettle on.', reply: 'That’s right. I didn’t say a thing.' },
        { text: 'Something about the porch light.', reply: 'Was it? Maybe it was.' },
        { text: 'I don’t remember.', reply: 'No. Nor do I, some days.' },
      ],
    },
    { who: '', say: 'He looks at you a moment too long. Then he looks back at the street.' },
  ],
  letter: [
    {
      who: '',
      say: 'The letter’s in your pocket.',
      choices: [
        { text: 'Give him the letter', reply: 'He turns it over, sees the handwriting, and puts it in his shirt pocket. “I’ll read it at home.”' },
        { text: 'Keep it', reply: 'You leave it in your pocket. Later you put it back on the hall table.' },
      ],
    },
  ],
  verandahEnd: [{ who: 'Dad', say: 'Come on, then. I’m starving.' }],
  traveller: [
    { who: 'The traveller', say: 'It’s me. Well. You know.' },
    {
      who: 'The traveller',
      say: 'I’m a bit sunburnt. It’s lovely here. How was today? Did Dad come?',
      choices: [
        { text: 'He came. We had dinner.', reply: 'Good. He likes Thursdays.' },
        { text: 'I think he knew.', reply: 'Course he did. He always knows. I bet he was kind about it.' },
      ],
    },
    { who: 'The traveller', say: 'Listen. Otherwhere have offered me an extension. A few more days, complimentary.' },
    {
      who: 'The traveller',
      say: 'Should I?',
      choices: [
        { text: 'Come home.', reply: 'Yeah. Yeah, I think so too. I’ll be home in the morning.' },
        { text: 'Stay as long as you like.', reply: 'Really? Oh, thank you. I’ll ring Dad on Sunday myself. Leave the porch light on for me?' },
      ],
    },
  ],
  morning: [
    { who: 'Dad', say: 'I knew at dinner, you know. You’ve got your old voice back. The one from before you went inside that day.' },
    { who: 'Dad', say: 'I’m not cross. I’m glad I got to hear it.' },
    { who: 'Dad', say: 'That’s the only difference, I reckon. One night at the gate, and a phone call nobody made.' },
    {
      who: 'Dad',
      say: 'Wherever you’re going back to, is your dad still around?',
      choices: [
        { text: 'Yes.', reply: 'Then ring him. He’ll want to hear that voice too.' },
        { text: 'I don’t know.', reply: 'Ring and find out. He’ll want to hear that voice too.' },
      ],
    },
  ],
} satisfies Record<string, Talk>;
export type TalkId = keyof typeof TALKS;

// ------------------------------------------------------------------ the day's cards

export interface Panel { kicker?: string; title: string; body: string[]; button?: string }

export const BEATS: Record<2 | 3 | 4, Panel> = {
  2: { kicker: 'Midday', title: '12.30 pm', body: ['Val’s car has gone. The sun’s straight overhead.'] },
  3: { kicker: 'Evening', title: '6.10 pm', body: ['The light’s gone gold. Someone’s knocking at the front door.'] },
  4: { kicker: 'Night', title: '9.30 pm', body: ['Dad’s gone home. The house is quiet.'] },
};

export const DINNER = {
  title: 'Dinner',
  plates: 'You eat off the good plates, the ones with the blue rim.',
  noPlates: 'You eat off the camping plates. He doesn’t say a word about it.',
  rest: [
    'He tells you about the bowls club, and you laugh in the right places.',
    'At nine he goes. At the gate he turns round.',
    '“Night, Possum.”',
    'Possum. Nobody’s called you that since you were seventeen.',
  ],
};

export const NOTE = {
  title: 'A note on the table',
  intro: 'You write them a note and leave it under the mug.',
  gutter: { done: 'The gutter’s clear. There’s a nest in the corner. I left it.', not: 'The gutter’s still full. Sorry.' },
  tomatoes: { done: 'Val’s tomatoes had a drink.', not: 'I forgot Val’s tomatoes.' },
  letter: {
    given: 'Dad has your letter. It’s in his shirt pocket.',
    read: 'I opened your letter to Dad. I’m sorry.',
    left: 'Your letter to Dad is still on the hall table.',
  },
  valWrong: 'Val thinks you’d forgotten Dad was coming.',
  dadWrong: 'Dad had to remind me about dinner.',
  signed: 'Thanks for the loan of your day.',
};

export const ENDINGS = {
  home: {
    morning: { title: 'Morning', body: ['The traveller’s taxi is due at nine. Dad’s on the verandah before eight, with two coffees.'] } as Panel,
    final: { kicker: 'Home', title: 'Home', body: ['You go in. The phone’s on the bench.', 'You ring your dad.'], button: 'Start again' } as Panel,
  },
  stay: {
    porch: { title: 'The porch light', body: ['You leave the porch light on for them, the way someone once left it on for you.'] } as Panel,
    sunday: {
      title: 'Next evening',
      body: [
        'Dad drops round with the pudding dish. He doesn’t come in. At the gate he says:',
        '“One night at a gate, and a phone call nobody made. That’s all it ever was.”',
        '“Whichever one of you is in there, ring me Sunday.”',
      ],
    } as Panel,
    final: {
      kicker: 'Otherwhere Travel Co.',
      title: 'Home',
      body: ['A return is always available.', 'They’ll be home soon. So will you.'],
      button: 'Start again',
    } as Panel,
  },
};

export const HINTS = {
  desktop: 'Click to look around · WASD or arrow keys to walk · click or E to look closely',
  touch: 'Drag to look around · tap things that glint to go to them · tap a room’s name to go through',
  stick: 'Thumb down at the bottom left to walk · drag anywhere else to look · tap things that glint',
};

/** The names on doorways: tap one to go through (standing points, v0.5). */
export const PLACES = {
  kitchen: 'Kitchen',
  hall: 'Hall',
  lounge: 'Lounge',
  bedroom: 'Bedroom',
  laundry: 'Laundry',
  yard: 'Back yard',
  front: 'Verandah',
} as const;
export const GO_TO = 'Go to the';

/** The canvas's accessible name, matching the device. */
export const CANVAS_LABEL = {
  desktop: 'No. 17. Walk with W A S D or the arrow keys; press E to look closely at things.',
  touch: 'No. 17. Drag to look around. Tap something that glints to go to it and look closely, a soft circle on the floor to step there, or a room’s name in a doorway to go through.',
  stick: 'No. 17. Put a thumb down at the bottom left and push to walk or turn, drag anywhere else to look, and tap things to look closely.',
};

export const UI = {
  close: 'Back',
  next: 'Next',
  carryOn: 'Carry on',
  sound: 'Sound',
  motion: 'Reduce motion',
  settings: 'Settings',
  loading: 'Opening the house…',
  loadFailed: 'The house wouldn’t open. Please reload the page.',
  landscape: 'Turn your phone sideways for a wider view.',
  level: 'Level the view',
  closer: 'A bit closer',
  walkBy: 'Walk by',
  walkTap: 'Tapping things and doorways',
  walkStick: 'A stick (bottom left)',
};

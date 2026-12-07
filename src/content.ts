// All player-facing wording lives here. Story source: docs/design.md ("The script").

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

export type ThingId =
  | 'card' | 'door' | 'photo' | 'calendar' | 'mug' | 'list' | 'plates' | 'phone' | 'letter' | 'frontdoor'
  | 'couch' | 'loungephoto' | 'lamp' | 'radio' | 'gutter' | 'tomatoes' | 'gate' | 'val' | 'dad' | 'owndoor';

export type ChangeId = 'photo' | 'mug' | 'list' | 'radio' | 'lamp' | 'loungephoto';

export interface Card { title: string; body: string[]; image?: string; alt?: string }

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
  calendar: {
    title: 'The calendar',
    body: [
      'A free calendar from the hardware shop. Today’s square, in the traveller’s handwriting:',
      'Val, doctor 11.30. Water her toms!',
      'Dad. 6. The good plates.',
    ],
  },
  mug: {
    title: 'A mug on the bench',
    body: ['Hand-painted, a bit wonky: SPARROW.', 'Underneath, in marker: “For the one who put the nest back. V.”'],
  },
  mug_changed: {
    title: 'The mug on the bench',
    body: ['It says POSSUM now: Dad’s name for you, before the gate.', 'Underneath, the same marker: “For the one who put the nest back. V.”'],
  },
  list: {
    title: 'The shopping list',
    body: ['Milk. Bread. Snags for Thursday. Tomato food (Val’s).', 'Small, slanting, careful handwriting: theirs.'],
  },
  list_changed: {
    title: 'The shopping list',
    body: ['The same list, in your handwriting now: big, upright, pressing too hard.', 'At the bottom, someone’s added: Ring Dad?'],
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
    body: ['Staked and drooping, just over the fence. The hose reaches.'],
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
  list: 'Read the shopping list',
  plates: 'Look in the cupboard',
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

/** Shown once, when the player first sees a change. */
export const NOTICES: Record<ChangeId, string> = {
  photo: 'The photo on the fridge has changed.',
  mug: 'The name on the mug has changed.',
  list: 'The shopping list is in your handwriting now.',
  radio: 'The radio’s playing something else now.',
  lamp: 'The lamp’s on in the bedroom.',
  loungephoto: 'The photo on the shelf has changed.',
};

/** Captions for things you hear, and plain-words nudges. */
export const CAPTIONS = {
  hallDoorOpens: 'The hall door swings open.',
  valCalls: '“Morning, Sparrow!” Val, next door, is calling over the side fence.',
  valWaiting: 'Val’s waiting at the side fence, out the back.',
  phoneRings: 'The phone is ringing in the hall.',
  dadComing: 'Dad’s coming at six. Until then, the afternoon’s yours.',
  sitHint: 'You could sit on the couch till six.',
  knock: 'Someone’s knocking at the front door.',
  dadOnStep: 'Dad’s sitting on the verandah step.',
  ownGate: 'Your own front gate. A harder street than theirs.',
};

// ------------------------------------------------------------------ people (text only for now: each line is its caption)

export type Who = 'Val' | 'Dad' | 'The traveller' | '';
export interface Choice { text: string; reply: string }
export interface Step { who: Who; say: string; choices?: Choice[] }
export type Talk = Step[];

export const TALKS = {
  val: [
    { who: 'Val', say: 'Morning, Sparrow! Don’t mind me, I’m only checking the beans.' },
    {
      who: 'Val',
      say: 'Here, settle something. Somebody at bowls asked how you got your name, and I went blank. Silly old thing. How did it go?',
      choices: [
        { text: 'I put the nest back.', reply: 'That’s it! Gutter full of leaves, and a nest right in the corner, and you put it back, leaves and all. Soft as butter, you.' },
        { text: 'I was always up with the birds.', reply: 'Ha! You never were. No, love, it was the nest. You put it back in the gutter, leaves and all. Fancy forgetting your own name.' },
        { text: 'I never stopped chirping.', reply: 'Well, that’s true enough. But no, it was the nest. You put it back in the gutter, leaves and all. Fancy forgetting your own name.' },
      ],
    },
    { who: 'Val', say: 'Speaking of gutters, yours is full again. And I’m at the doctor’s at half eleven. Would you give my tomatoes a drink? The hose reaches over.' },
    { who: 'Val', say: 'Ta, Sparrow. You’re a good one.' },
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
  valWrong: 'Val thinks you’ve forgotten how you got your name.',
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
  desktop: 'Click to look around · WASD or arrow keys to walk · R and F to look up and down · E to look closely',
  touch: 'Drag on the left to walk · drag on the right to look · tap things to look closely',
};

/** The scene's label for screen readers, matched to the device. */
export const SCENE_LABEL = {
  desktop: 'No. 17. Walk with W A S D or the arrow keys, look up and down with R and F, and press E to look closely at things.',
  touch: 'No. 17. Drag on the left to walk, drag on the right to look, and tap things to look closely.',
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
  narrator: '',
};

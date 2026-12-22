// All wording for the dollhouse (?dollhouse): the kitchen, then the verandah. Story source: docs/design.md ("The dollhouse").
import type { Panel, Step } from '../content';

export const CANVAS_LABEL =
  'A room at No. 17, as a dollhouse. Drag, or use the arrow keys, to turn it. Plus and minus zoom. Tab moves between the things in the room, Enter looks closer, Escape steps back.';

export const OPENING = {
  kicker: 'Otherwhere Travel Co. · Stand-In Services',
  account: 'Account 0017 · work in progress',
  lines: [
    'You and they were the same person until you were seventeen.',
    'One night you both stood at the front gate of No. 17 with a packed bag. They went back inside. You didn’t.',
    'Today they are on holiday. You have paid for one day in their life.',
    'Nobody needs to know you’re not them.',
  ],
  begin: 'Go in',
};

export const UI = {
  back: 'Back',
  howTouch: 'Drag to turn the room. Tap anything to look closer.',
  howMouse: 'Drag to turn the room. Click anything to look closer.',
  loadFailed: 'Something didn’t load. Refresh to try again.',
  roomFailed: 'That didn’t load. Try again',
};

// ------------------------------------------------------------------ morning: the kitchen
/** Things you zoom in on. `say` is read under the picture. */
export interface Look { label: string; title: string; say: string[] }
export const LOOKS: Record<string, Look> = {
  card: { label: 'The card', title: 'A card on the table', say: ['Keep to their day. If anyone asks, you are them.', 'You very nearly are.'] },
  mug: { label: 'The mug', title: 'A mug by the kettle', say: ['SPARROW, in careful capitals. Somebody painted it for them.', 'Nobody ever called you Sparrow.'] },
  calendar: { label: 'The calendar', title: 'The calendar', say: ['Today’s circled twice. “Dad. 6. The good plates!”', 'So he’s coming tonight. At six.'] },
  list: { label: 'The list', title: 'A list on the fridge', say: ['Stamps, for a letter. Cream, for Dad.', 'Their handwriting is rounder than yours.'] },
  photo: { label: 'The photo', title: 'A photo on the fridge', say: ['The front gate of No. 17, shut. A red bag waits on the verandah.', 'They kept a photo of the morning after they stayed.'] },
  photo_changed: { label: 'The photo', title: 'The photo on the fridge', say: ['The gate’s open now. The verandah’s empty.', 'So that’s where the bag came from.'] },
  photo_changed_first: { label: 'The photo', title: 'The photo on the fridge', say: ['The gate’s open now, and the red bag’s gone.', 'Gone where?'] },
  bag: { label: 'The red bag', title: 'A red bag by the hall door', say: ['Canvas, and packed. It wasn’t here a minute ago.', 'You carried one just like it, the night you left.'] },
};

/** Everything else answers with one line, where you tapped. */
export const LINES: Record<string, { label: string; say: string }> = {
  kettle: { label: 'The kettle', say: 'Still warm.' },
  stove: { label: 'The cooker', say: 'Cleaner than you’d keep it.' },
  toaster: { label: 'The toaster', say: 'Crumbs. It’s always two slices.' },
  sink: { label: 'The sink', say: 'One plate. One cup.' },
  lemons: { label: 'The lemons', say: 'Off somebody’s tree.' },
  cupboards: { label: 'The cupboards', say: 'Everything’s where you’d have put it.' },
  window: { label: 'The window', say: 'Next door’s tomatoes are doing well.' },
  table: { label: 'The table', say: 'You know this wobble.' },
  tea: { label: 'The tea', say: 'Milk, no sugar. Same as you.' },
  chair: { label: 'The chair', say: 'Pulled out, as if for you.' },
  plates: { label: 'The good plates', say: 'Blue rims. These are the good ones.' },
  radio: { label: 'The radio', say: 'Talkback, turned low.' },
  dresser: { label: 'The dresser', say: 'It used to be your nan’s.' },
  plant: { label: 'The rubber plant', say: 'Yours died years ago.' },
  apron: { label: 'The apron', say: 'It’d fit you.' },
  clock: { label: 'The clock', say: 'Twenty to eight.' },
  print: { label: 'The picture', say: 'You’d have picked that one too.' },
  door: { label: 'The hall door', say: 'Shut, for now.' },
  tomatoes: { label: 'The tomatoes', say: 'Val’s pride and joy.' },
  fence: { label: 'The fence', say: 'Val’s side starts here.' },
  fridge: { label: 'The fridge', say: 'It hums. There’s a photo on it, and a list.' },
};

export const VAL = {
  label: 'Val, next door',
  calls: [
    'Val, next door: “Morning, Sparrow!”',
    'Val, next door: “Yoo-hoo! Over the fence!”',
    'Val, next door: “I can see you in there, love.”',
  ],
};

const REPLY = {
  right: 'The good plates! He’ll be chuffed to bits. He’s been on about tonight all week.',
  seven: 'Six, love. It’s on your calendar. I watched you write it. You sound a bit far away this morning.',
  isHe: 'Is he! Six o’clock, you goose. You’ve had it circled for a fortnight. You don’t sound like yourself.',
};
export const HANG_ON = 2;
const BLUFF = { text: 'Seven, I think?', reply: REPLY.seven };
const BLANK = { text: 'Is he?', reply: REPLY.isHe };

/** Val's question. The right answer is only there once you've found it; until then you can bluff, or go and look. */
export function valAsks(knows: boolean, again: boolean): Step[] {
  const choices = knows
    ? [{ text: 'Six. I’m getting the good plates out.', reply: REPLY.right }, BLUFF, BLANK]
    : [BLUFF, BLANK, { text: 'Hang on. Let me check.', reply: 'You check, love. I’m not going anywhere. These tomatoes won’t tie themselves.' }];
  return [
    ...(again ? [] : [{ who: 'Val' as const, say: 'There you are! You look like you slept in a hedge.' }]),
    { who: 'Val', say: again ? 'Well? What time’s your dad due?' : 'Is your dad still coming for his tea tonight? What time’s he due?', choices },
  ];
}
export const VAL_BYE: Step[] = [{ who: 'Val', say: 'Right. I’ll let you get on. Ta, Sparrow. You’re a good one.' }];

/** The line at the top: what you're trying to find out. Tapping it takes you back to whoever asked. */
export const GOAL = {
  find: 'Val’s asking: what time is Dad coming?',
  tell: 'Dad’s coming at six. Tell Val.',
  bag: 'Where have you seen that bag before?',
};

/** Shown only if you're stuck, gentlest first. [seconds, words] */
export const HINTS = {
  find: [[28, 'It’ll be written down somewhere. Have you looked at every wall?'], [60, 'There’s a calendar on the wall behind you. Turn the room right round.']],
  spot: [[16, 'Something in this room wasn’t here before.'], [36, 'Look by the hall door.']],
  bag: [[22, 'There was a photo on the fridge.']],
} as const satisfies Record<string, readonly (readonly [number, string])[]>;

// ------------------------------------------------------------------ evening: the verandah
export const EVENING: Panel = {
  kicker: 'Evening',
  title: '6.10 pm',
  body: ['The light’s gone gold. Someone’s knocking at the front door.'],
  button: 'Answer the door',
};

export const V_LOOKS: Record<string, Look> = {
  letter: {
    label: 'The letter in the letterbox', title: 'A letter in the letterbox',
    say: ['For Dad, in their rounder handwriting. No stamp. It isn’t even stuck down.', '“I never said thanks for that night at the gate. You didn’t say anything. You just put the kettle on.”', 'Your night at the gate went differently.'],
  },
  gate: { label: 'The front gate', title: 'The front gate', say: ['Shut. It’s the gate in the photo, a few coats of paint later.', 'The last time you touched it, you were seventeen.'] },
  gate_open: { label: 'The front gate', title: 'The front gate', say: ['It was shut a minute ago. And there’s the red bag, packed.', 'That’s how it looked the night you left.'] },
};

export const V_LINES: Record<string, { label: string; say: string }> = {
  dad: { label: 'Dad', say: 'He’s watching the sky.' },
  door: { label: 'The flyscreen', say: 'Shut, to keep the mozzies out.' },
  number: { label: 'The number', say: 'Somebody’s kept it straight.' },
  porchlight: { label: 'The porch light', say: 'On already, and it isn’t dark yet.' },
  window: { label: 'The window', say: 'You left a lamp on. Or somebody did.' },
  seat: { label: 'The cane chair', say: 'It creaks before you’ve even sat down.' },
  boots: { label: 'The boots', say: 'Your size.' },
  bat: { label: 'The cricket bat', say: 'Taped at the handle. That’s his taping.' },
  geraniums: { label: 'The geraniums', say: 'They smell the way they always did.' },
  pudding: { label: 'The pudding', say: 'Golden syrup. He didn’t leave it in the car.' },
  step: { label: 'The step', say: 'Worn in the middle.' },
  handprint: { label: 'A handprint', say: 'A small one, from when the path was wet. That one’s yours as well.' },
  roses: { label: 'The roses', say: 'Somebody deadheads these.' },
  magpie: { label: 'A magpie', say: 'They never forget a face. This one’s having a good look at yours.' },
  letterbox: { label: 'The letterbox', say: 'The slot’s this side. Its little door’s round the back.' },
  fence: { label: 'The fence', say: 'One picket’s newer than the rest.' },
  phone: { label: 'The hall phone', say: 'It still has a cord.' },
};

export const DAD = {
  label: 'Dad',
  calls: [
    'Dad: “There you are. Come and sit out the front with me.”',
    'Dad: “Look at that sky.”',
    'Dad: “It’ll be gone in ten minutes, this light.”',
  ],
};

/** Dad's question, the same shape as Val's: the right answer is only there once you've read the letter. */
export function dadAsks(knows: boolean, again: boolean): Step[] {
  const last = knows
    ? { text: 'Nothing. You put the kettle on.', reply: 'That’s right. I didn’t say a thing.' }
    : { text: 'Give me a minute.', reply: 'You have a think, love. I’ll mind the sky.' };
  const choices = [
    { text: 'Something about the porch light?', reply: 'Was it? Maybe it was. I know I put the kettle on.' },
    { text: 'I don’t remember.', reply: 'No. Nor do I, some days. I know I put the kettle on.' },
    last,
  ];
  return [
    ...(again ? [] : [
      { who: 'Dad' as const, say: 'I’ve got my key. I just thought I’d knock. Felt like a knocking sort of night.' },
      { who: 'Dad' as const, say: 'Funny. I came up the path and thought, that’s the gate. I hadn’t thought about that gate in years.' },
    ]),
    { who: 'Dad', say: again ? 'Well? What did I say to you, that night at the gate?' : 'You remember what I said to you that night? At the gate?', choices },
  ];
}
export const DAD_AFTER: Step[] = [
  { who: '', say: 'He looks at you a moment too long. Then he looks back at the street.' },
  { who: 'Dad', say: 'Five more minutes of this, then I’m starving.' },
];
export const DAD_GATE: Step[] = [
  {
    who: 'Dad', say: 'Gate’s open.', choices: [
      { text: 'I’ll shut it.', reply: 'No, leave it, love. I always did.' },
      { text: 'It was shut a minute ago.', reply: 'Was it? Leave it, love. I always did.' },
    ],
  },
  { who: '', say: 'He says it like someone who waited up.' },
  { who: 'Dad', say: 'Come on, then. I’m starving.' },
];

export const V_GOAL = {
  find: 'Dad’s asking: what did he say that night at the gate?',
  tell: 'He didn’t say a thing. He put the kettle on. Tell Dad.',
  tea: 'Dad’s ready for his dinner.',
};
export const V_HINTS = {
  find: [[28, 'It might be written down somewhere. Have you turned it right round?'], [60, 'There’s something in the letterbox. Its little door faces the house.']],
  spot: [[16, 'Something out here wasn’t like that before.'], [36, 'Look at the front gate.']],
} as const satisfies Record<string, readonly (readonly [number, string])[]>;

export const DINNER: Panel = {
  title: 'Dinner',
  body: [
    'You eat off the good plates, the ones with the blue rim.',
    'He tells you about the bowls club, and you laugh in the right places.',
    'At nine he goes. At the gate he turns round.',
    '“Night, Possum.”',
    'Possum. Nobody’s called you that since you were seventeen.',
  ],
};

export const END: Panel = {
  kicker: 'That’s all there is so far',
  title: 'Somebody noticed',
  body: [
    'That’s the kitchen and the verandah. The rest of the day is still being built.',
    'Did you find the letter before the hint? Did you catch the gate? Did you want to see what happens when the phone rings?',
  ],
  button: 'Play again',
};

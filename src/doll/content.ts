// All wording for the dollhouse kitchen test (?dollhouse). Story source: docs/design.md ("The dollhouse test").
import type { Panel, Step } from '../content';

export const CANVAS_LABEL =
  'The kitchen at No. 17, as a dollhouse. Drag, or use the arrow keys, to turn it. Plus and minus zoom. Tab moves between the things in the room, Enter looks closer, Escape steps back.';

export const OPENING = {
  kicker: 'Otherwhere Travel Co. · Stand-In Services',
  account: 'Account 0017 · dollhouse test',
  lines: [
    'You and they were the same person until you were seventeen.',
    'That morning you both stood at the front gate of No. 17 with a packed bag. They went back inside. You didn’t.',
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
};

/** Things you zoom in on. `say` is read under the picture. */
export interface Look { label: string; title: string; say: string[] }
export const LOOKS: Record<string, Look> = {
  card: { label: 'The card', title: 'A card on the table', say: ['Keep to their day. If anyone asks, you are them.', 'You very nearly are.'] },
  mug: { label: 'The mug', title: 'A mug by the kettle', say: ['SPARROW, in careful capitals. Somebody painted it for them.', 'Nobody ever called you Sparrow.'] },
  calendar: { label: 'The calendar', title: 'The calendar', say: ['Today’s circled twice. “Dad. 6. The good plates!”', 'So he’s coming tonight. At six.'] },
  list: { label: 'The list', title: 'A list on the fridge', say: ['Stamps, for a letter. Cream, for Dad.', 'Their handwriting is rounder than yours.'] },
  photo: { label: 'The photo', title: 'A photo on the fridge', say: ['The front gate of No. 17, shut. A red bag waits on the verandah.', 'They kept a photo of the morning they stayed.'] },
  photo_changed: { label: 'The photo', title: 'The photo on the fridge', say: ['The gate’s open now. The verandah’s empty.', 'So that’s where the bag came from.'] },
  photo_changed_first: { label: 'The photo', title: 'The photo on the fridge', say: ['The gate’s open now, and the red bag’s gone.', 'Gone where?'] },
  bag: { label: 'The red bag', title: 'A red bag by the hall door', say: ['Canvas, and packed. It wasn’t here a minute ago.', 'You carried one just like it, the morning you left.'] },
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

export const END: Panel = {
  kicker: 'End of the test',
  title: 'The house is getting used to you',
  body: [
    'That’s the whole of the dollhouse kitchen.',
    'Was it easy to get around? Did you spot the bag before the hint? Did you want to see the next room?',
  ],
  button: 'Play again',
};

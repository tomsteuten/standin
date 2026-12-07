// Progress and settings, saved in localStorage. Nothing leaves the browser.
import { FINDS, type ChangeId, type FindId } from './content';
import type { WalkMode } from './player';

export const SAVE_VERSION = 3;
const KEY = 'standin.save.v3';
const OLD_KEYS = ['standin.save.v1', 'standin.save.v2'];
const SETTINGS_KEY = 'standin.settings.v1';

export const CHANGE_IDS: ChangeId[] = ['photo', 'mug', 'list', 'radio', 'lamp', 'loungephoto'];

/** Things that have happened. */
export const FLAGS = [
  'readCard', 'valCalled', 'valTalked', 'phoneRinging', 'dadCalled', 'platesOut', 'knocked', 'frontOpen',
  'dadOnStep', 'verandahDone',
] as const;
export type Flag = (typeof FLAGS)[number];

/** Which answer was picked in each conversation (-1: not yet). */
export const ANSWERS = ['val', 'dad', 'flyscreen', 'verandah', 'letter', 'day', 'stay', 'morning'] as const;
export type AnswerKey = (typeof ANSWERS)[number];

export const LETTER = ['sealed', 'taken', 'read', 'given', 'kept'] as const;
export type LetterState = (typeof LETTER)[number];
export const ENDINGS = ['none', 'home', 'stay'] as const;
export type Ending = (typeof ENDINGS)[number];

export type Beat = 1 | 2 | 3 | 4 | 5; // 5: the ending

export interface State {
  v: number;
  started: boolean;
  beat: Beat;
  /** The card that opens the beat has been closed (the beat's first events have happened). */
  beatShown: boolean;
  flags: Record<Flag, boolean>;
  /** Things about the traveller looked at closely in the morning, in the order found. */
  finds: FindId[];
  /** Unseen changes: looked at once before, changed while out of sight, noticed afterwards. */
  seen: Record<ChangeId, boolean>;
  changed: Record<ChangeId, boolean>;
  noticed: Record<ChangeId, boolean>;
  answers: Record<AnswerKey, number>;
  /** Marks: the three optional jobs. */
  gutter: boolean;
  tomatoes: boolean;
  letter: LetterState;
  ending: Ending;
  /** 0: the ending's cards; 1: your own front gate; 2: the final card. */
  endStep: number;
  pos: [number, number];
  yaw: number;
}

export interface Settings {
  sound: boolean;
  reducedMotion: boolean;
  /** On a touch screen: tap where you want to go, or a floating stick. */
  walk: WalkMode;
}

const record = <K extends string, V>(keys: readonly K[], v: V) => Object.fromEntries(keys.map((k) => [k, v])) as Record<K, V>;

export function fresh(): State {
  return {
    v: SAVE_VERSION,
    started: false,
    beat: 1,
    beatShown: true,
    flags: record(FLAGS, false),
    finds: [],
    seen: record(CHANGE_IDS, false),
    changed: record(CHANGE_IDS, false),
    noticed: record(CHANGE_IDS, false),
    answers: record(ANSWERS, -1),
    gutter: false,
    tomatoes: false,
    letter: 'sealed',
    ending: 'none',
    endStep: 0,
    pos: [0, 0],
    yaw: 0,
  };
}

/** A fresh day opened at the start of beat n, as if the earlier beats went the expected way (?beat=N). */
export function atBeat(n: number): State {
  const s = fresh();
  if (n < 2 || n > 4) return s;
  s.beat = n as Beat;
  s.beatShown = false;
  const set = (...f: Flag[]) => f.forEach((k) => (s.flags[k] = true));
  set('readCard', 'valCalled', 'valTalked');
  s.finds = [...FINDS];
  s.answers.val = 0;
  for (const c of ['photo', 'mug'] as ChangeId[]) s.seen[c] = s.changed[c] = s.noticed[c] = true;
  if (n >= 3) {
    set('dadCalled');
    s.answers.dad = 0;
  }
  if (n >= 4) {
    set('knocked', 'verandahDone');
    s.answers.flyscreen = 0;
    s.answers.verandah = 0;
  }
  return s;
}

const bool = (x: unknown): x is boolean => typeof x === 'boolean';
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const boolRecord = (x: unknown, keys: readonly string[]) =>
  obj(x) && Object.keys(x).length === keys.length && keys.every((k) => bool(x[k]));

/** Every field checked: anything unexpected starts a fresh day rather than a broken one. */
export function valid(s: unknown): s is State {
  if (!obj(s)) return false;
  const a = s.answers;
  const f = s.finds;
  return (
    s.v === SAVE_VERSION && bool(s.started) && [1, 2, 3, 4, 5].includes(s.beat as number) && bool(s.beatShown) &&
    boolRecord(s.flags, FLAGS) &&
    Array.isArray(f) && f.length <= FINDS.length && f.every((x) => (FINDS as readonly unknown[]).includes(x)) && new Set(f).size === f.length &&
    boolRecord(s.seen, CHANGE_IDS) && boolRecord(s.changed, CHANGE_IDS) && boolRecord(s.noticed, CHANGE_IDS) &&
    obj(a) && Object.keys(a).length === ANSWERS.length &&
    ANSWERS.every((k) => Number.isInteger(a[k]) && (a[k] as number) >= -1 && (a[k] as number) <= 2) &&
    bool(s.gutter) && bool(s.tomatoes) && (LETTER as readonly unknown[]).includes(s.letter) &&
    (ENDINGS as readonly unknown[]).includes(s.ending) && [0, 1, 2].includes(s.endStep as number) &&
    Array.isArray(s.pos) && s.pos.length === 2 && num(s.pos[0]) && num(s.pos[1]) && num(s.yaw)
  );
}

export function restore(): State {
  try {
    for (const k of OLD_KEYS) localStorage.removeItem(k); // old formats: start fresh
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (valid(s)) return s;
  } catch { /* fall through */ }
  return fresh();
}

export function save(s: State): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: play on without saving */ }
}

export function clearSave(): void {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

export function loadSettings(): Settings {
  const prefersReduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null');
    if (s && bool(s.sound) && bool(s.reducedMotion)) return { sound: s.sound, reducedMotion: s.reducedMotion, walk: s.walk === 'stick' ? 'stick' : 'tap' };
  } catch { /* ignore */ }
  return { sound: true, reducedMotion: prefersReduced, walk: 'tap' };
}

export function saveSettings(s: Settings): void {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

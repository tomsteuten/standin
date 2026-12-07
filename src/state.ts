// Progress and settings, saved in localStorage. Nothing leaves the browser.
import { FINDS, VAL, type FindId, type ValAnswer } from './content';
import type { WalkMode } from './player';

export const SAVE_VERSION = 2;
const KEY = 'standin.save.v2';
const SETTINGS_KEY = 'standin.settings.v1';

export interface State {
  v: number;
  started: boolean;
  readCard: boolean;
  /** The player has looked closely at the photo (the change waits for this). */
  sawPhoto: boolean;
  /** The photo has changed (it happened while the player wasn't looking). */
  photoChanged: boolean;
  /** The player has noticed the change. */
  noticedPhoto: boolean;
  /** Things about the traveller the player has looked at closely, in the order found. */
  finds: FindId[];
  /** How the player answered Val over the fence (null: not yet). */
  valAnswer: ValAnswer | null;
  pos: [number, number];
  yaw: number;
}

export interface Settings {
  sound: boolean;
  reducedMotion: boolean;
  /** On a touch screen: tap where you want to go, or a floating stick. */
  walk: WalkMode;
}

export function fresh(): State {
  return { v: SAVE_VERSION, started: false, readCard: false, sawPhoto: false, photoChanged: false, noticedPhoto: false, finds: [], valAnswer: null, pos: [0, 0], yaw: 0 };
}

const bool = (x: unknown): x is boolean => typeof x === 'boolean';
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

export function restore(): State {
  try {
    localStorage.removeItem('standin.save.v1'); // old format: start fresh
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (
      s && s.v === SAVE_VERSION && bool(s.started) && bool(s.readCard) && bool(s.sawPhoto) &&
      bool(s.photoChanged) && bool(s.noticedPhoto) && Array.isArray(s.pos) && s.pos.length === 2 &&
      num(s.pos[0]) && num(s.pos[1]) && num(s.yaw) &&
      Array.isArray(s.finds) && s.finds.length <= FINDS.length &&
      s.finds.every((f: unknown) => (FINDS as readonly unknown[]).includes(f)) && new Set(s.finds).size === s.finds.length &&
      (s.valAnswer === null || VAL.choices.some((c) => c.id === s.valAnswer))
    ) return s as State;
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

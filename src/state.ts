// Progress and settings, saved in localStorage. Nothing leaves the browser.

export const SAVE_VERSION = 1;
const KEY = 'standin.save.v1';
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
  pos: [number, number];
  yaw: number;
}

export interface Settings {
  sound: boolean;
  reducedMotion: boolean;
}

export function fresh(): State {
  return { v: SAVE_VERSION, started: false, readCard: false, sawPhoto: false, photoChanged: false, noticedPhoto: false, pos: [0, 0], yaw: 0 };
}

const bool = (x: unknown): x is boolean => typeof x === 'boolean';
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

export function restore(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (
      s && s.v === SAVE_VERSION && bool(s.started) && bool(s.readCard) && bool(s.sawPhoto) &&
      bool(s.photoChanged) && bool(s.noticedPhoto) && Array.isArray(s.pos) && s.pos.length === 2 &&
      num(s.pos[0]) && num(s.pos[1]) && num(s.yaw)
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
    if (s && bool(s.sound) && bool(s.reducedMotion)) return s;
  } catch { /* ignore */ }
  return { sound: true, reducedMotion: prefersReduced };
}

export function saveSettings(s: Settings): void {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

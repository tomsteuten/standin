// The dollhouse's rooms: what each one loads, how it's lit, and where the camera goes. The story is in main.ts.
import { DAD, LINES, LOOKS, V_LINES, V_LOOKS, VAL, type Look } from './content';
import type { Glint, Planes } from './room';

/** Look at (x, y, z) from this side and steepness, near enough that w x h metres fill the screen. */
export interface Shot { x: number; y: number; z: number; yaw: number; pitch: number; w: number; h: number; fov?: number }

export interface Place {
  id: 'kitchen' | 'verandah';
  /** In public/models/. */
  file: string;
  /** Paper the game prints on: [PIC name, file in public/img/]. */
  prints: [string, string][];
  planes: Planes;
  glint: Glint;
  /** The backdrop, top to bottom: [how far down, colour]. */
  sky: [number, string][];
  /** The soft shadow it all sits on: width, depth, and where its middle is. */
  shadow: { w: number; d: number; z: number };
  /** Where the bag's own shadow goes, and its angle (degrees). */
  bag: { x: number; z: number; turn: number };
  /** The whole room, on a tall screen and on a wide one. */
  home: { tall: Shot; wide: Shot };
  /** Story things you look at closely. The middle of the picture is the thing itself. */
  close: Record<string, Omit<Shot, 'x' | 'y' | 'z'>>;
  looks: Record<string, Look>;
  lines: Record<string, { label: string; say: string }>;
  /** Whoever you talk to here, at eye level. */
  person: { id: string; label: string; calls: string[]; shot: Shot; lift: number };
}

export const KITCHEN: Place = {
  id: 'kitchen',
  file: 'doll_kitchen',
  prints: [['calendar', 'doll_calendar'], ['list', 'doll_list'], ['card', 'doll_card'], ['mug', 'doll_mug'], ['photo', 'doll_photo_stayed'], ['photo_left', 'doll_photo_left']],
  planes: { n: ['z', -1.8, -1], s: ['z', 1.8, 1], e: ['x', 2.1, 1], w: ['x', -2.1, -1], y: ['z', -4.6, -1] },
  glint: { from: [[0.25, 0.75, -1], [-0.5, 1, 0.7]], color: [1, 0.97, 0.9] },
  sky: [[0, '#bcd9de'], [0.45, '#e6e6d6'], [1, '#f3dfbf']],
  shadow: { w: 7.6, d: 10.6, z: -1.7 },
  bag: { x: -1.62, z: 0.88, turn: -62 },
  home: {
    // On a tall screen the corners run off the sides a little, so the things in the room stay big enough to tap.
    tall: { x: -0.18, y: 0.85, z: -0.55, yaw: 0.41, pitch: 39, w: 4.85, h: 5.9 },
    wide: { x: 0, y: 0.85, z: -0.7, yaw: 0.41, pitch: 33, w: 7.4, h: 5.9 },
  },
  close: {
    card: { yaw: 0, pitch: 62, w: 0.36, h: 0.4 },
    mug: { yaw: 0.05, pitch: 16, w: 0.34, h: 0.4 },
    calendar: { yaw: Math.PI, pitch: 5, w: 0.62, h: 1.35 },
    list: { yaw: 0, pitch: 6, w: 0.34, h: 0.68 },
    photo: { yaw: 0, pitch: 5, w: 0.36, h: 0.66 },
    bag: { yaw: 0.36, pitch: 24, w: 0.95, h: 1.2 },
  },
  looks: LOOKS,
  lines: LINES,
  // Standing at the sink, with Val across the fence.
  person: { id: 'val', label: VAL.label, calls: VAL.calls, shot: { x: 0.2, y: 1.36, z: -4.0, yaw: 0, pitch: 2, w: 1.15, h: 1.9, fov: 30 }, lift: 0.14 },
};

export const VERANDAH: Place = {
  id: 'verandah',
  file: 'doll_verandah',
  prints: [['letter', 'doll_letter']],
  planes: { n: ['z', -1.5, -1] },
  glint: { from: [[-0.86, 0.36, 0.42], [-0.4, 1, 0.3]], color: [1, 0.84, 0.62] },
  sky: [[0, '#77799f'], [0.4, '#c79a9a'], [0.72, '#eeb184'], [1, '#f3cf9b']],
  shadow: { w: 7.4, d: 8.8, z: 0.58 },
  bag: { x: 0.16, z: 2.32, turn: -70 },
  home: {
    tall: { x: -0.12, y: 0.85, z: 0.7, yaw: -0.36, pitch: 34, w: 4.85, h: 5.6 },
    wide: { x: 0, y: 0.85, z: 0.75, yaw: -0.36, pitch: 29, w: 7.4, h: 5.7 },
  },
  close: {
    letter: { yaw: Math.PI, pitch: 13, w: 0.52, h: 0.8 },
    gate: { yaw: -0.16, pitch: 20, w: 1.5, h: 1.9 },
    gate_open: { yaw: -0.1, pitch: 27, w: 1.4, h: 1.9 },
  },
  looks: V_LOOKS,
  lines: V_LINES,
  // On the path in front of him, with the gate behind you.
  person: { id: 'dad', label: DAD.label, calls: DAD.calls, shot: { x: -0.3, y: 0.95, z: 0.05, yaw: 0.3, pitch: 5, w: 1.0, h: 1.75, fov: 44 }, lift: 0.14 },
};

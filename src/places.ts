// Standing points (v0.5): the rooms of No. 17, a few places to stand in each, and the doorways between them.
// three.js coordinates: x east, z south (Blender Y north is -z). See docs/house.md.
import { PLACES } from './content';

export type RoomId = keyof typeof PLACES | 'own';

interface Rect { x0: number; x1: number; z0: number; z1: number }

/** The rooms, as one or more rectangles each (the first that contains a point wins). */
const ROOMS: [RoomId, Rect[]][] = [
  ['kitchen', [{ x0: -2.12, x1: 2.1, z0: -1.8, z1: 1.8 }]],
  ['hall', [{ x0: -3.53, x1: -2.12, z0: -1.8, z1: 5.32 }]],
  ['laundry', [{ x0: -5.6, x1: -2.12, z0: -4.3, z1: -1.8 }]],
  ['lounge', [{ x0: -7.45, x1: -3.53, z0: 1.46, z1: 5.32 }]],
  ['bedroom', [{ x0: -7.45, x1: -3.53, z0: -1.8, z1: 1.46 }]],
  ['yard', [
    { x0: -2.12, x1: 8.2, z0: -6.6, z1: -1.85 }, // behind the kitchen, to Val's fence (and her side of it)
    { x0: 2.1, x1: 8.2, z0: -1.85, z1: 2.0 }, // the side yard and the Hills hoist
    { x0: -7.7, x1: -2.12, z0: -6.6, z1: -4.3 }, // behind the laundry
    { x0: -7.7, x1: -5.6, z0: -4.3, z1: -1.85 },
  ]],
  ['front', [{ x0: -7.7, x1: 2.3, z0: 5.32, z1: 10.2 }, { x0: -2.12, x1: 2.3, z0: 1.85, z1: 5.32 }]],
  ['own', [{ x0: 190, x1: 210, z0: -6, z1: 9 }]],
];

export function roomAt(x: number, z: number): RoomId | null {
  for (const [id, rects] of ROOMS) if (rects.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)) return id;
  return null;
}

export interface Spot {
  id: string;
  room: RoomId;
  x: number;
  z: number;
  /** The point the view is framed on when you arrive (y is height). */
  look: [number, number, number];
}

/** Two or three places to stand in each room, each framed for a portrait phone. */
export const SPOTS: Spot[] = [
  { id: 'kitchen', room: 'kitchen', x: 0.9, z: 1.2, look: [-0.4, 1.45, -1.8] }, // where the day starts
  { id: 'kitchen-door', room: 'kitchen', x: -1.3, z: 0.8, look: [1.6, 1.35, -0.3] },
  { id: 'kitchen-window', room: 'kitchen', x: 0.2, z: -0.75, look: [0.2, 1.45, -1.9] },
  { id: 'hall-n', room: 'hall', x: -2.85, z: 0.1, look: [-2.86, 1.3, 5.3] },
  { id: 'hall-s', room: 'hall', x: -2.95, z: 3.0, look: [-2.86, 1.2, 5.3] },
  { id: 'lounge', room: 'lounge', x: -4.4, z: 3.4, look: [-7.27, 1.2, 3.4] },
  { id: 'lounge-couch', room: 'lounge', x: -5.6, z: 3.0, look: [-3.0, 1.35, 3.0] },
  { id: 'bedroom', room: 'bedroom', x: -4.3, z: -0.9, look: [-7.17, 0.9, -1.61] },
  { id: 'laundry', room: 'laundry', x: -3.2, z: -2.7, look: [-3.5, 1.45, -4.2] },
  { id: 'yard-step', room: 'yard', x: -1.5, z: -3.1, look: [0.6, 1.3, -5.6] }, // towards Val's fence, the gutter just to the left
  { id: 'yard-fence', room: 'yard', x: 0.3, z: -4.2, look: [0.0, 1.2, -6.0] },
  { id: 'yard-tomatoes', room: 'yard', x: 5.9, z: -3.7, look: [6.6, 1.2, -5.4] },
  { id: 'verandah', room: 'front', x: -3.3, z: 6.2, look: [-4.2, 1.0, 8.6] },
  { id: 'gate', room: 'front', x: -2.8, z: 9.0, look: [-2.8, 0.7, 10.05] },
  { id: 'own-path', room: 'own', x: 200, z: 0.6, look: [200, 1.3, -3] },
];
export const spot = (id: string) => SPOTS.find((s) => s.id === id)!;

export interface Exit {
  from: RoomId;
  to: RoomId;
  /** The standing point you arrive at. */
  arrive: string;
  /** The doorway's middle on the floor, and which way it runs: 'x' means the opening is a line along z at this x. */
  x: number;
  z: number;
  plane: 'x' | 'z';
  /** Half the opening's width, and its height. */
  half: number;
  top: number;
  /** Which doors must be open (by world door id). */
  doors?: string[];
}

const DOORWAYS: { a: RoomId; b: RoomId; arriveA: string; arriveB: string; x: number; z: number; plane: 'x' | 'z'; half: number; top?: number; doors?: string[] }[] = [
  { a: 'kitchen', b: 'hall', arriveA: 'kitchen-door', arriveB: 'hall-n', x: -2.15, z: 0.825, plane: 'x', half: 0.42, doors: ['hall'] },
  { a: 'hall', b: 'lounge', arriveA: 'hall-s', arriveB: 'lounge', x: -3.56, z: 2.6, plane: 'x', half: 0.5 },
  { a: 'hall', b: 'bedroom', arriveA: 'hall-n', arriveB: 'bedroom', x: -3.56, z: -0.9, plane: 'x', half: 0.4 },
  { a: 'hall', b: 'laundry', arriveA: 'hall-n', arriveB: 'laundry', x: -2.86, z: -1.8, plane: 'z', half: 0.64, top: 2.4 },
  { a: 'laundry', b: 'yard', arriveA: 'laundry', arriveB: 'yard-step', x: -2.16, z: -3.1, plane: 'x', half: 0.4 },
  { a: 'hall', b: 'front', arriveA: 'hall-s', arriveB: 'verandah', x: -2.86, z: 5.3, plane: 'z', half: 0.44, doors: ['front', 'fly'] },
];

/** Every doorway, once from each side. */
export const EXITS: Exit[] = DOORWAYS.flatMap((d) => {
  const base = { x: d.x, z: d.z, plane: d.plane, half: d.half, top: d.top ?? 2.05, doors: d.doors };
  return [
    { ...base, from: d.a, to: d.b, arrive: d.arriveB },
    { ...base, from: d.b, to: d.a, arrive: d.arriveA },
  ];
});

/** Where a ray (origin o, unit direction d) crosses a doorway's opening, as a distance along it; null if it misses. */
export function throughDoorway(e: Exit, o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }): number | null {
  const [oa, da] = e.plane === 'x' ? [o.x, d.x] : [o.z, d.z];
  const at = e.plane === 'x' ? e.x : e.z;
  if (Math.abs(da) < 1e-6) return null;
  const t = (at - oa) / da;
  if (t <= 0) return null;
  const across = e.plane === 'x' ? o.z + d.z * t - e.z : o.x + d.x * t - e.x;
  const y = o.y + d.y * t;
  return Math.abs(across) <= e.half && y >= 0 && y <= e.top ? t : null;
}

// Paths for tap to walk: a grid over the floor plan, built from the COL_ boxes, and Dijkstra over it.
// A house is small, so the whole grid is flooded from where you stand on every tap (a few ms).
import * as THREE from 'three';

const CELL = 0.1; // metres
const CLEAR = 0.3; // the player's radius (0.25) plus a little room, so paths don't scrape furniture
const EYE = 1.6;

export interface Area { x0: number; z0: number; x1: number; z1: number }

/** A box that blocks walking (the same height test as the player's collisions). */
const blocks = (b: THREE.Box3) => !(b.min.y > EYE || b.max.y < 0.15);

export class Nav {
  private grids: Grid[] = [];

  /** Build one grid per area (the house, and any far-off scene), from the boxes inside it. */
  build(colliders: THREE.Box3[], areas: Area[]): void {
    this.grids = areas.map((a) => new Grid(a, colliders.filter(blocks)));
  }

  private gridAt(x: number, z: number): Grid | null {
    return this.grids.find((g) => g.contains(x, z)) ?? null;
  }

  /** Every place you can reach from here, with the cost of getting there (for picking where to stand). */
  flood(x: number, z: number): Flood | null {
    const g = this.gridAt(x, z);
    return g ? g.flood(x, z) : null;
  }

  /** Is this point clear of furniture and walls (with the player's room to spare)? */
  walkable(x: number, z: number): boolean {
    const g = this.gridAt(x, z);
    return !!g && g.free(g.index(x, z));
  }
}

export class Flood {
  constructor(private g: Grid, private dist: Float64Array, private prev: Int32Array, private sx: number, private sz: number) {}

  /** The reachable cell nearest to a point, within `within` metres of it (or null). */
  nearest(x: number, z: number, within = 1.5): number {
    const g = this.g;
    const c = g.cellOf(x, z);
    const r = Math.ceil(within / CELL);
    let best = -1;
    let bestD = Infinity;
    for (let j = c[1] - r; j <= c[1] + r; j++) {
      for (let i = c[0] - r; i <= c[0] + r; i++) {
        if (i < 0 || j < 0 || i >= g.w || j >= g.h) continue;
        const k = j * g.w + i;
        if (!Number.isFinite(this.dist[k])) continue;
        const [cx, cz] = g.centre(k);
        const d = Math.hypot(cx - x, cz - z);
        if (d <= within && d < bestD) { bestD = d; best = k; }
      }
    }
    return best;
  }

  /** The cheapest reachable cell whose centre passes `ok` (search limited to `within` metres of a point). */
  best(x: number, z: number, within: number, ok: (cx: number, cz: number) => boolean): number {
    const g = this.g;
    const c = g.cellOf(x, z);
    const r = Math.ceil(within / CELL);
    let best = -1;
    let bestCost = Infinity;
    for (let j = c[1] - r; j <= c[1] + r; j++) {
      for (let i = c[0] - r; i <= c[0] + r; i++) {
        if (i < 0 || j < 0 || i >= g.w || j >= g.h) continue;
        const k = j * g.w + i;
        const d = this.dist[k];
        if (!Number.isFinite(d) || d >= bestCost) continue;
        const [cx, cz] = g.centre(k);
        if (Math.hypot(cx - x, cz - z) > within || !ok(cx, cz)) continue;
        bestCost = d;
        best = k;
      }
    }
    return best;
  }

  cost(k: number): number {
    return this.dist[k] * CELL;
  }

  /** The path to a cell, as a few straight legs (from where you stand, not including it). */
  path(k: number): THREE.Vector2[] {
    const g = this.g;
    const cells: number[] = [];
    for (let c = k; c !== -1; c = this.prev[c]) cells.push(c);
    cells.reverse();
    const pts = cells.map((c) => new THREE.Vector2(...g.centre(c)));
    pts[0] = new THREE.Vector2(this.sx, this.sz);
    // String-pulling: from each point, jump to the furthest point you can walk to in a straight line.
    const out: THREE.Vector2[] = [];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !g.clearLine(pts[i], pts[j])) j--;
      out.push(pts[j]);
      i = j;
    }
    return out;
  }
}

class Grid {
  readonly w: number;
  readonly h: number;
  private open: Uint8Array;

  constructor(private a: Area, boxes: THREE.Box3[]) {
    this.w = Math.ceil((a.x1 - a.x0) / CELL);
    this.h = Math.ceil((a.z1 - a.z0) / CELL);
    this.open = new Uint8Array(this.w * this.h).fill(1);
    for (const b of boxes) {
      if (b.max.x < a.x0 - CLEAR || b.min.x > a.x1 + CLEAR || b.max.z < a.z0 - CLEAR || b.min.z > a.z1 + CLEAR) continue;
      // Mark every cell whose centre is within CLEAR of the box (a rounded rectangle).
      const [i0, j0] = this.cellOf(b.min.x - CLEAR, b.min.z - CLEAR);
      const [i1, j1] = this.cellOf(b.max.x + CLEAR, b.max.z + CLEAR);
      for (let j = Math.max(0, j0); j <= Math.min(this.h - 1, j1); j++) {
        for (let i = Math.max(0, i0); i <= Math.min(this.w - 1, i1); i++) {
          const [x, z] = this.centre(j * this.w + i);
          const dx = x - THREE.MathUtils.clamp(x, b.min.x, b.max.x);
          const dz = z - THREE.MathUtils.clamp(z, b.min.z, b.max.z);
          if (dx * dx + dz * dz < CLEAR * CLEAR) this.open[j * this.w + i] = 0;
        }
      }
    }
  }

  contains(x: number, z: number): boolean {
    const a = this.a;
    return x >= a.x0 && x < a.x1 && z >= a.z0 && z < a.z1;
  }

  cellOf(x: number, z: number): [number, number] {
    return [Math.floor((x - this.a.x0) / CELL), Math.floor((z - this.a.z0) / CELL)];
  }

  index(x: number, z: number): number {
    const [i, j] = this.cellOf(x, z);
    if (i < 0 || j < 0 || i >= this.w || j >= this.h) return -1;
    return j * this.w + i;
  }

  centre(k: number): [number, number] {
    return [this.a.x0 + ((k % this.w) + 0.5) * CELL, this.a.z0 + (Math.floor(k / this.w) + 0.5) * CELL];
  }

  free(k: number): boolean {
    return k >= 0 && this.open[k] === 1;
  }

  /** Can you walk straight from a to b without leaving open cells? */
  clearLine(a: THREE.Vector2, b: THREE.Vector2): boolean {
    const n = Math.ceil(a.distanceTo(b) / (CELL * 0.5));
    for (let s = 1; s < n; s++) {
      const t = s / n;
      if (!this.free(this.index(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t))) return false;
    }
    return true;
  }

  flood(x: number, z: number): Flood {
    const n = this.w * this.h;
    const dist = new Float64Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1);
    let start = this.index(x, z);
    if (!this.free(start)) {
      // Standing a little too close to something: start from the nearest open cell.
      const [ci, cj] = this.cellOf(x, z);
      let best = Infinity;
      for (let j = cj - 4; j <= cj + 4; j++) {
        for (let i = ci - 4; i <= ci + 4; i++) {
          const k = j * this.w + i;
          if (i < 0 || j < 0 || i >= this.w || j >= this.h || !this.free(k)) continue;
          const d = (i - ci) ** 2 + (j - cj) ** 2;
          if (d < best) { best = d; start = k; }
        }
      }
    }
    if (start < 0 || !this.free(start)) return new Flood(this, dist, prev, x, z);
    const heap = new Heap();
    dist[start] = 0;
    heap.push(start, 0);
    const steps = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
    while (heap.size) {
      const [k, d] = heap.pop();
      if (d > dist[k]) continue;
      const i = k % this.w;
      const j = Math.floor(k / this.w);
      for (const [di, dj, c] of steps) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= this.w || nj >= this.h) continue;
        const nk = nj * this.w + ni;
        if (!this.open[nk]) continue;
        // No cutting corners diagonally past a blocked cell.
        if (di && dj && (!this.open[j * this.w + ni] || !this.open[nj * this.w + i])) continue;
        const nd = d + c;
        if (nd < dist[nk]) {
          dist[nk] = nd;
          prev[nk] = k;
          heap.push(nk, nd);
        }
      }
    }
    return new Flood(this, dist, prev, x, z);
  }
}

/** A small binary min-heap of (cell, cost). */
class Heap {
  private k: number[] = [];
  private d: number[] = [];
  get size() { return this.k.length; }
  push(k: number, d: number) {
    this.k.push(k);
    this.d.push(d);
    let i = this.k.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.d[p] <= this.d[i]) break;
      this.swap(i, p);
      i = p;
    }
  }
  pop(): [number, number] {
    const top: [number, number] = [this.k[0], this.d[0]];
    const lk = this.k.pop()!;
    const ld = this.d.pop()!;
    if (this.k.length) {
      this.k[0] = lk;
      this.d[0] = ld;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < this.k.length && this.d[l] < this.d[m]) m = l;
        if (r < this.k.length && this.d[r] < this.d[m]) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }
  private swap(a: number, b: number) {
    [this.k[a], this.k[b]] = [this.k[b], this.k[a]];
    [this.d[a], this.d[b]] = [this.d[b], this.d[a]];
  }
}

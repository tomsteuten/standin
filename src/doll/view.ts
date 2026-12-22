// The dollhouse camera: always an orbit round a point. Drag turns it, a pinch or the wheel zooms, and looking closer is
// just a move to another orbit. Moves are eased; with reduced motion they are cuts.
import * as THREE from 'three';

export interface Orbit {
  x: number; y: number; z: number;
  /** 0 = from the south, looking north; grows anticlockwise seen from above. */
  yaw: number;
  pitch: number;
  dist: number;
  fov: number;
  /** How far up the screen the target sits, as a fraction of the screen's height (room for words underneath). */
  lift: number;
}

const KEYS = ['x', 'y', 'z', 'yaw', 'pitch', 'dist', 'fov', 'lift'] as const;
const TAU = Math.PI * 2;
const { clamp } = THREE.MathUtils;

export class View {
  readonly camera = new THREE.PerspectiveCamera(26, 1, 0.2, 80);
  now: Orbit;
  /** Pitch and yaw limits for the current orbit (looking closer allows only a small sway). */
  limits = { yaw0: -Infinity, yaw1: Infinity, pitch0: 0.2, pitch1: 1.15, dist0: 1, dist1: 40 };
  private from: Orbit | null = null;
  private to: Orbit | null = null;
  private t = 0;
  private dur = 1;
  private spin = 0;
  private done: (() => void) | null = null;

  constructor(start: Orbit) {
    this.now = { ...start };
  }

  get moving(): boolean { return !!this.to; }

  /** Glide to another orbit, turning the short way round. Resolves on arrival. */
  go(to: Orbit, seconds: number): Promise<void> {
    this.finish();
    this.spin = 0;
    const turn = to.yaw - this.now.yaw;
    const goal = { ...to, yaw: to.yaw - Math.round(turn / TAU) * TAU };
    if (seconds <= 0) {
      this.now = goal;
      return Promise.resolve();
    }
    this.from = { ...this.now };
    this.to = goal;
    this.t = 0;
    this.dur = seconds;
    return new Promise((res) => (this.done = res));
  }

  private finish(): void {
    this.from = this.to = null;
    const d = this.done;
    this.done = null;
    d?.();
  }

  /** Turn by hand. `flick` keeps it coasting when you let go. */
  turn(dyaw: number, dpitch: number): void {
    if (this.to) return;
    const l = this.limits;
    this.now.yaw = clamp(this.now.yaw + dyaw, l.yaw0, l.yaw1);
    this.now.pitch = clamp(this.now.pitch + dpitch, l.pitch0, l.pitch1);
  }
  flick(speed: number): void { this.spin = clamp(speed, -5, 5); }
  hold(): void { this.spin = 0; }
  zoom(k: number): void {
    if (this.to) return;
    this.now.dist = clamp(this.now.dist * k, this.limits.dist0, this.limits.dist1);
  }

  update(dt: number): void {
    if (this.to && this.from) {
      this.t = Math.min(1, this.t + dt / this.dur);
      const k = this.t < 0.5 ? 4 * this.t ** 3 : 1 - (-2 * this.t + 2) ** 3 / 2;
      for (const key of KEYS) {
        // Distance eases in proportion, so a long zoom doesn't rush at the end.
        this.now[key] = key === 'dist' ? this.from.dist * (this.to.dist / this.from.dist) ** k : this.from[key] + (this.to[key] - this.from[key]) * k;
      }
      if (this.t >= 1) {
        this.now = { ...this.to };
        this.finish();
      }
    } else if (Math.abs(this.spin) > 0.01) {
      this.turn(this.spin * dt, 0);
      this.spin *= Math.exp(-3.4 * dt);
    }
    this.place();
  }

  place(): void {
    const { x, y, z, yaw, pitch, dist, fov, lift } = this.now;
    const c = this.camera;
    const cp = Math.cos(pitch);
    c.position.set(x + dist * Math.sin(yaw) * cp, y + dist * Math.sin(pitch), z + dist * Math.cos(yaw) * cp);
    c.lookAt(x, y, z);
    c.fov = fov;
    c.near = Math.max(0.05, dist * 0.03);
    c.updateProjectionMatrix();
    // Shift the picture up without tilting it.
    c.projectionMatrix.elements[9] = -2 * lift;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    c.updateMatrixWorld();
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.place();
  }
}

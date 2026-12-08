// First-person walking and looking: keyboard, mouse (pointer lock or drag) and touch.
// Trips to a standing point or a thing glide there and turn to its view, unless you look about on the way:
// then they keep the view you chose.
import * as THREE from 'three';

const EYE = 1.6;
const RADIUS = 0.25;
const SPEED = 1.3; // m/s: an unhurried walk indoors
const ACCEL = 7; // how quickly you get up to speed (1/s)
const DECEL = 10; // and stop
const TURN_SPEED = 1.9; // rad/s for arrow keys
const STICK_TURN = 1.5; // rad/s at full sideways stick
const PITCH_UP = Math.PI / 4;
const PITCH_DOWN = Math.PI / 3; // see nearby floor from eye height on a portrait phone
const REST_PITCH = -0.05;
const MOUSE_LOOK = 0.0022;
const STICK_R = 52; // px from the centre to full speed
const DEAD = 0.18; // a resting thumb inside this fraction of the radius doesn't move you
const TAP_SLOP = 10; // px a tap may wander and still be a tap
const TAP_MS = 600; // and how long it may last: a resting thumb is not a tap
const ROUTE_SPEED = 1.9; // m/s: a brisk glide between standing points
const DEPART = 0.25; // s the destination shows before the camera moves
const TURN_IN = 1.4; // m from the end where the view starts turning to the destination's
const ROUTE_ACCEL = 4; // m/s² at departure and arrival
const clampPitch = (p: number) => THREE.MathUtils.clamp(p, -PITCH_DOWN, PITCH_UP);

export type WalkMode = 'tap' | 'stick';

/** A stick deflection (dx, dy in -1..1) after the dead zone, rescaled so it still runs 0..1, and a curve. */
export function shapeStick(dx: number, dy: number): [number, number] {
  const l = Math.hypot(dx, dy);
  if (l <= DEAD) return [0, 0];
  const m = Math.min(1, (l - DEAD) / (1 - DEAD));
  const curved = m * m * (0.6 + 0.4 * m); // fine near the centre, full speed at the edge
  return [(dx / l) * curved, (dy / l) * curved];
}

export interface PlayerOptions {
  reducedMotion: () => boolean;
  walkMode: () => WalkMode;
  /** A tap that wasn't a drag (touch or mouse without pointer lock), in client pixels. */
  onTap: (x: number, y: number, byTouch: boolean) => void;
}

export interface View { yaw: number; pitch: number }
interface Route { pts: THREE.Vector2[]; done: () => void; view: View | null; steer: boolean; wait: number }
/** The smallest signed angle from a to b. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Player {
  readonly camera: THREE.PerspectiveCamera;
  x = 0;
  z = 0;
  yaw = 0; // 0 = facing -Z
  pitch = REST_PITCH;
  enabled = false;
  colliders: THREE.Box3[] = [];

  private keys = new Set<string>();
  private targetYaw = 0;
  private targetPitch = REST_PITCH;
  private focalLength = 1; // CSS pixels, from the current perspective projection
  private speed = 0; // current forward speed for keys and the stick (m/s, eased)
  private side = 0;
  private route: Route | null = null;
  private routeSpeed = 0;
  private stick = { id: -1, ox: 0, oy: 0, dx: 0, dy: 0, dragged: false, t: 0 };
  private look = { id: -1, x: 0, y: 0, dragged: false, t: 0 };
  private mouseDrag = { down: false, x: 0, y: 0, moved: 0 };
  private rest = { x: 0, y: 0 };
  private stickEl: HTMLElement;
  private knobEl: HTMLElement;

  constructor(private canvas: HTMLCanvasElement, private opts: PlayerOptions) {
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 80);
    this.camera.rotation.order = 'YXZ';
    this.stickEl = document.getElementById('stick')!;
    this.knobEl = this.stickEl.querySelector('.knob') as HTMLElement;
    this.bind();
  }

  place(x: number, z: number, yaw: number): void {
    this.x = x;
    this.z = z;
    this.yaw = this.targetYaw = yaw;
    this.pitch = this.targetPitch = REST_PITCH;
    this.speed = this.side = 0;
    this.stopRoute();
    this.apply(0);
  }

  /** Back to looking straight ahead (the Level button). */
  levelView(): void {
    this.targetPitch = REST_PITCH;
    if (this.opts.reducedMotion()) this.pitch = REST_PITCH;
  }

  /** Is this touch point where the floating stick can start (the lower left)? Only in stick mode. */
  inStickZone(x: number, y: number): boolean {
    return this.opts.walkMode() === 'stick' && x < innerWidth * 0.5 && y > innerHeight * 0.45;
  }

  get locked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /** Walking along a tapped route right now? */
  get onRoute(): boolean {
    return !!this.route;
  }

  /** Where the current route ends (for the ring on the floor). */
  get routeEnd(): THREE.Vector2 | null {
    return this.route ? this.route.pts[this.route.pts.length - 1] : null;
  }

  /**
   * Follow a path. With a view, the camera faces the way you're going and turns to that view as you arrive,
   * until you look about yourself; without one it keeps whatever you're looking at.
   */
  follow(pts: THREE.Vector2[], done: () => void, view: View | null = null): void {
    if (!pts.length) {
      this.stopRoute();
      if (view) this.setView(view);
      done();
      return;
    }
    this.route = { pts, done, view, steer: !!view, wait: DEPART };
    this.routeSpeed = 0;
  }

  /** Has the player looked about during the current trip (so it keeps their view)? */
  get steering(): boolean {
    return !!this.route?.steer;
  }

  /** The view that faces a point from a standing place. */
  static viewTowards(x: number, z: number, p: { x: number; y: number; z: number }): View {
    const dx = p.x - x;
    const dz = p.z - z;
    return { yaw: Math.atan2(-dx, -dz), pitch: clampPitch(Math.atan2(p.y - EYE, Math.hypot(dx, dz))) };
  }

  private setView(v: View): void {
    this.targetYaw = this.yaw + wrap(v.yaw - this.yaw);
    this.targetPitch = clampPitch(v.pitch);
    if (this.opts.reducedMotion()) {
      this.yaw = this.targetYaw;
      this.pitch = this.targetPitch;
    }
  }

  stopRoute(): void {
    this.route = null;
    this.routeSpeed = 0;
  }

  /** Point the view at a world position (used by tests and the photo notice). */
  lookAt(p: THREE.Vector3): void {
    if (this.route) this.route.steer = false; // a chosen view, like a drag
    const dx = p.x - this.x;
    const dz = p.z - this.z;
    this.yaw = this.targetYaw = Math.atan2(-dx, -dz);
    const dist = Math.hypot(dx, dz);
    this.pitch = this.targetPitch = clampPitch(Math.atan2(p.y - EYE, dist));
    this.apply(0);
  }

  resize(w: number, h: number): void {
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Keep at least ~60 degrees across in portrait without going fish-eye.
    // A portrait phone gets a taller view (up to 100 degrees) so it isn't a letterbox slit.
    const wantH = THREE.MathUtils.degToRad(72);
    const vfov = 2 * Math.atan(Math.tan(wantH / 2) / aspect);
    this.camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(vfov), 58, 100);
    this.camera.updateProjectionMatrix();
    this.focalLength = h / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2));
    // In stick mode, a faint circle rests bottom left (clear of the safe area) to show where to put a thumb.
    this.rest = { x: Math.max(84, w * 0.16), y: h - Math.max(120, Math.min(170, h * 0.2)) };
    if (this.stick.id === -1) this.restStick();
  }

  update(dt: number): void {
    const reduced = this.opts.reducedMotion();
    if (this.enabled) {
      let f = 0;
      let s = 0;
      let turn = 0;
      const k = this.keys;
      if (k.has('KeyW') || k.has('ArrowUp')) f += 1;
      if (k.has('KeyS') || k.has('ArrowDown')) f -= 1;
      if (k.has('KeyD')) s += 1;
      if (k.has('KeyA')) s -= 1;
      if (k.has('ArrowLeft')) this.targetYaw += TURN_SPEED * dt;
      if (k.has('ArrowRight')) this.targetYaw -= TURN_SPEED * dt;
      if (this.route && (k.has('ArrowLeft') || k.has('ArrowRight'))) this.route.steer = false;
      if (this.stick.id !== -1) {
        const [sx, sy] = shapeStick(this.stick.dx, this.stick.dy);
        f += -sy;
        turn = -sx; // sideways turns rather than strafing
      }
      const len = Math.hypot(f, s);
      if (len > 1) { f /= len; s /= len; }
      if (len > 0.01 || turn) this.stopRoute(); // keys or the stick take over from a tapped route at once
      if (turn) {
        this.targetYaw += turn * STICK_TURN * dt;
        if (reduced) this.yaw = this.targetYaw;
      }
      // Ease up to speed and down to a stop, so starts and stops never jolt.
      const ease = (cur: number, goal: number) => cur + (goal - cur) * (1 - Math.exp(-dt * (Math.abs(goal) > Math.abs(cur) ? ACCEL : DECEL)));
      this.speed = reduced ? f * SPEED : ease(this.speed, f * SPEED);
      this.side = reduced ? s * SPEED : ease(this.side, s * SPEED);
      if (Math.abs(this.speed) < 0.005 && !f) this.speed = 0;
      if (Math.abs(this.side) < 0.005 && !s) this.side = 0;
      if (this.speed || this.side) {
        const sin = Math.sin(this.yaw);
        const cos = Math.cos(this.yaw);
        this.move((-sin * this.speed + cos * this.side) * dt, (-cos * this.speed - sin * this.side) * dt);
      }
      if (this.route) this.followRoute(dt, reduced);
    }
    this.apply(dt);
  }

  /** One step along a tapped route. Brake for the destination, including distance around corners. */
  private followRoute(dt: number, reduced: boolean): void {
    const r = this.route!;
    if (r.wait > 0) {
      // The ring and the label show first, so you know where you're going before the camera moves.
      r.wait -= dt;
      return;
    }
    if (reduced) {
      // Reduced motion: a cut, not a glide.
      const end = r.pts[r.pts.length - 1];
      this.x = end.x;
      this.z = end.y;
      this.stopRoute();
      if (r.steer && r.view) this.setView(r.view);
      r.done();
      return;
    }
    const next = r.pts[0];
    const dx = next.x - this.x;
    const dz = next.y - this.z;
    const d = Math.hypot(dx, dz);
    let left = d;
    for (let i = 1; i < r.pts.length; i++) left += r.pts[i].distanceTo(r.pts[i - 1]);
    const brakingSpeed = Math.sqrt(2 * ROUTE_ACCEL * left);
    this.routeSpeed = reduced ? ROUTE_SPEED : Math.min(ROUTE_SPEED, this.routeSpeed + ROUTE_ACCEL * dt, brakingSpeed);
    const stepLen = Math.min(d, this.routeSpeed * dt);
    if (r.steer && r.view) {
      // Face the way you're going, turning to the destination's view over the last stretch.
      const heading = d > 0.05 ? Math.atan2(-dx, -dz) : this.targetYaw;
      const w = THREE.MathUtils.clamp(1 - left / TURN_IN, 0, 1);
      const yaw = heading + wrap(r.view.yaw - heading) * w;
      this.targetYaw = this.yaw + wrap(yaw - this.yaw);
      this.targetPitch = REST_PITCH + (r.view.pitch - REST_PITCH) * w;
    }
    const bx = this.x;
    const bz = this.z;
    if (d > 1e-4) this.move((dx / d) * stepLen, (dz / d) * stepLen);
    if (Math.hypot(next.x - this.x, next.y - this.z) < 0.005) {
      r.pts.shift();
      if (!r.pts.length) {
        this.stopRoute();
        if (r.steer && r.view) this.setView(r.view);
        r.done();
      }
    } else if (Math.hypot(this.x - bx, this.z - bz) < stepLen * 0.1 && stepLen > 0.005) {
      // Pushed back by something the grid didn't know about: stop rather than walk on the spot.
      this.stopRoute();
    }
  }

  private move(vx: number, vz: number): void {
    this.x += vx;
    this.z += vz;
    // Push out of every box (circle vs axis-aligned rectangle in the floor plane), twice for corners.
    // Pushing out along the shortest way is what makes you slide along walls instead of sticking.
    for (let pass = 0; pass < 2; pass++) {
      for (const b of this.colliders) {
        if (b.min.y > EYE || b.max.y < 0.15) continue;
        const cx = THREE.MathUtils.clamp(this.x, b.min.x, b.max.x);
        const cz = THREE.MathUtils.clamp(this.z, b.min.z, b.max.z);
        const dx = this.x - cx;
        const dz = this.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= RADIUS * RADIUS) continue;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          this.x = cx + (dx / d) * RADIUS;
          this.z = cz + (dz / d) * RADIUS;
        } else {
          // Centre inside the box: leave by the nearest side.
          const opts = [this.x - b.min.x, b.max.x - this.x, this.z - b.min.z, b.max.z - this.z];
          const i = opts.indexOf(Math.min(...opts));
          if (i === 0) this.x = b.min.x - RADIUS;
          else if (i === 1) this.x = b.max.x + RADIUS;
          else if (i === 2) this.z = b.min.z - RADIUS;
          else this.z = b.max.z + RADIUS;
        }
      }
    }
  }

  private apply(dt: number): void {
    const reduced = this.opts.reducedMotion();
    // Mouse/touch look is applied directly; smoothing only softens keyboard turns and jumps.
    const t = dt === 0 || reduced ? 1 : 1 - Math.exp(-dt * 12);
    this.yaw += (this.targetYaw - this.yaw) * t;
    this.pitch += (this.targetPitch - this.pitch) * t;
    this.camera.position.set(this.x, EYE, this.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  private turnView(yawDelta: number, pitchDelta: number): void {
    if (this.route) this.route.steer = false; // you chose where to look: the trip keeps it
    this.yaw += yawDelta;
    this.pitch = clampPitch(this.pitch + pitchDelta);
    this.targetYaw = this.yaw;
    this.targetPitch = this.pitch;
  }

  /** Difference between the two pointer rays. A feature near the centre travels with the finger. */
  private dragWorld(fromX: number, fromY: number, x: number, y: number): void {
    const angle = (offset: number) => Math.atan(offset / this.focalLength);
    const cx = this.canvas.clientWidth / 2;
    const cy = this.canvas.clientHeight / 2;
    this.turnView(angle(x - cx) - angle(fromX - cx), angle(y - cy) - angle(fromY - cy));
  }

  private bind(): void {
    const c = this.canvas;
    addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.code.startsWith('Arrow')) e.preventDefault();
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.releaseInput());

    // Mouse: click to lock the pointer; if locking isn't possible, drag to look.
    c.addEventListener('mousedown', (e) => {
      if (!this.enabled || e.button !== 0) return;
      this.mouseDrag = { down: true, x: e.clientX, y: e.clientY, moved: 0 };
    });
    addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.locked) {
        this.turnView(-e.movementX * MOUSE_LOOK, -e.movementY * MOUSE_LOOK);
      } else if (this.mouseDrag.down) {
        const dx = e.clientX - this.mouseDrag.x;
        const dy = e.clientY - this.mouseDrag.y;
        this.dragWorld(this.mouseDrag.x, this.mouseDrag.y, e.clientX, e.clientY);
        this.mouseDrag.x = e.clientX;
        this.mouseDrag.y = e.clientY;
        this.mouseDrag.moved += Math.abs(dx) + Math.abs(dy);
      }
    });
    addEventListener('mouseup', (e) => {
      if (!this.mouseDrag.down) return;
      this.mouseDrag.down = false;
      if (!this.enabled) return;
      if (this.locked) {
        // With the pointer locked, a click looks closely at whatever is under the crosshair.
        this.opts.onTap(innerWidth / 2, innerHeight / 2, false);
        return;
      }
      if (this.mouseDrag.moved < 6) {
        this.opts.onTap(e.clientX, e.clientY, false);
        if (matchMedia('(pointer: fine)').matches) c.requestPointerLock?.()?.catch?.(() => {});
      }
    });

    // Touch. Tap mode: every touch looks if it drags, and is a tap if it doesn't.
    // Stick mode: a touch that starts in the lower left walks, and stays a walk until it lifts.
    c.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        if (this.inStickZone(t.clientX, t.clientY) && this.stick.id === -1) {
          this.stick = { id: t.identifier, ox: t.clientX, oy: t.clientY, dx: 0, dy: 0, dragged: false, t: performance.now() };
          this.stickEl.style.left = `${t.clientX}px`;
          this.stickEl.style.top = `${t.clientY}px`;
          this.stickEl.classList.add('on');
          this.knobEl.style.transform = 'translate(-50%, -50%)';
        } else if (this.look.id === -1 && t.identifier !== this.stick.id) {
          this.look = { id: t.identifier, x: t.clientX, y: t.clientY, dragged: false, t: performance.now() };
        }
      }
    }, { passive: false });
    c.addEventListener('touchmove', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.stick.id) {
          const R = STICK_R;
          let dx = t.clientX - this.stick.ox;
          let dy = t.clientY - this.stick.oy;
          const l = Math.hypot(dx, dy);
          if (l >= R * DEAD) this.stick.dragged = true;
          if (l > R) {
            // The base trails the thumb, so sliding past the edge never loses the stick.
            this.stick.ox = t.clientX - (dx / l) * R;
            this.stick.oy = t.clientY - (dy / l) * R;
            this.stickEl.style.left = `${this.stick.ox}px`;
            this.stickEl.style.top = `${this.stick.oy}px`;
            dx = (dx / l) * R;
            dy = (dy / l) * R;
          }
          this.stick.dx = dx / R;
          this.stick.dy = dy / R;
          this.knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        } else if (t.identifier === this.look.id) {
          // Keep the touchdown point until a real drag starts. Repeated small wobbles never add up.
          if (!this.look.dragged && Math.hypot(t.clientX - this.look.x, t.clientY - this.look.y) < TAP_SLOP) continue;
          this.look.dragged = true;
          this.dragWorld(this.look.x, this.look.y, t.clientX, t.clientY);
          this.look.x = t.clientX;
          this.look.y = t.clientY;
        }
      }
    }, { passive: false });
    const end = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.stick.id) {
          if (!this.stick.dragged && e.type === 'touchend' && performance.now() - this.stick.t < TAP_MS) this.opts.onTap(t.clientX, t.clientY, true);
          this.stick.id = -1;
          this.restStick();
        } else if (t.identifier === this.look.id) {
          if (!this.look.dragged && e.type === 'touchend' && performance.now() - this.look.t < TAP_MS) this.opts.onTap(t.clientX, t.clientY, true);
          this.look.id = -1;
        }
      }
    };
    c.addEventListener('touchend', end);
    c.addEventListener('touchcancel', end);
  }

  releaseInput(): void {
    this.keys.clear();
    this.mouseDrag.down = false;
    this.stick.id = -1;
    this.look.id = -1;
    this.speed = this.side = 0;
    this.stopRoute();
    this.restStick();
    if (this.locked) document.exitPointerLock();
  }

  private restStick(): void {
    this.stick.dx = this.stick.dy = 0;
    this.stickEl.classList.remove('on');
    this.stickEl.style.left = `${this.rest.x}px`;
    this.stickEl.style.top = `${this.rest.y}px`;
    this.knobEl.style.transform = 'translate(-50%, -50%)';
  }
}

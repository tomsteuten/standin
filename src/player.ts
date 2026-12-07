// First-person walking and looking: keyboard, mouse (pointer lock or drag) and touch
// (a virtual stick on the left half, drag-to-look on the right half).
import * as THREE from 'three';

const EYE = 1.6;
const RADIUS = 0.25;
const SPEED = 1.6; // m/s, an unhurried walk
const TURN_SPEED = 1.9; // rad/s for arrow keys
// A house needs little up and down: the first phone playtest kept ending up at the ceiling or floor.
const PITCH_UP = 0.5;
const PITCH_DOWN = 0.8;
const pitchClamp = (p: number) => THREE.MathUtils.clamp(p, -PITCH_DOWN, PITCH_UP);
const TOUCH_LOOK = 0.003; // rad per pixel (was 0.0055: far too quick on a phone)
const LEVEL_EASE = 0.8; // per second: walking on a phone eases the view back towards level
const LEVEL = -0.05;
const PITCH_SPEED = 1.2; // rad/s for R / F

export interface PlayerOptions {
  reducedMotion: () => boolean;
  /** A tap that wasn't a drag (touch or mouse without pointer lock), in client pixels. */
  onTap: (x: number, y: number) => void;
}

export class Player {
  readonly camera: THREE.PerspectiveCamera;
  x = 0;
  z = 0;
  yaw = 0; // 0 = facing -Z
  pitch = -0.05;
  enabled = false;
  colliders: THREE.Box3[] = [];

  private keys = new Set<string>();
  private targetYaw = 0;
  private targetPitch = -0.05;
  private bob = 0;
  private stick = { id: -1, ox: 0, oy: 0, dx: 0, dy: 0 };
  private look = { id: -1, x: 0, y: 0, moved: 0 };
  private mouseDrag = { down: false, x: 0, y: 0, moved: 0 };
  private stickEl: HTMLElement;
  private knobEl: HTMLElement;

  constructor(private canvas: HTMLCanvasElement, private opts: PlayerOptions) {
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 60);
    this.camera.rotation.order = 'YXZ';
    this.stickEl = document.getElementById('stick')!;
    this.knobEl = this.stickEl.querySelector('.knob') as HTMLElement;
    this.bind();
  }

  place(x: number, z: number, yaw: number): void {
    this.x = x;
    this.z = z;
    this.yaw = this.targetYaw = yaw;
    this.pitch = this.targetPitch = -0.05;
    this.apply(0);
  }

  get locked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /** Point the view at a world position (used by tests and the photo notice). */
  lookAt(p: THREE.Vector3): void {
    const dx = p.x - this.x;
    const dz = p.z - this.z;
    this.yaw = this.targetYaw = Math.atan2(-dx, -dz);
    const dist = Math.hypot(dx, dz);
    this.pitch = this.targetPitch = pitchClamp(Math.atan2(p.y - EYE, dist));
    this.apply(0);
  }

  resize(w: number, h: number): void {
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Keep at least ~60 degrees across in portrait without going fish-eye.
    const wantH = THREE.MathUtils.degToRad(72);
    const vfov = 2 * Math.atan(Math.tan(wantH / 2) / aspect);
    this.camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(vfov), 58, 92);
    this.camera.updateProjectionMatrix();
  }

  update(dt: number): void {
    if (this.enabled) {
      let f = 0;
      let s = 0;
      const k = this.keys;
      if (k.has('KeyW') || k.has('ArrowUp')) f += 1;
      if (k.has('KeyS') || k.has('ArrowDown')) f -= 1;
      if (k.has('KeyD')) s += 1;
      if (k.has('KeyA')) s -= 1;
      if (k.has('ArrowLeft')) this.targetYaw += TURN_SPEED * dt;
      if (k.has('ArrowRight')) this.targetYaw -= TURN_SPEED * dt;
      // Look up and down from the keyboard (R / F, or Page Up / Page Down).
      const up = (k.has('KeyR') || k.has('PageUp') ? 1 : 0) - (k.has('KeyF') || k.has('PageDown') ? 1 : 0);
      if (up) this.targetPitch = pitchClamp(this.targetPitch + up * PITCH_SPEED * dt);
      if (this.stick.id !== -1) {
        f += -this.stick.dy;
        s += this.stick.dx;
      }
      const len = Math.hypot(f, s);
      if (len > 1) { f /= len; s /= len; }
      if (len > 0.05) {
        const sin = Math.sin(this.yaw);
        const cos = Math.cos(this.yaw);
        const vx = (-sin * f + cos * s) * SPEED * dt;
        const vz = (-cos * f - sin * s) * SPEED * dt;
        this.move(vx, vz);
        this.bob += dt * 7 * Math.min(1, len);
        // On a phone, walking with the stick (and not looking) drifts the view back to level.
        if (this.stick.id !== -1 && this.look.id === -1) {
          this.targetPitch += (LEVEL - this.targetPitch) * Math.min(1, dt * LEVEL_EASE);
        }
      }
    }
    this.apply(dt);
  }

  private move(vx: number, vz: number): void {
    this.x += vx;
    this.z += vz;
    // Push out of every box (circle vs axis-aligned rectangle in the floor plane), twice for corners.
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
    const t = dt === 0 || reduced ? 1 : 1 - Math.exp(-dt * 18);
    this.yaw += (this.targetYaw - this.yaw) * t;
    this.pitch += (this.targetPitch - this.pitch) * t;
    const bobY = reduced ? 0 : Math.sin(this.bob) * 0.022;
    this.camera.position.set(this.x, EYE + bobY, this.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  private turn(dx: number, dy: number, scale: number): void {
    this.targetYaw -= dx * scale;
    this.targetPitch = pitchClamp(this.targetPitch - dy * scale);
    this.yaw = this.targetYaw;
    this.pitch = this.targetPitch;
  }

  private bind(): void {
    const c = this.canvas;
    addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.code.startsWith('Arrow') || e.code.startsWith('Page')) e.preventDefault();
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    // Mouse: click to lock the pointer; if locking isn't possible, drag to look.
    c.addEventListener('mousedown', (e) => {
      if (!this.enabled || e.button !== 0) return;
      this.mouseDrag = { down: true, x: e.clientX, y: e.clientY, moved: 0 };
    });
    addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.locked) {
        this.turn(e.movementX, e.movementY, 0.0024);
      } else if (this.mouseDrag.down) {
        const dx = e.clientX - this.mouseDrag.x;
        const dy = e.clientY - this.mouseDrag.y;
        this.mouseDrag.x = e.clientX;
        this.mouseDrag.y = e.clientY;
        this.mouseDrag.moved += Math.abs(dx) + Math.abs(dy);
        this.turn(dx, dy, 0.004);
      }
    });
    addEventListener('mouseup', (e) => {
      if (!this.mouseDrag.down) return;
      this.mouseDrag.down = false;
      if (!this.enabled || this.locked) return;
      if (this.mouseDrag.moved < 6) {
        this.opts.onTap(e.clientX, e.clientY);
        if (matchMedia('(pointer: fine)').matches) c.requestPointerLock?.()?.catch?.(() => {});
      }
    });

    // Touch: left 45% of the screen is the stick, the rest looks; a short tap inspects.
    c.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        if (t.clientX < innerWidth * 0.45 && this.stick.id === -1) {
          this.stick = { id: t.identifier, ox: t.clientX, oy: t.clientY, dx: 0, dy: 0 };
          this.stickEl.style.left = `${t.clientX}px`;
          this.stickEl.style.top = `${t.clientY}px`;
          this.stickEl.classList.remove('rest');
          this.stickEl.classList.add('on');
          this.knobEl.style.transform = 'translate(-50%, -50%)';
        } else if (this.look.id === -1) {
          this.look = { id: t.identifier, x: t.clientX, y: t.clientY, moved: 0 };
        }
      }
    }, { passive: false });
    c.addEventListener('touchmove', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.stick.id) {
          const R = 52;
          let dx = t.clientX - this.stick.ox;
          let dy = t.clientY - this.stick.oy;
          const l = Math.hypot(dx, dy);
          if (l > R) { dx = (dx / l) * R; dy = (dy / l) * R; }
          this.stick.dx = dx / R;
          this.stick.dy = dy / R;
          this.knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        } else if (t.identifier === this.look.id) {
          const dx = t.clientX - this.look.x;
          const dy = t.clientY - this.look.y;
          this.look.x = t.clientX;
          this.look.y = t.clientY;
          this.look.moved += Math.abs(dx) + Math.abs(dy);
          this.turn(dx, dy, TOUCH_LOOK);
        }
      }
    }, { passive: false });
    const end = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.stick.id) {
          if (Math.hypot(this.stick.dx, this.stick.dy) < 0.12) this.opts.onTap(t.clientX, t.clientY);
          this.stick.id = -1;
          this.stickEl.classList.remove('on');
          this.restStick();
        } else if (t.identifier === this.look.id) {
          if (this.look.moved < 10) this.opts.onTap(t.clientX, t.clientY);
          this.look.id = -1;
        }
      }
    };
    c.addEventListener('touchend', end);
    c.addEventListener('touchcancel', end);
  }

  /** On a touch screen the stick rests, faintly, bottom left, so the walking side is obvious. */
  restStick(): void {
    if (!matchMedia('(pointer: coarse)').matches) return;
    this.stickEl.style.left = `max(84px, calc(env(safe-area-inset-left) + 84px))`;
    this.stickEl.style.top = `calc(100% - max(120px, calc(env(safe-area-inset-bottom) + 120px)))`;
    this.knobEl.style.transform = 'translate(-50%, -50%)';
    this.stickEl.classList.add('rest');
  }

  releaseInput(): void {
    this.keys.clear();
    this.stick.id = -1;
    this.look.id = -1;
    this.stickEl.classList.remove('on');
    this.restStick();
    if (this.locked) document.exitPointerLock();
  }
}

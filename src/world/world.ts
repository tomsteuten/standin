// The house at run time: the baked kitchen plus the greybox house, doors that swing, people that move,
// the bedroom lamp, the light for each time of day, and line-of-sight tests against the walls.
import * as THREE from 'three';
import type { Room, Spawn } from './loadRoom';

export type Light = 'morning' | 'midday' | 'evening' | 'night' | 'own';

interface Sky { bg: number; sky: number; ground: number; hemi: number; amb: number; ambI: number; sun: number; sunI: number; dir: [number, number, number]; tint: number }
// dir: where the sun is (three.js: x east, y up, z south). tint: multiplies the baked kitchen.
const SKIES: Record<Light, Sky> = {
  morning: { bg: 0xd7e6f1, sky: 0xe6eef6, ground: 0xc8b898, hemi: 1.3, amb: 0xfff2e0, ambI: 1.1, sun: 0xfff0d6, sunI: 1.6, dir: [0.55, 0.45, -0.75], tint: 0xffffff },
  midday: { bg: 0xcfe3f4, sky: 0xeef4fa, ground: 0xccc0a0, hemi: 1.4, amb: 0xfff8ee, ambI: 1.2, sun: 0xfffaf0, sunI: 1.9, dir: [0.1, 1, -0.25], tint: 0xfff9f0 },
  evening: { bg: 0xf0c49c, sky: 0xf6d2ac, ground: 0xb8987a, hemi: 1.1, amb: 0xffd8b0, ambI: 0.9, sun: 0xffb070, sunI: 1.8, dir: [-1, 0.28, 0.25], tint: 0xf2cfa8 },
  night: { bg: 0x1b2232, sky: 0x6a7ca0, ground: 0x4a4a58, hemi: 0.8, amb: 0x9aa4c4, ambI: 0.6, sun: 0xa8b8d8, sunI: 0.35, dir: [0.3, 1, 0.4], tint: 0x8f8ea6 },
  own: { bg: 0xc9d1d6, sky: 0xe2e6ea, ground: 0xb0a898, hemi: 1.3, amb: 0xf2f0ec, ambI: 1.0, sun: 0xf4efe6, sunI: 1.2, dir: [0.4, 0.6, -0.6], tint: 0xffffff },
};

/** How far each door swings open (three.js rotation about y; the hinge is the origin). */
const SWING: Record<string, number> = { hall: -Math.PI / 2, front: Math.PI / 2, fly: Math.PI / 2 };

interface Door { obj: THREE.Object3D; base: number; closedBox: THREE.Box3; open: boolean; t: number }
interface Actor { obj: THREE.Object3D; hit?: THREE.Object3D; base: THREE.Vector3; hitBase?: THREE.Vector3 }

export class World {
  readonly hemi = new THREE.HemisphereLight();
  readonly sun = new THREE.DirectionalLight();
  readonly ambient = new THREE.AmbientLight();
  colliders: THREE.Box3[] = [];
  interactables = new Map<string, THREE.Mesh>();
  swaps = new Map<string, THREE.Mesh>();
  spawns = new Map<string, Spawn>();
  private rooms: Room[] = [];
  private doors = new Map<string, Door>();
  private actors = new Map<string, Actor>();
  private lamps = new Map<string, THREE.Object3D>();
  private props = new Map<string, THREE.Object3D>();
  private baked: THREE.MeshBasicMaterial[] = [];
  private ray = new THREE.Ray();
  private hit = new THREE.Vector3();

  constructor(private scene: THREE.Scene) {
    scene.add(this.hemi, this.ambient, this.sun, this.sun.target);
  }

  add(room: Room): void {
    this.rooms.push(room);
    this.scene.add(room.root);
    for (const [k, v] of room.interactables) this.interactables.set(k, v);
    for (const [k, v] of room.swaps) this.swaps.set(k, v);
    for (const [k, v] of room.spawns) this.spawns.set(k, v);
    for (const [k, v] of room.lamps) this.lamps.set(k, v);
    for (const [k, v] of room.props) this.props.set(k, v);
    for (const [id, obj] of room.doors) {
      this.doors.set(id, { obj, base: obj.rotation.y, closedBox: new THREE.Box3().setFromObject(obj), open: false, t: 0 });
    }
    for (const [id, obj] of room.actors) {
      const hit = room.interactables.get(id);
      this.actors.set(id, { obj, hit, base: obj.position.clone(), hitBase: hit?.position.clone() });
    }
    room.root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial && o.material.map) this.baked.push(o.material);
    });
    this.rebuildColliders();
  }

  has(kind: 'door' | 'actor', id: string): boolean {
    return kind === 'door' ? this.doors.has(id) : this.actors.has(id);
  }

  private rebuildColliders(): void {
    this.colliders = this.rooms.flatMap((r) => r.colliders);
    for (const d of this.doors.values()) if (!d.open) this.colliders.push(d.closedBox);
  }

  setLight(name: Light): void {
    const s = SKIES[name];
    if (this.scene.background instanceof THREE.Color) this.scene.background.set(s.bg);
    else this.scene.background = new THREE.Color(s.bg);
    this.hemi.color.set(s.sky);
    this.hemi.groundColor.set(s.ground);
    this.hemi.intensity = s.hemi;
    this.ambient.color.set(s.amb);
    this.ambient.intensity = s.ambI;
    this.sun.color.set(s.sun);
    this.sun.intensity = s.sunI;
    this.sun.position.set(...s.dir).multiplyScalar(30);
    for (const m of this.baked) m.color.set(s.tint);
  }

  /** Open or close a door. It swings over half a second, or at once (reduced motion, or loading a save). */
  setDoor(id: string, open: boolean, instant = false): void {
    const d = this.doors.get(id);
    if (!d || d.open === open) return;
    d.open = open;
    if (instant) {
      d.t = open ? 1 : 0;
      d.obj.rotation.y = d.base + SWING[id] * d.t;
    }
    this.rebuildColliders();
  }
  doorOpen(id: string): boolean {
    return this.doors.get(id)?.open ?? false;
  }

  /** Show, hide or move a person. dx, dz, dy are offsets from where Blender put them. */
  setActor(id: string, visible: boolean, dx = 0, dz = 0, dy = 0): void {
    const a = this.actors.get(id);
    if (!a) return;
    a.obj.visible = visible;
    a.obj.position.copy(a.base).add(new THREE.Vector3(dx, dy, dz));
    if (a.hit && a.hitBase) {
      a.hit.position.copy(a.hitBase).add(new THREE.Vector3(dx, dy, dz));
      a.hit.updateMatrixWorld();
    }
  }

  setLamp(id: string, on: boolean): void {
    this.lamps.get(id)?.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshLambertMaterial) {
        o.material.emissive.set(on ? 0xffc870 : 0x000000);
        o.material.emissiveIntensity = on ? 0.9 : 0;
      }
    });
  }

  setProp(id: string, visible: boolean): void {
    const p = this.props.get(id);
    if (p) p.visible = visible;
  }

  update(dt: number, reduced: boolean): void {
    for (const [id, d] of this.doors) {
      const goal = d.open ? 1 : 0;
      if (d.t === goal) continue;
      d.t = reduced ? goal : THREE.MathUtils.clamp(d.t + Math.sign(goal - d.t) * dt * 2, 0, 1);
      d.obj.rotation.y = d.base + SWING[id] * d.t;
    }
  }

  /** Distance along a ray to the nearest wall, furniture or closed door (Infinity if none). */
  wallDistance(origin: THREE.Vector3, dir: THREE.Vector3, far: number): number {
    this.ray.set(origin, dir);
    let best = Infinity;
    for (const b of this.colliders) {
      if (this.ray.intersectBox(b, this.hit)) {
        const d = this.hit.distanceTo(origin);
        if (d < best && d <= far) best = d;
      }
    }
    return best;
  }

  /** Is there a wall between the eye and a point? The last 15 cm don't count (things sit on furniture). */
  blocked(eye: THREE.Vector3, p: THREE.Vector3): boolean {
    const dir = p.clone().sub(eye);
    const len = dir.length();
    if (len < 0.2) return false;
    dir.divideScalar(len);
    return this.wallDistance(eye, dir, len) < len - 0.15;
  }
}

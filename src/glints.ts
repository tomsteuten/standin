// Soft glints on the things worth a closer look, shown only when you're near and they're in view.
// They say "this is tappable" without making decoration interactive (CLAUDE.md: everything you can
// look at closely matters).
import * as THREE from 'three';

const SHOW_WITHIN = 3.9; // metres
const SIZE = 0.085;

function glintTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,245,1)');
  r.addColorStop(0.18, 'rgba(255,240,200,0.85)');
  r.addColorStop(0.5, 'rgba(255,220,150,0.22)');
  r.addColorStop(1, 'rgba(255,220,150,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  // a four-point twinkle
  g.fillStyle = 'rgba(255,250,235,0.9)';
  g.beginPath();
  g.moveTo(32, 2); g.lineTo(35, 29); g.lineTo(62, 32); g.lineTo(35, 35);
  g.lineTo(32, 62); g.lineTo(29, 35); g.lineTo(2, 32); g.lineTo(29, 29);
  g.closePath();
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Glints {
  private sprites = new Map<string, THREE.Sprite>();
  private time = 0;
  private mat: THREE.SpriteMaterial;

  constructor(private scene: THREE.Scene) {
    this.mat = new THREE.SpriteMaterial({
      map: glintTexture(), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    });
  }

  /** Glints for a room's things (skipping any listed), each near the top of its hit box unless offset. */
  add(boxes: Map<string, THREE.Mesh>, offset: Record<string, number> = {}, skip: string[] = []): void {
    for (const [id, mesh] of boxes) {
      if (skip.includes(id) || this.sprites.has(id)) continue;
      const s = new THREE.Sprite(this.mat.clone());
      // Near the top of the thing by default, so the glint never hides what it's on (the photo's bag).
      const box = new THREE.Box3().setFromObject(mesh);
      box.getCenter(s.position);
      s.position.y += offset[id] ?? (box.max.y - box.min.y) * 0.4;
      s.scale.setScalar(SIZE);
      s.renderOrder = 10;
      s.visible = false;
      s.userData.phase = this.sprites.size * 1.7;
      this.scene.add(s);
      this.sprites.set(id, s);
    }
  }

  /** Which glints are showing (test hook). */
  get showing(): string[] {
    return [...this.sprites].filter(([, s]) => s.visible).map(([id]) => id);
  }

  update(dt: number, camera: THREE.Camera, wanted: (id: string) => boolean, inView: (p: THREE.Vector3) => boolean, still: boolean) {
    this.time += dt;
    for (const [id, s] of this.sprites) {
      const near = s.position.distanceTo(camera.position) < SHOW_WITHIN;
      s.visible = near && wanted(id) && inView(s.position);
      if (!s.visible) continue;
      const m = s.material as THREE.SpriteMaterial;
      if (still) {
        m.opacity = 0.8;
        s.scale.setScalar(SIZE);
      } else {
        const p = 0.5 + 0.5 * Math.sin(this.time * 2.4 + s.userData.phase);
        m.opacity = 0.45 + 0.5 * p;
        s.scale.setScalar(SIZE * (0.8 + 0.35 * p));
      }
    }
  }
}

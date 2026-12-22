// Loads a dollhouse room (tools/blender/doll_*.py): baked light, walls that sink out of the way, and printed paper.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export type Side = 'n' | 's' | 'e' | 'w' | 'y';

/** Where the shine on glossy things comes from: two directions towards the light (three.js axes), and its colour. */
export interface Glint { from: [THREE.Vector3Tuple, THREE.Vector3Tuple]; color: THREE.Vector3Tuple }

/** Baked light, plus a glint on shiny things that moves as you turn the room, and a cut at floor level. */
function bakedMaterial(map: THREE.Texture, clip: boolean, glint: Glint): THREE.ShaderMaterial {
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.ShaderMaterial({
    uniforms: {
      map: { value: map },
      l1: { value: new THREE.Vector3(...glint.from[0]).normalize() },
      l2: { value: new THREE.Vector3(...glint.from[1]).normalize() },
      shine: { value: new THREE.Vector3(...glint.color) },
    },
    vertexColors: true,
    defines: clip ? { CLIP: '' } : {},
    vertexShader: `
      varying vec2 vUv2; varying vec3 vN; varying vec3 vP; varying float vGloss;
      void main() {
        vUv2 = uv;
        vGloss = color.r;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 p = modelMatrix * vec4(position, 1.0);
        vP = p.xyz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform vec3 l1; uniform vec3 l2; uniform vec3 shine;
      varying vec2 vUv2; varying vec3 vN; varying vec3 vP; varying float vGloss;
      void main() {
        #ifdef CLIP
          if (vP.y < -0.012) discard;
        #endif
        vec3 c = texture2D(map, vUv2).rgb;
        if (vGloss > 0.01) {
          vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
          if (dot(n, v) < 0.0) n = -n;
          vec3 h1 = normalize(v + l1);
          vec3 h2 = normalize(v + l2);
          float s = pow(max(dot(n, h1), 0.0), 70.0) * 0.55 + pow(max(dot(n, h2), 0.0), 26.0) * 0.12
                  + pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.16;
          c = mix(c, shine, clamp(s * vGloss, 0.0, 0.85));
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** Ink on white, multiplied over the blank baked paper: the room's light stays, and the words stay sharp. */
export function print(tex: THREE.Texture): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

interface Wall { side: Side; parts: { o: THREE.Object3D; y: number }[]; down: number; goal: number }
/** A wall sinks when the camera is on its outer side. [axis, plane, outward] in three.js axes. */
export type Planes = Partial<Record<Side, ['x' | 'z', number, number]>>;
const DROP = 3.6;

export interface Hit {
  id: string;
  box: THREE.Box3;
  /** The wall it goes down with. */
  wall?: Side;
  /** It can only be reached from this side of it (the letterbox's little door). */
  back?: 'n' | 's';
}

export class DollRoom {
  readonly root = new THREE.Group();
  readonly hits = new Map<string, Hit>();
  readonly pics = new Map<string, THREE.Mesh>();
  /** People and things that come, go or turn, by their Blender name (ACTOR_val, PROP_bag). Each turns about its pivot. */
  private parts = new Map<string, THREE.Group>();
  private walls = new Map<Side, Wall>();

  static async load(url: string, planes: Planes, glint: Glint): Promise<DollRoom> {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(url);
    const r = new DollRoom(planes);
    gltf.scene.updateMatrixWorld(true);
    const wall = (side: Side) => {
      let w = r.walls.get(side);
      if (!w) r.walls.set(side, (w = { side, parts: [], down: 0, goal: 0 }));
      return w;
    };
    const mats = new Map<string, THREE.ShaderMaterial>();
    for (const o of [...gltf.scene.children]) {
      const [, kind, id = ''] = o.name.match(/^(BASE|WALL|ACTOR|ARM|HEAD|PROP|PIC|INT)(?:_(.*))?$/) ?? [];
      const side = (o.userData.wall as Side | undefined) ?? (kind === 'WALL' ? (id as Side) : undefined);
      if (kind === 'INT') {
        r.hits.set(id, { id, box: new THREE.Box3().setFromObject(o), wall: side, back: o.userData.back });
        continue;
      }
      const m = o as THREE.Mesh;
      if (kind === 'PIC') r.pics.set(id, m);
      else {
        const src = m.material as THREE.MeshStandardMaterial;
        const key = `${src.name}|${kind === 'BASE'}`;
        if (!mats.has(key)) mats.set(key, bakedMaterial(src.map!, kind !== 'BASE', glint));
        m.material = mats.get(key)!;
      }
      if (side) wall(side).parts.push({ o, y: o.position.y });
      if (/^(ACTOR|ARM|HEAD|PROP)$/.test(kind)) {
        const g = new THREE.Group();
        if (o.userData.pivot) g.position.fromArray(o.userData.pivot as number[]);
        o.position.sub(g.position);
        g.add(o);
        r.parts.set(o.name, g);
      } else r.root.add(o);
    }
    // An arm or a head moves with its person.
    for (const [name, g] of r.parts) (/^(ARM|HEAD)_/.test(name) ? r.part(name.replace(/^(ARM|HEAD)/, 'ACTOR')) : r.root).add(g);
    return r;
  }

  private constructor(private planes: Planes) {}

  part(name: string): THREE.Group {
    const g = this.parts.get(name);
    if (!g) throw new Error(`The room has no ${name}`);
    return g;
  }

  /** Free the graphics memory of a room you've left. */
  dispose(): void {
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      const m = o.material as THREE.MeshBasicMaterial | THREE.ShaderMaterial;
      (m instanceof THREE.ShaderMaterial ? (m.uniforms.map.value as THREE.Texture) : m.map)?.dispose();
      m.dispose();
    });
  }

  /** Is this wall out of the way (or on its way)? */
  isDown(side?: Side): boolean { return !!side && this.walls.get(side)?.goal === 1; }
  /** Can't be tapped from here: its wall has sunk, or you're on the wrong side of it. */
  outOfReach(h: Hit, cam: THREE.Vector3): boolean {
    if (this.isDown(h.wall)) return true;
    return !!h.back && (h.back === 'n' ? cam.z > h.box.min.z : cam.z < h.box.max.z);
  }

  /** Sink the walls between the camera and the room; raise the rest. */
  updateWalls(cam: THREE.Vector3, dt: number, instant: boolean): void {
    for (const w of this.walls.values()) {
      const [axis, plane, out] = this.planes[w.side]!;
      const beyond = (cam[axis] - plane) * out;
      // A little slack, so a wall on the edge doesn't bob up and down.
      w.goal = beyond > (w.goal ? -0.15 : 0.15) ? 1 : 0;
      w.down = instant ? w.goal : THREE.MathUtils.clamp(w.down + Math.sign(w.goal - w.down) * dt * 2.6, 0, 1);
      const k = w.down * w.down * (3 - 2 * w.down);
      for (const p of w.parts) {
        p.o.position.y = p.y - k * DROP;
        p.o.visible = w.down < 1;
      }
    }
  }
}

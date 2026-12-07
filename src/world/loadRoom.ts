// Loads a room GLB exported by tools/blender/*.py and reads its naming conventions
// (see tools/blender/lib.py): BAKED*, GREY*, COL_*, INT_*, SWAP_*, DOOR_*, ACTOR_*, LAMP_*, PROP_*, SPAWN*.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface Spawn { x: number; z: number; yaw: number }

export interface Room {
  root: THREE.Object3D;
  colliders: THREE.Box3[];
  /** Invisible hit boxes, keyed by id (INT_card -> "card"). */
  interactables: Map<string, THREE.Mesh>;
  /** Meshes whose picture the game swaps (SWAP_photo -> "photo"). */
  swaps: Map<string, THREE.Mesh>;
  /** Doors (origin at the hinge), actors, lamps and props, keyed by id. */
  doors: Map<string, THREE.Object3D>;
  actors: Map<string, THREE.Object3D>;
  lamps: Map<string, THREE.Object3D>;
  props: Map<string, THREE.Object3D>;
  /** SPAWN is "main"; SPAWN_own is "own". */
  spawns: Map<string, Spawn>;
}

const PREFIX = /^(BAKED|GREY|COL|INT|SWAP|DOOR|ACTOR|LAMP|PROP|SPAWN)(?:_(.*))?$/;

/** The naming prefix that applies to an object: its own, or its nearest named ancestor's (multi-material meshes). */
function tagOf(o: THREE.Object3D): RegExpMatchArray | null {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) {
    const m = p.name.match(PREFIX);
    if (m) return m;
  }
  return null;
}

export async function loadRoom(url: string): Promise<Room> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;
  root.updateMatrixWorld(true);

  const room: Room = {
    root, colliders: [], interactables: new Map(), swaps: new Map(), doors: new Map(), actors: new Map(),
    lamps: new Map(), props: new Map(), spawns: new Map(),
  };
  const hide: THREE.Object3D[] = [];

  root.traverse((o) => {
    const own = o.name.match(PREFIX);
    if (own) {
      const id = own[2] ?? 'main';
      if (own[1] === 'SPAWN') {
        // Blender yaw: 0 = facing north (+Y), which glTF maps to -Z. Same convention as the player.
        room.spawns.set(id, { x: o.position.x, z: o.position.z, yaw: THREE.MathUtils.degToRad(Number(o.userData.yaw ?? 0)) });
        return;
      }
      if (own[1] === 'DOOR') room.doors.set(id, o);
      if (own[1] === 'ACTOR') room.actors.set(id, o);
      if (own[1] === 'LAMP') room.lamps.set(id, o);
      if (own[1] === 'PROP') room.props.set(id, o);
    }
    if (!(o instanceof THREE.Mesh)) return;
    const tag = tagOf(o);
    const kind = tag?.[1] ?? 'BAKED';
    const id = tag?.[2] ?? '';
    if (kind === 'COL') {
      room.colliders.push(new THREE.Box3().setFromObject(o));
      hide.push(o);
    } else if (kind === 'INT') {
      room.interactables.set(id, o);
      o.visible = false; // still raycastable: see Raycaster usage in main.ts
    } else if (kind === 'SWAP') {
      o.material = new THREE.MeshBasicMaterial({ color: 0xdedad2, side: THREE.DoubleSide });
      room.swaps.set(id, o);
    } else if (kind === 'BAKED') {
      // Baked: the light is in the texture, so draw it as-is.
      const src = o.material as THREE.MeshStandardMaterial;
      const map = src.map;
      if (map) {
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 4;
      }
      o.material = new THREE.MeshBasicMaterial({ map, color: map ? 0xffffff : src.color });
      src.dispose();
    } else {
      // Greybox, doors, people, lamps and props: flat colour, lit by the game's light for the time of day.
      const src = o.material as THREE.MeshStandardMaterial;
      o.material = new THREE.MeshLambertMaterial({
        color: src.color, side: THREE.DoubleSide, transparent: src.transparent, opacity: src.opacity,
        depthWrite: !src.transparent,
      });
      src.dispose();
    }
  });
  for (const o of hide) o.removeFromParent();
  return room;
}

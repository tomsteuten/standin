// Loads a room GLB exported by tools/blender/*.py and reads its naming conventions
// (see tools/blender/lib.py): BAKED*, COL_*, INT_*, SWAP_*, ACTOR_*, SPAWN.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface Room {
  root: THREE.Object3D;
  colliders: THREE.Box3[];
  /** Invisible hit boxes, keyed by id (INT_card -> "card"). */
  interactables: Map<string, THREE.Mesh>;
  /** Meshes whose picture the game swaps (SWAP_photo -> "photo"). */
  swaps: Map<string, THREE.Mesh>;
  /** People and things the game moves (ACTOR_val -> "val"), drawn in flat colour. */
  actors: Map<string, THREE.Object3D>;
  spawn: { x: number; z: number; yaw: number };
}

export async function loadRoom(url: string): Promise<Room> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;
  root.updateMatrixWorld(true);

  const colliders: THREE.Box3[] = [];
  const interactables = new Map<string, THREE.Mesh>();
  const swaps = new Map<string, THREE.Mesh>();
  const actors = new Map<string, THREE.Object3D>();
  let spawn = { x: 0, z: 0, yaw: 0 };
  const hide: THREE.Object3D[] = [];

  root.traverse((o) => {
    if (o.name === 'SPAWN') {
      // Blender yaw: 0 = facing north (+Y), which glTF maps to -Z. Same convention as the player.
      spawn = { x: o.position.x, z: o.position.z, yaw: THREE.MathUtils.degToRad(Number(o.userData.yaw ?? 0)) };
      return;
    }
    if (o.name.startsWith('ACTOR_')) actors.set(o.name.slice(6), o);
    if (!(o instanceof THREE.Mesh)) return;
    if (o.name.startsWith('COL_')) {
      colliders.push(new THREE.Box3().setFromObject(o));
      hide.push(o);
    } else if (o.name.startsWith('INT_')) {
      interactables.set(o.name.slice(4), o);
      o.visible = false; // still raycastable: see Raycaster usage in main.ts
    } else if (o.name.startsWith('SWAP_')) {
      o.material = new THREE.MeshBasicMaterial({ color: 0xdedad2, side: THREE.DoubleSide });
      swaps.set(o.name.slice(5), o);
    } else {
      // Baked: the light is in the texture, so draw it as-is.
      const src = o.material as THREE.MeshStandardMaterial;
      const map = src.map;
      if (map) {
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 4;
      }
      o.material = new THREE.MeshBasicMaterial({ map, color: map ? 0xffffff : src.color });
      src.dispose();
    }
  });
  for (const o of hide) o.removeFromParent();
  return { root, colliders, interactables, swaps, actors, spawn };
}

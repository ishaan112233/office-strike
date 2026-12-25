import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Joins meshes of a group that share a material, so hundreds of blocks cost a few draws. Nothing in them may move. */
export function mergeStatic(group: THREE.Object3D): void {
  const shared = new Map<THREE.Material, THREE.Mesh[]>();
  for (const o of group.children) {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material) || o.children.length) continue;
    shared.set(o.material, [...(shared.get(o.material) ?? []), o]);
  }
  for (const [material, meshes] of shared) {
    if (meshes.length < 2) continue;
    const parts = meshes.map((m) => {
      m.updateMatrix();
      return m.geometry.clone().applyMatrix4(m.matrix);
    });
    const joined = new THREE.Mesh(mergeGeometries(parts), material);
    joined.castShadow = meshes[0]!.castShadow;
    joined.receiveShadow = meshes[0]!.receiveShadow;
    group.remove(...meshes);
    group.add(joined);
  }
}

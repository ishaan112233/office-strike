import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { read } from './lod';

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

const joinedModels = new WeakMap<THREE.Object3D, THREE.Object3D>();

/**
 * A model whose parts never move apart, rebuilt with one mesh for each material: the same picture for far fewer
 * draw calls. Built once for each model, which is left as it was for whoever needs its parts.
 */
export function joinedParts(model: THREE.Object3D): THREE.Object3D {
  let out = joinedModels.get(model);
  if (!out) joinedModels.set(model, (out = join(model)));
  return out;
}

/** the model itself when a part cannot be joined, so it still shows */
function join(model: THREE.Object3D): THREE.Object3D {
  model.updateMatrixWorld(true);
  const toModel = model.matrixWorld.clone().invert();
  const shared = new Map<THREE.Material, THREE.Mesh[]>();
  let fixed = true;
  model.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (Array.isArray(o.material) || o instanceof THREE.SkinnedMesh || o instanceof THREE.InstancedMesh || o.morphTargetInfluences) fixed = false;
    else shared.set(o.material, [...(shared.get(o.material) ?? []), o]);
  });
  if (!fixed) return model;

  const out = new THREE.Group();
  out.position.copy(model.position);
  out.quaternion.copy(model.quaternion);
  out.scale.copy(model.scale);
  out.userData = { ...model.userData };
  for (const [material, meshes] of shared) {
    const parts = meshes.map((m) => placed(m, toModel.clone().multiply(m.matrixWorld)));
    const geometry = mergeGeometries(parts);
    if (!geometry) return model;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = meshes.some((m) => m.castShadow);
    mesh.receiveShadow = meshes.some((m) => m.receiveShadow);
    out.add(mesh);
  }
  return out;
}

/** a mesh's triangles where they sit in the model */
function placed(mesh: THREE.Mesh, at: THREE.Matrix4): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(mesh.geometry.attributes)) out.setAttribute(name, new THREE.BufferAttribute(read(a), a.itemSize));
  const index = mesh.geometry.index;
  const order = Uint32Array.from({ length: index?.count ?? out.getAttribute('position').count }, (_, i) => (index ? index.getX(i) : i));
  // a mirrored part must have its triangles turned round, or it shows inside out
  if (at.determinant() < 0) for (let i = 0; i < order.length; i += 3) [order[i + 1], order[i + 2]] = [order[i + 2]!, order[i + 1]!];
  out.setIndex(new THREE.BufferAttribute(order, 1));
  return out.applyMatrix4(at);
}

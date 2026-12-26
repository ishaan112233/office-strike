/** Lighter versions of a model for the distance, made once when it loads. They share the model's points and pictures. */
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import * as THREE from 'three';

/** used up to `within` metres; `keep` is the share of triangles left */
export const LEVELS = [{ within: 30, keep: 1 }, { within: 85, keep: 0.22 }, { within: 240, keep: 0.05 }];
const FEWEST = 250; // below this many triangles there is nothing to save

export interface Part {
  material: THREE.Material | THREE.Material[];
  /** where the part sits inside the model */
  matrix: THREE.Matrix4;
  /** one geometry per level */
  levels: THREE.BufferGeometry[];
  /** what casts the shadow */
  caster: THREE.BufferGeometry;
}

/** an attribute as plain numbers, however the file packed it */
export function read(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Float32Array {
  const out = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
  return out;
}

function lighter(full: THREE.BufferGeometry, keep: number, far: boolean): THREE.BufferGeometry {
  const triangles = (full.index?.count ?? 0) / 3;
  if (keep >= 1 || triangles <= FEWEST) return full;
  const indices = new Uint32Array(full.index!.array);
  const points = read(full.getAttribute('position'));
  const target = Math.max(FEWEST, Math.round(triangles * keep)) * 3;
  const uv = full.getAttribute('uv');
  // far away only the outline matters, so holes may close and seams may move
  const [fewer] = far
    ? MeshoptSimplifier.simplifySloppy(indices, points, 3, null, target, 0.08)
    : uv
      ? MeshoptSimplifier.simplifyWithAttributes(indices, points, 3, read(uv), 2, [1, 1], null, target, 0.05, ['Permissive'])
      : MeshoptSimplifier.simplify(indices, points, 3, target, 0.05);
  return withTriangles(full, fewer);
}

/** the same points and attributes, joined by other triangles */
function withTriangles(full: THREE.BufferGeometry, index: Uint32Array): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(full.attributes)) out.setAttribute(name, attribute);
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

/** A shadow is only an outline, so it needs far fewer triangles. This stays within 1% of the model's size. */
function outline(full: THREE.BufferGeometry): THREE.BufferGeometry {
  const triangles = (full.index?.count ?? 0) / 3;
  if (triangles <= FEWEST) return full;
  const [fewer] = MeshoptSimplifier.simplify(new Uint32Array(full.index!.array), read(full.getAttribute('position')), 3, FEWEST * 3, 0.01, ['Permissive']);
  return withTriangles(full, fewer);
}

export async function prepareParts(model: THREE.Object3D): Promise<Part[]> {
  await MeshoptSimplifier.ready;
  model.updateMatrixWorld(true);
  const parts: Part[] = [];
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const levels = LEVELS.map(({ keep }, i) => lighter(o.geometry, keep, i === LEVELS.length - 1));
    parts.push({ material: o.material, matrix: o.matrixWorld.clone(), levels, caster: outline(o.geometry) });
  });
  return parts;
}

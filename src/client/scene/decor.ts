/** Draws the non-colliding scenery inside a map: leaves, bushes, grass, vines, crane arms. Instanced, so cheap. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Decor } from '../../core/types';
import { leafCluster, leafMaterial } from './foliage';

interface Kind { geometry: () => THREE.BufferGeometry; colors: number[]; shadow?: boolean; leafy?: boolean }

/** a fan of thin blades */
function tuft(): THREE.BufferGeometry {
  return mergeGeometries(
    [0, 1, 2, 3, 4].map((i) => new THREE.ConeGeometry(0.09, 1, 3).translate(0, 0.5, 0).rotateZ((i - 2) * 0.28).rotateY(i * 1.3)),
  );
}

/** strands hanging down from the origin */
function vine(): THREE.BufferGeometry {
  const leaves: THREE.BufferGeometry[] = [];
  for (let strand = 0; strand < 5; strand++) {
    const length = 0.45 + ((strand * 7) % 5) / 9;
    for (let y = 0; y < length; y += 0.12) {
      leaves.push(new THREE.IcosahedronGeometry(0.07, 0).scale(1, 1, 0.45).translate((strand - 2) * 0.16 + Math.sin(y * 17 + strand) * 0.05, -y, 0));
    }
  }
  return mergeGeometries(leaves);
}

/** the arm of a tower crane, one unit long */
function jib(): THREE.BufferGeometry {
  const bar = (w: number, h: number, d: number, x: number, y: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, 0);
  return mergeGeometries([bar(1, 0.018, 0.04, 0.35, 0), bar(1, 0.012, 0.012, 0.35, 0.04), bar(0.12, 0.08, 0.05, -0.12, -0.03), bar(0.004, 0.3, 0.004, 0.75, -0.15)]);
}

const KINDS: Record<string, Kind> = {
  // tints are pale because the leaf picture already carries the green
  canopy: { geometry: () => leafCluster([[0, 0.2, 0, 0.85], [0.6, -0.1, 0.2, 0.6], [-0.55, 0, -0.3, 0.65], [0.1, 0.7, -0.2, 0.55], [-0.2, -0.2, 0.6, 0.55]], 70, 0.42), colors: [0x93a878, 0xb0c092, 0x7c906c], shadow: true, leafy: true },
  bush: { geometry: () => leafCluster([[0, 0.45, 0, 0.6], [0.5, 0.3, 0.1, 0.4], [-0.45, 0.3, -0.2, 0.45]], 55, 0.34), colors: [0xa8b890, 0x9aa87c, 0x82946c], shadow: true, leafy: true },
  grass: { geometry: tuft, colors: [0x6f9b3c, 0x8aad46, 0x517a2e] },
  vine: { geometry: vine, colors: [0x487a2b, 0x35601f] },
  jib: { geometry: jib, colors: [0xe0a21b] },
};

export function buildDecor(items: Decor[]): THREE.Group {
  const group = new THREE.Group();
  const byKind = new Map<string, Decor[]>();
  for (const d of items) byKind.set(d.kind, [...(byKind.get(d.kind) ?? []), d]);
  const at = new THREE.Object3D();
  const leaves = leafMaterial();
  for (const [name, list] of byKind) {
    const kind = KINDS[name];
    if (!kind) continue;
    const mesh = new THREE.InstancedMesh(kind.geometry(), kind.leafy ? leaves : new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), list.length);
    list.forEach((d, i) => {
      at.position.set(d.pos.x, d.pos.y, d.pos.z);
      at.rotation.set(0, d.turn, 0);
      at.scale.setScalar(d.size);
      at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix);
      mesh.setColorAt(i, new THREE.Color(kind.colors[i % kind.colors.length]!));
    });
    mesh.castShadow = !!kind.shadow;
    // shadows must follow the leaf outlines, not the square cards
    if (kind.leafy) mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leaves.map, alphaTest: 0.5 });
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

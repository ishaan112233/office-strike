/** Draws the non-colliding scenery inside a map: leaves, bushes, grass, vines, crane arms. Instanced, so cheap. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Decor } from '../../core/types';

interface Kind { geometry: () => THREE.BufferGeometry; colors: number[]; shadow?: boolean }

const blob = (parts: [number, number, number, number][]) =>
  mergeGeometries(parts.map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, 1).translate(x, y, z)));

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
  canopy: { geometry: () => blob([[0, 0.2, 0, 0.8], [0.6, -0.1, 0.2, 0.55], [-0.55, 0, -0.3, 0.6], [0.1, 0.7, -0.2, 0.5], [-0.2, -0.2, 0.6, 0.5]]), colors: [0x3f6b2a, 0x56822f, 0x2f5524], shadow: true },
  bush: { geometry: () => blob([[0, 0.45, 0, 0.6], [0.5, 0.3, 0.1, 0.4], [-0.45, 0.3, -0.2, 0.45]]), colors: [0x4a7a2c, 0x668f38, 0x38602a], shadow: true },
  grass: { geometry: tuft, colors: [0x6f9b3c, 0x8aad46, 0x517a2e] },
  vine: { geometry: vine, colors: [0x487a2b, 0x35601f] },
  jib: { geometry: jib, colors: [0xe0a21b] },
};

export function buildDecor(items: Decor[]): THREE.Group {
  const group = new THREE.Group();
  const byKind = new Map<string, Decor[]>();
  for (const d of items) byKind.set(d.kind, [...(byKind.get(d.kind) ?? []), d]);
  const at = new THREE.Object3D();
  for (const [name, list] of byKind) {
    const kind = KINDS[name];
    if (!kind) continue;
    const mesh = new THREE.InstancedMesh(kind.geometry(), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), list.length);
    list.forEach((d, i) => {
      at.position.set(d.pos.x, d.pos.y, d.pos.z);
      at.rotation.set(0, d.turn, 0);
      at.scale.setScalar(d.size);
      at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix);
      mesh.setColorAt(i, new THREE.Color(kind.colors[i % kind.colors.length]!));
    });
    mesh.castShadow = !!kind.shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

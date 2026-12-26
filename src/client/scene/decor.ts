/** Draws the non-colliding scenery inside a map: leaves, bushes, grass, vines, crane arms. Instanced, so cheap. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Decor } from '../../core/types';
import { splitByArea } from './cells';
import { leafCluster, leafMaterial } from './foliage';
import type { Look } from './look';
import { SITE_KINDS } from './siteDecor';

export interface Kind {
  geometry: () => THREE.BufferGeometry;
  colors: number[];
  shadow?: boolean;
  leafy?: boolean;
  /** its own surface instead of flat colour */
  material?: (look: Look) => THREE.Material;
}

/** a fan of thin blades */
function tuft(): THREE.BufferGeometry {
  return mergeGeometries(
    [0, 1, 2, 3, 4].map((i) => new THREE.ConeGeometry(0.09, 1, 3).translate(0, 0.5, 0).rotateZ((i - 2) * 0.28).rotateY(i * 1.3)),
  );
}

/** a curtain of leaves hanging from the origin, one unit long, thinning towards the bottom */
function ivy(): THREE.BufferGeometry {
  return leafCluster([[-0.22, -0.1, 0, 0.2], [0.04, -0.14, 0, 0.24], [0.27, -0.08, 0, 0.18], [-0.1, -0.36, 0, 0.17], [0.16, -0.44, 0, 0.15], [-0.04, -0.66, 0, 0.11], [0.18, -0.84, 0, 0.07]], 34, 0.17).scale(1, 1, 0.3);
}

/** the arm of a tower crane, one unit long */
function jib(): THREE.BufferGeometry {
  const bar = (w: number, h: number, d: number, x: number, y: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, 0);
  return mergeGeometries([bar(1, 0.018, 0.04, 0.35, 0), bar(1, 0.012, 0.012, 0.35, 0.04), bar(0.12, 0.08, 0.05, -0.12, -0.03), bar(0.004, 0.3, 0.004, 0.75, -0.15)]);
}

const KINDS: Record<string, Kind> = {
  ...SITE_KINDS,
  // tints are pale because the leaf picture already carries the green
  canopy: { geometry: () => leafCluster([[0, 0.2, 0, 0.85], [0.6, -0.1, 0.2, 0.6], [-0.55, 0, -0.3, 0.65], [0.1, 0.7, -0.2, 0.55], [-0.2, -0.2, 0.6, 0.55]], 70, 0.42), colors: [0x748560, 0x8c9970, 0x5f7152], shadow: true, leafy: true },
  bush: { geometry: () => leafCluster([[0, 0.45, 0, 0.6], [0.5, 0.3, 0.1, 0.4], [-0.45, 0.3, -0.2, 0.45]], 55, 0.34), colors: [0x84936c, 0x75845c, 0x63754e], shadow: true, leafy: true },
  grass: { geometry: tuft, colors: [0x6d7f42, 0x87904e, 0x55682f] },
  ivy: { geometry: ivy, colors: [0x7d8f66, 0x93a074, 0x66794f], shadow: true, leafy: true },
  jib: { geometry: jib, colors: [0xe0a21b] },
};

/** a kind with more triangles than this on one map is split by area, so what is behind is not drawn */
const HEAVY = 20_000;
const PATCH_M = 64;

export function buildDecor(items: Decor[], look: Look): THREE.Group {
  const group = new THREE.Group();
  const byKind = new Map<string, Decor[]>();
  for (const d of items) byKind.set(d.kind, [...(byKind.get(d.kind) ?? []), d]);
  const at = new THREE.Object3D();
  const leaves = leafMaterial();
  for (const [name, list] of byKind) {
    const kind = KINDS[name];
    if (!kind) continue;
    const geometry = kind.geometry();
    const material = kind.leafy ? leaves : kind.material?.(look) ?? new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true });
    // shadows must follow the leaf outlines, not the square cards
    const depth = kind.leafy ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leaves.map, alphaTest: 0.5 }) : undefined;
    const tinted = list.map((d, i) => ({ ...d, color: kind.colors[i % kind.colors.length]! }));
    const triangles = ((geometry.index?.count ?? geometry.getAttribute('position').count) / 3) * list.length;
    for (const patch of triangles > HEAVY ? splitByArea(tinted, PATCH_M) : [tinted]) {
      const mesh = new THREE.InstancedMesh(geometry, material, patch.length);
      patch.forEach((d, i) => {
        at.position.set(d.pos.x, d.pos.y, d.pos.z);
        at.rotation.set(0, d.turn, 0);
        at.scale.setScalar(d.size);
        at.updateMatrix();
        mesh.setMatrixAt(i, at.matrix);
        mesh.setColorAt(i, new THREE.Color(d.color));
      });
      mesh.castShadow = !!kind.shadow;
      if (depth) mesh.customDepthMaterial = depth;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  return group;
}

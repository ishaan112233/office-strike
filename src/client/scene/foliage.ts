/** Leafy shapes built from many small cards, each showing a sprig of leaves. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { leafSprig } from './textures';

/** Cards scattered through balls given as [x, y, z, radius]. Lit as one round mass, not as flat cards. */
export function leafCluster(balls: [number, number, number, number][], cardsPerBall: number, card: number): THREE.BufferGeometry {
  let seed = 3;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cards: THREE.BufferGeometry[] = [];
  const spot = new THREE.Vector3();
  for (const [x, y, z, r] of balls) {
    for (let i = 0; i < cardsPerBall; i++) {
      spot.set(next() - 0.5, next() - 0.5, next() - 0.5).normalize().multiplyScalar(r * (0.55 + next() * 0.45));
      const g = new THREE.PlaneGeometry(card, card)
        .rotateZ(next() * Math.PI * 2)
        .rotateX((next() - 0.5) * 2.2)
        .rotateY(next() * Math.PI * 2)
        .translate(x + spot.x, y + spot.y, z + spot.z);
      const out = spot.clone().normalize();
      out.y = out.y * 0.6 + 0.5;
      out.normalize();
      const normal = g.getAttribute('normal') as THREE.BufferAttribute;
      for (let v = 0; v < normal.count; v++) normal.setXYZ(v, out.x, out.y, out.z);
      cards.push(g);
    }
  }
  return mergeGeometries(cards);
}

export function leafMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ map: leafSprig(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 });
  // keep the outward normals on both faces, so the back of a card is not black
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
  };
  return material;
}

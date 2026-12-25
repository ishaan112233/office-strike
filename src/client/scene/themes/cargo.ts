import * as THREE from 'three';
import { blockMaker } from './blocks';
import type { Theme } from './types';

/** The ship's hull, the sea, harbour cranes and the bridge tower. */
function scenery(half: number): THREE.Group {
  const group = new THREE.Group();
  const block = blockMaker(group);
  block(half * 2 + 1, 9, half * 2 + 1, 0, -5.6, 0, 0x7a2a22);
  // painted walkway lines along the deck
  for (const x of [-7.6, 7.6]) block(0.22, 0.02, half * 2 - 8, x, 0.012, 0, 0xe3b113);
  for (let z = -half + 8; z < half - 8; z += 9) block(0.18, 0.02, 4, 0, 0.011, z, 0xd9dde0);
  // bridge windows
  for (const y of [6, 12, 18, 24]) for (let x = -12; x <= 12; x += 4) block(2.4, 2, 0.2, x, y, -half - 1.9, 0x2b4a66);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: 0x1d5570, roughness: 0.25, metalness: 0.35 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -9;
  group.add(sea);
  // bridge tower of the ship
  block(30, 26, 14, 0, 13, -half - 9, 0xe8ecee);
  block(36, 4, 16, 0, 28, -half - 9, 0x22303c);
  block(3, 14, 3, 8, 37, -half - 9, 0xc0392b);
  for (const side of [-1, 1]) {
    for (const z of [-110, -30, 60, 140]) {
      const x = side * (half + 70);
      for (const dz of [-9, 9]) block(3, 60, 3, x, 21, z + dz, 0xd9822b);
      block(70, 4, 6, x - side * 18, 52, z, 0xd9822b);
      block(8, 6, 8, x - side * 40, 47, z, 0x2c3e50);
    }
  }
  return group;
}

export const cargoTheme: Theme = {
  sky: { top: [0.2, 0.45, 0.78], horizon: [0.78, 0.86, 0.92] },
  fog: { color: 0xbfd3e0, near: 180, far: 700 },
  sun: 0xfff1d6,
  scenery,
};

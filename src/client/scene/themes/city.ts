import * as THREE from 'three';
import { blockMaker } from './blocks';
import type { Theme } from './types';

/** Dead towers draped in green beyond the wall. */
function scenery(half: number): THREE.Group {
  const group = new THREE.Group();
  const block = blockMaker(group);
  block(half * 6, 1, half * 6, 0, -1.6, 0, 0x3f5230);
  const stone = [0x6f7478, 0x83796c, 0x5f6b66, 0x8b8f86];
  for (let i = 0; i < 46; i++) {
    const angle = (i / 46) * Math.PI * 2;
    const r = half + 45 + ((i * 53) % 90);
    const x = Math.sin(angle) * r;
    const z = Math.cos(angle) * r;
    const h = 18 + ((i * 29) % 55);
    const w = 12 + ((i * 7) % 10);
    block(w, h, w, x, h / 2 - 1, z, stone[i % stone.length]!);
    block(w * 0.6, h * 0.18, w * 0.5, x + 2, h + h * 0.08, z, stone[(i + 1) % stone.length]!); // broken top
    for (let k = 0; k < 4; k++) block(w * 0.45, 3 + ((i + k) % 5), w + 0.4, x + ((k % 3) - 1) * w * 0.3, h * (0.15 + 0.22 * k), z, 0x3e6b2c);
  }
  return group;
}

export const cityTheme: Theme = {
  sky: { top: [0.36, 0.52, 0.6], horizon: [0.74, 0.8, 0.7] },
  fog: { color: 0xaebda4, near: 110, far: 520 },
  sun: 0xfff0c8,
  scenery,
};

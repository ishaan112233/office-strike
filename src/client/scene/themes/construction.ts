import * as THREE from 'three';
import { blockMaker } from './blocks';
import type { Theme } from './types';

/** Bare soil and a skyline of unfinished towers around the hoarding. */
function scenery(half: number): THREE.Group {
  const group = new THREE.Group();
  const block = blockMaker(group);
  block(half * 6, 1, half * 6, 0, -1.6, 0, 0x7a6245);
  for (let i = 0; i < 28; i++) {
    const angle = (i / 28) * Math.PI * 2;
    const r = half + 60 + ((i * 37) % 70);
    const x = Math.sin(angle) * r;
    const z = Math.cos(angle) * r;
    const floors = 4 + ((i * 13) % 9);
    for (let f = 0; f < floors; f++) {
      block(22, 0.6, 18, x, f * 4 + 4, z, 0x9d9a93);
      for (const dx of [-10, 10]) for (const dz of [-8, 8]) block(1, 4, 1, x + dx, f * 4 + 2, z + dz, 0x86837c);
    }
    if (i % 4 === 0) {
      block(1.6, floors * 4 + 30, 1.6, x + 16, (floors * 4 + 30) / 2, z, 0xe0a21b);
      block(36, 1.2, 1.2, x + 2, floors * 4 + 30, z, 0xe0a21b);
    }
  }
  return group;
}

export const constructionTheme: Theme = {
  sky: { top: [0.3, 0.5, 0.75], horizon: [0.93, 0.85, 0.72] },
  fog: { color: 0xd9c7a8, near: 150, far: 620 },
  sun: 0xffe2b0,
  scenery,
};

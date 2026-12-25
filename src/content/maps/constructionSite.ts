/** Construction site: half built concrete frames you can get up onto, material stacks and tower cranes. */
import type { MapDef } from '../../core/types';
import { createBuilder } from './builder';

const HALF = 180;
const CELL = 28;
const FLOOR = 3.2;
const b = createBuilder(20261226);

/** pillars, one floor slab with stairs up to it, and a few waist high walls on top */
function frame(x: number, z: number): void {
  for (const dx of [-6, 0, 6]) for (const dz of [-5, 5]) b.add('concrete', x + dx, 0, z + dz, 0.5, FLOOR - 0.25, 0.5);
  b.add('concrete', x, FLOOR - 0.25, z, 13, 0.25, 11);
  b.stairs(x - 6.8, z - 3, FLOOR);
  b.add('concrete', x + 3, FLOOR, z + 5.3, 6, 1.1, 0.3);
  b.add('concrete', x - 4, FLOOR, z - 5.3, 4, 1.1, 0.3);
  for (const dx of [-6, 6]) for (const dz of [-5, 5]) b.add('beam', x + dx, FLOOR, z + dz, 0.25, 3, 0.25);
  b.add('beam', x, FLOOR + 3, z - 5, 12.5, 0.3, 0.3);
  b.add('beam', x, FLOOR + 3, z + 5, 12.5, 0.3, 0.3);
  b.add('concrete', x + 2, 0, z, 0.4, 2.4, 5);
}

const layouts: ((x: number, z: number) => void)[] = [
  frame,
  (x, z) => { // pipe stacks
    for (const dz of [-3, 3]) { b.add('pipe', x, 0, z + dz, 6, 1.1, 1.1); b.add('pipe', x, 0, z + dz + 1.15, 6, 1.1, 1.1); b.add('pipe', x, 1.1, z + dz + 0.6, 6, 1.1, 1.1); }
    b.crate(x + 4, z - 3);
  },
  (x, z) => { // block walls
    b.add('concrete', x - 4, 0, z, 0.4, 2.6, 9);
    b.add('concrete', x, 0, z - 4.5, 8.4, 1.3, 0.4);
    b.add('concrete', x + 5, 0, z + 2, 0.4, 2.6, 6);
    b.barrel(x + 2, z + 4);
  },
  (x, z) => { // pallets
    b.crate(x, z, 1.8); b.crate(x + 1.6, z); b.crate(x + 1.6, z + 1.3); b.crate(x - 6, z + 4); b.crate(x - 6, z + 5.3); b.crate(x + 5, z - 6, 1.8);
  },
  (x, z) => { // sand and gravel heaps, walkable in steps
    for (let i = 0; i < 6; i++) b.add('sand', x, 0, z, 9 - i * 1.3, (i + 1) * 0.3, 9 - i * 1.3);
  },
  (x, z) => { // site cabins, with a crate to reach the roof
    b.add('container', x, 0, z - 3, 8, 2.6, 3, b.pick([0x2874a6, 0xd5d8dc, 0xb9770e]));
    b.crate(x + 2, z - 0.85);
    b.add('container', x - 2, 0, z + 5, 3, 2.6, 6, b.pick([0x2874a6, 0x1e8449]));
  },
];

b.arena(HALF, 'dirt', 'fence');
const count = Math.floor((HALF * 2) / CELL);
for (let i = 0; i < count; i++) {
  for (let j = 0; j < count; j++) {
    const x = -HALF + CELL * (i + 0.5) + (j % 2 ? 3 : -3);
    const z = -HALF + CELL * (j + 0.5);
    if (Math.abs(x) < 9) continue; // the access road: the long sniper view
    (b.random() < 0.3 ? frame : b.pick(layouts))(x, z);
    // loose cover between the plots, so there is no long walk in the open
    b.pick([
      () => { b.crate(x + 12, z + 13); b.barrel(x + 13.4, z + 12.6); },
      () => b.add('concrete', x + 12, 0, z + 13, 3.5, 1.2, 0.5),
      () => b.add('pipe', x + 12, 0, z + 13, 4, 1.1, 1.1),
    ])();
    if (i % 3 === 1 && j % 3 === 1) b.spawns.push({ x, y: 0, z: z + 10 });
  }
}
for (let z = -150; z <= 150; z += 30) b.crate((z / 30) % 2 ? 5 : -5, z, 1.3);
for (const [x, z] of [[-40, -50], [55, 60]] as const) {
  b.add('crane', x, 0, z, 2, 34, 2);
  b.decorate('jib', x, 34, z, 40, x > 0 ? 2.6 : 0.4);
}
b.spawns.push({ x: 0, y: 0, z: 20 }, { x: 0, y: 0, z: -20 }, { x: 4, y: 0, z: 165 }, { x: -4, y: 0, z: -165 });

export const constructionSite: MapDef = { id: 'construction-site', name: 'Construction site', theme: 'construction', boxes: b.boxes, spawns: b.spawns, decor: b.decor };

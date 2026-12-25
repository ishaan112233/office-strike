/** A ruined city taken back by plants: broken buildings, wrecked cars, rubble and trees. */
import type { MapDef } from '../../core/types';
import { createBuilder } from './builder';

const HALF = 180;
const CELL = 28;
const b = createBuilder(20261227);
const BRICK = [0xa8695a, 0x9a8f80, 0x7f8a8c, 0xb59a74, 0x8d6e63];

function tree(x: number, z: number): void {
  const height = 4 + b.random() * 3;
  b.add('trunk', x, 0, z, 0.6, height, 0.6);
  b.decorate('canopy', x, height, z, 2.2 + b.random() * 1.6, b.random() * 6);
}
const bush = (x: number, z: number) => b.decorate('bush', x, 0, z, 0.6 + b.random() * 0.8, b.random() * 6);

/** A shell of a building: walls with door gaps, broken to different heights, with vines on them. */
function ruin(x: number, z: number): void {
  const color = b.pick(BRICK);
  const tall = () => b.pick([2.6, 5, 7.5, 11]);
  const wall = (cx: number, cz: number, w: number, d: number, h: number) => {
    b.add('building', cx, 0, cz, w, h, d, color);
    b.decorate('vine', cx + (w < d ? 0.3 : 0), h, cz + (w < d ? 0 : 0.3), Math.min(h, 2 + b.random() * 4), w < d ? Math.PI / 2 : 0);
  };
  wall(x - 4.5, z - 6, 5, 0.5, tall());
  wall(x + 4.5, z - 6, 5, 0.5, tall());
  wall(x - 7, z - 2.5, 0.5, 7, tall());
  wall(x + 7, z + 1, 0.5, 10, tall());
  wall(x - 3, z + 6, 8, 0.5, b.pick([1.3, 2.6]));
  bush(x - 6, z + 5);
  bush(x + 5, z - 5);
}

/** body and cabin: get onto the bonnet, then the roof */
function car(x: number, z: number): void {
  const color = b.pick([0x8e4b32, 0x546e7a, 0xc9a227, 0x6d7f5a, 0x9e9e9e]);
  b.add('car', x, 0, z, 4.4, 0.9, 1.9, color);
  b.add('car', x - 0.4, 0.9, z, 2.3, 0.7, 1.8, color);
  bush(x + 2.6, z + 0.6);
}

const layouts: ((x: number, z: number) => void)[] = [
  ruin,
  (x, z) => { car(x - 3, z - 3); car(x + 4, z + 3); tree(x + 3, z - 6); },
  (x, z) => { // rubble mound
    for (let i = 0; i < 5; i++) b.add('rubble', x + i * 0.3, 0, z - i * 0.2, 8 - i * 1.4, (i + 1) * 0.34, 7 - i * 1.2);
    b.crate(x + 6, z + 4);
    tree(x - 6, z + 5);
  },
  (x, z) => { // small park
    for (const [dx, dz] of [[-6, -5], [5, -4], [-3, 5], [6, 6]] as const) tree(x + dx, z + dz);
    b.add('rubble', x, 0, z, 5, 1.2, 1);
    for (let i = 0; i < 6; i++) bush(x - 7 + b.random() * 14, z - 7 + b.random() * 14);
  },
  (x, z) => { // flat roofed shop, stairs to the roof
    b.add('building', x + 1, 0, z, 9, 3.2, 7, b.pick(BRICK));
    b.stairs(x - 3.8, z + 2, 3.2);
    b.add('building', x + 3, 3.2, z - 3.3, 5, 1.1, 0.4, 0x8d8477);
    b.decorate('vine', x + 1, 3.2, z + 3.6, 3);
    tree(x + 8, z + 6);
  },
];

b.arena(HALF, 'street', 'fence');
const count = Math.floor((HALF * 2) / CELL);
for (let i = 0; i < count; i++) {
  for (let j = 0; j < count; j++) {
    const x = -HALF + CELL * (i + 0.5) + (j % 2 ? 3 : -3);
    const z = -HALF + CELL * (j + 0.5);
    if (Math.abs(x) < 9) continue; // the avenue: the long sniper view
    (b.random() < 0.3 ? ruin : b.pick(layouts))(x, z);
    // loose cover between the plots, so there is no long walk in the open
    b.pick([
      () => tree(x + 12, z + 13),
      () => { b.add('rubble', x + 12, 0, z + 13, 3.5, 1.2, 0.9); b.decorate('bush', x + 14.4, 0, z + 13, 1.1); },
      () => { b.add('rubble', x + 12, 0, z + 13, 1.8, 1.8, 1.8); b.decorate('bush', x + 12, 0, z + 14.5, 1.3); },
    ])();
    if (i % 3 === 1 && j % 3 === 1) b.spawns.push({ x, y: 0, z: z + 10.5 });
  }
}
for (let z = -150; z <= 150; z += 34) car((z / 34) % 2 ? 4 : -4, z);
for (let i = 0; i < 900; i++) b.decorate('grass', -HALF + b.random() * HALF * 2, 0, -HALF + b.random() * HALF * 2, 0.3 + b.random() * 0.5, b.random() * 6);
b.spawns.push({ x: 0, y: 0, z: 18 }, { x: 0, y: 0, z: -18 }, { x: 5, y: 0, z: 165 }, { x: -5, y: 0, z: -165 });

export const overgrownCity: MapDef = { id: 'overgrown-city', name: 'Overgrown city', theme: 'city', boxes: b.boxes, spawns: b.spawns, decor: b.decor };

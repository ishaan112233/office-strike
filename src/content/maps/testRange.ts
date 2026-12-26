import type { Box, MapDef, Vec3 } from '../../core/types';

const HALF = 200;
const box = (x: number, y: number, z: number, w: number, h: number, d: number): Box => ({ center: { x, y, z }, size: { x: w, y: h, z: d } });

const floor = box(0, -0.5, 0, HALF * 2, 1, HALF * 2);
const walls = [
  box(0, 2, -HALF, HALF * 2, 4, 1), box(0, 2, HALF, HALF * 2, 4, 1),
  box(-HALF, 2, 0, 1, 4, HALF * 2), box(HALF, 2, 0, 1, 4, HALF * 2),
];
const grid = [-60, -36, -12, 12, 36, 60];
const cover = grid.flatMap((x, i) => grid.map((z, j) => ((i + j) % 2 ? box(x, 1.5, z, 6, 3, 2) : box(x, 0.5, z, 3, 1, 3))));

const spawns: Vec3[] = Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * Math.PI * 2;
  return { x: Math.round(Math.sin(angle) * 45), y: 0, z: Math.round(Math.cos(angle) * 45) };
});

export const testRange: MapDef = { id: 'test-range', surface: 'concrete', boxes: [floor, ...walls, ...cover], spawns };

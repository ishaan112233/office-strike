/** An unfinished concrete building you can walk into: columns, floors, stairs and half built walls. */
import type { Builder } from '../builder';

export const BAY = 5;
export const FLOOR = 3.2;
const SLAB = 0.25;
const COLUMN = 0.45;
const WALL = 0.25;
const FLIGHT = 5.5; // length of one stair flight
const CLEAR = FLOOR - SLAB;

export interface Plan {
  /** size in bays; at least 2 by 2, so the stairs fit */
  bays: [number, number];
  floors: number;
  walls: 'brick' | 'render';
}
type Side = 'door' | 'window' | 'full' | 'low' | 'open';

/** One bay of wall. `along` says which way it runs. */
function wall(b: Builder, kind: string, side: Side, x: number, z: number, bottom: number, along: 'x' | 'z'): void {
  const length = BAY - COLUMN;
  const piece = (offset: number, up: number, size: number, height: number) =>
    along === 'x'
      ? b.add(kind, x + offset, bottom + up, z, size, height, WALL)
      : b.add(kind, x, bottom + up, z + offset, WALL, height, size);
  const jamb = (width: number, up: number, height: number) => {
    for (const s of [-1, 1]) piece((s * (length - width)) / 2, up, width, height);
  };
  if (side === 'full') piece(0, 0, length, CLEAR);
  if (side === 'low') piece(0, 0, length, b.pick([0.9, 1.3]));
  if (side === 'door') { jamb(1.5, 0, 2.3); piece(0, 2.3, length, CLEAR - 2.3); }
  if (side === 'window') { piece(0, 0, length, 1); jamb(1.1, 1, 1.3); piece(0, 2.3, length, CLEAR - 2.3); }
}

export function building(b: Builder, x: number, z: number, { bays: [nx, nz], floors, walls }: Plan): void {
  const w = nx * BAY;
  const d = nz * BAY;
  const x0 = x - w / 2;
  const z0 = z - d / 2;
  const stairEnd = x0 + 8;
  /** flights take turns in two lanes, so one is never under the next */
  const lane = (level: number) => z0 + (level % 2 ? 1.15 : 3.15);

  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= nz; j++) {
      const [cx, cz] = [x0 + i * BAY, z0 + j * BAY];
      for (let k = 0; k < floors; k++) b.add('render', cx, k * FLOOR, cz, COLUMN, CLEAR, COLUMN);
      // the floor that never got built: stubs with bare steel
      const stub = 0.3 + b.random() * 1.1;
      b.add('render', cx, floors * FLOOR, cz, COLUMN, stub, COLUMN);
      b.decorate('rebar', cx, floors * FLOOR + stub, cz, 0.7 + b.random() * 0.5, b.random() * 6);
    }
  }

  b.add('concrete', x, 0, z, w + 0.6, 0.04, d + 0.6); // the ground slab

  for (let level = 1; level <= floors; level++) {
    const y = level * FLOOR - SLAB;
    const slab = (xa: number, xb: number, za: number, zb: number) => b.add('concrete', (xa + xb) / 2, y, (za + zb) / 2, xb - xa, SLAB, zb - za);
    // the roof is often one bay short
    const east = x0 + w + 0.3 - (level === floors && nx > 2 && b.random() < 0.6 ? BAY : 0);
    const [west, north, south] = [x0 - 0.3, z0 - 0.3, z0 + d + 0.3];
    const [a, c] = [lane(level) - 0.85, lane(level) + 0.85];
    slab(west, east, north, a);
    slab(west, east, c, south);
    slab(west, stairEnd - FLIGHT, a, c);
    slab(stairEnd, east, a, c);
    b.stairs(stairEnd - 0.275, lane(level), FLOOR, 1.6, (level - 1) * FLOOR);
  }

  for (let level = 0; level < floors; level++) {
    const bottom = level * FLOOR;
    const choose = (): Side => level === 0
      ? b.pick<Side>(['door', 'window', 'window', 'full', 'open', 'low'])
      : b.pick<Side>(['window', 'window', 'full', 'low', 'low', 'open']);
    for (let i = 0; i < nx; i++) {
      const at = x0 + BAY * (i + 0.5);
      const front = level === 0 && i === Math.floor(nx / 2) ? 'door' : null;
      wall(b, walls, front ?? choose(), at, z0, bottom, 'x');
      wall(b, walls, front ?? choose(), at, z0 + d, bottom, 'x');
    }
    for (let j = 0; j < nz; j++) {
      const at = z0 + BAY * (j + 0.5);
      // keep the foot of the stairs open
      wall(b, walls, level === 0 && j === 0 ? 'door' : choose(), x0, at, bottom, 'z');
      wall(b, walls, choose(), x0 + w, at, bottom, 'z');
    }
    // things left lying inside
    const inside = () => [x0 + 9 + b.random() * (w - 10), z0 + 5.8 + b.random() * (d - 6.8)] as const;
    b.pick([
      () => b.prop('cement-bag', ...inside(), 1, bottom),
      () => b.prop('wooden-pallet', ...inside(), 0, bottom),
      () => b.prop('barrel', ...inside(), 0, bottom),
      () => b.prop('ladder', ...inside(), 2, bottom),
      () => b.prop('crate', ...inside(), 1, bottom),
    ])();
    const [px, pz] = inside();
    b.decorate('planks', px, bottom, pz, 0.8 + b.random() * 0.4, b.random() * 6);
  }
}

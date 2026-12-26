/** A finished building you can walk into: floors joined by stairs, windows to shoot from, and a roof. */
import type { Built, Site } from './site';

const BAY = 5;
const FLOOR = 3.2;
const SLAB = 0.25;
const WALL = 0.3;
const CLEAR = FLOOR - SLAB;
const FLIGHT = 5.5; // length of one stair flight
const STEPS = 10;
const PARAPET = 1;

export interface BlockPlan {
  /** size in bays of 5 m; at least 2 by 2, so the stairs fit */
  bays: [number, number];
  floors: number;
  walls: { kind: 'paint' | 'brick'; color?: number };
  /** frames, ledges and cornices */
  trim: number;
  /** width of each window opening */
  window: number;
  /** `gate` is a wide loading door */
  entrance: 'door' | 'gate';
  /** `deck` can be walked on; `gable` and `flat` cannot be reached */
  roof: { kind: 'deck' | 'gable' | 'flat'; color: number; cabin?: boolean };
}

interface Opening { width: number; from: number; to: number }

export function block(site: Site, x: number, z: number, plan: BlockPlan): Built {
  const { bays: [nx, nz], floors, walls, trim } = plan;
  const [w, d] = [nx * BAY, nz * BAY];
  const [x0, z0, x1, z1] = [x - w / 2, z - d / 2, x + w / 2, z + d / 2];
  const deck = plan.roof.kind === 'deck';
  const flights = deck ? floors : floors - 1;
  const stairEnd = x0 + 8;
  /** flights take turns in two lanes, so one is never under the next */
  const lane = (level: number) => z0 + (level % 2 ? 1.15 : 3.15);
  const box = (kind: string, xa: number, xb: number, za: number, zb: number, bottom: number, h: number, color?: number) =>
    site.add(kind, (xa + xb) / 2, bottom, (za + zb) / 2, xb - xa, h, zb - za, color);

  /** one bay of an outer wall: `side` faces +1 or -1 across the line it runs along */
  function wall(along: 'x' | 'z', from: number, to: number, line: number, side: 1 | -1, bottom: number, hole?: Opening): void {
    const piece = (a: number, b: number, up: number, h: number, depth = WALL, out = 0, kind: string = walls.kind, color = walls.color) => {
      const [c, t] = [line + side * out, depth / 2];
      if (along === 'x') box(kind, a, b, c - t, c + t, bottom + up, h, color);
      else box(kind, c - t, c + t, a, b, bottom + up, h, color);
    };
    if (!hole) return piece(from, to, 0, CLEAR);
    const mid = (from + to) / 2;
    const [a, b] = [mid - hole.width / 2, mid + hole.width / 2];
    piece(from, a, 0, CLEAR);
    piece(b, to, 0, CLEAR);
    if (hole.from > 0) piece(a, b, 0, hole.from);
    piece(a, b, hole.to, CLEAR - hole.to);
    // a ledge below and a beam above, standing a little proud of the wall
    for (const up of hole.from > 0 ? [hole.from - 0.1, hole.to] : [hole.to]) piece(a - 0.12, b + 0.12, up, 0.1, WALL + 0.24, 0, 'paint', trim);
  }

  /** a lookout room on the roof: low walls, open windows all round, and a way in from the west */
  function cabin(cx: number, cz: number, bottom: number): void {
    const [hw, hd] = [2, 1.8];
    const part = (px: number, pz: number, up: number, sx: number, h: number, sz: number, color = 0xe9e5da) => site.add('paint', cx + px, bottom + up, cz + pz, sx, h, sz, color);
    for (const sz of [-1, 1]) part(0, sz * hd, 0, hw * 2, 1, 0.2);
    part(hw, 0, 0, 0.2, 1, hd * 2 - 0.2);
    for (const sz of [-1, 1]) part(-hw, sz * 1.25, 0, 0.2, 1, 1.1);
    for (const px of [-hw, 0, hw]) for (const sz of [-1, 1]) part(px, sz * hd, 1, 0.14, 1.3, 0.14, trim);
    part(0, 0, 2.3, hw * 2 + 0.7, 0.22, hd * 2 + 0.7, trim);
    part(1, 0, 2.52, 0.1, 1.8, 0.1, trim); // aerial
  }

  const window: Opening = { width: plan.window, from: 1, to: 2.3 };
  const entrance: Opening = plan.entrance === 'gate' ? { width: 3.6, from: 0, to: 2.8 } : { width: 1.6, from: 0, to: 2.4 };

  for (let level = 0; level < floors; level++) {
    const bottom = level * FLOOR;
    /** every third upper bay is solid, for somewhere to hide */
    const glazed = (i: number) => (level > 0 && (i + level) % 3 === 2 ? undefined : window);
    for (let i = 0; i < nx; i++) {
      const [a, b] = [x0 + BAY * i, x0 + BAY * (i + 1)];
      const front = level === 0 && i === Math.floor(nx / 2) ? entrance : glazed(i);
      wall('x', a, b, z1 - WALL / 2, 1, bottom, front);
      wall('x', a, b, z0 + WALL / 2, -1, bottom, level === 0 && i === nx - 1 ? entrance : glazed(i + 1));
    }
    for (let j = 0; j < nz; j++) {
      const [a, b] = [Math.max(z0 + WALL, z0 + BAY * j), Math.min(z1 - WALL, z0 + BAY * (j + 1))];
      // the foot of the stairs has its own way in
      wall('z', a, b, x0 + WALL / 2, -1, bottom, level === 0 && j === 0 ? { width: 1.6, from: 0, to: 2.4 } : glazed(j));
      wall('z', a, b, x1 - WALL / 2, 1, bottom, glazed(j + 2));
    }
  }

  site.add('concrete', x, 0, z, w - 0.1, 0.04, d - 0.1); // ground floor
  for (let level = 1; level <= floors; level++) {
    const y = level * FLOOR - SLAB;
    const [a, c] = [lane(level) - 0.85, lane(level) + 0.85];
    const slab = (xa: number, xb: number, za: number, zb: number) => box('concrete', xa, xb, za, zb, y, SLAB);
    if (level <= flights) {
      slab(x0 + WALL, x1 - WALL, z0 + WALL, a);
      slab(x0 + WALL, x1 - WALL, c, z1 - WALL);
      slab(x0 + WALL, stairEnd - FLIGHT, a, c);
      slab(stairEnd, x1 - WALL, a, c);
      for (let s = 0; s < STEPS; s++) {
        const run = FLIGHT / STEPS;
        site.add('stairs', stairEnd - run * (STEPS - s - 0.5), (level - 1) * FLOOR, lane(level), run, ((s + 1) * FLOOR) / STEPS, 1.6);
      }
    } else slab(x0 + WALL, x1 - WALL, z0 + WALL, z1 - WALL);
    // cornice: the edge of the floor, seen from outside
    box('paint', x0 - 0.15, x1 + 0.15, z0 - 0.15, z0 + WALL, y, SLAB, trim);
    box('paint', x0 - 0.15, x1 + 0.15, z1 - WALL, z1 + 0.15, y, SLAB, trim);
    box('paint', x0 - 0.15, x0 + WALL, z0 + WALL, z1 - WALL, y, SLAB, trim);
    box('paint', x1 - WALL, x1 + 0.15, z0 + WALL, z1 - WALL, y, SLAB, trim);
  }

  const top = floors * FLOOR;
  if (deck) {
    for (const lineZ of [z0 + 0.1, z1 - 0.1]) site.add('rail', x, top, lineZ, w, PARAPET, 0.2);
    for (const lineX of [x0 + 0.1, x1 - 0.1]) site.add('rail', lineX, top, z, 0.2, PARAPET, d - 0.4);
    site.add('paint', x1 - 3, top, z0 + 2.4, 2.2, 1.6, 2.2, plan.roof.color); // water tank
    site.add('paint', x1 - 3, top + 1.6, z0 + 2.4, 0.2, 2.4, 0.2, trim); // mast
    if (plan.roof.cabin) cabin(x + 2.5, z + 2, top);
  } else if (plan.roof.kind === 'gable') {
    for (let s = 0; s < 5; s++) site.add('paint', x, top + s * 0.34, z, w + 0.7 - s * 0.06, 0.34, (d + 0.7) * (1 - s / 5), plan.roof.color);
  } else {
    for (const lineZ of [z0 + 0.15, z1 - 0.15]) site.add('paint', x, top, lineZ, w, 0.5, 0.3, trim);
    for (const lineX of [x0 + 0.15, x1 - 0.15]) site.add('paint', lineX, top, z, 0.3, 0.5, d - 0.6, trim);
    for (const dx of [-2, 1.5]) site.add('paint', x + dx, top, z + 1, 1.3, 0.8, 1.3, plan.roof.color); // air vents
  }

  const spots = Array.from({ length: flights + 1 }, (_, level) => ({ x: x1 - 2, y: level * FLOOR, z: z1 - 2 }));
  // in by the west door, then up each flight and back along the clear side of the floor
  const way = [{ x: x0 - 3, z: z0 + 2.5 }, { x: x0 + 1.2, z: z0 + 2.5 }];
  for (let level = 1; level <= flights; level++) {
    way.push({ x: x0 + 1.4, z: lane(level) }, { x: stairEnd + 0.6, z: lane(level) });
    if (level < flights) way.push({ x: stairEnd + 0.8, z: z0 + 7 }, { x: x0 + 1.4, z: z0 + 7 });
  }
  return { floors: spots, way };
}

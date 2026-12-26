/** A striped tower: stairs wind up the inside to an open gallery round the lamp. */
import type { Built, Site } from './site';

const INNER = 3; // half the width of the room inside
const STAIR = 1.6; // width of the stairs and their corner landings
const STEPS = 5; // per side
const RISE = 1.6; // per side
const SIDES = 6;
const TOP = SIDES * RISE; // height of the gallery
const SLAB = 0.25;
const WHITE = 0xe9e5da;
const RED = 0xb23a2c;
const DARK = 0x2c333a;
/** wall thickness of each band: the tower narrows as it rises */
const THICK = [0.55, 0.55, 0.45, 0.45, 0.35, 0.35];
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;

type Wall = 'north' | 'east' | 'south' | 'west';
/** a gap in one wall of one band, along the wall and up from the foot of the band */
interface Gap { from: number; to: number; low: number; high: number }
const slit: Gap = { from: -0.3, to: 0.3, low: 0.5, high: 1.2 };
const door: Gap = { from: -2.95, to: -1.45, low: 0, high: 2.4 };
/** band -> wall -> gap: a way in at the bottom, then a window on the way up */
const GAPS: Partial<Record<Wall, Gap>>[] = [
  { west: door }, { west: { ...door, high: door.high - RISE } }, { east: slit }, { south: slit }, { north: slit }, { west: slit },
];

export function lighthouse(site: Site, x: number, z: number): Built {
  const box = (kind: string, xa: number, xb: number, za: number, zb: number, bottom: number, h: number, color?: number) =>
    site.add(kind, x + (xa + xb) / 2, bottom, z + (za + zb) / 2, xb - xa, h, zb - za, color);

  for (let band = 0; band < SIDES; band++) {
    const [y, t] = [band * RISE, THICK[band]!];
    const height = band === SIDES - 1 ? RISE - SLAB : RISE;
    const color = band % 2 ? RED : WHITE;
    for (const side of ['north', 'east', 'south', 'west'] as const) {
      const across = side === 'north' || side === 'west' ? [-INNER - t, -INNER] : [INNER, INNER + t];
      const piece = (from: number, to: number, up: number, h: number) =>
        side === 'north' || side === 'south'
          ? box('paint', from, to, across[0]!, across[1]!, y + up, h, color)
          : box('paint', across[0]!, across[1]!, from, to, y + up, h, color);
      const gap = GAPS[band]![side];
      if (!gap) {
        piece(-INNER, INNER, 0, height);
        continue;
      }
      piece(-INNER, gap.from, 0, height);
      piece(gap.to, INNER, 0, height);
      if (gap.low > 0) piece(gap.from, gap.to, 0, gap.low);
      if (gap.high < height) piece(gap.from, gap.to, gap.high, height - gap.high);
    }
    // stepped corners, so the tower does not look like one square block
    const s = t * 0.55;
    for (const [cx, cz] of CORNERS) site.add('paint', x + cx * (INNER + s / 2), y, z + cz * (INNER + s / 2), s, height, s, color);
  }

  const core = INNER - STAIR;
  box('paint', -core, core, -core, core, 0, TOP - SLAB, WHITE);
  site.add('concrete', x, 0, z, INNER * 2, 0.04, INNER * 2);

  const landing = INNER - STAIR / 2;
  for (let side = 0; side < SIDES; side++) {
    const [ax, az] = CORNERS[side % 4]!;
    const [bx, bz] = CORNERS[(side + 1) % 4]!;
    const [dx, dz] = [Math.sign(bx - ax), Math.sign(bz - az)];
    const run = (2 * INNER - 2 * STAIR) / STEPS;
    for (let step = 1; step <= STEPS; step++) {
      const along = STAIR / 2 + run * (step - 0.5);
      const top = side * RISE + (step * RISE) / STEPS;
      site.add('stairs', x + ax * landing + dx * along, top - RISE / STEPS, z + az * landing + dz * along, dx ? run : STAIR, RISE / STEPS, dz ? run : STAIR);
    }
    const height = (side + 1) * RISE;
    if (height < TOP) site.add('stairs', x + bx * landing, height - SLAB, z + bz * landing, STAIR, SLAB, STAIR);
  }

  // the gallery floor, open over the last stairs
  const R = INNER + 0.9;
  const open = INNER - STAIR;
  const floor = (xa: number, xb: number, za: number, zb: number) => box('concrete', xa, xb, za, zb, TOP - SLAB, SLAB);
  floor(-R, R, open, R);
  floor(-R, -open, -R, -open); // the whole flight below is left open, so no head hits the floor
  floor(-R, open, -open, open);
  floor(-open, R, -R, -INNER);
  floor(INNER, R, -INNER, open);
  // an open railing: it stops a player, not a bullet
  const edge = R - 0.08;
  for (const line of [-edge, edge]) {
    for (const up of [0.45, 0.92]) {
      site.add('rail', x, TOP + up, z + line, edge * 2 + 0.1, 0.08, 0.1);
      site.add('rail', x + line, TOP + up, z, 0.1, 0.08, edge * 2 - 0.1);
    }
    for (let p = -edge; p <= edge + 0.01; p += edge / 3) {
      site.add('rail', x + p, TOP, z + line, 0.1, 0.92, 0.1);
      if (Math.abs(p) < edge - 0.1) site.add('rail', x + line, TOP, z + p, 0.1, 0.92, 0.1);
    }
  }

  // lamp room and its cap
  site.add('paint', x, TOP, z, 2, 0.6, 2, DARK);
  for (const [cx, cz] of CORNERS) site.add('paint', x + cx * 0.9, TOP + 0.6, z + cz * 0.9, 0.14, 1.6, 0.14, DARK);
  site.add('paint', x, TOP + 0.6, z, 0.9, 1.1, 0.9, 0xffd76a);
  [2.3, 1.85, 1.4, 0.95, 0.5].forEach((size, i) => site.add('paint', x, TOP + 2.2 + i * 0.26, z, size, 0.26, size, RED));
  site.add('paint', x, TOP + 3.5, z, 0.12, 0.9, 0.12, DARK);

  const corner = (i: number) => ({ x: x + CORNERS[i % 4]![0] * landing, z: z + CORNERS[i % 4]![1] * landing });
  return {
    floors: [{ x: x - landing, y: 0, z }, { x: x + landing, y: 2 * RISE, z: z + landing }, { x: x - landing, y: TOP, z: z + landing }],
    // in by the door, round the stairs, and out onto the gallery
    way: [{ x: x - 6, z: z - landing }, ...Array.from({ length: SIDES + 1 }, (_, i) => corner(i)), { x: x - landing - 0.3, z: z + landing + 0.3 }],
  };
}

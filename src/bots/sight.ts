/**
 * Can one point be seen from another? Solid boxes block the view, as they block bullets, and so do bushes,
 * which a person cannot see through either.
 */
import { segmentBox } from '../core/hit';
import type { Box, MapDef, Vec3 } from '../core/types';

const CELL = 6;
/** flatter things, such as paint and patches of gravel, hide nobody */
const THIN = 0.2;

/** bushes are drawn but not solid; a bot must not see through them */
const cover = (map: MapDef): Box[] =>
  (map.decor ?? [])
    .filter((d) => d.kind === 'bush')
    .map((d) => ({ center: { x: d.pos.x, y: d.pos.y + d.size * 0.5, z: d.pos.z }, size: { x: d.size * 1.4, y: d.size, z: d.size * 1.4 } }));

export type Sight = (from: Vec3, to: Vec3) => boolean;

export function createSight(map: MapDef): Sight {
  const boxes = [...map.boxes.filter((b) => b.center.y + b.size.y / 2 > THIN), ...cover(map)];
  const cells = new Map<number, number[]>();
  const cellOf = (v: number) => Math.floor(v / CELL);
  const key = (x: number, z: number) => x * 4096 + z;
  boxes.forEach((b, index) => {
    for (let x = cellOf(b.center.x - b.size.x / 2); x <= cellOf(b.center.x + b.size.x / 2); x++) {
      for (let z = cellOf(b.center.z - b.size.z / 2); z <= cellOf(b.center.z + b.size.z / 2); z++) {
        const list = cells.get(key(x, z));
        if (list) list.push(index);
        else cells.set(key(x, z), [index]);
      }
    }
  });
  const tested = new Uint32Array(boxes.length);
  let look = 0;

  /** walks the cells the line crosses, nearest first, and stops at the first thing in the way */
  return function clear(from: Vec3, to: Vec3): boolean {
    look++;
    let x = cellOf(from.x);
    let z = cellOf(from.z);
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const stepX = Math.sign(dx);
    const stepZ = Math.sign(dz);
    /** share of the line used up to reach the next cell edge, and to cross one whole cell */
    let nextX = dx ? ((x + (stepX > 0 ? 1 : 0)) * CELL - from.x) / dx : Infinity;
    let nextZ = dz ? ((z + (stepZ > 0 ? 1 : 0)) * CELL - from.z) / dz : Infinity;
    const wholeX = dx ? CELL / Math.abs(dx) : Infinity;
    const wholeZ = dz ? CELL / Math.abs(dz) : Infinity;
    for (;;) {
      for (const index of cells.get(key(x, z)) ?? []) {
        if (tested[index] === look) continue;
        tested[index] = look;
        if (segmentBox(from, to, boxes[index]!) !== null) return false;
      }
      if (Math.min(nextX, nextZ) > 1) return true;
      if (nextX < nextZ) {
        x += stepX;
        nextX += wholeX;
      } else {
        z += stepZ;
        nextZ += wholeZ;
      }
    }
  };
}

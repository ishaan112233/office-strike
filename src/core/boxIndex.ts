/** A coarse grid over the map, so a bullet or grenade is only tested against boxes near its path. */
import type { Box, Vec3 } from './types';

const CELL = 12;

/** the boxes that could be crossed going from one point to another */
export type Near = (from: Vec3, to: Vec3) => Box[];

export function createBoxIndex(boxes: Box[]): Near {
  const cells = new Map<string, Box[]>();
  const big: Box[] = []; // the ground and long walls are always tested
  const cell = (v: number) => Math.floor(v / CELL);
  for (const b of boxes) {
    if (b.size.x > CELL * 2 || b.size.z > CELL * 2) {
      big.push(b);
      continue;
    }
    for (let x = cell(b.center.x - b.size.x / 2); x <= cell(b.center.x + b.size.x / 2); x++) {
      for (let z = cell(b.center.z - b.size.z / 2); z <= cell(b.center.z + b.size.z / 2); z++) {
        const key = `${x},${z}`;
        const list = cells.get(key);
        if (list) list.push(b);
        else cells.set(key, [b]);
      }
    }
  }
  /** every box that could be crossed going from `from` to `to` */
  return function near(from: Vec3, to: Vec3): Box[] {
    const found = new Set(big);
    for (let x = cell(Math.min(from.x, to.x)); x <= cell(Math.max(from.x, to.x)); x++) {
      for (let z = cell(Math.min(from.z, to.z)); z <= cell(Math.max(from.z, to.z)); z++) {
        for (const b of cells.get(`${x},${z}`) ?? []) found.add(b);
      }
    }
    return [...found];
  };
}

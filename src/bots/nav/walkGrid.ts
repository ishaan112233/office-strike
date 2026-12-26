/**
 * Every place on a map where a player can stand, and how to get from one to the next: walk, step, drop or
 * pull up onto a ledge. It is made from the map's collision boxes and the game's own climb rule, so a new
 * map or building needs nothing extra.
 */
import { findLedge, MAX_RISE } from '../../core/climb';
import { HEIGHT, PLAYER_RADIUS } from '../../core/constants';
import type { Box, Vec3 } from '../../core/types';

export const CELL = 0.5;
/** walked up without a jump */
const STEP = 0.35;
const MIN_CLIMB = 0.45;
const TILE = 2;
/** boxes this far outside a tile still matter to a body in it: the reach of a climb */
const MARGIN = 1.2;
/** a centre exactly on the seam of two boxes must count as on them, whatever the rounding says */
const SEAM = 1e-6;
/** how near a wall a body's centre may pass */
const CLEARANCE = PLAYER_RADIUS * 0.9;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
/** the four ways a climb is tried, as yaw angles */
export const CLIMB_YAWS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

export interface Climbing { to: number; yaw: number }
export type WalkGrid = ReturnType<typeof createWalkGrid>;

const top = (b: Box) => b.center.y + b.size.y / 2;
const covers = (b: Box, x: number, z: number, margin = 0) =>
  Math.abs(x - b.center.x) <= b.size.x / 2 + margin && Math.abs(z - b.center.z) <= b.size.z / 2 + margin;

export function createWalkGrid(boxes: Box[]) {
  const floor = boxes.reduce((a, b) => (b.size.x * b.size.z > a.size.x * a.size.z ? b : a));
  const x0 = floor.center.x - floor.size.x / 2;
  const z0 = floor.center.z - floor.size.z / 2;
  const nx = Math.floor(floor.size.x / CELL);
  const nz = Math.floor(floor.size.z / CELL);

  const tilesX = Math.ceil(floor.size.x / TILE);
  const tilesZ = Math.ceil(floor.size.z / TILE);
  const tiles: Box[][] = Array.from({ length: tilesX * tilesZ }, () => []);
  const tileAt = (v: number, origin: number, count: number) => Math.min(count - 1, Math.max(0, Math.floor((v - origin) / TILE)));
  for (const b of boxes) {
    const xa = tileAt(b.center.x - b.size.x / 2 - MARGIN, x0, tilesX);
    const xb = tileAt(b.center.x + b.size.x / 2 + MARGIN, x0, tilesX);
    const za = tileAt(b.center.z - b.size.z / 2 - MARGIN, z0, tilesZ);
    const zb = tileAt(b.center.z + b.size.z / 2 + MARGIN, z0, tilesZ);
    for (let x = xa; x <= xb; x++) for (let z = za; z <= zb; z++) tiles[x * tilesZ + z]!.push(b);
  }
  /** the boxes that matter around a point */
  const around = (x: number, z: number): Box[] => tiles[tileAt(x, x0, tilesX) * tilesZ + tileAt(z, z0, tilesZ)]!;

  /** room for a standing body whose feet are at `y` */
  const open = (x: number, y: number, z: number): boolean => {
    for (const b of around(x, z)) {
      if (b.center.y - b.size.y / 2 < y + HEIGHT.stand - 0.02 && top(b) > y + STEP && covers(b, x, z, CLEARANCE)) return false;
    }
    return true;
  };

  // the standable heights of each cell, highest first
  const cellStart = new Int32Array(nx * nz + 1);
  const heights: number[] = [];
  const cells: number[] = [];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const cell = i * nz + j;
      cellStart[cell] = heights.length;
      const x = x0 + (i + 0.5) * CELL;
      const z = z0 + (j + 0.5) * CELL;
      if (Math.min(x - x0, x0 + floor.size.x - x, z - z0, z0 + floor.size.z - z) < PLAYER_RADIUS) continue;
      const tops: number[] = [];
      for (const b of around(x, z)) if (covers(b, x, z, SEAM)) tops.push(top(b));
      tops.sort((a, b) => b - a);
      let above = Infinity;
      for (const y of tops) {
        if (above - y <= STEP) continue; // you would be standing on the higher one
        above = y;
        if (!open(x, y, z)) continue;
        heights.push(y);
        cells.push(cell);
      }
    }
  }
  const size = heights.length;
  cellStart[nx * nz] = size;
  const y = Float32Array.from(heights);
  const cellOf = Int32Array.from(cells);

  const px = (node: number) => x0 + (Math.floor(cellOf[node]! / nz) + 0.5) * CELL;
  const pz = (node: number) => z0 + ((cellOf[node]! % nz) + 0.5) * CELL;

  /** the node in a cell that a walker coming at height `from` would land on */
  const landing = (i: number, j: number, from: number): number => {
    if (i < 0 || j < 0 || i >= nx || j >= nz) return -1;
    for (let n = cellStart[i * nz + j]!; n < cellStart[i * nz + j + 1]!; n++) if (y[n]! <= from + STEP) return n;
    return -1;
  };

  // neighbours you can walk or drop to, eight per node
  const walk = new Int32Array(size * 8).fill(-1);
  /** next to a wall or an edge, so paths prefer not to run along it */
  const tight = new Uint8Array(size);
  for (let node = 0; node < size; node++) {
    const i = Math.floor(cellOf[node]! / nz);
    const j = cellOf[node]! % nz;
    const here = y[node]!;
    for (let d = 0; d < 8; d++) {
      const [di, dj] = DIRS[d]!;
      const to = landing(i + di, j + dj, here);
      const level = to >= 0 && y[to]! >= here - STEP;
      if (!level) tight[node] = 1;
      if (to < 0) continue;
      if (d >= 4) {
        // no cutting corners: both straight neighbours must be level, and no dropping slantwise
        const a = landing(i + di, j, here);
        const b = landing(i, j + dj, here);
        if (!level || a < 0 || b < 0 || y[a]! < here - STEP || y[b]! < here - STEP) continue;
      } else if (!level && !open(x0 + (i + di + 0.5) * CELL, here, z0 + (j + dj + 0.5) * CELL)) continue; // a rail is in the way
      walk[node * 8 + d] = to;
    }
  }

  const climbs = new Map<number, Climbing[]>();
  const climbChecked = new Uint8Array(size);
  const NONE: Climbing[] = [];

  /** the node at about (x, height, z), or -1 */
  function nodeNear(x: number, height: number, z: number, slack: number, reach: number): number {
    const i = Math.floor((x - x0) / CELL);
    const j = Math.floor((z - z0) / CELL);
    let best = -1;
    let bestGap = Infinity;
    for (let a = i - reach; a <= i + reach; a++) {
      for (let b = j - reach; b <= j + reach; b++) {
        if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
        for (let n = cellStart[a * nz + b]!; n < cellStart[a * nz + b + 1]!; n++) {
          const rise = Math.abs(y[n]! - height);
          if (rise > slack) continue;
          const gap = Math.hypot(px(n) - x, pz(n) - z) + rise * 2;
          if (gap < bestGap) {
            best = n;
            bestGap = gap;
          }
        }
      }
    }
    return best;
  }

  function findClimbs(node: number): Climbing[] {
    const feet = { x: px(node), y: y[node]!, z: pz(node) };
    const near = around(feet.x, feet.z);
    const ledgeAbout = near.some((b) => top(b) >= feet.y + MIN_CLIMB && top(b) <= feet.y + MAX_RISE && covers(b, feet.x, feet.z, 1.1));
    if (!ledgeAbout) return NONE;
    const found: Climbing[] = [];
    for (const yaw of CLIMB_YAWS) {
      const ledge = findLedge(feet, yaw, near);
      if (!ledge) continue;
      const to = nodeNear(ledge.x, ledge.y, ledge.z, 0.1, 1);
      if (to >= 0 && to !== node) found.push({ to, yaw });
    }
    return found.length ? found : NONE;
  }

  return {
    size,
    around,
    walk,
    tight,
    x: px,
    z: pz,
    y: (node: number) => y[node]!,
    point: (node: number): Vec3 => ({ x: px(node), y: y[node]!, z: pz(node) }),
    /** the ledge a jump from exactly here, facing `yaw`, would pull up onto */
    ledge: (feet: Vec3, yaw: number): Vec3 | null => findLedge(feet, yaw, around(feet.x, feet.z)),
    climbs(node: number): Climbing[] {
      if (!climbChecked[node]) {
        climbChecked[node] = 1;
        const found = findClimbs(node);
        if (found !== NONE) climbs.set(node, found);
      }
      return climbs.get(node) ?? NONE;
    },
    /** which places can be got to from any of these */
    reachable(starts: number[]): Uint8Array {
      const found = new Uint8Array(size);
      const queue = starts.filter((n) => n >= 0);
      for (const n of queue) found[n] = 1;
      const visit = (next: number) => {
        if (next < 0 || found[next]) return;
        found[next] = 1;
        queue.push(next);
      };
      for (let n = queue.pop(); n !== undefined; n = queue.pop()) {
        for (let d = 0; d < 8; d++) visit(walk[n * 8 + d]!);
        for (const climb of this.climbs(n)) visit(climb.to);
      }
      return found;
    },
    /** the standable place closest to a position, or -1 */
    nodeAt(pos: Vec3): number {
      const close = nodeNear(pos.x, pos.y, pos.z, 0.6, 1);
      if (close >= 0) return close;
      return nodeNear(pos.x, pos.y, pos.z, 40, 4);
    },
    /** can a body go from here straight there on foot, staying clear of walls and edges? */
    straight(from: Vec3, to: Vec3): boolean {
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      const steps = Math.ceil(length / (CELL / 2));
      let height = from.y;
      for (let s = 1; s <= steps; s++) {
        const x = from.x + ((to.x - from.x) * s) / steps;
        const z = from.z + ((to.z - from.z) * s) / steps;
        const n = landing(Math.floor((x - x0) / CELL), Math.floor((z - z0) / CELL), height);
        if (n < 0 || y[n]! < height - STEP || (tight[n] && s < steps)) return false;
        height = y[n]!;
      }
      return Math.abs(height - to.y) <= STEP;
    },
  };
}

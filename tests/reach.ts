/** Can a player get somewhere on foot? Walks, steps up stairs, drops down and pulls up onto ledges, with the game's own climb rule. */
import { findLedge, MAX_RISE } from '../src/core/climb';
import { HEIGHT, PLAYER_RADIUS } from '../src/core/constants';
import type { Box, Vec3 } from '../src/core/types';

const GRID = 0.3;
const STEP = 0.35; // walked up without a jump
const YAWS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

const top = (b: Box) => b.center.y + b.size.y / 2;
const covers = (b: Box, x: number, z: number, margin = 0) =>
  Math.abs(x - b.center.x) <= b.size.x / 2 + margin && Math.abs(z - b.center.z) <= b.size.z / 2 + margin;

/** Starts on the ground around `goal` and searches `range` metres each way. */
export function canReach(boxes: Box[], goal: Vec3, range = 16): boolean {
  const near = boxes.filter(
    (b) => top(b) > 0.05 && Math.abs(b.center.x - goal.x) < b.size.x / 2 + range && Math.abs(b.center.z - goal.z) < b.size.z / 2 + range,
  );
  // boxes by square metre, so a map with tall buildings is still quick to search
  const tiles = new Map<string, Box[]>();
  for (const b of near) {
    for (let x = Math.floor(b.center.x - b.size.x / 2 - 1); x <= b.center.x + b.size.x / 2 + 1; x++) {
      for (let z = Math.floor(b.center.z - b.size.z / 2 - 1); z <= b.center.z + b.size.z / 2 + 1; z++) {
        const key = `${x},${z}`;
        tiles.get(key)?.push(b) ?? tiles.set(key, [b]);
      }
    }
  }
  const tile = (x: number, z: number) => tiles.get(`${Math.floor(x)},${Math.floor(z)}`) ?? [];
  const open = (x: number, y: number, z: number) =>
    !tile(x, z).some((b) => b.center.y - b.size.y / 2 < y + HEIGHT.crouch && top(b) > y + STEP && covers(b, x, z, PLAYER_RADIUS * 0.9));
  /** what the feet rest on at (x, z), coming from height y */
  const floor = (x: number, z: number, y: number) => tile(x, z).reduce((f, b) => (top(b) <= y + STEP && top(b) > f && covers(b, x, z) ? top(b) : f), 0);

  const seen = new Set<string>();
  const queue: Vec3[] = [];
  const visit = (x: number, y: number, z: number) => {
    if (Math.abs(x - goal.x) > range || Math.abs(z - goal.z) > range) return;
    const key = `${Math.round(x / GRID)},${Math.round(y * 20)},${Math.round(z / GRID)}`;
    if (seen.has(key)) return;
    seen.add(key);
    queue.push({ x, y, z });
  };
  for (let x = -range; x <= range; x += GRID) {
    for (const z of [-range, range]) {
      if (open(goal.x + x, 0, goal.z + z)) visit(goal.x + x, 0, goal.z + z);
      if (open(goal.x + z, 0, goal.z + x)) visit(goal.x + z, 0, goal.z + x);
    }
  }
  while (queue.length) {
    const at = queue.pop()!;
    if (Math.abs(at.y - goal.y) < 0.05 && Math.hypot(at.x - goal.x, at.z - goal.z) < 1) return true;
    for (const [dx, dz] of [[GRID, 0], [-GRID, 0], [0, GRID], [0, -GRID]] as const) {
      const x = at.x + dx;
      const z = at.z + dz;
      const y = floor(x, z, at.y);
      if (open(x, y, z)) visit(x, y, z);
    }
    const around = [...new Set([-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dz) => tile(at.x + dx, at.z + dz))))];
    if (!around.some((b) => top(b) > at.y + 0.4 && top(b) <= at.y + MAX_RISE && covers(b, at.x, at.z, 1.1))) continue;
    for (const yaw of YAWS) {
      const up = findLedge(at, yaw, around);
      if (up) visit(up.x, up.y, up.z);
    }
  }
  return false;
}

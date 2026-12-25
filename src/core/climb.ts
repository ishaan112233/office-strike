/** Pulling yourself up onto a ledge in front of you. */
import { HEIGHT, PLAYER_RADIUS } from './constants';
import type { Box, Climb, Vec3 } from './types';

export const CLIMB_SEC = 0.7;
const MIN_RISE = 0.45; // anything lower is simply walked up
export const MAX_RISE = 1.9;
const REACH = 1.0;
const UNCLIMBABLE = new Set(['rail', 'crane']);
/** share of the climb spent going up, before swinging forward onto the top */
const UP_SHARE = 0.65;

const inside = (b: Box, x: number, z: number, margin = 0) =>
  Math.abs(x - b.center.x) <= b.size.x / 2 + margin && Math.abs(z - b.center.z) <= b.size.z / 2 + margin;

/** Room to kneel on top, so nobody climbs into another box. */
function free(feet: Vec3, boxes: Box[]): boolean {
  return !boxes.some(
    (b) =>
      inside(b, feet.x, feet.z, PLAYER_RADIUS * 0.8) &&
      b.center.y - b.size.y / 2 < feet.y + HEIGHT.crouch &&
      b.center.y + b.size.y / 2 > feet.y + 0.05,
  );
}

export function findLedge(feet: Vec3, yaw: number, boxes: Box[]): Vec3 | null {
  const forward = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  for (let d = PLAYER_RADIUS + 0.05; d <= REACH + 1e-9; d += 0.1) {
    const x = feet.x + forward.x * d;
    const z = feet.z + forward.z * d;
    for (const b of boxes) {
      const top = b.center.y + b.size.y / 2;
      const rise = top - feet.y;
      if (rise < MIN_RISE || rise > MAX_RISE || UNCLIMBABLE.has(b.kind ?? '') || !inside(b, x, z)) continue;
      const to = { x: x + forward.x * 0.2, y: top, z: z + forward.z * 0.2 };
      if (inside(b, to.x, to.z) && free(to, boxes)) return to;
    }
  }
  return null;
}

/** Where the feet are part way through a climb: mostly up first, then forward. */
export function climbStep(climb: Climb, dt: number): { pos: Vec3; climb: Climb | null } {
  const t = Math.min(1, climb.t + dt / CLIMB_SEC);
  const up = Math.min(1, t / UP_SHARE);
  const over = Math.max(0, (t - UP_SHARE) / (1 - UP_SHARE));
  const { from, to } = climb;
  const pos = { x: from.x + (to.x - from.x) * over, y: from.y + (to.y - from.y) * up, z: from.z + (to.z - from.z) * over };
  return { pos, climb: t >= 1 ? null : { from, to, t } };
}

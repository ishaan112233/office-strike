import type { Vec3 } from './types';

/** The unit direction a player looks in. */
export function aimDir({ yaw, pitch }: { yaw: number; pitch: number }): Vec3 {
  const cos = Math.cos(pitch);
  return { x: -Math.sin(yaw) * cos, y: Math.sin(pitch), z: -Math.cos(yaw) * cos };
}

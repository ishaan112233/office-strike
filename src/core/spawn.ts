import type { Vec3 } from './types';

/** The spawn whose nearest enemy is farthest away. */
export function pickSpawn(spawns: Vec3[], enemies: Vec3[]): Vec3 {
  const nearest = (s: Vec3) => Math.min(Infinity, ...enemies.map((e) => Math.hypot(e.x - s.x, e.z - s.z)));
  let best = spawns[0]!;
  for (const s of spawns) if (nearest(s) > nearest(best)) best = s;
  return { ...best };
}

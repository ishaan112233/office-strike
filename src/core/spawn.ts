import type { Vec3 } from './types';

const SAFE_M = 30;

/** A random spawn with no enemy close by. If there is none, the one whose nearest enemy is farthest. */
export function pickSpawn(spawns: Vec3[], enemies: Vec3[], random: () => number = Math.random): Vec3 {
  const nearest = (s: Vec3) => Math.min(Infinity, ...enemies.map((e) => Math.hypot(e.x - s.x, e.z - s.z)));
  const safe = spawns.filter((s) => nearest(s) >= SAFE_M);
  if (safe.length) return { ...safe[Math.floor(random() * safe.length)]! };
  return { ...spawns.reduce((best, s) => (nearest(s) > nearest(best) ? s : best)) };
}

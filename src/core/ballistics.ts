import { GRAVITY } from './constants';
import type { Vec3 } from './types';

export interface Projectile { pos: Vec3; vel: Vec3 }

export function stepBullet({ pos, vel }: Projectile, dragK: number, dt: number): Projectile {
  const drag = dragK * Math.hypot(vel.x, vel.y, vel.z);
  const a = { x: -drag * vel.x, y: -drag * vel.y - GRAVITY, z: -drag * vel.z };
  return {
    pos: {
      x: pos.x + vel.x * dt + 0.5 * a.x * dt * dt,
      y: pos.y + vel.y * dt + 0.5 * a.y * dt * dt,
      z: pos.z + vel.z * dt + 0.5 * a.z * dt * dt,
    },
    vel: { x: vel.x + a.x * dt, y: vel.y + a.y * dt, z: vel.z + a.z * dt },
  };
}

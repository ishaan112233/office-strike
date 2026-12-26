import { GRAVITY, TICK_HZ } from './constants';
import type { Vec3, WeaponDef } from './types';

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

/** the height of a bullet fired at `pitch`, when it is `metres` out, flown in the same steps as in a match */
export function heightAt(speed: number, dragK: number, pitch: number, metres: number): number {
  let shot: Projectile = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: speed * Math.sin(pitch), z: -speed * Math.cos(pitch) } };
  let before = shot.pos;
  while (-shot.pos.z < metres) {
    before = shot.pos;
    shot = stepBullet(shot, dragK, 1 / TICK_HZ);
  }
  const share = (metres + before.z) / (before.z - shot.pos.z);
  return before.y + (shot.pos.y - before.y) * share;
}

const zeros = new WeakMap<WeaponDef, number>();

/** How far above the line of sight a gun points, so that its bullet crosses that line at its zero distance. */
export function zeroPitch(weapon: WeaponDef): number {
  let pitch = zeros.get(weapon);
  if (pitch !== undefined) return pitch;
  pitch = 0;
  // the drop barely changes with so small a tilt, so a second pass is already exact
  for (let pass = 0; pass < 2; pass++) pitch -= Math.atan2(heightAt(weapon.muzzleSpeed, weapon.dragK, pitch, weapon.zeroM), weapon.zeroM);
  zeros.set(weapon, pitch);
  return pitch;
}

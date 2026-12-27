/** What a bullet takes from a player: the gun's damage, less with distance if the gun says so, more to the head. */
import type { WeaponDef } from './types';

export function bulletDamage({ damage, headMultiplier, falloff }: WeaponDef, metres: number, head: boolean): number {
  let body = damage;
  if (falloff) {
    const share = Math.min(1, Math.max(0, (metres - falloff.fromM) / (falloff.toM - falloff.fromM)));
    body += (falloff.minDamage - damage) * share;
  }
  return Math.round(body) * (head ? headMultiplier : 1);
}

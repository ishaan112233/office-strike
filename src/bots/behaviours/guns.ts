/** Choosing a gun from what is carried. It reads only the weapon's numbers, so a new weapon fits in by itself. */
import type { WeaponDef } from '../../core/types';
import type { Skill } from '../skill';
import type { Situation } from './types';

/**
 * How far off this difficulty shoots with this gun. Only a marksman gets more out of a scoped one: every
 * bot carries it, and if they all did, the close radius would mean nothing.
 */
export const reachOf = (skill: Skill, gun: WeaponDef, marksman: boolean): number =>
  skill.fireRange * (marksman && gun.sight.kind === 'scope' ? skill.scopeReach : 1);

/** past this, the gun that hits hardest is the one to hold */
const FAR_M = 55;

/** the slot of the best gun for a target this far away, among those that still have rounds, and can reach it if any can */
export function gunFor({ weapons, empty, skill, marksman }: Situation, away: number): number {
  const loaded = weapons.map((w, slot) => ({ w, slot })).filter(({ slot }) => !empty.has(slot));
  if (!loaded.length) return 0;
  const hardest = (a: (typeof loaded)[number], b: (typeof loaded)[number]) => b.w.damage - a.w.damage;
  /** damage per second while the trigger is held */
  const fastest = (a: (typeof loaded)[number], b: (typeof loaded)[number]) =>
    Number(b.w.automatic) - Number(a.w.automatic) || b.w.damage / b.w.fireIntervalSec - a.w.damage / a.w.fireIntervalSec;
  const reaching = loaded.filter(({ w }) => away <= reachOf(skill, w, marksman));
  return (reaching.length ? reaching : loaded).sort(away > FAR_M ? hardest : fastest)[0]!.slot;
}

export const heldSlot = ({ weapons, me }: Situation): number => weapons.findIndex((w) => w.id === me.weapon);

/** worth reloading now that nothing is happening */
export function halfEmpty(s: Situation): boolean {
  const gun = s.weapons[heldSlot(s)];
  return !!gun && s.me.reserve > 0 && s.me.ammo < gun.magSize / 2;
}

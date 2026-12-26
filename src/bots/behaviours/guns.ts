/** Choosing a gun from what is carried. It reads only the weapon's numbers, so a new weapon fits in by itself. */
import type { Situation } from './types';

/** past this, the gun that hits hardest is the one to hold */
const FAR_M = 55;

/** the slot of the best gun for a target this far away, among those that still have rounds */
export function gunFor({ weapons, empty }: Situation, away: number): number {
  const loaded = weapons.map((w, slot) => ({ w, slot })).filter(({ slot }) => !empty.has(slot));
  if (!loaded.length) return 0;
  const hardest = (a: (typeof loaded)[number], b: (typeof loaded)[number]) => b.w.damage - a.w.damage;
  /** damage per second while the trigger is held */
  const fastest = (a: (typeof loaded)[number], b: (typeof loaded)[number]) =>
    Number(b.w.automatic) - Number(a.w.automatic) || b.w.damage / b.w.fireIntervalSec - a.w.damage / a.w.fireIntervalSec;
  return loaded.sort(away > FAR_M ? hardest : fastest)[0]!.slot;
}

export const heldSlot = ({ weapons, me }: Situation): number => weapons.findIndex((w) => w.id === me.weapon);

/** worth reloading now that nothing is happening */
export function halfEmpty(s: Situation): boolean {
  const gun = s.weapons[heldSlot(s)];
  return !!gun && s.me.reserve > 0 && s.me.ammo < gun.magSize / 2;
}

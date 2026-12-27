/** Why a gun will not fire, to be said by the crosshair. */
export type AmmoSign = 'reloading' | 'empty' | null;

export function ammoSign(s: { gun: boolean; reloading: boolean; ammo: number; reserve: number }): AmmoSign {
  if (!s.gun) return null;
  if (s.reloading) return 'reloading';
  return s.ammo === 0 && s.reserve === 0 ? 'empty' : null;
}

/** none while aiming, which has a sight of its own, and none under the reload ring, which sits where it would be */
export const showsCrosshair = (aiming: boolean, sign: AmmoSign): boolean => !aiming && sign !== 'reloading';

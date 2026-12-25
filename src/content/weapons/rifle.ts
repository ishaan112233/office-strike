import type { WeaponDef } from '../../core/types';

export const rifle: WeaponDef = {
  id: 'rifle', name: 'Assault Rifle', automatic: true, muzzleSpeed: 880, dragK: 0.0008, damage: 30, headMultiplier: 3,
  fireIntervalSec: 0.1, magSize: 30, reserve: 90, reloadSec: 2.5,
};

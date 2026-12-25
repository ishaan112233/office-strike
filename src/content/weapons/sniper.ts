import type { WeaponDef } from '../../core/types';

export const sniper: WeaponDef = {
  id: 'sniper', name: 'Sniper Rifle', automatic: false, muzzleSpeed: 850, dragK: 0.0005, damage: 80,
  headMultiplier: 3, fireIntervalSec: 1.2, magSize: 5, reserve: 20, reloadSec: 3,
};

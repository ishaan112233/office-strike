import type { WeaponDef } from '../../core/types';

export const pistol: WeaponDef = {
  id: 'pistol', name: 'Pistol', automatic: false, muzzleSpeed: 370, dragK: 0.0012, damage: 25,
  headMultiplier: 2.5, fireIntervalSec: 0.18, magSize: 12, reserve: 36, reloadSec: 1.6,
};
